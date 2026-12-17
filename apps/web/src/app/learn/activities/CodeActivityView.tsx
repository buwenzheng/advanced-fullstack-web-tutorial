import { useEffect, useState } from 'react';
import type { CodeActivity } from '@fullstack-lab/shared';
import { CodeBlockView } from '@/components/editor/CodeBlockView';
import { CodeEditor } from '@/components/editor/CodeEditor';
import { runJsInWorker } from '@/engine/js/runner';
import {
  getPyodideStatus,
  runPythonInWorker,
  subscribePyodideStatus,
} from '@/engine/python/runner';
import type { CodeRunResult, RuntimeStatus } from '@/engine/types';
import { saveCodeDraft } from '@/storage/db';
import { updatePrefs, usePrefs } from '@/storage/prefs';

export function CodeActivityView({
  lessonId,
  activity,
  savedDrafts,
  onAttempt,
  onSnapshotToNote,
}: {
  lessonId: string;
  activity: CodeActivity;
  savedDrafts: Partial<Record<'py' | 'js', string>>;
  onAttempt: (outcome: 'correct' | 'wrong') => void;
  onSnapshotToNote: (title: string, markdown: string) => void;
}) {
  const prefs = usePrefs();
  const hasPy = Boolean(activity.python);
  const hasJs = Boolean(activity.js);
  const [localLang, setLocalLang] = useState<'py' | 'js'>(() => {
    if (prefs.lang === 'py' && hasPy) return 'py';
    if (prefs.lang === 'js' && hasJs) return 'js';
    return hasPy ? 'py' : 'js';
  });

  const activeLang: 'py' | 'js' =
    localLang === 'py' && hasPy ? 'py' : localLang === 'js' && hasJs ? 'js' : hasPy ? 'py' : 'js';
  const track = activeLang === 'py' ? activity.python! : activity.js!;

  const [codeByLang, setCodeByLang] = useState<Partial<Record<'py' | 'js', string>>>({});
  const currentCode = codeByLang[activeLang] ?? savedDrafts[activeLang] ?? track.starter;

  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<CodeRunResult | null>(null);
  const [hintsShown, setHintsShown] = useState(0);
  const [showSolution, setShowSolution] = useState(false);
  const [pyStatus, setPyStatus] = useState<RuntimeStatus>(() => getPyodideStatus());

  useEffect(() => {
    return subscribePyodideStatus(setPyStatus);
  }, []);

  const handleChange = (next: string) => {
    setCodeByLang((prev) => ({ ...prev, [activeLang]: next }));
    void saveCodeDraft({
      lessonId,
      activityId: activity.id,
      lang: activeLang,
      code: next,
    });
  };

  const handleRun = async () => {
    setRunning(true);
    try {
      const res =
        activeLang === 'py'
          ? await runPythonInWorker(currentCode, track.tests)
          : await runJsInWorker(currentCode, track.tests);
      setResult(res);
      onAttempt(res.ok ? 'correct' : 'wrong');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-ink">{activity.prompt}</p>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5" role="group" aria-label="练习编程语言切换">
          {hasPy && (
            <button
              type="button"
              onClick={() => {
                setLocalLang('py');
                updatePrefs({ lang: 'py' });
                setResult(null);
              }}
              className={`rounded-lg border px-3 py-1 text-xs ${
                activeLang === 'py'
                  ? 'border-accent bg-accent font-semibold text-canvas'
                  : 'border-line bg-surface-elevated text-muted'
              }`}
            >
              Python 3（默认）
            </button>
          )}
          {hasJs && (
            <button
              type="button"
              onClick={() => {
                setLocalLang('js');
                updatePrefs({ lang: 'js' });
                setResult(null);
              }}
              className={`rounded-lg border px-3 py-1 text-xs ${
                activeLang === 'js'
                  ? 'border-accent bg-accent font-semibold text-canvas'
                  : 'border-line bg-surface-elevated text-muted'
              }`}
            >
              JavaScript
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              handleChange(track.starter);
              setResult(null);
            }}
            className="rounded-lg border border-line px-2.5 py-1 text-xs text-muted hover:text-ink"
          >
            恢复初始代码
          </button>
          <button
            type="button"
            onClick={() =>
              onSnapshotToNote(
                `${activity.title} (${activeLang})`,
                `\`\`\`${activeLang === 'py' ? 'python' : 'js'}\n${currentCode.trimEnd()}\n\`\`\``,
              )
            }
            className="rounded-lg border border-accent/60 px-2.5 py-1 text-xs text-accent hover:bg-accent-soft"
          >
            写入笔记快照
          </button>
        </div>
      </div>

      {activeLang === 'py' && pyStatus === 'loading' && (
        <div className="rounded-lg border border-accent/40 bg-accent-soft px-3 py-2 text-xs text-accent">
          正在首次从 CDN 拉取 Python 3 (Pyodide) 运行时并离线缓存，请稍候...
        </div>
      )}

      {activeLang === 'py' && pyStatus === 'error' && hasJs && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warn/60 bg-warn-soft px-3 py-2 text-xs text-warn">
          <span>
            Pyodide 加载失败（可能是离线且未缓存），可一键切换本地 JavaScript 沙箱继续练习：
          </span>
          <button
            type="button"
            onClick={() => setLocalLang('js')}
            className="rounded bg-warn px-2.5 py-1 font-semibold text-canvas"
          >
            切换 JS 沙箱
          </button>
        </div>
      )}

      <CodeEditor
        value={currentCode}
        lang={activeLang}
        onChange={handleChange}
        ariaLabel={`${activity.title} ${activeLang} 代码编辑器`}
      />

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={running}
          onClick={() => void handleRun()}
          className="rounded-lg bg-accent px-4 py-1.5 text-xs font-semibold text-canvas hover:bg-accent-hover disabled:opacity-50"
        >
          {running ? '沙箱执行中...' : '运行断言测试'}
        </button>
        <button
          type="button"
          disabled={hintsShown >= activity.hints.length}
          onClick={() => setHintsShown((h) => Math.min(activity.hints.length, h + 1))}
          className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:text-ink disabled:opacity-40"
        >
          解锁提示 ({hintsShown}/{activity.hints.length})
        </button>
        <button
          type="button"
          onClick={() => setShowSolution((s) => !s)}
          className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:text-ink"
        >
          {showSolution ? '隐藏参考解' : '对照参考解'}
        </button>
      </div>

      {hintsShown > 0 && (
        <div className="space-y-1.5 rounded-xl border border-accent/40 bg-accent-soft p-3 text-xs text-ink">
          {activity.hints.slice(0, hintsShown).map((hint, i) => (
            <div key={i}>
              <strong className="text-accent">提示 {i + 1}：</strong>
              {hint}
            </div>
          ))}
        </div>
      )}

      {result && (
        <div
          role="status"
          className={`rounded-xl border p-3.5 text-xs ${
            result.ok
              ? 'border-success bg-success-soft text-success'
              : 'border-danger bg-danger-soft text-danger'
          }`}
        >
          <div className="font-bold">
            {result.ok
              ? `全部断言通过！(${result.durationMs}ms)`
              : `测试未通过 (${result.durationMs}ms)`}
          </div>
          {result.error && (
            <pre className="mt-2 overflow-x-auto rounded bg-canvas p-2 font-mono text-xs text-danger">
              {result.error}
            </pre>
          )}
          {result.logs.length > 0 && (
            <pre className="mt-2 overflow-x-auto rounded bg-canvas p-2 font-mono text-xs text-ink">
              {result.logs.join('\n')}
            </pre>
          )}
        </div>
      )}

      {showSolution && (
        <CodeBlockView
          code={track.solution}
          lang={activeLang === 'py' ? 'python' : 'js'}
          caption="参考实现"
        />
      )}
    </div>
  );
}
