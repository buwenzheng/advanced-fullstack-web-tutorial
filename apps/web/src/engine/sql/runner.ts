import type { SqlActivity, SqlEvaluationReport } from '@fullstack-lab/shared';
import type { SqlRunResult } from '../types';

export interface SqlWorkerLike {
  postMessage(data: unknown): void;
  terminate(): void;
  onmessage:
    | ((
        event: MessageEvent<{
          id: number;
          ok: boolean;
          report?: SqlEvaluationReport;
          error?: string;
        }>,
      ) => void)
    | null;
  onerror: ((event: ErrorEvent) => void) | null;
}

let nextSqlRunId = 1;
let sharedSqlWorker: SqlWorkerLike | null = null;

function defaultWasmUrl(): string {
  const base = import.meta.env.BASE_URL ?? './';
  const normalized = base.endsWith('/') ? base : `${base}/`;
  return new URL(`${normalized}wasm/sql-wasm.wasm`, window.location.href).href;
}

function defaultCreateSqlWorker(): SqlWorkerLike {
  return new Worker(new URL('../../workers/sqlite.worker.ts', import.meta.url), {
    type: 'module',
  }) as unknown as SqlWorkerLike;
}

export async function runSqlInWorker(
  sql: string,
  checks: SqlActivity['checks'],
  options: { timeoutMs?: number; createWorker?: () => SqlWorkerLike; wasmUrl?: string } = {},
): Promise<SqlRunResult> {
  const timeoutMs = options.timeoutMs ?? 5000;
  const createWorker = options.createWorker ?? defaultCreateSqlWorker;
  const started = performance.now();

  if (typeof Worker === 'undefined' && !options.createWorker) {
    return {
      ok: false,
      report: { ok: false, results: [] },
      durationMs: 0,
      error: '当前环境不支持 SQLite Web Worker 沙箱',
    };
  }

  const runId = nextSqlRunId++;
  const worker = sharedSqlWorker ?? createWorker();
  if (!options.createWorker) {
    sharedSqlWorker = worker;
  }

  const wasmUrl = options.wasmUrl ?? defaultWasmUrl();

  return new Promise<SqlRunResult>((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      worker.terminate();
      if (sharedSqlWorker === worker) sharedSqlWorker = null;
      resolve({
        ok: false,
        report: { ok: false, results: [] },
        durationMs: Math.round(performance.now() - started),
        error: `SQL 执行超时（>${timeoutMs}ms）`,
      });
    }, timeoutMs);

    worker.onmessage = (event) => {
      if (settled || event.data.id !== runId) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        ok: event.data.ok,
        report: event.data.report ?? { ok: false, results: [] },
        durationMs: Math.round(performance.now() - started),
        ...(event.data.error !== undefined ? { error: event.data.error } : {}),
      });
    };

    worker.onerror = (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      worker.terminate();
      if (sharedSqlWorker === worker) sharedSqlWorker = null;
      resolve({
        ok: false,
        report: { ok: false, results: [] },
        durationMs: Math.round(performance.now() - started),
        error: err.message || 'SQLite Worker 初始化失败',
      });
    };

    worker.postMessage({ id: runId, sql, checks, wasmUrl });
  });
}
