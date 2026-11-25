import { useState } from 'react';
import type { IncidentActivity } from '../../../course/schema';
import { InlineText } from '../InlineText';
import { Feedback } from './Feedback';
import type { ActivityProps } from './types';

export function IncidentLab({
  activity,
  status,
  record,
  announce,
}: ActivityProps<IncidentActivity>) {
  const last = status.attempts.at(-1);
  const [selected, setSelected] = useState(last?.response ?? '');
  const lastOption = activity.options.find((option) => option.id === last?.response);

  const submit = () => {
    const option = activity.options.find((item) => item.id === selected);
    if (!option) return;
    const correct = option.id === activity.answer;
    if (correct) announce(option.feedback, 'success');
    record({ outcome: correct ? 'correct' : 'incorrect', response: option.id });
  };

  return (
    <>
      <p className="learn-prompt">
        <InlineText text={activity.prompt} />
      </p>
      <div className="sandbox-panel" aria-label="服务监控与日志">
        <div className="sandbox-panel__head">
          <span className="mono">{activity.service}</span>
          <span className="badge badge--rose">故障排查沙箱</span>
        </div>
        <div className="incident-metrics">
          {activity.metrics.map((metric) => (
            <div className={`incident-metric is-${metric.tone ?? 'ok'}`} key={metric.label}>
              <span>{metric.label}</span>
              <strong>{metric.value}</strong>
            </div>
          ))}
        </div>
        <div className="incident-logs" role="log" aria-label="服务日志">
          {activity.logs.map((entry, index) => (
            <div className={`incident-log is-${entry.level.toLowerCase()}`} key={index}>
              <span className="incident-log__time">{entry.time}</span>
              <span className="incident-log__lvl">{entry.level}</span>
              <span className="incident-log__msg">{entry.message}</span>
            </div>
          ))}
        </div>
      </div>

      <fieldset className="learn-options">
        <legend>结合指标与日志定位根因</legend>
        {activity.options.map((option) => (
          <label
            className={`learn-option${selected === option.id ? ' is-selected' : ''}`}
            key={option.id}
          >
            <input
              type="radio"
              name={`incident-${activity.id}`}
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
      {last && last.outcome !== 'correct' && lastOption ? (
        <Feedback text={lastOption.feedback} tone="error" />
      ) : null}
      <div className="learn-actions">
        <button className="btn btn--primary" type="button" disabled={!selected} onClick={submit}>
          {last ? '重新提交诊断' : '提交根因诊断'}
        </button>
      </div>
    </>
  );
}
