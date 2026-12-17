const PYODIDE_INDEX = 'https://cdn.jsdelivr.net/pyodide/v0.29.5/full/';
const PYODIDE_MODULE = `${PYODIDE_INDEX}pyodide.mjs`;

interface PyRunRequest {
  id: number;
  code: string;
  tests: string;
}

type PyWorkerMessage =
  | { type: 'status'; status: 'loading' | 'ready' | 'error'; message?: string }
  | { type: 'result'; id: number; ok: boolean; logs: string[]; error?: string };

interface PyodideInstance {
  runPythonAsync(code: string): Promise<unknown>;
  globals: {
    get(key: string): unknown;
    set(key: string, val: unknown): void;
  };
}

let pyodidePromise: Promise<PyodideInstance> | null = null;

async function ensurePyodide(): Promise<PyodideInstance> {
  if (!pyodidePromise) {
    self.postMessage({ type: 'status', status: 'loading' } satisfies PyWorkerMessage);
    pyodidePromise = (async () => {
      const mod = (await import(/* @vite-ignore */ PYODIDE_MODULE)) as {
        loadPyodide(opts: { indexURL: string }): Promise<PyodideInstance>;
      };
      const py = await mod.loadPyodide({ indexURL: PYODIDE_INDEX });
      self.postMessage({ type: 'status', status: 'ready' } satisfies PyWorkerMessage);
      return py;
    })().catch((err) => {
      pyodidePromise = null;
      const msg = err instanceof Error ? err.message : String(err);
      self.postMessage({ type: 'status', status: 'error', message: msg } satisfies PyWorkerMessage);
      throw err;
    });
  }
  return pyodidePromise;
}

self.onmessage = async (event: MessageEvent<PyRunRequest>) => {
  const { id, code, tests } = event.data;
  try {
    const pyodide = await ensurePyodide();
    const combined = `${code}\n\n${tests}\n`;
    pyodide.globals.set('__lab_user_script', combined);

    const outJson = (await pyodide.runPythonAsync(`
import io, json, sys, traceback

_stdout = io.StringIO()
_old_stdout = sys.stdout
_old_stderr = sys.stderr
sys.stdout = _stdout
sys.stderr = _stdout
_ok = True
_err = None
_ns = {"__name__": "__main__"}
try:
    exec(compile(__lab_user_script, "<lab>", "exec"), _ns, _ns)
except BaseException as exc:
    _ok = False
    _err = traceback.format_exc(limit=4)
finally:
    sys.stdout = _old_stdout
    sys.stderr = _old_stderr

json.dumps({
    "ok": _ok,
    "logs": _stdout.getvalue().splitlines(),
    "error": _err,
})
`)) as string;

    const parsed = JSON.parse(outJson) as { ok: boolean; logs: string[]; error: string | null };
    const msg: PyWorkerMessage = {
      type: 'result',
      id,
      ok: parsed.ok,
      logs: parsed.logs,
      ...(parsed.error ? { error: parsed.error } : {}),
    };
    self.postMessage(msg);
  } catch (err) {
    self.postMessage({
      type: 'result',
      id,
      ok: false,
      logs: [],
      error: err instanceof Error ? err.message : String(err),
    } satisfies PyWorkerMessage);
  }
};
