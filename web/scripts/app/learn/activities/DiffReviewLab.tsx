import { useState } from 'react';
import type { DiffActivity } from '../../../course/schema';
import { InlineText } from '../InlineText';
import { Feedback } from './Feedback';
import type { ActivityProps } from './types';

export function DiffReviewLab({ activity, status, record, announce }: ActivityProps<DiffActivity>) {
  const last = status.attempts.at(-1);
  const [selected, setSelected] = useState(last?.response ?? '');
  const lastHunk = activity.hunks.find((hunk) => hunk.id === last?.response);

  const submit = () => {
    const hunk = activity.hunks.find((item) => item.id === selected);
    if (!hunk) return;
    const correct = hunk.id === activity.buggyHunk;
    if (correct) announce(hunk.feedback, 'success');
    record({ outcome: correct ? 'correct' : 'incorrect', response: hunk.id });
  };

  return (
    <>
      <p className="learn-prompt">
        <InlineText text={activity.prompt} />
      </p>
      <div className="sandbox-panel">
        <div className="sandbox-panel__head">
          <strong>PR: {activity.prTitle}</strong>
          <span className="badge badge--amber">Diff 审查</span>
        </div>
        <fieldset className="diff-list">
          <legend className="sr-only">选择存在缺陷的代码变更块</legend>
          {activity.hunks.map((hunk) => (
            <label
              className={`diff-hunk${selected === hunk.id ? ' is-selected' : ''}`}
              key={hunk.id}
            >
              <div className="diff-hunk__head">
                <input
                  type="radio"
                  name={`diff-${activity.id}`}
                  value={hunk.id}
                  checked={selected === hunk.id}
                  onChange={() => setSelected(hunk.id)}
                />
                <span className="mono">{hunk.file}</span>
                <span className="diff-hunk__range">{hunk.header}</span>
              </div>
              <pre className="diff-hunk__code">
                {hunk.lines.map((line, index) => (
                  <span className={`diff-line is-${line.op}`} key={index}>
                    <i>{line.op === 'add' ? '+' : line.op === 'del' ? '-' : ' '}</i>
                    {line.text}
                  </span>
                ))}
              </pre>
            </label>
          ))}
        </fieldset>
      </div>
      {last && last.outcome !== 'correct' && lastHunk ? (
        <Feedback text={lastHunk.feedback} tone="error" />
      ) : null}
      <div className="learn-actions">
        <button className="btn btn--primary" type="button" disabled={!selected} onClick={submit}>
          {last ? '重新检查选中块' : '指出有缺陷的变更块'}
        </button>
      </div>
    </>
  );
}
