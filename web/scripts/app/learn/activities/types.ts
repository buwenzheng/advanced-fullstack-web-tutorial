import type { ActivityOutcome } from '../../../learning/learning-store';
import type { ActivityStatus } from '../../../learning/lesson-progress';
import type { RecallQuality } from '../../../learning/review-scheduler';

export type RecordInput = {
  outcome: ActivityOutcome;
  response?: string;
  confidence?: number;
  transfer?: boolean;
};

export type Tone = 'success' | 'error' | 'info';

export type ActivityProps<A> = {
  activity: A;
  status: ActivityStatus;
  lessonId: string;
  record: (input: RecordInput) => void;
  announce: (text: string, tone: Tone) => void;
  review: (quality: RecallQuality, confidence: number) => void;
};
