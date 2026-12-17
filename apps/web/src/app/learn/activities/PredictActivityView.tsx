import type { PredictActivity } from '@fullstack-lab/shared';
import { OptionQuestion } from './OptionQuestion';

export function PredictActivityView({
  activity,
  onComplete,
}: {
  activity: PredictActivity;
  onComplete: (outcome: 'correct' | 'wrong', confidence: number | null) => void;
}) {
  return (
    <OptionQuestion
      prompt={activity.prompt}
      {...(activity.code ? { code: activity.code } : {})}
      options={activity.options}
      answer={activity.answer}
      requireConfidence
      onAttempt={(outcome, conf) => onComplete(outcome, conf)}
    />
  );
}
