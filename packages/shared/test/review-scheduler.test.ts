import { describe, expect, it } from 'vitest';
import {
  applyReview,
  createSkillProgress,
  dueSkills,
  markTransfer,
  RETRY_INTERVALS_MS,
  REVIEW_INTERVALS_MS,
} from '../src/learning/review-scheduler';
import { buildReviewQueue, nextDueTimestamp } from '../src/learning/review-queue';
import type { LessonSummary } from '../src/schema/course';
import type { LessonProgressRecord, SkillProgressRecord } from '../src/schema/learning';

describe('review-scheduler', () => {
  it('applies 10m / 1h retries for failed recall and 1/3/7/14d intervals for success', () => {
    const t0 = 1_700_000_000_000;
    const p0 = createSkillProgress('dev.cli-shell', t0);
    expect(p0.dueAt).toBe(t0);

    const fail0 = applyReview(p0, 0, t0 + 1000, 4);
    expect(fail0.dueAt).toBe(t0 + 1000 + RETRY_INTERVALS_MS[0]);
    expect(fail0.lapses).toBe(1);
    expect(fail0.streak).toBe(0);

    const fail1 = applyReview(fail0, 1, t0 + 2000, 2);
    expect(fail1.dueAt).toBe(t0 + 2000 + RETRY_INTERVALS_MS[1]);
    expect(fail1.lapses).toBe(2);

    const pass3 = applyReview(fail1, 3, t0 + 3000, 4);
    expect(pass3.dueAt).toBe(t0 + 3000 + REVIEW_INTERVALS_MS[2]);
    expect(pass3.streak).toBe(1);

    const pass4 = applyReview(pass3, 4, t0 + 4000, 5);
    expect(pass4.dueAt).toBe(t0 + 4000 + REVIEW_INTERVALS_MS[4]);
    expect(pass4.streak).toBe(2);
  });

  it('tracks transfer count and sorts due skills deterministically', () => {
    const t0 = 1_700_000_000_000;
    const s1 = markTransfer(createSkillProgress('a.one', t0), t0 + 500);
    const s2 = createSkillProgress('b.two', t0 - 1000);
    expect(s1.transferCount).toBe(1);
    const due = dueSkills([s1, s2], t0);
    expect(due.map((s) => s.skillId)).toEqual(['b.two', 'a.one']);
  });
});

describe('review-queue interleaving', () => {
  const lessons: LessonSummary[] = [
    {
      id: 'l1',
      order: 1,
      stage: 'dev-foundations',
      concept: 'dev.l1',
      title: 'L1',
      lede: 'L1',
      minutes: 10,
      focus: '工程基石',
      tracks: ['fullstack-core'],
    },
    {
      id: 'l2',
      order: 2,
      stage: 'dev-foundations',
      concept: 'dev.l2',
      title: 'L2',
      lede: 'L2',
      minutes: 10,
      focus: '工程基石',
      tracks: ['fullstack-core'],
    },
    {
      id: 'l3',
      order: 8,
      stage: 'network-http',
      concept: 'net.l3',
      title: 'L3',
      lede: 'L3',
      minutes: 10,
      focus: '网络通信',
      tracks: ['fullstack-core'],
    },
  ];

  it('interleaves due items across different stages', () => {
    const now = 10_000;
    const progressMap = new Map<string, LessonProgressRecord>(
      lessons.map((l) => [
        l.id,
        {
          lessonId: l.id,
          startedAt: 100,
          completedAt: 200,
          placedOutAt: null,
          completedActivities: [],
          lastActivityId: null,
          confidence: 4,
          version: 1,
          updatedAt: 200,
        },
      ]),
    );
    const skillMap = new Map<string, SkillProgressRecord>([
      ['dev.l1', createSkillProgress('dev.l1', 1000)],
      ['dev.l2', createSkillProgress('dev.l2', 2000)],
      ['net.l3', createSkillProgress('net.l3', 3000)],
    ]);

    const queue = buildReviewQueue(lessons, progressMap, skillMap, now, 10);
    expect(queue.map((q) => q.lesson.id)).toEqual(['l1', 'l3', 'l2']);
    expect(nextDueTimestamp(lessons, progressMap, skillMap, now)).toBeNull();
  });
});
