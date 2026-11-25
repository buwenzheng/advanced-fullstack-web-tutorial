import { describe, expect, it } from 'vitest';
import { DOMAINS, LESSONS, prerequisiteLessons } from '../course/blueprint.js';
import eventLoopLesson from '../course/lessons/fullstack-ops/event-loop-node.js';
import logsLesson from '../course/lessons/fullstack-ops/logs-metrics-errors.js';
import aiDiffLesson from '../course/lessons/ai-coding/ai-diff-review.js';
import { blankLearningState, type LearningState } from '../learning/learning-store.js';
import {
  deriveLessonProgress,
  lastActiveLesson,
  lessonStatus,
  recommendNext,
} from '../learning/lesson-progress.js';
import { buildReport, errorPatterns, ratioText } from '../learning/report.js';
import {
  buildReviewQueue,
  interleave,
  nextDueSummary,
  pickQuestion,
} from '../learning/review-queue.js';

const NOW = 1_700_000_000_000;
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

function makeSkill(skillId: string, dueAt: number, lastQuality: 0 | 1 | 2 | 3 | 4 = 3) {
  return {
    skillId,
    reviewAttempts: 1,
    lastReviewedAt: dueAt - DAY,
    lastActivityAt: dueAt - DAY,
    dueAt,
    intervalIndex: 1,
    streak: 1,
    lapses: lastQuality < 2 ? 1 : 0,
    lastQuality,
    lastConfidence: 3,
    transferCount: 1,
  };
}

describe('lesson progress', () => {
  it('derives current step and completion across predict, simulator, incident, code, recall, transfer', () => {
    const state = blankLearningState(NOW);
    expect(deriveLessonProgress(eventLoopLesson, state).currentIndex).toBe(0);
    expect(deriveLessonProgress(eventLoopLesson, state).started).toBe(false);

    const withPartial: LearningState = {
      ...state,
      attempts: [
        {
          id: '1',
          lessonId: 'event-loop-node',
          skillId: 'ops.event-loop-node',
          activityId: 'predict',
          kind: 'predict',
          outcome: 'incorrect',
          confidence: 5,
          at: NOW,
          transfer: false,
        },
        {
          id: '2',
          lessonId: 'event-loop-node',
          skillId: 'ops.event-loop-node',
          activityId: 'model',
          kind: 'explain',
          outcome: 'correct',
          confidence: null,
          at: NOW + 1,
          transfer: false,
        },
        {
          id: '3',
          lessonId: 'event-loop-node',
          skillId: 'ops.event-loop-node',
          activityId: 'sim',
          kind: 'simulator',
          outcome: 'correct',
          confidence: null,
          response: 'explored',
          at: NOW + 2,
          transfer: false,
        },
      ],
    };
    const partial = deriveLessonProgress(eventLoopLesson, withPartial);
    expect(partial.started).toBe(true);
    expect(partial.complete).toBe(false);
    expect(partial.currentIndex).toBe(3);
  });

  it('computes lessonStatus, lastActiveLesson, and recommendNext respecting prerequisites', () => {
    const state = blankLearningState(NOW);
    const first = LESSONS[0]!;
    expect(lessonStatus(first, state, NOW)).toBe('not-started');
    expect(lastActiveLesson(state, LESSONS)).toBeNull();
    expect(recommendNext(state, LESSONS, prerequisiteLessons)?.id).toBe('what-is-backend');

    state.attempts.push({
      id: 'a1',
      lessonId: 'http-anatomy',
      skillId: 'basics.http-anatomy',
      activityId: 'predict',
      kind: 'predict',
      outcome: 'correct',
      confidence: 3,
      at: NOW,
      transfer: false,
    });
    expect(lessonStatus(LESSONS[1]!, state, NOW)).toBe('in-progress');
    expect(lastActiveLesson(state, LESSONS)?.id).toBe('http-anatomy');

    state.completions['http-anatomy'] = NOW;
    state.skills['basics.http-anatomy'] = makeSkill('basics.http-anatomy', NOW + DAY);
    expect(lessonStatus(LESSONS[1]!, state, NOW)).toBe('complete');

    state.skills['basics.http-anatomy'] = makeSkill('basics.http-anatomy', NOW - 1000);
    expect(lessonStatus(LESSONS[1]!, state, NOW)).toBe('review-due');
  });
});

describe('review queue & report', () => {
  it('prioritizes lapsed cards and interleaves domains', () => {
    const state = blankLearningState(NOW);
    state.completions = {
      'event-loop-node': NOW - 2 * DAY,
      'http-anatomy': NOW - 2 * DAY,
      'llm-rag-eval-safety': NOW - 2 * DAY,
    };
    state.skills = {
      'ops.event-loop-node': makeSkill('ops.event-loop-node', NOW - 5000, 3),
      'basics.http-anatomy': makeSkill('basics.http-anatomy', NOW - 2 * DAY, 3),
      'llm.rag-eval-safety': makeSkill('llm.rag-eval-safety', NOW - 1000, 1),
    };
    const queue = buildReviewQueue(state, LESSONS, NOW);
    expect(queue).toHaveLength(3);
    expect(queue[0]?.lapsed).toBe(true);
    expect(queue[0]?.lesson.domain).toBe('llm-engineering');
    expect(queue[1]?.lesson.domain).toBe('backend-basics');
    expect(queue[2]?.lesson.domain).toBe('fullstack-ops');
    expect(pickQuestion(eventLoopLesson, state.skills['ops.event-loop-node']!).id).toBe('q1');
    expect(interleave(queue)).toHaveLength(3);

    state.skills['ops.event-loop-node'] = makeSkill('ops.event-loop-node', NOW + 5 * DAY);
    state.skills['basics.http-anatomy'] = makeSkill('basics.http-anatomy', NOW + 2 * DAY);
    state.skills['llm.rag-eval-safety'] = makeSkill('llm.rag-eval-safety', NOW + 9 * DAY);
    expect(nextDueSummary(state, LESSONS, NOW)).toBe(NOW + 2 * DAY);
  });

  it('builds separated evidence report, calibration stats, and error patterns', () => {
    const state = blankLearningState(NOW);
    state.completions['event-loop-node'] = NOW;
    state.completions['logs-metrics-errors'] = NOW;
    state.completions['ai-diff-review'] = NOW;
    state.skills['ops.event-loop-node'] = makeSkill('ops.event-loop-node', NOW - 2 * DAY, 1);
    state.attempts.push(
      {
        id: 'p1',
        lessonId: 'event-loop-node',
        skillId: 'ops.event-loop-node',
        activityId: 'predict',
        kind: 'predict',
        outcome: 'incorrect',
        confidence: 5,
        at: NOW,
        transfer: false,
      },
      {
        id: 'p2',
        lessonId: 'ai-diff-review',
        skillId: 'aic.diff-review',
        activityId: 'predict',
        kind: 'predict',
        outcome: 'correct',
        confidence: 1,
        at: NOW,
        transfer: false,
      },
      {
        id: 'i1',
        lessonId: 'logs-metrics-errors',
        skillId: 'ops.logs-metrics-errors',
        activityId: 'incident',
        kind: 'incident',
        outcome: 'incorrect',
        confidence: null,
        response: 'metrics-missing-cpu',
        at: NOW + 1,
        transfer: false,
      },
      {
        id: 'd1',
        lessonId: 'ai-diff-review',
        skillId: 'aic.diff-review',
        activityId: 'diff',
        kind: 'diff',
        outcome: 'incorrect',
        confidence: null,
        response: 'hunk-local-test',
        at: NOW + 2,
        transfer: false,
      },
      {
        id: 'c1',
        lessonId: 'event-loop-node',
        skillId: 'ops.event-loop-node',
        activityId: 'code',
        kind: 'code',
        outcome: 'correct',
        confidence: null,
        response: 'ok',
        at: NOW + 3,
        transfer: false,
      },
    );
    state.reviews.push({
      id: 'rev1',
      skillId: 'ops.event-loop-node',
      quality: 4,
      confidence: 4,
      at: NOW + 25 * HOUR,
      source: 'review',
    });
    state.evidence.push({
      id: 'lesson:event-loop-node',
      kind: 'lesson',
      targetId: 'event-loop-node',
      note: 'verified',
      checks: [0],
      at: NOW + 10,
    });

    const report = buildReport(state, LESSONS, DOMAINS, NOW);
    expect(report.totals.started).toBe(3);
    expect(report.totals.completed).toBe(3);
    expect(report.totals.due).toBe(1);
    expect(report.totals.overdue).toBe(1);
    expect(report.firstTry).toEqual({ success: 1, total: 3 });
    expect(report.delayedRecall).toEqual({ success: 1, total: 1 });
    expect(report.calibration).toEqual({
      predictedTotal: 2,
      highConfidenceWrong: 1,
      lowConfidenceRight: 1,
    });
    expect(ratioText(report.firstTry)).toBe('1/3');
    expect(ratioText({ success: 0, total: 0 })).toBe('暂无数据');

    const patterns = errorPatterns(state, [eventLoopLesson, logsLesson, aiDiffLesson]);
    expect(patterns).toHaveLength(2);
    expect(patterns[0]?.count).toBe(1);
  });
});
