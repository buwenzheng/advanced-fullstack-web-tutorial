interface JsWorkerRequest {
  id: number;
  code: string;
  tests: string;
}

interface JsWorkerResponse {
  id: number;
  ok: boolean;
  logs: string[];
  error?: string;
}

function formatArgs(args: unknown[]): string {
  return args
    .map((a) => {
      if (typeof a === 'string') return a;
      try {
        return JSON.stringify(a);
      } catch {
        return String(a);
      }
    })
    .join(' ');
}

self.onmessage = async (event: MessageEvent<JsWorkerRequest>) => {
  const { id, code, tests } = event.data;
  const logs: string[] = [];

  const sandboxConsole = {
    log: (...args: unknown[]) => logs.push(formatArgs(args)),
    warn: (...args: unknown[]) => logs.push(`[WARN] ${formatArgs(args)}`),
    error: (...args: unknown[]) => logs.push(`[ERR] ${formatArgs(args)}`),
  };

  try {
    const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor as new (
      ...args: string[]
    ) => (c: typeof sandboxConsole) => Promise<void>;

    const runner = new AsyncFunction('console', `'use strict';\n${code}\n;\n${tests}\n`);
    await runner(sandboxConsole);
    const res: JsWorkerResponse = { id, ok: true, logs };
    self.postMessage(res);
  } catch (err) {
    const res: JsWorkerResponse = {
      id,
      ok: false,
      logs,
      error: err instanceof Error ? err.message : String(err),
    };
    self.postMessage(res);
  }
};
