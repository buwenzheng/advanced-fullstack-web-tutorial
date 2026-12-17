import { useState } from 'react';
import type { AuditActivity, AuditItem } from '@fullstack-lab/shared';

type Verdict = AuditItem['verdict'];

const VERDICT_LABELS: { id: Verdict; label: string }[] = [
  { id: 'keep', label: '保留' },
  { id: 'simplify', label: '精简' },
  { id: 'reject', label: '驳回' },
];

export function AuditActivityView({
  activity,
  onAttempt,
}: {
  activity: AuditActivity;
  onAttempt: (outcome: 'correct' | 'wrong') => void;
}) {
  const [decisions, setDecisions] = useState<Record<string, Verdict>>({});
  const [submitted, setSubmitted] = useState(false);

  const allPicked = activity.items.every((item) => Boolean(decisions[item.id]));
  const allCorrect =
    submitted && activity.items.every((item) => decisions[item.id] === item.verdict);

  const handleSubmit = () => {
    if (!allPicked) return;
    setSubmitted(true);
    const ok = activity.items.every((item) => decisions[item.id] === item.verdict);
    onAttempt(ok ? 'correct' : 'wrong');
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-line bg-surface-elevated p-4">
        <div className="text-xs font-bold text-warn">AI 提案审校 · {activity.proposalTitle}</div>
        <p className="mt-1 text-sm text-ink">{activity.prompt}</p>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {activity.constraints.map((c) => (
            <span
              key={c}
              className="rounded-md border border-line bg-surface px-2 py-0.5 text-xs text-muted"
            >
              约束：{c}
            </span>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {activity.items.map((item) => {
          const picked = decisions[item.id];
          const itemOk = submitted && picked === item.verdict;
          return (
            <div key={item.id} className="rounded-xl border border-line bg-surface-elevated p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-ink">{item.title}</div>
                  <p className="mt-1 text-xs text-muted">{item.proposal}</p>
                </div>

                <div
                  className="flex shrink-0 gap-1.5"
                  role="group"
                  aria-label={`对 ${item.title} 的裁决`}
                >
                  {VERDICT_LABELS.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setDecisions((prev) => ({ ...prev, [item.id]: v.id }));
                        setSubmitted(false);
                      }}
                      aria-pressed={picked === v.id}
                      className={`rounded-lg border px-2.5 py-1 text-xs transition-colors ${
                        picked === v.id
                          ? 'border-accent bg-accent font-semibold text-canvas'
                          : 'border-line bg-surface text-ink hover:border-accent'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>

              {submitted && (
                <div
                  className={`mt-3 rounded-lg border p-2.5 text-xs ${
                    itemOk
                      ? 'border-success/60 bg-success-soft text-success'
                      : 'border-danger/60 bg-danger-soft text-danger'
                  }`}
                >
                  <span className="font-bold">
                    {itemOk
                      ? '裁决合理！'
                      : `建议裁决为「${VERDICT_LABELS.find((v) => v.id === item.verdict)?.label}」：`}
                  </span>
                  <span className="text-ink"> {item.feedback}</span>
                  {item.recommendedFix && (
                    <div className="mt-1 text-muted">建议替代方案：{item.recommendedFix}</div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <button
        type="button"
        disabled={!allPicked}
        onClick={handleSubmit}
        className="rounded-lg bg-accent px-4 py-1.5 text-xs font-semibold text-canvas hover:bg-accent-hover disabled:opacity-50"
      >
        提交 AI 方案审校结果
      </button>

      {submitted && (
        <div
          role="status"
          className={`rounded-xl border p-3 text-xs font-semibold ${
            allCorrect
              ? 'border-success bg-success-soft text-success'
              : 'border-warn bg-warn-soft text-warn'
          }`}
        >
          {allCorrect
            ? '全部裁决准确！你守住了架构克制与工程安全底线。'
            : '部分条款判断有偏差，请对照每条反馈调整裁决。'}
        </div>
      )}
    </div>
  );
}
