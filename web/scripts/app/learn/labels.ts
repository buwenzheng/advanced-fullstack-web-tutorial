import type { LessonStatus } from '../../learning/lesson-progress';
import type { RecallQuality } from '../../learning/review-scheduler';

export const STATUS_LABEL: Record<LessonStatus, string> = {
  'not-started': '未开始',
  'in-progress': '进行中',
  complete: '已完成一轮',
  'review-due': '待复习',
};

export const QUALITY_LABELS: { value: RecallQuality; label: string }[] = [
  { value: 0, label: '没想起' },
  { value: 1, label: '很困难' },
  { value: 2, label: '部分想起' },
  { value: 3, label: '基本完整' },
  { value: 4, label: '完整清晰' },
];
