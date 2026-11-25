import type { Activity, LessonBody, LessonSummary } from '../course/schema.js';
import type { ActivityAttempt, LearningState } from './learning-store.js';

export const TRACE_DONE = 'done';

export function traceStepResponse(index: number): string {
  return `step:${index}`;
}

export function caseResponse(caseId: string, labelId: string): string {
  return `${caseId}=${labelId}`;
}

export function parseCaseResponse(response: string | undefined): { caseId: string; labelId: string } | null {
  if (!response) return null;
  const [caseId, labelId] = response.split('=');
  return caseId && labelId ? { caseId, labelId } : null;
}

export type ActivityStatus = {
  done: boolean;
  attempts: ActivityAttempt[];
};

export type LessonProgress = {
  statuses: Record<string, ActivityStatus>;
  currentIndex: number;
  complete: boolean;
  started: boolean;
};

export function revealedTraceSteps(attempts: ActivityAttempt[]): number {
  let revealed = 0;
  for (const attempt of attempts) {
    const match = /^step:(\d+)$/.exec(attempt.response ?? '');
    if (match) revealed = Math.max(revealed, Number(match[1]) + 1);
  }
  return revealed;
}

export function latestCaseAttempts(attempts: ActivityAttempt[]): Map<string, ActivityAttempt> {
  const latest = new Map<string, ActivityAttempt>();
  for (const attempt of attempts) {
    const parsed = parseCaseResponse(attempt.response);
    if (parsed) latest.set(parsed.caseId, attempt);
  }
  return latest;
}

function isDone(activity: Activity, attempts: ActivityAttempt[]): boolean {
  switch (activity.kind) {
    case 'predict':
    case 'explain':
      return attempts.length > 0;
    case 'trace':
      return attempts.some((attempt) => attempt.response === TRACE_DONE);
    case 'cases': {
      const latest = latestCaseAttempts(attempts);
      return activity.cases.every((item) => latest.get(item.id)?.outcome === 'correct');
    }
    case 'choice':
    case 'select':
    case 'code':
    case 'recall':
    case 'transfer':
      return attempts.some((attempt) => attempt.outcome === 'correct');
  }
}

export function deriveLessonProgress(lesson: LessonBody, state: LearningState): LessonProgress {
  const lessonAttempts = state.attempts.filter((attempt) => attempt.lessonId === lesson.id);
  const statuses: Record<string, ActivityStatus> = {};
  for (const activity of lesson.activities) {
    const attempts = lessonAttempts.filter((attempt) => attempt.activityId === activity.id);
    statuses[activity.id] = { done: isDone(activity, attempts), attempts };
  }
  const firstOpen = lesson.activities.findIndex((activity) => !statuses[activity.id]?.done);
  const complete = firstOpen === -1;
  return {
    statuses,
    currentIndex: complete ? lesson.activities.length : firstOpen,
    complete,
    started: lessonAttempts.length > 0,
  };
}

export type LessonStatus = 'not-started' | 'in-progress' | 'complete' | 'review-due';

export function lessonStatus(summary: LessonSummary, state: LearningState, now: number): LessonStatus {
  if (state.completions[summary.id] !== undefined) {
    const skill = state.skills[summary.concept];
    return skill && skill.dueAt <= now ? 'review-due' : 'complete';
  }
  return state.attempts.some((attempt) => attempt.lessonId === summary.id) ? 'in-progress' : 'not-started';
}

export function lastActiveLesson(state: LearningState, lessons: LessonSummary[]): LessonSummary | null {
  const byId = new Map(lessons.map((lesson) => [lesson.id, lesson]));
  for (let index = state.attempts.length - 1; index >= 0; index -= 1) {
    const attempt = state.attempts[index]!;
    const lesson = byId.get(attempt.lessonId);
    if (lesson && state.completions[lesson.id] === undefined) return lesson;
  }
  return null;
}

export function recommendNext(
  state: LearningState,
  lessons: LessonSummary[],
  prerequisitesOf: (lesson: LessonSummary) => LessonSummary[],
): LessonSummary | null {
  const untouched = lessons.filter(
    (lesson) =>
      lesson.status === 'ready' &&
      state.completions[lesson.id] === undefined &&
      !state.attempts.some((attempt) => attempt.lessonId === lesson.id),
  );
  const unlocked = untouched.find((lesson) =>
    prerequisitesOf(lesson).every(
      (item) => item.status !== 'ready' || state.completions[item.id] !== undefined,
    ),
  );
  return unlocked ?? untouched[0] ?? null;
}
