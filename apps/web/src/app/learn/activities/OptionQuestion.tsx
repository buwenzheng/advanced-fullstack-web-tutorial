import { useState } from 'react';
import type { ActivityOption } from '@fullstack-lab/shared';
import { CodeBlockView } from '@/components/editor/CodeBlockView';

export function OptionQuestion({
  prompt,
  code,
  options,
  answer,
  requireConfidence = false,
  onAttempt,
}: {
  prompt: string;
  code?: string;
  options: ActivityOption[];
  answer: string;
  requireConfidence?: boolean;
  onAttempt?: (outcome: 'correct' | 'wrong', confidence: number | null) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confidence, setConfidence] = useState<number>(3);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const selectedOption = options.find((o) => o.id === submittedId);
  const isCorrect = submittedId === answer;

  const handleSubmit = () => {
    if (!selectedId) return;
    setSubmittedId(selectedId);
    const outcome = selectedId === answer ? 'correct' : 'wrong';
    onAttempt?.(outcome, requireConfidence ? confidence : null);
  };

  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-ink">{prompt}</p>
      {code && <CodeBlockView code={code} />}

      {requireConfidence && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <span>当前把握度（1=瞎猜，5=确定）：</span>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setConfidence(n)}
              aria-pressed={confidence === n}
              className={`h-7 w-7 rounded-lg border font-mono text-xs ${
                confidence === n
                  ? 'border-accent bg-accent font-bold text-canvas'
                  : 'border-line bg-surface-elevated text-ink hover:border-accent'
              }`}
            >
              {n}
            </button>
          ))}
        </div>
      )}

      <div className="space-y-2">
        {options.map((opt) => {
          const picked = selectedId === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSelectedId(opt.id)}
              aria-pressed={picked}
              className={`flex w-full items-start gap-2.5 rounded-xl border p-3 text-left text-sm transition-colors ${
                picked
                  ? 'border-accent bg-accent-soft text-ink'
                  : 'border-line bg-surface-elevated text-ink hover:border-accent/60'
              }`}
            >
              <span className="mt-0.5 font-mono text-xs text-accent">{picked ? '[●]' : '[ ]'}</span>
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        disabled={!selectedId}
        onClick={handleSubmit}
        className="rounded-lg bg-accent px-4 py-1.5 text-xs font-semibold text-canvas hover:bg-accent-hover disabled:opacity-50"
      >
        提交判断
      </button>

      {selectedOption && (
        <div
          role="status"
          className={`rounded-xl border p-3.5 text-xs ${
            isCorrect
              ? 'border-success bg-success-soft text-success'
              : 'border-danger bg-danger-soft text-danger'
          }`}
        >
          <div className="font-bold">
            {isCorrect ? '判断准确！' : '直觉这里拐了弯（猜错不扣分，允许无限重试）：'}
          </div>
          <p className="mt-1 leading-relaxed text-ink">{selectedOption.feedback}</p>
        </div>
      )}
    </div>
  );
}
