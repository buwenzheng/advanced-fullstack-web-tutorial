import type { CodeRunResult } from '../types';

export interface WorkerLike {
  postMessage(data: unknown): void;
  terminate(): void;
  onmessage:
    | ((event: MessageEvent<{ id: number; ok: boolean; logs: string[]; error?: string }>) => void)
    | null;
  onerror: ((event: ErrorEvent) => void) | null;
}

let nextRunId = 1;
let sharedWorker: WorkerLike | null = null;

function defaultCreateWorker(): WorkerLike {
  return new Worker(new URL('../../workers/js.worker.ts', import.meta.url), {
    type: 'module',
  }) as unknown as WorkerLike;
}

export async function runJsInWorker(
  code: string,
  tests: string,
  options: { timeoutMs?: number; createWorker?: () => WorkerLike } = {},
): Promise<CodeRunResult> {
  const timeoutMs = options.timeoutMs ?? 3000;
  const createWorker = options.createWorker ?? defaultCreateWorker;
  const started = performance.now();

  if (typeof Worker === 'undefined' && !options.createWorker) {
    return {
      ok: false,
      logs: [],
      durationMs: 0,
      error: '当前环境不支持 Web Worker 沙箱',
    };
  }

  const runId = nextRunId++;
  const worker = sharedWorker ?? createWorker();
  if (!options.createWorker) {
    sharedWorker = worker;
  }

  return new Promise<CodeRunResult>((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      worker.terminate();
      if (sharedWorker === worker) sharedWorker = null;
      resolve({
        ok: false,
        logs: [],
        durationMs: Math.round(performance.now() - started),
        error: `JavaScript 执行超时（>${timeoutMs}ms），可能存在死循环，已强制中止沙箱`,
      });
    }, timeoutMs);

    worker.onmessage = (event) => {
      if (settled || event.data.id !== runId) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        ok: event.data.ok,
        logs: event.data.logs,
        durationMs: Math.round(performance.now() - started),
        ...(event.data.error !== undefined ? { error: event.data.error } : {}),
      });
    };

    worker.onerror = (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      worker.terminate();
      if (sharedWorker === worker) sharedWorker = null;
      resolve({
        ok: false,
        logs: [],
        durationMs: Math.round(performance.now() - started),
        error: err.message || 'JS Worker 运行出错',
      });
    };

    worker.postMessage({ id: runId, code, tests });
  });
}
