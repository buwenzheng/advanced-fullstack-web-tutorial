import { afterEach, describe, expect, it } from 'vitest';
import {
  closeLabDb,
  DB_NAME,
  getSyncMeta,
  loadLearningSnapshot,
  saveNoteMarkdown,
} from '../src/storage/db';
import {
  checkAuthSession,
  getSyncState,
  resetSyncStateForTests,
  syncNow,
} from '../src/storage/sync-client';

describe('Local-First SyncClient', () => {
  afterEach(async () => {
    resetSyncStateForTests(null);
    await closeLabDb();
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase(DB_NAME);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    });
  });

  it('stays cleanly idle in pure-local mode without making network requests', async () => {
    resetSyncStateForTests(null);
    let called = 0;
    const mockFetch: typeof fetch = async () => {
      called += 1;
      return new Response('{}', { status: 200 });
    };

    const user = await checkAuthSession({ apiBaseUrl: null, fetchImpl: mockFetch });
    const ok = await syncNow({ apiBaseUrl: null, fetchImpl: mockFetch });

    expect(user).toBeNull();
    expect(ok).toBe(false);
    expect(called).toBe(0);
    expect(getSyncState().mode).toBe('local-only');
  });

  it('queues offline writes in dirty_keys and reconciles push/pull LWW once online', async () => {
    const syncBase = 'https://sync.example.workers.dev';
    resetSyncStateForTests(syncBase);

    await saveNoteMarkdown('lesson', 'cli-shell-filesystem', 'offline draft note', 1000);
    const dirtyBefore = await getSyncMeta<string[]>('dirty_keys');
    expect(dirtyBefore).toContain('note:lesson:cli-shell-filesystem');

    // 1. Offline failure keeps dirty_keys intact and moves state to offline-queued
    const offlineFetch: typeof fetch = async () => {
      throw new TypeError('NetworkError when attempting to fetch resource');
    };
    const failOk = await syncNow({ apiBaseUrl: syncBase, fetchImpl: offlineFetch });
    expect(failOk).toBe(false);
    expect(getSyncState().mode).toBe('offline-queued');
    expect(await getSyncMeta<string[]>('dirty_keys')).toContain('note:lesson:cli-shell-filesystem');

    // 2. Back online: pulls remote ADR, pushes queued dirty note, clears dirty_keys
    const pushedBodies: unknown[] = [];
    const onlineFetch: typeof fetch = async (input, init) => {
      const url =
        typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('/api/sync/pull')) {
        return Response.json(
          {
            entities: [
              {
                entityType: 'adr',
                entityId: 'm1-foundation-network',
                version: 1,
                updatedAt: 2000,
                deleted: false,
                payload: JSON.stringify({
                  milestoneId: 'm1-foundation-network',
                  chosen: 'Cloudflare Worker + D1',
                  tradeoffRejected: 'Self-hosted VM DB',
                  evolutionTrigger: 'Team collaboration > 1 user',
                  checkedItems: [],
                  evidenceSummary: 'synced from cloud',
                  version: 1,
                  updatedAt: 2000,
                }),
              },
            ],
            serverTime: 2500,
          },
          { status: 200 },
        );
      }
      if (url.includes('/api/sync/push')) {
        pushedBodies.push(JSON.parse(String(init?.body ?? '{}')));
        return Response.json({ accepted: 1, conflicts: [], serverTime: 3000 }, { status: 200 });
      }
      return new Response('not found', { status: 404 });
    };

    const recoveredOk = await syncNow({ apiBaseUrl: syncBase, fetchImpl: onlineFetch });
    expect(recoveredOk).toBe(true);
    expect(getSyncState().mode).toBe('ready');
    expect(getSyncState().dirtyCount).toBe(0);
    expect(pushedBodies).toHaveLength(1);
    expect(await getSyncMeta<string[]>('dirty_keys')).toEqual([]);

    const snap = await loadLearningSnapshot();
    expect(snap.adrs[0]?.chosen).toBe('Cloudflare Worker + D1');
  });
});
