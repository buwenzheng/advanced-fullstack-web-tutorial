import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import vm from 'node:vm';
import {
  evaluateSqlAgainstChecks,
  LessonBodySchema,
  type CodeActivity,
  type LessonBody,
  type LessonSummary,
  type SqlActivity,
} from '@fullstack-lab/shared';
import type initSqlJs from 'sql.js';
import { SOURCE_MAP } from '../../content/sources';

const require = createRequire(import.meta.url);
type SqlJsStatic = Awaited<ReturnType<typeof initSqlJs>>;
let cachedSqlJs: SqlJsStatic | null = null;

export async function getSqlJs(): Promise<SqlJsStatic> {
  if (cachedSqlJs) return cachedSqlJs;
  const init = require('sql.js-fts5') as typeof initSqlJs;
  const wasmPath = require.resolve('sql.js-fts5/dist/sql-wasm.wasm');
  const wasmBuf = fs.readFileSync(wasmPath);
  const wasmBinary = wasmBuf.buffer.slice(
    wasmBuf.byteOffset,
    wasmBuf.byteOffset + wasmBuf.byteLength,
  );
  cachedSqlJs = await init({ wasmBinary });
  return cachedSqlJs;
}

export function stageDirName(order: number, stageId: string): string {
  return `${String(order).padStart(2, '0')}-${stageId}`;
}

async function runJsSnippet(code: string, tests: string): Promise<{ ok: boolean; error?: string }> {
  const source = `'use strict';\n${code}\n;\n(async () => {\n${tests}\n})()`;
  const context = vm.createContext({
    console: { log: () => {}, warn: () => {}, error: () => {} },
    setTimeout,
    clearTimeout,
    TextEncoder,
    TextDecoder,
    URL,
    URLSearchParams,
    crypto: globalThis.crypto,
    structuredClone,
  });
  try {
    const script = new vm.Script(source, { filename: 'lesson-js-check.js' });
    const promise = script.runInContext(context, { timeout: 3000 }) as Promise<unknown>;
    await promise;
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

let cachedPythonBin: string | null = null;

function resolvePythonBin(): string {
  if (cachedPythonBin) return cachedPythonBin;
  for (const bin of ['python', 'python3']) {
    try {
      execFileSync(
        bin,
        ['-c', 'import sys; raise SystemExit(0 if sys.version_info >= (3, 8) else 1)'],
        {
          encoding: 'utf-8',
          timeout: 3000,
          stdio: ['ignore', 'pipe', 'pipe'],
        },
      );
      cachedPythonBin = bin;
      return bin;
    } catch {
      // try next candidate
    }
  }
  throw new Error('未找到可用的 Python 3（已尝试 python 与 python3），无法校验 Python 课程轨道');
}

function runPythonSnippet(code: string, tests: string): { ok: boolean; error?: string } {
  const combined = `${code}\n\n${tests}\n`;
  try {
    execFileSync(resolvePythonBin(), ['-c', combined], {
      encoding: 'utf-8',
      timeout: 5000,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

function validateOptionRefs(lesson: LessonBody): void {
  const checkOptions = (label: string, options: { id: string }[], answer: string): void => {
    const ids = options.map((o) => o.id);
    if (new Set(ids).size !== ids.length) {
      throw new Error(`${label}: 存在重复选项 ID`);
    }
    if (!ids.includes(answer)) {
      throw new Error(`${label}: answer="${answer}" 不在 options 中`);
    }
  };

  for (const act of lesson.activities) {
    if (act.kind === 'predict' || act.kind === 'incident' || act.kind === 'transfer') {
      checkOptions(`${lesson.id}/${act.id}`, act.options, act.answer);
    } else if (act.kind === 'diff') {
      const hunkIds = act.hunks.map((h) => h.id);
      if (new Set(hunkIds).size !== hunkIds.length) {
        throw new Error(`${lesson.id}/${act.id}: 存在重复 hunk ID`);
      }
      if (!hunkIds.includes(act.buggyHunk)) {
        throw new Error(`${lesson.id}/${act.id}: buggyHunk="${act.buggyHunk}" 不在 hunks 中`);
      }
    } else if (act.kind === 'audit') {
      const itemIds = act.items.map((i) => i.id);
      if (new Set(itemIds).size !== itemIds.length) {
        throw new Error(`${lesson.id}/${act.id}: 存在重复 audit item ID`);
      }
    }
  }

  for (const q of lesson.review.questions) {
    checkOptions(`${lesson.id}/review/${q.id}`, q.options, q.answer);
  }
}

async function validateCodeActivity(lessonId: string, act: CodeActivity): Promise<void> {
  if (act.js) {
    const starterRes = await runJsSnippet(act.js.starter, act.js.tests);
    if (starterRes.ok) {
      throw new Error(`${lessonId}/${act.id} (JS): starter 起始代码竟然通过了断言，必须先失败`);
    }
    const solRes = await runJsSnippet(act.js.solution, act.js.tests);
    if (!solRes.ok) {
      throw new Error(`${lessonId}/${act.id} (JS): solution 参考解未通过断言：${solRes.error}`);
    }
  }

  if (act.python) {
    const starterRes = runPythonSnippet(act.python.starter, act.python.tests);
    if (starterRes.ok) {
      throw new Error(`${lessonId}/${act.id} (Python): starter 起始代码竟然通过了断言，必须先失败`);
    }
    const solRes = runPythonSnippet(act.python.solution, act.python.tests);
    if (!solRes.ok) {
      throw new Error(`${lessonId}/${act.id} (Python): solution 参考解未通过断言：${solRes.error}`);
    }
  }
}

async function validateSqlActivity(lessonId: string, act: SqlActivity): Promise<void> {
  const SQL = await getSqlJs();
  const starterRes = evaluateSqlAgainstChecks(() => new SQL.Database(), act.starter, act.checks);
  if (starterRes.ok) {
    throw new Error(`${lessonId}/${act.id} (SQL): starter 起始 SQL 竟然通过了全部检查，必须先失败`);
  }
  const solRes = evaluateSqlAgainstChecks(() => new SQL.Database(), act.solution, act.checks);
  if (!solRes.ok) {
    const firstErr = solRes.results.find((r) => !r.passed);
    throw new Error(
      `${lessonId}/${act.id} (SQL): solution 参考 SQL 未通过 (${firstErr?.name ?? ''}): ${firstErr?.error ?? ''}`,
    );
  }
}

export async function validateLessonContent(
  rawLesson: unknown,
  summary: LessonSummary,
  filePath?: string,
): Promise<LessonBody> {
  const lesson = LessonBodySchema.parse(rawLesson);

  if (lesson.id !== summary.id) {
    throw new Error(`课程 id="${lesson.id}" 与蓝图 "${summary.id}" 不一致`);
  }

  if (filePath) {
    const base = path.basename(filePath, '.ts');
    if (base !== lesson.id) {
      throw new Error(`文件名 "${base}.ts" 必须与课程 id "${lesson.id}" 一致`);
    }
  }

  for (const sourceId of lesson.sources) {
    if (!SOURCE_MAP.has(sourceId)) {
      throw new Error(`${lesson.id}: 引用了未在 content/sources.ts 注册的 source "${sourceId}"`);
    }
  }

  const activityIds = lesson.activities.map((a) => a.id);
  if (new Set(activityIds).size !== activityIds.length) {
    throw new Error(`${lesson.id}: 存在重复活动 ID`);
  }

  validateOptionRefs(lesson);

  for (const act of lesson.activities) {
    if (act.kind === 'code') {
      await validateCodeActivity(lesson.id, act);
    } else if (act.kind === 'sql') {
      await validateSqlActivity(lesson.id, act);
    }
  }

  return lesson;
}
