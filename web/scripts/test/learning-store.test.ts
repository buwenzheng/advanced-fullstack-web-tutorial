import { beforeEach, describe, expect, it, vi } from 'vitest';

async function loadStore() {
  vi.resetModules();
  return import('../learning/learning-store.js');
}

const NOW = 1_700_000_000_000;

const attempt = {
  lessonId: 'event-loop-node',
  skillId: 'ops.event-loop-node',
  activityId: 'predict',
  kind: 'predict' as const,
  outcome: 'incorrect' as const,
  confidence: 4,
  transfer: false,
  at: NOW,
};

beforeEach(() => {
  localStorage.clear();
});

describe('learning store', () => {
  it('ignores legacy storage keys and starts blank', async () => {
    localStorage.setItem('bff-lab-progress-v1', JSON.stringify({ q: { old: { solved: true } } }));
    localStorage.setItem('ai-programmer-learning-v1', JSON.stringify({ schemaVersion: 3 }));
    const { learningStore, LEARNING_STORAGE_KEY } = await loadStore();
    expect(learningStore.get().skills).toEqual({});
    expect(localStorage.getItem(LEARNING_STORAGE_KEY)).toBeNull();
  });

  it('discards a stored record from an unknown schema version', async () => {
    const { LEARNING_STORAGE_KEY } = await loadStore();
    localStorage.setItem(
      LEARNING_STORAGE_KEY,
      JSON.stringify({ schemaVersion: 99, startedAt: NOW, skills: {}, attempts: [], reviews: [] }),
    );
    const { learningStore, LEARNING_SCHEMA_VERSION } = await loadStore();
    expect(learningStore.get().schemaVersion).toBe(LEARNING_SCHEMA_VERSION);
    expect(learningStore.get().attempts).toEqual([]);
  });

  it('records reviews into the scheduler and persists them', async () => {
    const { learningStore, LEARNING_STORAGE_KEY, parseLearningState } = await loadStore();
    const skill = learningStore.recordReview({
      skillId: 'ops.event-loop-node',
      quality: 4,
      confidence: 5,
      source: 'lesson',
      now: NOW,
    });
    expect(skill.reviewAttempts).toBe(1);
    expect(skill.dueAt).toBeGreaterThan(NOW);
    expect(learningStore.due(NOW)).toEqual([]);
    const stored = parseLearningState(localStorage.getItem(LEARNING_STORAGE_KEY) ?? '');
    expect(stored?.reviews[0]?.source).toBe('lesson');
  });

  it('counts transfer only when the transfer attempt is correct', async () => {
    const { learningStore } = await loadStore();
    learningStore.recordAttempt({
      ...attempt,
      kind: 'transfer',
      activityId: 'transfer',
      transfer: true,
    });
    expect(learningStore.skill('ops.event-loop-node').transferCount).toBe(0);
    learningStore.recordAttempt({
      ...attempt,
      kind: 'transfer',
      activityId: 'transfer',
      transfer: true,
      outcome: 'correct',
      at: NOW + 1,
    });
    expect(learningStore.skill('ops.event-loop-node').transferCount).toBe(1);
  });

  it('is idempotent for identical ids and rejects conflicting duplicates', async () => {
    const { learningStore } = await loadStore();
    learningStore.recordAttempt({ ...attempt, id: 'a1' });
    learningStore.recordAttempt({ ...attempt, id: 'a1' });
    expect(learningStore.get().attempts).toHaveLength(1);
    expect(() => learningStore.recordAttempt({ ...attempt, id: 'a1', outcome: 'correct' })).toThrow(
      '重复',
    );

    learningStore.recordReview({ id: 'r1', skillId: 's', quality: 3, source: 'review', now: NOW });
    learningStore.recordReview({ id: 'r1', skillId: 's', quality: 3, source: 'review', now: NOW });
    expect(learningStore.get().reviews).toHaveLength(1);
    expect(() =>
      learningStore.recordReview({
        id: 'r1',
        skillId: 's',
        quality: 1,
        source: 'review',
        now: NOW,
      }),
    ).toThrow('重复');
  });

  it('rejects invalid input instead of storing it', async () => {
    const { learningStore } = await loadStore();
    expect(() => learningStore.recordAttempt({ ...attempt, confidence: 9 })).toThrow();
    expect(() => learningStore.recordAttempt({ ...attempt, response: 'x'.repeat(4001) })).toThrow();
    expect(() => learningStore.completeLesson('')).toThrow();
    expect(learningStore.get().attempts).toEqual([]);
  });

  it('keeps the first completion time and upserts evidence per target', async () => {
    const { learningStore } = await loadStore();
    learningStore.completeLesson('event-loop-node', NOW);
    learningStore.completeLesson('event-loop-node', NOW + 5);
    expect(learningStore.get().completions['event-loop-node']).toBe(NOW);

    learningStore.saveEvidence({
      kind: 'lesson',
      targetId: 'event-loop-node',
      note: '初稿',
      checks: [0],
      at: NOW,
    });
    learningStore.saveEvidence({
      kind: 'lesson',
      targetId: 'event-loop-node',
      note: '修订',
      checks: [0, 1],
      at: NOW + 1,
    });
    expect(learningStore.get().evidence).toEqual([
      {
        id: 'lesson:event-loop-node',
        kind: 'lesson',
        targetId: 'event-loop-node',
        note: '修订',
        checks: [0, 1],
        at: NOW + 1,
      },
    ]);
    expect(() =>
      learningStore.saveEvidence({ kind: 'milestone', targetId: 'm', note: '   ', checks: [] }),
    ).toThrow();
  });

  it('resets one lesson without touching others', async () => {
    const { learningStore } = await loadStore();
    learningStore.recordAttempt(attempt);
    learningStore.recordAttempt({
      ...attempt,
      lessonId: 'llm-rag-eval-safety',
      skillId: 'llm.rag-eval-safety',
      at: NOW + 1,
    });
    learningStore.recordReview({
      skillId: 'ops.event-loop-node',
      quality: 3,
      source: 'lesson',
      now: NOW,
    });
    learningStore.completeLesson('event-loop-node', NOW);
    learningStore.saveEvidence({
      kind: 'lesson',
      targetId: 'event-loop-node',
      note: 'n',
      checks: [],
      at: NOW,
    });
    learningStore.saveEvidence({
      kind: 'milestone',
      targetId: 'm-fullstack',
      note: 'n',
      checks: [],
      at: NOW,
    });

    learningStore.resetLesson('event-loop-node', 'ops.event-loop-node');
    const state = learningStore.get();
    expect(state.attempts.map((item) => item.lessonId)).toEqual(['llm-rag-eval-safety']);
    expect(state.reviews).toEqual([]);
    expect(state.completions).toEqual({});
    expect(state.skills['ops.event-loop-node']).toBeUndefined();
    expect(state.evidence.map((item) => item.id)).toEqual(['milestone:m-fullstack']);

    // Same-millisecond re-recording after partial reset must not collide on generated IDs
    const a = learningStore.recordAttempt({
      ...attempt,
      lessonId: 'llm-rag-eval-safety',
      skillId: 'llm.rag-eval-safety',
      at: NOW + 1,
    });
    expect(a.id).not.toBe(state.attempts[0]?.id);
  });

  it('round-trips export/import and syncs storage updates', async () => {
    const { learningStore, LEARNING_STORAGE_KEY } = await loadStore();
    learningStore.recordAttempt(attempt);
    const exported = learningStore.export();
    learningStore.reset(NOW);
    expect(learningStore.get().attempts).toEqual([]);
    expect(learningStore.import(exported)).toBe(true);
    expect(learningStore.get().attempts).toHaveLength(1);

    expect(learningStore.import('not json')).toBe(false);
    const tampered = JSON.parse(exported) as { attempts: { id: string }[] };
    tampered.attempts.push({ ...tampered.attempts[0]! });
    expect(learningStore.import(JSON.stringify(tampered))).toBe(false);

    localStorage.setItem(LEARNING_STORAGE_KEY, exported);
    window.dispatchEvent(
      new StorageEvent('storage', { key: LEARNING_STORAGE_KEY, newValue: exported }),
    );
    learningStore.sync();
    expect(learningStore.get().attempts).toHaveLength(1);
  });

  it('keeps working in memory when storage is unavailable', async () => {
    const { learningStore } = await loadStore();
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    learningStore.recordAttempt(attempt);
    expect(learningStore.persistenceFailed()).toBe(true);
    expect(learningStore.get().attempts).toHaveLength(1);
    spy.mockRestore();
    learningStore.completeLesson('event-loop-node', NOW);
    expect(learningStore.persistenceFailed()).toBe(false);
  });

  it('notifies subscribers and bumps the version on every commit', async () => {
    const { learningStore } = await loadStore();
    const listener = vi.fn();
    const unsubscribe = learningStore.subscribe(listener);
    const before = learningStore.getVersion();
    learningStore.recordAttempt(attempt);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(learningStore.getVersion()).toBe(before + 1);
    unsubscribe();
    learningStore.completeLesson('x', NOW);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
