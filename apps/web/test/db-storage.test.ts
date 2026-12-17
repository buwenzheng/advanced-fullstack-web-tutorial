import { afterEach, describe, expect, it } from 'vitest';
import {
  appendAttemptSummary,
  appendNoteSnapshot,
  closeLabDb,
  DB_NAME,
  exportArchive,
  importArchive,
  loadLearningSnapshot,
  completeLessonProgress,
  markLessonsPlacedOut,
  saveAdrRecord,
  saveCodeDraft,
  saveLessonProgress,
  saveNoteMarkdown,
  saveSkillProgress,
} from '../src/storage/db';
import { createSkillProgress, markTransfer } from '@fullstack-lab/shared/learning';

describe('IndexedDB storage layer', () => {
  afterEach(async () => {
    await closeLabDb();
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase(DB_NAME);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    });
  });

  it('persists progress, drafts, notes, snapshots, ADRs, and supports JSON export/import', async () => {
    const t0 = 1_700_000_000_000;

    await saveLessonProgress(
      {
        lessonId: 'cli-shell-filesystem',
        startedAt: t0,
        completedAt: t0 + 5000,
        placedOutAt: null,
        completedActivities: ['predict-1', 'sim-1'],
        lastActivityId: 'sim-1',
        confidence: 4,
      },
      t0 + 5000,
    );

    await saveCodeDraft(
      {
        lessonId: 'linked-list-lru',
        activityId: 'code-1',
        lang: 'py',
        code: 'class LRUCache:\n    pass',
      },
      t0 + 6000,
    );

    await saveNoteMarkdown('lesson', 'cli-shell-filesystem', 'chmod 600 私钥', t0 + 7000);
    await appendNoteSnapshot(
      'lesson',
      'cli-shell-filesystem',
      {
        kind: 'simulator',
        title: '沙箱输出',
        markdown: '```bash\nls -la\n```',
      },
      t0 + 8000,
    );

    await saveAdrRecord(
      {
        milestoneId: 'm1-foundation-network',
        chosen: 'CORS 仅放行 GitHub Pages 源',
        tradeoffRejected: '拒绝 * 通配符，防止跨域凭证泄露',
        evolutionTrigger: '独立自定义域名上线时更新白名单',
        checkedItems: ['c1'],
        evidenceSummary: '通过测试',
      },
      t0 + 9000,
    );

    await appendAttemptSummary({
      id: 'att-1',
      lessonId: 'cli-shell-filesystem',
      stage: 'dev-foundations',
      activityId: 'audit-1',
      kind: 'audit',
      outcome: 'correct',
      confidence: null,
      createdAt: t0 + 9500,
    });

    await markLessonsPlacedOut(
      [{ lessonId: 'git-internals-branching', conceptId: 'dev.git-internals' }],
      t0 + 10_000,
    );

    const snap1 = await loadLearningSnapshot();
    expect(snap1.progress).toHaveLength(2);
    expect(snap1.drafts).toHaveLength(1);
    expect(snap1.reviews).toHaveLength(1);
    expect(snap1.notes[0]?.snapshots).toHaveLength(1);
    expect(snap1.adrs).toHaveLength(1);

    const archive = await exportArchive(t0 + 11_000);
    const jsonText = JSON.stringify(archive);

    // Clear DB and restore from JSON backup
    await closeLabDb();
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase(DB_NAME);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    });

    await importArchive(jsonText);
    const restored = await loadLearningSnapshot();
    expect(restored.progress).toHaveLength(2);
    expect(restored.notes[0]?.markdown).toBe('chmod 600 私钥');
    expect(restored.adrs[0]?.chosen).toBe('CORS 仅放行 GitHub Pages 源');
  });

  it('reschedules first review to one day later after completing a lesson that already recorded transfer', async () => {
    const startedAt = Date.now() - 3 * 60 * 60 * 1000;
    await saveLessonProgress({
      lessonId: 'cli-shell-filesystem',
      startedAt,
      completedAt: null,
      placedOutAt: null,
      completedActivities: ['transfer-1'],
      lastActivityId: 'transfer-1',
      confidence: 4,
    });
    await saveSkillProgress(
      markTransfer(createSkillProgress('dev.cli-shell', startedAt), startedAt),
    );

    const before = await loadLearningSnapshot();
    expect(before.reviews[0]?.dueAt).toBe(startedAt);

    const completeAt = Date.now();
    await completeLessonProgress({
      lessonId: 'cli-shell-filesystem',
      conceptId: 'dev.cli-shell',
      allActivityIds: ['transfer-1'],
      existingProgress: before.progress[0],
      existingSkill: before.reviews[0],
    });

    const after = await loadLearningSnapshot();
    expect(after.progress[0]?.completedAt).not.toBeNull();
    expect(after.reviews[0]?.lastReviewedAt).toBeNull();
    expect(after.reviews[0]?.dueAt).toBeGreaterThanOrEqual(
      completeAt + 24 * 60 * 60 * 1000 - 5_000,
    );
  });
});
