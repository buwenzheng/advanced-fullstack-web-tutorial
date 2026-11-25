export interface PythonHarnessTest {
  name?: string;
  code?: string;
}

/**
 * 浏览器 Pyodide Worker 与本地 Node 校验共用的 Python 测试执行器脚本，避免双端逻辑漂移。
 */
export const PYTHON_LAB_EXECUTOR = `import io, json, contextlib, traceback, inspect

async def __lab_execute(source):
    results = []
    tests = []
    buf = io.StringIO()

    def __run(name, fn):
        tests.append((name, fn))

    def __eq(actual, expected, message=''):
        if actual != expected:
            raise AssertionError((message + '｜' if message else '') + '期望 ' + repr(expected) + '，实际 ' + repr(actual))

    ns = {
        '__name__': '__main__',
        '__builtins__': __builtins__,
        '__run': __run,
        'assert_eq': __eq,
        '__eq': __eq,
    }
    with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
        try:
            exec(compile(source, '<exercise>', 'exec'), ns)
        except BaseException:
            lines = traceback.format_exc().strip().splitlines()
            results.append({'name': '代码执行', 'ok': False, 'error': lines[-1] if lines else '执行失败'})
        else:
            for name, fn in tests:
                try:
                    value = fn()
                    if inspect.isawaitable(value):
                        await value
                    results.append({'name': name, 'ok': True})
                except Exception as exc:
                    results.append({'name': name, 'ok': False, 'error': str(exc) or type(exc).__name__})
    ok = len(results) > 0 and all(item['ok'] for item in results)
    return {'ok': ok, 'results': results, 'logs': buf.getvalue()}
`;

export function pythonHarness(tests: ReadonlyArray<PythonHarnessTest>): string {
  return tests
    .map((test, index) => {
      const fn = `__lab_test_${index}`;
      const name = JSON.stringify(test.name || `测试 ${index + 1}`);
      const body = String(test.code || '')
        .split('\n')
        .map((line) => (line ? `    ${line}` : ''))
        .join('\n');
      return `async def ${fn}():\n${body || '    pass'}\n__run(${name}, ${fn})`;
    })
    .join('\n\n');
}
