import type { LessonSummary, StageId } from '../schema/course';
import type { LessonProgressRecord, SkillProgressRecord } from '../schema/learning';
import { dueSkills } from './review-scheduler';

export interface ReviewQueueItem {
  lesson: LessonSummary;
  skill: SkillProgressRecord;
  overdueMs: number;
}

/**
 * 构建交错复习队列：
 * 1. 按到期时间筛选到期概念；
 * 2. 将来自不同阶段的卡片轮询交错排列（Interleave 原则），避免同一阶段连续扎堆。
 */
export function buildReviewQueue(
  lessons: LessonSummary[],
  progressMap: ReadonlyMap<string, LessonProgressRecord>,
  skillMap: ReadonlyMap<string, SkillProgressRecord>,
  now: number,
  limit = 20,
): ReviewQueueItem[] {
  const lessonByConcept = new Map(lessons.map((l) => [l.concept, l]));
  const eligibleSkills: SkillProgressRecord[] = [];

  for (const skill of skillMap.values()) {
    const lesson = lessonByConcept.get(skill.skillId);
    if (!lesson) continue;
    const progress = progressMap.get(lesson.id);
    if (!progress || (progress.completedAt === null && progress.placedOutAt === null)) {
      continue;
    }
    eligibleSkills.push(skill);
  }

  const due = dueSkills(eligibleSkills, now);
  const buckets = new Map<StageId, ReviewQueueItem[]>();

  for (const skill of due) {
    const lesson = lessonByConcept.get(skill.skillId);
    if (!lesson) continue;
    const list = buckets.get(lesson.stage) ?? [];
    list.push({
      lesson,
      skill,
      overdueMs: Math.max(0, now - skill.dueAt),
    });
    buckets.set(lesson.stage, list);
  }

  const queue: ReviewQueueItem[] = [];
  const stageKeys = Array.from(buckets.keys());

  while (queue.length < limit) {
    let addedInRound = false;
    for (const stage of stageKeys) {
      if (queue.length >= limit) break;
      const bucket = buckets.get(stage);
      const next = bucket?.shift();
      if (next) {
        queue.push(next);
        addedInRound = true;
      }
    }
    if (!addedInRound) break;
  }

  return queue;
}

export function nextDueTimestamp(
  lessons: LessonSummary[],
  progressMap: ReadonlyMap<string, LessonProgressRecord>,
  skillMap: ReadonlyMap<string, SkillProgressRecord>,
  now: number,
): number | null {
  const lessonByConcept = new Map(lessons.map((l) => [l.concept, l]));
  let earliest: number | null = null;

  for (const skill of skillMap.values()) {
    const lesson = lessonByConcept.get(skill.skillId);
    if (!lesson) continue;
    const progress = progressMap.get(lesson.id);
    if (!progress || (progress.completedAt === null && progress.placedOutAt === null)) continue;
    if (skill.dueAt > now && (earliest === null || skill.dueAt < earliest)) {
      earliest = skill.dueAt;
    }
  }

  return earliest;
}
