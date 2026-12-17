import type { RecallQuality, SkillProgressRecord } from '../schema/learning';

export const REVIEW_INTERVALS_MS = [
  0,
  24 * 60 * 60 * 1000,
  3 * 24 * 60 * 60 * 1000,
  7 * 24 * 60 * 60 * 1000,
  14 * 24 * 60 * 60 * 1000,
] as const;

export const RETRY_INTERVALS_MS = [10 * 60 * 1000, 60 * 60 * 1000] as const;

function isRecallQuality(value: number): value is RecallQuality {
  return Number.isInteger(value) && value >= 0 && value <= 4;
}

function clampIndex(index: number): number {
  return Math.max(0, Math.min(index, REVIEW_INTERVALS_MS.length - 1));
}

function assertTimestamp(now: number, label: string): void {
  if (!Number.isSafeInteger(now) || now < 0) {
    throw new Error(`${label}无效`);
  }
}

function assertProgress(progress: SkillProgressRecord): void {
  if (!progress.skillId) throw new Error('skillId 不能为空');
  if (!Number.isSafeInteger(progress.intervalIndex)) throw new Error('复习间隔索引无效');
  if (progress.lastReviewedAt !== null) {
    assertTimestamp(progress.lastReviewedAt, '上次复习时间');
  }
}

export function createSkillProgress(skillId: string, now: number): SkillProgressRecord {
  if (!skillId) throw new Error('skillId 不能为空');
  assertTimestamp(now, '创建时间');
  return {
    skillId,
    reviewAttempts: 0,
    lastReviewedAt: null,
    lastActivityAt: null,
    dueAt: now,
    intervalIndex: 0,
    streak: 0,
    lapses: 0,
    lastQuality: null,
    lastConfidence: null,
    transferCount: 0,
    version: 1,
    updatedAt: now,
  };
}

export function isDue(progress: SkillProgressRecord, now: number): boolean {
  return progress.dueAt <= now;
}

export function applyReview(
  previous: SkillProgressRecord,
  quality: RecallQuality,
  now: number,
  confidence?: number,
): SkillProgressRecord {
  if (!isRecallQuality(quality)) throw new Error('回忆质量必须是 0 到 4');
  assertTimestamp(now, '复习时间');
  assertProgress(previous);
  if (previous.lastReviewedAt !== null && now < previous.lastReviewedAt) {
    throw new Error('复习时间不能早于上次复习');
  }
  if (
    confidence !== undefined &&
    (!Number.isInteger(confidence) || confidence < 1 || confidence > 5)
  ) {
    throw new Error('信心必须是 1 到 5');
  }

  const failed = quality < 2;
  const intervalIndex = failed
    ? 0
    : quality === 2
      ? Math.max(1, Math.min(previous.intervalIndex, REVIEW_INTERVALS_MS.length - 1))
      : quality === 3
        ? clampIndex(Math.max(2, previous.intervalIndex + 1))
        : clampIndex(Math.max(2, previous.intervalIndex + 2));

  const retryIndex = quality === 0 ? 0 : 1;
  const delay = failed
    ? (RETRY_INTERVALS_MS[retryIndex] ?? RETRY_INTERVALS_MS[0])
    : (REVIEW_INTERVALS_MS[intervalIndex] ?? REVIEW_INTERVALS_MS[0]);
  const dueAt = now + delay;
  assertTimestamp(dueAt, '下次复习时间');

  return {
    ...previous,
    reviewAttempts: previous.reviewAttempts + 1,
    lastReviewedAt: now,
    dueAt,
    intervalIndex,
    streak: failed ? 0 : previous.streak + 1,
    lapses: failed ? previous.lapses + 1 : previous.lapses,
    lastQuality: quality,
    lastConfidence: confidence ?? previous.lastConfidence,
    version: previous.version + 1,
    updatedAt: now,
  };
}

export function markTransfer(previous: SkillProgressRecord, now: number): SkillProgressRecord {
  assertTimestamp(now, '迁移记录时间');
  return {
    ...previous,
    transferCount: previous.transferCount + 1,
    lastActivityAt: now,
    version: previous.version + 1,
    updatedAt: now,
  };
}

export function dueSkills(skills: SkillProgressRecord[], now: number): SkillProgressRecord[] {
  assertTimestamp(now, '查询时间');
  return skills
    .filter((skill) => isDue(skill, now))
    .sort((a, b) => a.dueAt - b.dueAt || b.lapses - a.lapses || a.skillId.localeCompare(b.skillId));
}
