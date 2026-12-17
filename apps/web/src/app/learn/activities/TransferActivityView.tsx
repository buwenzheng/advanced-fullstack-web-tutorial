import type { TransferActivity } from '@fullstack-lab/shared';
import { OptionQuestion } from './OptionQuestion';

export function TransferActivityView({
  activity,
  onAttempt,
}: {
  activity: TransferActivity;
  onAttempt: (outcome: 'correct' | 'wrong') => void;
}) {
  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-line bg-surface-elevated px-3.5 py-2.5 text-xs text-muted">
        <strong className="text-accent">迁移新场景：</strong>
        {activity.scenario}
      </div>
      <OptionQuestion
        prompt={activity.prompt}
        {...(activity.code ? { code: activity.code } : {})}
        options={activity.options}
        answer={activity.answer}
        onAttempt={(outcome) => onAttempt(outcome)}
      />
    </div>
  );
}
