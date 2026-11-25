import { useState } from 'react';
import { learningStore } from '../../learning/learning-store';
import { formatDate, useLearningState } from './hooks';
import { InlineText } from './InlineText';

type Props = {
  kind: 'lesson' | 'milestone';
  targetId: string;
  task: string;
  checklist: string[];
  title?: string;
};

export function EvidenceForm({ kind, targetId, task, checklist, title = '作品证据' }: Props) {
  const state = useLearningState();
  const saved = state.evidence.find((item) => item.kind === kind && item.targetId === targetId);
  const [note, setNote] = useState(saved?.note ?? '');
  const [checks, setChecks] = useState<number[]>(saved?.checks ?? []);
  const fieldId = `evidence-${kind}-${targetId}`;

  return (
    <section className="learn-evidence" aria-labelledby={`${fieldId}-title`}>
      <h3 id={`${fieldId}-title`}>{title}</h3>
      <p className="learn-prompt">
        <InlineText text={task} />
      </p>
      <fieldset className="learn-checklist">
        <legend>自查清单</legend>
        {checklist.map((item, index) => (
          <label key={index}>
            <input
              type="checkbox"
              checked={checks.includes(index)}
              onChange={() =>
                setChecks((current) =>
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
      <label className="learn-field" htmlFor={fieldId}>
        <span>记录：链接、提交号、做了什么、怎样验证的</span>
        <textarea id={fieldId} rows={4} value={note} onChange={(event) => setNote(event.target.value)} />
      </label>
      <div className="learn-actions">
        <button
          className="btn btn--ghost"
          type="button"
          disabled={!note.trim()}
          onClick={() => learningStore.saveEvidence({ kind, targetId, note: note.trim(), checks })}
        >
          保存证据
        </button>
        {saved ? <span className="tiny muted">已保存于 {formatDate(saved.at)}，只存在本机</span> : null}
      </div>
    </section>
  );
}
