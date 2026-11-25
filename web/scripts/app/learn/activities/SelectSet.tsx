import { useState } from 'react';
import type { SelectActivity } from '../../../course/schema';
import { InlineText } from '../InlineText';
import type { ActivityProps } from './types';

function parse(response: string | undefined): string[] {
  return response ? response.split(',').filter(Boolean) : [];
}

export function SelectSet({ activity, status, record, announce }: ActivityProps<SelectActivity>) {
  const last = status.attempts.at(-1);
  const [selected, setSelected] = useState<string[]>(() => parse(last?.response));
  const lastSelected = parse(last?.response);
  const missing = activity.options.filter((option) => option.required && !lastSelected.includes(option.id));
  const extra = activity.options.filter((option) => !option.required && lastSelected.includes(option.id));

  const toggle = (id: string) =>
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));

  const submit = () => {
    const required = activity.options.filter((option) => option.required).map((option) => option.id);
    const correct = selected.length === required.length && required.every((id) => selected.includes(id));
    if (correct) announce('选择完整：每一项必选都有明确的风险对应，干扰项也被排除了。', 'success');
    const ordered = activity.options.map((option) => option.id).filter((id) => selected.includes(id));
    record({ outcome: correct ? 'correct' : 'incorrect', response: ordered.join(',') });
  };

  return (
    <>
      <p className="learn-prompt">
        <InlineText text={activity.prompt} />
      </p>
      <fieldset className="learn-options">
        <legend>可多选</legend>
        {activity.options.map((option) => (
          <label className={`learn-option${selected.includes(option.id) ? ' is-selected' : ''}`} key={option.id}>
            <input type="checkbox" checked={selected.includes(option.id)} onChange={() => toggle(option.id)} />
            <span>
              <InlineText text={option.label} />
            </span>
          </label>
        ))}
      </fieldset>
      {last && last.outcome !== 'correct' ? (
        <div className="learn-feedback is-error" role="status">
          <p>还差一点：</p>
          <ul>
            {missing.map((option) => (
              <li key={option.id}>
                漏选「{option.label}」：{option.why}
              </li>
            ))}
            {extra.map((option) => (
              <li key={option.id}>
                多选「{option.label}」：{option.why}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="learn-actions">
        <button className="btn btn--primary" type="button" disabled={!selected.length} onClick={submit}>
          {last ? '再次提交' : '检查选择'}
        </button>
      </div>
    </>
  );
}
