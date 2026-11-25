import type { Tier } from '../../course/schema';
import type { LessonStatus } from '../../learning/lesson-progress';

export const TIER_LABEL: Record<Tier, string> = { core: '核心', elective: '选修', reference: '参考' };

export const STATUS_LABEL: Record<LessonStatus, string> = {
  'not-started': '未开始',
  'in-progress': '进行中',
  complete: '已完成一轮',
  'review-due': '待复习',
};
