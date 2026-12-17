import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import vm from 'node:vm';
import {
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

function runPythonSnippet(code: string, tests: string): { ok: boolean; error?: string } {
  const combined = `${code}\n\n${tests}\n`;
  try {
    execFileSync('python', ['-c', combined], {
      encoding: 'utf-8',
      timeout: 5000,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

type SqlCheckRow = Record<string, string | number | boolean | null>;

function normalizeValue(v: unknown): string | number | boolean | null {
  if (v === null || v === undefined) return null;
  if (v instanceof Uint8Array) return Buffer.from(v).toString('hex');
  if (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') return v;
  return String(v);
}

function seedCheckDatabase(
  db: InstanceType<SqlJsStatic['Database']>,
  check: SqlActivity['checks'][number],
): void {
  db.run('PRAGMA foreign_keys = ON;');
  if (check.seedSql) {
    db.exec(check.seedSql);
  }
  if (check.seed) {
    for (const [table, rows] of Object.entries(check.seed)) {
      if (rows.length === 0) continue;
      const firstRow = rows[0];
      if (!firstRow) continue;
      const cols = Object.keys(firstRow);
      if (cols.length === 0) continue;
      const placeholders = cols.map(() => '?').join(', ');
      const stmt = db.prepare(
        `INSERT INTO "${table}" (${cols.map((c) => `"${c}"`).join(', ')}) VALUES (${placeholders});`,
      );
      try {
        for (const row of rows) {
          stmt.run(
            cols.map((c) => {
              const v = row[c];
              if (typeof v === 'boolean') return v ? 1 : 0;
              return v ?? null;
            }),
          );
        }
      } finally {
        stmt.free();
      }
    }
  }
}

function rowsFromExec(
  result: ReturnType<InstanceType<SqlJsStatic['Database']>['exec']>,
): SqlCheckRow[] {
  const last = result[result.length - 1];
  if (!last) return [];
  return last.values.map((vals) => {
    const obj: SqlCheckRow = {};
    for (const [idx, col] of last.columns.entries()) {
      obj[col] = normalizeValue(vals[idx]);
    }
    return obj;
  });
}

function canonicalRowKey(row: SqlCheckRow): string {
  const sorted = Object.keys(row)
    .sort()
    .map((k) => [k, row[k]]);
  return JSON.stringify(sorted);
}

function rowsMatch(actual: SqlCheckRow[], expected: SqlCheckRow[], ordered: boolean): boolean {
  if (actual.length !== expected.length) return false;
  if (ordered) {
    return actual.every((row, i) => {
      const exp = expected[i];
      return exp !== undefined && canonicalRowKey(row) === canonicalRowKey(exp);
    });
  }
  const actualSorted = actual.map(canonicalRowKey).sort();
  const expectedSorted = expected.map(canonicalRowKey).sort();
  return actualSorted.every((k, i) => k === expectedSorted[i]);
}

async function runSqlAgainstChecks(
  sqlText: string,
  checks: SqlActivity['checks'],
): Promise<{ ok: boolean; error?: string }> {
  const SQL = await getSqlJs();
  for (const check of checks) {
    const db = new SQL.Database();
    try {
      seedCheckDatabase(db, check);
      const result = db.exec(sqlText);
      const actual = rowsFromExec(result);
      if (!rowsMatch(actual, check.expectedRows, Boolean(check.ordered))) {
        return {
          ok: false,
          error: `用例 "${check.name}" 返回结果不匹配：预期 ${JSON.stringify(check.expectedRows)}，实际 ${JSON.stringify(actual)}`,
        };
      }
    } catch (err) {
      return {
        ok: false,
        error: `用例 "${check.name}" 执行报错：${err instanceof Error ? err.message : String(err)}`,
      };
    } finally {
      db.close();
    }
  }
  return { ok: true };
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
  const starterRes = await runSqlAgainstChecks(act.starter, act.checks);
  if (starterRes.ok) {
    throw new Error(`${lessonId}/${act.id} (SQL): starter 起始 SQL 竟然通过了全部检查，必须先失败`);
  }
  const solRes = await runSqlAgainstChecks(act.solution, act.checks);
  if (!solRes.ok) {
    throw new Error(`${lessonId}/${act.id} (SQL): solution 参考 SQL 未通过：${solRes.error}`);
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
