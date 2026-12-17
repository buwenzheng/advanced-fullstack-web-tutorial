import { useState } from 'react';
import type { DiffActivity } from '@fullstack-lab/shared';

export function DiffActivityView({
  activity,
  onAttempt,
}: {
  activity: DiffActivity;
  onAttempt: (outcome: 'correct' | 'wrong') => void;
}) {
  const [selectedHunk, setSelectedHunk] = useState<string | null>(null);
  const [submittedHunk, setSubmittedHunk] = useState<string | null>(null);

  const chosen = activity.hunks.find((h) => h.id === submittedHunk);
  const isCorrect = submittedHunk === activity.buggyHunk;

  const handleSubmit = () => {
    if (!selectedHunk) return;
    setSubmittedHunk(selectedHunk);
    onAttempt(selectedHunk === activity.buggyHunk ? 'correct' : 'wrong');
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-line bg-surface-elevated px-3 py-2 font-mono text-xs text-accent">
        PR: {activity.prTitle}
      </div>
      <p className="text-sm text-ink">{activity.prompt}</p>

      <div className="space-y-3">
        {activity.hunks.map((hunk) => {
          const active = selectedHunk === hunk.id;
          return (
            <button
              key={hunk.id}
              type="button"
              onClick={() => setSelectedHunk(hunk.id)}
              aria-pressed={active}
              className={`block w-full overflow-hidden rounded-xl border text-left transition-colors ${
                active ? 'border-accent ring-1 ring-accent' : 'border-line hover:border-accent/60'
              }`}
            >
              <div className="flex items-center justify-between border-b border-line bg-surface-elevated px-3 py-1.5 font-mono text-xs">
                <span className="text-ink">
                  {hunk.file} · <span className="text-muted">{hunk.header}</span>
                </span>
                <span className={active ? 'font-bold text-accent' : 'text-muted'}>
                  {active ? '已标为问题代码块' : '点击标记此块'}
                </span>
              </div>
              <pre className="overflow-x-auto bg-canvas p-3 font-mono text-xs leading-relaxed">
                {hunk.lines.map((line, i) => {
                  const prefix = line.op === 'add' ? '+' : line.op === 'del' ? '-' : ' ';
                  const cls =
                    line.op === 'add'
                      ? 'bg-success-soft/50 text-success'
                      : line.op === 'del'
                        ? 'bg-danger-soft/50 text-danger'
                        : 'text-ink';
                  return (
                    <div key={i} className={`px-1 ${cls}`}>
                      {prefix} {line.text}
                    </div>
                  );
                })}
              </pre>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        disabled={!selectedHunk}
        onClick={handleSubmit}
        className="rounded-lg bg-accent px-4 py-1.5 text-xs font-semibold text-canvas hover:bg-accent-hover disabled:opacity-50"
      >
        提交 PR 审查结论
      </button>

      {chosen && (
        <div
          role="status"
          className={`rounded-xl border p-3.5 text-xs ${
            isCorrect
              ? 'border-success bg-success-soft text-success'
              : 'border-danger bg-danger-soft text-danger'
          }`}
        >
          <div className="font-bold">
            {isCorrect ? '精准抓雷！' : '这块代码无致命问题，请再扫一眼共享状态/归属校验/注入点：'}
          </div>
          <p className="mt-1 text-ink">{chosen.feedback}</p>
        </div>
      )}
    </div>
  );
}
