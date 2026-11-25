import { useState } from 'react';
import type { RecallActivity } from '../../../course/schema';
import type { RecallQuality } from '../../../learning/review-scheduler';
import { readDraft, writeDraft } from '../drafts';
import { InlineText } from '../InlineText';
import { Feedback } from './Feedback';
import type { ActivityProps } from './types';

export const QUALITY_LABELS: { value: RecallQuality; label: string }[] = [
  { value: 0, label: '没想起' },
  { value: 1, label: '很困难' },
  { value: 2, label: '部分想起' },
  { value: 3, label: '基本完整' },
  { value: 4, label: '完整清晰' },
];

export function ConfidenceField({
  name,
  value,
  onChange,
}: {
  name: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <fieldset className="learn-scale">
      <legend>你对这次回忆有多大把握？（1 最低，5 最高）</legend>
      <div className="learn-scale__options">
        {[1, 2, 3, 4, 5].map((item) => (
          <label key={item}>
            <input type="radio" name={name} checked={value === item} onChange={() => onChange(item)} />
            <span>{item}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Recall({ activity, status, lessonId, record, review, announce }: ActivityProps<RecallActivity>) {
  const draftKey = `${lessonId}:${activity.id}`;
  const [text, setText] = useState(() => readDraft(draftKey) ?? '');
  const [revealed, setRevealed] = useState(false);
  const [checked, setChecked] = useState<number[]>([]);
  const [quality, setQuality] = useState<RecallQuality | null>(null);
  const [confidence, setConfidence] = useState(3);
  const last = status.attempts.at(-1);

  const submit = () => {
    if (quality === null) return;
    record({ outcome: quality >= 2 ? 'correct' : 'partial', response: text.trim().slice(0, 4000), confidence });
    review(quality, confidence);
    if (quality >= 2) {
      announce('回忆已记录，并按这次质量安排了下一次复习。接下来换一个情境再用一次。', 'success');
    } else {
      setRevealed(false);
      setChecked([]);
      setQuality(null);
    }
  };

  return (
    <>
      <p className="learn-prompt">
        <InlineText text={activity.prompt} />
      </p>
      <p className="tiny muted">先关掉其他窗口，凭记忆写。写完再对照要点，答案不会提前显示。</p>
      {last && last.outcome !== 'correct' ? (
        <Feedback text="上次回忆质量偏低，已安排较短的复习间隔。请再写一次，补上缺失的要点。" tone="error" />
      ) : null}
      <label className="learn-field">
        <span>你的回忆</span>
        <textarea
          value={text}
          rows={5}
          readOnly={revealed}
          onChange={(event) => {
            setText(event.target.value);
            writeDraft(draftKey, event.target.value);
          }}
        />
      </label>
      {!revealed ? (
        <div className="learn-actions">
          <button className="btn btn--primary" type="button" disabled={!text.trim()} onClick={() => setRevealed(true)}>
            写完了，对照要点
          </button>
        </div>
      ) : (
        <>
          <fieldset className="learn-checklist">
            <legend>逐条对照：你写出了哪些？</legend>
            {activity.checklist.map((item, index) => (
              <label key={index}>
                <input
                  type="checkbox"
                  checked={checked.includes(index)}
                  onChange={() =>
                    setChecked((current) =>
                      current.includes(index) ? current.filter((value) => value !== index) : [...current, index],
                    )
                  }
                />
                <span>
                  <InlineText text={item} />
                </span>
              </label>
            ))}
          </fieldset>
          <fieldset className="learn-scale">
            <legend>
              按对照结果评价这次回忆（覆盖 {checked.length}/{activity.checklist.length} 条要点）
            </legend>
            <div className="learn-scale__options">
              {QUALITY_LABELS.map((item) => (
                <label key={item.value} className="learn-scale__wide">
                  <input
                    type="radio"
                    name={`quality-${activity.id}`}
                    checked={quality === item.value}
                    onChange={() => setQuality(item.value)}
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <ConfidenceField name={`confidence-${activity.id}`} value={confidence} onChange={setConfidence} />
          <div className="learn-actions">
            <button className="btn btn--primary" type="button" disabled={quality === null} onClick={submit}>
              记录回忆
            </button>
            <button className="btn btn--ghost" type="button" onClick={() => setRevealed(false)}>
              继续修改
            </button>
          </div>
        </>
      )}
    </>
  );
}
