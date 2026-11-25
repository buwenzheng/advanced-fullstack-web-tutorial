import { useState } from 'react';
import type { CodeActivity } from '../../../course/schema';
import { runTests, type RunResult } from '../../../engine/runner/index';
import { CodeView } from '../CodeView';
import { readDraft, writeDraft } from '../drafts';
import { InlineText } from '../InlineText';
import type { ActivityProps } from './types';

export function CodeExercise({ activity, status, lessonId, record, announce }: ActivityProps<CodeActivity>) {
  const draftKey = `${lessonId}:${activity.id}`;
  const [code, setCode] = useState(() => readDraft(draftKey) ?? activity.starter);
  const [result, setResult] = useState<RunResult | null>(null);
  const [running, setRunning] = useState(false);
  const [hints, setHints] = useState(0);
  const [showSolution, setShowSolution] = useState(false);
  const failedRuns = status.attempts.filter((attempt) => attempt.outcome !== 'correct').length;

  const run = async () => {
    setRunning(true);
    const outcome = await runTests(code, activity.tests);
    setRunning(false);
    setResult(outcome);
    const passed = outcome.ok && outcome.results.length > 0;
    if (passed) announce('全部测试通过。注意你写的循环如何处理边界用例。', 'success');
    record({ outcome: passed ? 'correct' : 'incorrect', response: code.slice(0, 4000) });
  };

  return (
    <>
      <p className="learn-prompt">
        <InlineText text={activity.prompt} />
      </p>
      <div className="code-editor">
        <div className="code-editor__bar">
          <span>solution.js</span>
          <span>浏览器沙箱 · 离线运行</span>
        </div>
        <textarea
          aria-label="代码编辑器"
          spellCheck={false}
          value={code}
          onChange={(event) => {
            setCode(event.target.value);
            writeDraft(draftKey, event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Tab' || event.shiftKey) return;
            event.preventDefault();
            const target = event.currentTarget;
            const { selectionStart, selectionEnd } = target;
            const next = `${code.slice(0, selectionStart)}  ${code.slice(selectionEnd)}`;
            setCode(next);
            writeDraft(draftKey, next);
            requestAnimationFrame(() => target.setSelectionRange(selectionStart + 2, selectionStart + 2));
          }}
        />
        <div className="code-editor__foot">
          <div className="learn-actions learn-actions--tight">
            <button className="btn btn--primary btn--sm" type="button" disabled={running} onClick={run}>
              {running ? '运行中…' : '运行测试'}
            </button>
            <button
              className="btn btn--ghost btn--sm"
              type="button"
              disabled={hints >= activity.hints.length}
              onClick={() => setHints((count) => count + 1)}
            >
              {hints >= activity.hints.length ? '提示已全部显示' : `显示提示（${hints}/${activity.hints.length}）`}
            </button>
            <button
              className="btn btn--ghost btn--sm"
              type="button"
              onClick={() => {
                setCode(activity.starter);
                writeDraft(draftKey, activity.starter);
                setResult(null);
              }}
            >
              恢复起始代码
            </button>
          </div>
          <span className="tiny muted">Tab 键缩进；Shift+Tab 离开编辑器</span>
        </div>
      </div>
      {result ? (
        <ul className="test-list" aria-label="测试结果">
          {result.results.map((item, index) => (
            <li key={index} className={`test-item ${item.ok ? 'is-pass' : 'is-fail'}`}>
              <span className="test-item__icon" aria-hidden="true">
                {item.ok ? '✓' : '✕'}
              </span>
              <div>
                <span className="test-item__name">
                  {item.ok ? '通过' : '失败'}：{item.name}
                </span>
                {item.error ? <span className="test-item__msg">{item.error}</span> : null}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {hints > 0 ? (
        <ol className="learn-hints" aria-label="提示">
          {activity.hints.slice(0, hints).map((hint, index) => (
            <li key={index}>
              <InlineText text={hint} />
            </li>
          ))}
        </ol>
      ) : null}
      {failedRuns > 0 ? (
        <div className="learn-actions">
          <button className="text-btn" type="button" onClick={() => setShowSolution((open) => !open)}>
            {showSolution ? '收起参考实现' : '看参考实现（建议先用完提示）'}
          </button>
        </div>
      ) : null}
      {showSolution ? <CodeView code={activity.solution} caption="参考实现" /> : null}
    </>
  );
}
