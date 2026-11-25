import type { LessonBody, LessonSummary, ReviewQuestion } from '../course/schema.js';
import type { LearningState } from './learning-store.js';
import type { RecallQuality, SkillProgress } from './review-scheduler.js';

const DAY = 24 * 60 * 60 * 1000;

export type ReviewCard = {
  lesson: LessonSummary;
  skill: SkillProgress;
  overdue: boolean;
  lapsed: boolean;
};

export function buildReviewQueue(
  state: LearningState,
  lessons: LessonSummary[],
  now: number,
  limit = 8,
): ReviewCard[] {
  const byConcept = new Map(lessons.map((lesson) => [lesson.concept, lesson]));
  const candidates: ReviewCard[] = [];
  for (const skill of Object.values(state.skills)) {
    const lesson = byConcept.get(skill.skillId);
    if (!lesson || state.completions[lesson.id] === undefined || skill.dueAt > now) continue;
    candidates.push({
      lesson,
      skill,
      overdue: now - skill.dueAt > DAY,
      lapsed: skill.lastQuality !== null && skill.lastQuality < 2,
    });
  }
  candidates.sort(
    (a, b) =>
      Number(b.lapsed) - Number(a.lapsed) ||
      a.skill.dueAt - b.skill.dueAt ||
      a.lesson.id.localeCompare(b.lesson.id),
  );
  return interleave(candidates.slice(0, limit));
}

export function interleave(cards: ReviewCard[]): ReviewCard[] {
  const pending = [...cards];
  const ordered: ReviewCard[] = [];
  while (pending.length) {
    const previous = ordered.at(-1)?.lesson.domain;
    const index = pending.findIndex((card) => card.lesson.domain !== previous);
    ordered.push(...pending.splice(index === -1 ? 0 : index, 1));
  }
  return ordered;
}

export function pickQuestion(body: LessonBody, skill: SkillProgress): ReviewQuestion {
  const questions = body.review.questions;
  return questions[skill.reviewAttempts % questions.length]!;
}

export const REVIEW_RATINGS: Record<
  'correct' | 'incorrect',
  { quality: RecallQuality; label: string }[]
> = {
  correct: [
    { quality: 2, label: '想了很久才确定' },
    { quality: 3, label: '基本能说清理由' },
    { quality: 4, label: '轻松且能举出反例' },
  ],
  incorrect: [
    { quality: 1, label: '看了反馈才明白' },
    { quality: 0, label: '完全没想起来' },
  ],
};

export function nextDueSummary(
  state: LearningState,
  lessons: LessonSummary[],
  now: number,
): number | null {
  const completedConcepts = new Set(
    lessons
      .filter((lesson) => state.completions[lesson.id] !== undefined)
      .map((lesson) => lesson.concept),
  );
  const upcoming = Object.values(state.skills)
    .filter((skill) => completedConcepts.has(skill.skillId) && skill.dueAt > now)
    .map((skill) => skill.dueAt)
    .sort((a, b) => a - b);
  return upcoming[0] ?? null;
}
