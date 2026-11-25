import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { CodeActivity } from '../../../course/schema';
import { runPythonTests } from '../../../engine/python/index';
import { runTests, type RunResult } from '../../../engine/runner/index';
import { type CodeLanguage, usePreferredLang } from '../../../learning/lang-pref';
import { CodeView } from '../CodeView';
import { readDraft, writeDraft } from '../drafts';
import { InlineText } from '../InlineText';
import type { ActivityProps } from './types';

const CodeEditor = lazy(() => import('../CodeEditor'));

export function CodeExercise({
  activity,
  status,
  lessonId,
  record,
  announce,
}: ActivityProps<CodeActivity>) {
  const hasPython = Boolean(activity.python);
  const preferredLang = usePreferredLang();
  const [localChoice, setLocalChoice] = useState<{ pref: CodeLanguage; lang: CodeLanguage } | null>(
    null,
  );
  const lang: CodeLanguage = !hasPython
    ? 'js'
    : localChoice && localChoice.pref === preferredLang
      ? localChoice.lang
      : preferredLang;
  const runSeqRef = useRef(0);
  useEffect(() => {
    return () => {
      runSeqRef.current += 1;
    };
  }, []);

  const switchLang = (next: CodeLanguage) => {
    // 切换语言轨道时使在途异步执行失效，避免旧轨道结果回填到新标签下
    runSeqRef.current += 1;
    setLocalChoice({ pref: preferredLang, lang: next });
    setRunning(false);
    setResult(null);
    setPyError(null);
  };

  const jsDraftKey = `${lessonId}:${activity.id}`;
  const pyDraftKey = `${lessonId}:${activity.id}:py`;
  const [jsCode, setJsCode] = useState(() => readDraft(jsDraftKey) ?? activity.starter);
  const [pyCode, setPyCode] = useState(
    () => readDraft(pyDraftKey) ?? activity.python?.starter ?? '',
  );
  const [result, setResult] = useState<RunResult | null>(null);
  const [running, setRunning] = useState(false);
  const [pyError, setPyError] = useState<string | null>(null);
  const [hints, setHints] = useState(0);
  const [showSolution, setShowSolution] = useState(false);
  const failedRuns = status.attempts.filter((attempt) => attempt.outcome !== 'correct').length;

  const code = lang === 'js' ? jsCode : pyCode;
  const setCode = (value: string) => {
    if (lang === 'js') {
      setJsCode(value);
      writeDraft(jsDraftKey, value);
    } else {
      setPyCode(value);
      writeDraft(pyDraftKey, value);
    }
  };

  const run = async () => {
    const seq = ++runSeqRef.current;
    setRunning(true);
    setPyError(null);
    if (lang === 'js') {
      const outcome = await runTests(jsCode, activity.tests);
      if (runSeqRef.current !== seq) return;
      setRunning(false);
      setResult(outcome);
      const passed = outcome.ok && outcome.results.length > 0;
      if (passed) announce('全部测试通过。你已通过代码断言验证该机制。', 'success');
      record({ outcome: passed ? 'correct' : 'incorrect', response: jsCode.slice(0, 4000) });
      return;
    }

    if (!activity.python) {
      setRunning(false);
      return;
    }
    try {
      const pyOutcome = await runPythonTests(pyCode, activity.python.tests);
      if (runSeqRef.current !== seq) return;
      setRunning(false);
      const allPassed = pyOutcome.results.length > 0 && pyOutcome.results.every((item) => item.ok);
      setResult({ ok: allPassed, results: pyOutcome.results, logs: pyOutcome.logs });
      if (allPassed) announce('Python Pyodide 测试全部通过。', 'success');
      record({ outcome: allPassed ? 'correct' : 'incorrect', response: pyCode.slice(0, 4000) });
    } catch (error) {
      if (runSeqRef.current !== seq) return;
      setRunning(false);
      setPyError(
        `${error instanceof Error ? error.message : String(error)}（提示：Python 运行时需首次下载 Pyodide WebAssembly；离线时可切换到 JavaScript 轨道继续）`,
      );
    }
  };

  const editorFallback = (
    <textarea
      aria-label="代码编辑器"
      spellCheck={false}
      value={code}
      onChange={(event) => setCode(event.target.value)}
    />
  );

  return (
    <>
      <p className="learn-prompt">
        <InlineText text={activity.prompt} />
      </p>
      {hasPython ? (
        <div className="code-tracks__head">
          <div className="code-tabs" role="tablist" aria-label="编程语言轨道">
            <button
              type="button"
              role="tab"
              aria-selected={lang === 'python'}
              className={`code-tab${lang === 'python' ? ' is-active' : ''}`}
              onClick={() => switchLang('python')}
            >
              <span className="code-tab__dot code-tab__dot--python" />
              Python 3（默认 · Pyodide）
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={lang === 'js'}
              className={`code-tab${lang === 'js' ? ' is-active' : ''}`}
              onClick={() => switchLang('js')}
            >
              <span className="code-tab__dot code-tab__dot--javascript" />
              JavaScript（离线沙箱）
            </button>
          </div>
        </div>
      ) : null}
      <div className="code-editor">
        <div className="code-editor__bar">
          <span>{lang === 'js' ? 'solution.js' : 'solution.py'}</span>
          <span>
            {lang === 'js'
              ? 'CodeMirror + Web Worker 沙箱 · 离线运行'
              : 'CodeMirror + Pyodide Worker · Python 3'}
          </span>
        </div>
        <Suspense fallback={editorFallback}>
          <CodeEditor
            key={lang}
            value={code}
            onChange={setCode}
            language={lang}
            ariaLabel="代码编辑器"
          />
        </Suspense>
        <div className="code-editor__foot">
          <div className="learn-actions learn-actions--tight">
            <button
              className="btn btn--primary btn--sm"
              type="button"
              disabled={running}
              onClick={() => void run()}
            >
              {running ? (lang === 'python' ? '加载或执行 Python 中...' : '执行中...') : '运行测试'}
            </button>
            <button
              className="btn btn--ghost btn--sm"
              type="button"
              disabled={hints >= activity.hints.length}
              onClick={() => setHints((count) => count + 1)}
            >
              {hints >= activity.hints.length
                ? '提示已全部显示'
                : `显示提示（${hints}/${activity.hints.length}）`}
            </button>
            <button
              className="btn btn--ghost btn--sm"
              type="button"
              onClick={() => {
                const initial = lang === 'js' ? activity.starter : (activity.python?.starter ?? '');
                setCode(initial);
                setResult(null);
                setPyError(null);
              }}
            >
              恢复起始代码
            </button>
            {(hints > 0 || failedRuns > 0 || status.done) && (
              <button
                className="btn btn--ghost btn--sm"
                type="button"
                onClick={() => setShowSolution((open) => !open)}
              >
                {showSolution ? '收起参考实现' : '看参考实现（建议先用完提示）'}
              </button>
            )}
          </div>
          <span className="tiny muted">支持语法高亮、Tab 缩进与自动保存草稿</span>
        </div>
      </div>

      {pyError ? (
        <div className="learn-feedback is-error" role="status">
          <strong>Python 运行时未能就绪</strong>
          <p>{pyError}</p>
        </div>
      ) : null}

      {hints > 0 ? (
        <ol className="learn-hints" aria-label="提示">
          {activity.hints.slice(0, hints).map((hint, index) => (
            <li key={index}>{hint}</li>
          ))}
        </ol>
      ) : null}

      {showSolution ? (
        <div className="learn-solution">
          <CodeView
            code={lang === 'js' ? activity.solution : (activity.python?.solution ?? '')}
            lang={lang}
            caption={
              lang === 'js'
                ? '参考实现（JavaScript）：先对照思路再自己改写一遍'
                : '参考实现（Python）：先对照思路再自己改写一遍'
            }
          />
        </div>
      ) : null}

      {result ? (
        <div aria-live="polite">
          <ul className="test-list">
            {result.results.map((item, index) => (
              <li
                className={`test-item ${item.ok ? 'is-pass' : 'is-fail'}`}
                key={`${index}:${item.name}`}
              >
                <span className="test-item__icon" aria-hidden="true">
                  {item.ok ? '✓' : '✕'}
                </span>
                <div>
                  <span className="test-item__name">
                    {item.ok ? '通过：' : '未通过：'}
                    {item.name}
                  </span>
                  {item.error ? <span className="test-item__msg">{item.error}</span> : null}
                </div>
              </li>
            ))}
          </ul>
          {result.logs.length > 0 ? (
            <div className="console-out">
              {result.logs.map((entry, index) => (
                <div key={index}>{entry.text}</div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
