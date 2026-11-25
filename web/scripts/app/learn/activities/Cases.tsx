import { useState } from 'react';
import type { CasesActivity } from '../../../course/schema';
import { caseResponse, latestCaseAttempts } from '../../../learning/lesson-progress';
import { InlineText } from '../InlineText';
import { Feedback } from './Feedback';
import type { ActivityProps } from './types';

export function Cases({ activity, status, record, announce }: ActivityProps<CasesActivity>) {
  const latest = latestCaseAttempts(status.attempts);
  const [choices, setChoices] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const [caseId, attempt] of latest) {
      const labelId = attempt.response?.split('=')[1];
      if (labelId) initial[caseId] = labelId;
    }
    return initial;
  });

  const check = (caseId: string) => {
    const item = activity.cases.find((entry) => entry.id === caseId);
    const labelId = choices[caseId];
    if (!item || !labelId) return;
    const correct = labelId === item.answer;
    const solvedOthers = activity.cases.every(
      (entry) => entry.id === caseId || latest.get(entry.id)?.outcome === 'correct',
    );
    if (correct && solvedOthers) announce(`全部 ${activity.cases.length} 个案例判断正确。${item.feedback}`, 'success');
    record({ outcome: correct ? 'correct' : 'incorrect', response: caseResponse(caseId, labelId) });
  };

  return (
    <>
      <p className="learn-prompt">
        <InlineText text={activity.prompt} />
      </p>
      <div className="learn-cases">
        {activity.cases.map((item) => {
          const attempt = latest.get(item.id);
          return (
            <section className="learn-case" key={item.id} aria-labelledby={`case-${item.id}`}>
              <h3 id={`case-${item.id}`}>{item.title}</h3>
              {item.lines.map((line, index) => (
                <p key={index}>
                  <InlineText text={line} />
                </p>
              ))}
              <fieldset className="learn-options">
                <legend>属于哪一类？</legend>
                {activity.labels.map((label) => (
                  <label
                    className={`learn-option${choices[item.id] === label.id ? ' is-selected' : ''}`}
                    key={label.id}
                  >
                    <input
                      type="radio"
                      name={`case-${activity.id}-${item.id}`}
                      checked={choices[item.id] === label.id}
                      onChange={() => setChoices((current) => ({ ...current, [item.id]: label.id }))}
                    />
                    <span>{label.label}</span>
                  </label>
                ))}
              </fieldset>
              {attempt ? (
                <Feedback
                  text={attempt.outcome === 'correct' ? item.feedback : `还不对。提示：${item.hint}`}
                  tone={attempt.outcome === 'correct' ? 'success' : 'error'}
                />
              ) : null}
              <div className="learn-actions">
                <button
                  className="btn btn--ghost"
                  type="button"
                  disabled={!choices[item.id] || attempt?.outcome === 'correct'}
                  onClick={() => check(item.id)}
                >
                  {attempt?.outcome === 'correct' ? '已判断正确' : attempt ? '再次判断' : '检查判断'}
                </button>
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
