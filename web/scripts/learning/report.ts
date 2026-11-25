import type { Domain, LessonBody, LessonSummary } from '../course/schema.js';
import type { ActivityAttempt, LearningState } from './learning-store.js';
import { parseCaseResponse } from './lesson-progress.js';

const DELAY_MS = 20 * 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;
const JUDGED_KINDS = new Set(['choice', 'cases', 'select', 'code', 'transfer']);

export type Ratio = { success: number; total: number };

export type SkillReport = {
  lesson: LessonSummary;
  completedAt: number | null;
  firstTry: Ratio;
  delayedRecall: Ratio;
  lapses: number;
  transfers: number;
  hasEvidence: boolean;
  dueAt: number | null;
};

export type CourseReport = {
  totals: {
    started: number;
    completed: number;
    due: number;
    overdue: number;
    transfers: number;
    evidence: number;
  };
  firstTry: Ratio;
  delayedRecall: Ratio;
  qualityCounts: [number, number, number, number, number];
  skills: SkillReport[];
  domains: { domain: Domain; ready: number; completed: number }[];
};

function firstAttemptKey(attempt: ActivityAttempt): string {
  const parsed = attempt.kind === 'cases' ? parseCaseResponse(attempt.response) : null;
  return `${attempt.lessonId}/${attempt.activityId}/${parsed?.caseId ?? ''}`;
}

function firstTryRatio(attempts: ActivityAttempt[]): Ratio {
  const seen = new Set<string>();
  const ratio: Ratio = { success: 0, total: 0 };
  for (const attempt of attempts) {
    if (!JUDGED_KINDS.has(attempt.kind)) continue;
    const key = firstAttemptKey(attempt);
    if (seen.has(key)) continue;
    seen.add(key);
    ratio.total += 1;
    if (attempt.outcome === 'correct') ratio.success += 1;
  }
  return ratio;
}

function add(a: Ratio, b: Ratio): Ratio {
  return { success: a.success + b.success, total: a.total + b.total };
}

export function buildReport(
  state: LearningState,
  lessons: LessonSummary[],
  domains: Domain[],
  now: number,
): CourseReport {
  const qualityCounts: CourseReport['qualityCounts'] = [0, 0, 0, 0, 0];
  for (const review of state.reviews) qualityCounts[review.quality] += 1;

  const skills: SkillReport[] = [];
  for (const lesson of lessons) {
    const attempts = state.attempts.filter((attempt) => attempt.lessonId === lesson.id);
    const completedAt = state.completions[lesson.id] ?? null;
    if (!attempts.length && completedAt === null) continue;
    const skill = state.skills[lesson.concept];
    const delayed = state.reviews.filter(
      (review) =>
        review.skillId === lesson.concept &&
        review.source === 'review' &&
        completedAt !== null &&
        review.at - completedAt >= DELAY_MS,
    );
    skills.push({
      lesson,
      completedAt,
      firstTry: firstTryRatio(attempts),
      delayedRecall: {
        success: delayed.filter((review) => review.quality >= 3).length,
        total: delayed.length,
      },
      lapses: skill?.lapses ?? 0,
      transfers: skill?.transferCount ?? 0,
      hasEvidence: state.evidence.some((item) => item.kind === 'lesson' && item.targetId === lesson.id),
      dueAt: completedAt !== null && skill ? skill.dueAt : null,
    });
  }

  const completedSkills = skills.filter((item) => item.completedAt !== null);
  return {
    totals: {
      started: skills.length,
      completed: completedSkills.length,
      due: completedSkills.filter((item) => item.dueAt !== null && item.dueAt <= now).length,
      overdue: completedSkills.filter((item) => item.dueAt !== null && now - item.dueAt > DAY).length,
      transfers: skills.reduce((total, item) => total + item.transfers, 0),
      evidence: state.evidence.length,
    },
    firstTry: skills.reduce((total, item) => add(total, item.firstTry), { success: 0, total: 0 }),
    delayedRecall: skills.reduce((total, item) => add(total, item.delayedRecall), { success: 0, total: 0 }),
    qualityCounts,
    skills,
    domains: domains.map((domain) => {
      const inDomain = lessons.filter((lesson) => lesson.domain === domain.id && lesson.status === 'ready');
      return {
        domain,
        ready: inDomain.length,
        completed: inDomain.filter((lesson) => state.completions[lesson.id] !== undefined).length,
      };
    }),
  };
}

export type ErrorPattern = { lessonId: string; activityTitle: string; label: string; count: number };

export function errorPatterns(state: LearningState, bodies: LessonBody[], limit = 6): ErrorPattern[] {
  const counts = new Map<string, ErrorPattern>();
  const bodyById = new Map(bodies.map((body) => [body.id, body]));
  for (const attempt of state.attempts) {
    if (attempt.outcome !== 'incorrect' || !attempt.response) continue;
    const activity = bodyById.get(attempt.lessonId)?.activities.find((item) => item.id === attempt.activityId);
    if (!activity) continue;
    let label: string | undefined;
    if (activity.kind === 'choice' || activity.kind === 'transfer') {
      label = activity.options.find((option) => option.id === attempt.response)?.label;
    } else if (activity.kind === 'cases') {
      const parsed = parseCaseResponse(attempt.response);
      const item = activity.cases.find((entry) => entry.id === parsed?.caseId);
      const chosen = activity.labels.find((entry) => entry.id === parsed?.labelId);
      label = item && chosen ? `${item.title} → ${chosen.label}` : undefined;
    }
    if (!label) continue;
    const key = `${attempt.lessonId}/${attempt.activityId}/${label}`;
    const current = counts.get(key);
    counts.set(key, {
      lessonId: attempt.lessonId,
      activityTitle: activity.title,
      label,
      count: (current?.count ?? 0) + 1,
    });
  }
  return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, limit);
}

export function ratioText(ratio: Ratio): string {
  return ratio.total ? `${ratio.success}/${ratio.total}` : '暂无数据';
}
