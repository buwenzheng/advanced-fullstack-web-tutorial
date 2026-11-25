import type { Activity, LessonBody, LessonSummary } from '../course/schema.js';
import type { ActivityAttempt, LearningState } from './learning-store.js';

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

function isDone(activity: Activity, attempts: ActivityAttempt[]): boolean {
  switch (activity.kind) {
    case 'predict':
    case 'explain':
    case 'simulator':
      return attempts.length > 0;
    case 'incident':
    case 'diff':
    case 'code':
    case 'sql':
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

export function lessonStatus(
  summary: LessonSummary,
  state: LearningState,
  now: number,
): LessonStatus {
  if (state.completions[summary.id] !== undefined) {
    const skill = state.skills[summary.concept];
    return skill && skill.dueAt <= now ? 'review-due' : 'complete';
  }
  return state.attempts.some((attempt) => attempt.lessonId === summary.id)
    ? 'in-progress'
    : 'not-started';
}

export function lastActiveLesson(
  state: LearningState,
  lessons: LessonSummary[],
): LessonSummary | null {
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
      state.completions[lesson.id] === undefined &&
      !state.attempts.some((attempt) => attempt.lessonId === lesson.id),
  );
  const unlocked = untouched.find((lesson) =>
    prerequisitesOf(lesson).every((item) => state.completions[item.id] !== undefined),
  );
  return unlocked ?? untouched[0] ?? null;
}
