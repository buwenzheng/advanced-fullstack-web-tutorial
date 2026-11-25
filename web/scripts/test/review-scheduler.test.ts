import { describe, expect, it } from 'vitest';
import {
  REVIEW_INTERVALS_MS,
  applyReview,
  createSkillProgress,
  dueSkills,
  isDue,
  markTransfer,
} from '../learning/review-scheduler.js';

const NOW = 1_700_000_000_000;

describe('review scheduler', () => {
  it('creates an immediately due skill with no false mastery', () => {
    const skill = createSkillProgress('algo.sliding-window', NOW);
    expect(skill).toMatchObject({
      skillId: 'algo.sliding-window',
      reviewAttempts: 0,
      dueAt: NOW,
      streak: 0,
    });
    expect(isDue(skill, NOW)).toBe(true);
  });

  it('moves successful recall through explainable intervals', () => {
    const first = createSkillProgress('web.request', NOW);
    const recalled = applyReview(first, 4, NOW, 4);
    expect(recalled.dueAt).toBe(NOW + REVIEW_INTERVALS_MS[2]);
    expect(recalled.intervalIndex).toBe(2);
    expect(recalled.streak).toBe(1);
    expect(recalled.lastConfidence).toBe(4);
  });

  it('schedules a failed recall soon and records a lapse', () => {
    const first = createSkillProgress('dsa.hash', NOW);
    const failed = applyReview(first, 0, NOW);
    expect(failed.dueAt).toBe(NOW + 10 * 60 * 1000);
    expect(failed.intervalIndex).toBe(0);
    expect(failed.lapses).toBe(1);
    expect(failed.streak).toBe(0);
  });

  it('keeps a partial recall in the first day interval', () => {
    const first = createSkillProgress('llm.rag-eval', NOW);
    const partial = applyReview(first, 2, NOW);
    expect(partial.dueAt).toBe(NOW + REVIEW_INTERVALS_MS[1]);
    expect(partial.intervalIndex).toBe(1);
  });

  it('orders due skills by due time and stable id', () => {
    const a = { ...createSkillProgress('z-skill', NOW), dueAt: NOW - 10 };
    const b = { ...createSkillProgress('a-skill', NOW), dueAt: NOW - 10 };
    const future = { ...createSkillProgress('future', NOW), dueAt: NOW + 1 };
    expect(dueSkills([future, a, b], NOW).map((skill) => skill.skillId)).toEqual([
      'a-skill',
      'z-skill',
    ]);
  });

  it('tracks transfer evidence without changing review timing', () => {
    const first = createSkillProgress('backend.idempotency', NOW);
    const transferred = markTransfer(first);
    expect(transferred.transferCount).toBe(1);
    expect(transferred.dueAt).toBe(first.dueAt);
  });

  it('treats a partial first recall as a one-day review and caps legacy interval indexes', () => {
    const first = createSkillProgress('algo.window', NOW);
    expect(applyReview(first, 2, NOW).dueAt).toBe(NOW + REVIEW_INTERVALS_MS[1]);

    const highIndex = { ...first, intervalIndex: 99 };
    expect(applyReview(highIndex, 3, NOW).intervalIndex).toBe(REVIEW_INTERVALS_MS.length - 1);
    const lowIndex = { ...first, intervalIndex: -5 };
    expect(applyReview(lowIndex, 3, NOW).intervalIndex).toBe(2);
  });

  it('rejects invalid, negative, unsafe and stale timestamps', () => {
    const first = createSkillProgress('algo.window', NOW);
    expect(() => createSkillProgress('algo.window', -1)).toThrow('创建时间');
    expect(() => applyReview(first, 3, Number.NaN)).toThrow('复习时间');
    expect(() => applyReview(first, 3, Number.MAX_SAFE_INTEGER)).toThrow('下次复习时间');
    const reviewed = applyReview(first, 3, NOW);
    expect(() => applyReview(reviewed, 3, NOW - 1)).toThrow('早于上次复习');
    expect(() => dueSkills([first], -1)).toThrow('查询时间');
  });

  it('rejects non-finite interval indexes instead of propagating NaN', () => {
    const first = { ...createSkillProgress('algo.window', NOW), intervalIndex: Number.NaN };
    expect(() => applyReview(first, 3, NOW)).toThrow('复习间隔索引');
  });

  it('rejects invalid quality and confidence', () => {
    const first = createSkillProgress('invalid', NOW);
    expect(() => applyReview(first, 5 as never, NOW)).toThrow('回忆质量');
    expect(() => applyReview(first, 3, NOW, 6)).toThrow('信心');
  });
});
