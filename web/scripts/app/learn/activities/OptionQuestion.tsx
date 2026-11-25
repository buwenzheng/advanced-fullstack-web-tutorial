import { useState } from 'react';
import type { PredictActivity, TransferActivity } from '../../../course/schema';
import { CodeView } from '../CodeView';
import { InlineText } from '../InlineText';
import { ConfidenceField } from './ConfidenceField';
import { Feedback } from './Feedback';
import type { ActivityProps } from './types';

type OptionActivity = PredictActivity | TransferActivity;

const LEGEND: Record<OptionActivity['kind'], string> = {
  predict: '先凭现有直觉判断（答错不扣分，用于激活心智模型）',
  transfer: '在新情境中选择你的迁移方案',
};

export function OptionQuestion({
  activity,
  status,
  record,
  announce,
}: ActivityProps<OptionActivity>) {
  const last = status.attempts.at(-1);
  const [selected, setSelected] = useState(last?.response ?? '');
  const [confidence, setConfidence] = useState(last?.confidence ?? 3);
  const lastOption = activity.options.find((option) => option.id === last?.response);
  const name = `option-${activity.id}`;

  const submit = () => {
    const option = activity.options.find((item) => item.id === selected);
    if (!option) return;
    const correct = option.id === activity.answer;
    if (activity.kind === 'predict') {
      const answer = activity.options.find((item) => item.id === activity.answer);
      announce(
        correct
          ? option.feedback
          : `${option.feedback}${answer ? ` 参考方向：${answer.label}` : ''}`,
        correct ? 'success' : 'info',
      );
    } else if (correct) {
      announce(option.feedback, 'success');
    }
    record({
      outcome: correct ? 'correct' : 'incorrect',
      response: option.id,
      confidence: activity.kind === 'predict' ? confidence : undefined,
      transfer: activity.kind === 'transfer',
    });
  };

  return (
    <>
      <p className="learn-prompt">
        <InlineText text={activity.kind === 'transfer' ? activity.scenario : activity.prompt} />
      </p>
      {activity.kind === 'transfer' ? (
        <p className="learn-prompt">
          <InlineText text={activity.prompt} />
        </p>
      ) : null}
      {activity.code ? <CodeView code={activity.code} /> : null}
      <fieldset className="learn-options">
        <legend>{LEGEND[activity.kind]}</legend>
        {activity.options.map((option) => (
          <label
            className={`learn-option${selected === option.id ? ' is-selected' : ''}`}
            key={option.id}
          >
            <input
              type="radio"
              name={name}
              value={option.id}
              checked={selected === option.id}
              onChange={() => setSelected(option.id)}
            />
            <span>
              <InlineText text={option.label} />
            </span>
          </label>
        ))}
      </fieldset>
      {activity.kind === 'predict' ? (
        <ConfidenceField
          name={`predict-confidence-${activity.id}`}
          value={confidence}
          onChange={setConfidence}
          legend="预测信心校准（1 猜的，5 非常确定）"
        />
      ) : null}
      {activity.kind !== 'predict' && last && last.outcome !== 'correct' && lastOption ? (
        <Feedback text={lastOption.feedback} tone="error" />
      ) : null}
      <div className="learn-actions">
        <button className="btn btn--primary" type="button" disabled={!selected} onClick={submit}>
          {activity.kind === 'predict' ? '提交预测' : last ? '再次提交' : '检查答案'}
        </button>
      </div>
    </>
  );
}
