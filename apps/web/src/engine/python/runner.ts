import type { CodeRunResult, RuntimeStatus } from '../types';

type PyWorkerMessage =
  | { type: 'status'; status: 'loading' | 'ready' | 'error'; message?: string }
  | { type: 'result'; id: number; ok: boolean; logs: string[]; error?: string };

export interface PyWorkerLike {
  postMessage(data: unknown): void;
  terminate(): void;
  onmessage: ((event: MessageEvent<PyWorkerMessage>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
}

let nextPyId = 1;
let sharedPyWorker: PyWorkerLike | null = null;
let currentStatus: RuntimeStatus = 'idle';
const statusListeners = new Set<(status: RuntimeStatus) => void>();

function setRuntimeStatus(status: RuntimeStatus): void {
  currentStatus = status;
  for (const listener of statusListeners) listener(status);
}

export function getPyodideStatus(): RuntimeStatus {
  return currentStatus;
}

export function subscribePyodideStatus(listener: (status: RuntimeStatus) => void): () => void {
  statusListeners.add(listener);
  return () => {
    statusListeners.delete(listener);
  };
}

function defaultCreatePyWorker(): PyWorkerLike {
  return new Worker(new URL('../../workers/pyodide.worker.ts', import.meta.url), {
    type: 'module',
  }) as unknown as PyWorkerLike;
}

export async function runPythonInWorker(
  code: string,
  tests: string,
  options: { timeoutMs?: number; createWorker?: () => PyWorkerLike } = {},
): Promise<CodeRunResult> {
  const timeoutMs = options.timeoutMs ?? 25_000;
  const createWorker = options.createWorker ?? defaultCreatePyWorker;
  const started = performance.now();

  if (typeof Worker === 'undefined' && !options.createWorker) {
    return {
      ok: false,
      logs: [],
      durationMs: 0,
      error: '当前环境不支持 Pyodide Web Worker，请尝试切换右侧 JS 沙箱',
    };
  }

  const runId = nextPyId++;
  const worker = sharedPyWorker ?? createWorker();
  if (!options.createWorker) {
    sharedPyWorker = worker;
  }

  return new Promise<CodeRunResult>((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      worker.terminate();
      if (sharedPyWorker === worker) sharedPyWorker = null;
      setRuntimeStatus('error');
      resolve({
        ok: false,
        logs: [],
        durationMs: Math.round(performance.now() - started),
        error: `Python 执行或运行时加载超时（>${Math.round(timeoutMs / 1000)}s），可检查网络或切换 JS 沙箱`,
      });
    }, timeoutMs);

    worker.onmessage = (event) => {
      const msg = event.data;
      if (msg.type === 'status') {
        setRuntimeStatus(msg.status);
        return;
      }
      if (settled || msg.id !== runId) return;
      settled = true;
      clearTimeout(timer);
      setRuntimeStatus(msg.ok ? 'ready' : currentStatus);
      resolve({
        ok: msg.ok,
        logs: msg.logs,
        durationMs: Math.round(performance.now() - started),
        ...(msg.error !== undefined ? { error: msg.error } : {}),
      });
    };

    worker.onerror = (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      worker.terminate();
      if (sharedPyWorker === worker) sharedPyWorker = null;
      setRuntimeStatus('error');
      resolve({
        ok: false,
        logs: [],
        durationMs: Math.round(performance.now() - started),
        error: err.message || 'Pyodide Worker 启动失败，可切换 JS 沙箱继续学习',
      });
    };

    worker.postMessage({ id: runId, code, tests });
  });
}
