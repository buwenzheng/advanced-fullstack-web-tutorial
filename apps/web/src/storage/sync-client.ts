import { useEffect, useState } from 'react';
import type { AuthUser, SyncEntity } from '@fullstack-lab/shared';
import {
  applyRemoteSyncEntities,
  clearDirtyKeys,
  getSyncMeta,
  readDirtySyncBatch,
  setSyncMeta,
  subscribeStorage,
} from './db';

export type SyncStatusMode =
  'local-only' | 'signed-out' | 'ready' | 'syncing' | 'offline-queued' | 'error';

export interface SyncClientState {
  configured: boolean;
  mode: SyncStatusMode;
  user: AuthUser | null;
  dirtyCount: number;
  lastSyncedAt: number | null;
  lastError: string | null;
}

export interface SyncClientOptions {
  apiBaseUrl?: string | null;
  fetchImpl?: typeof fetch;
}

let currentState: SyncClientState = {
  configured: Boolean(defaultApiBaseUrl()),
  mode: defaultApiBaseUrl() ? 'signed-out' : 'local-only',
  user: null,
  dirtyCount: 0,
  lastSyncedAt: null,
  lastError: null,
};

const listeners = new Set<() => void>();
let inFlightSync: Promise<boolean> | null = null;
let autoWired = false;
let autoTimer: ReturnType<typeof setTimeout> | null = null;

function defaultApiBaseUrl(): string | null {
  const raw = import.meta.env.VITE_SYNC_API_URL?.trim();
  return raw ? raw.replace(/\/+$/, '') : null;
}

function setState(patch: Partial<SyncClientState>): void {
  currentState = { ...currentState, ...patch };
  for (const fn of listeners) fn();
}

export function getSyncState(): SyncClientState {
  return currentState;
}

export function subscribeSyncState(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function resetSyncStateForTests(configuredBaseUrl: string | null): void {
  currentState = {
    configured: Boolean(configuredBaseUrl),
    mode: configuredBaseUrl ? 'signed-out' : 'local-only',
    user: null,
    dirtyCount: 0,
    lastSyncedAt: null,
    lastError: null,
  };
  inFlightSync = null;
  for (const fn of listeners) fn();
}

export async function refreshDirtyCount(): Promise<number> {
  const dirty = await getSyncMeta<string[]>('dirty_keys');
  const count = Array.isArray(dirty) ? dirty.length : 0;
  setState({ dirtyCount: count });
  return count;
}

export function getGitHubLoginUrl(options: SyncClientOptions = {}): string | null {
  const base = options.apiBaseUrl !== undefined ? options.apiBaseUrl : defaultApiBaseUrl();
  if (!base) return null;
  const url = new URL(`${base}/api/auth/login`);
  if (typeof window !== 'undefined') {
    url.searchParams.set('returnTo', window.location.origin + window.location.pathname);
  }
  return url.toString();
}

export async function checkAuthSession(options: SyncClientOptions = {}): Promise<AuthUser | null> {
  const base = options.apiBaseUrl !== undefined ? options.apiBaseUrl : defaultApiBaseUrl();
  if (!base) {
    setState({ configured: false, mode: 'local-only', user: null });
    return null;
  }

  const fetchFn = options.fetchImpl ?? fetch;
  try {
    const res = await fetchFn(`${base}/api/auth/me`, {
      method: 'GET',
      credentials: 'include',
    });
    if (!res.ok) {
      setState({ configured: true, mode: 'signed-out', user: null });
      return null;
    }
    const data = (await res.json()) as { authenticated?: boolean; user?: AuthUser | null };
    if (data.authenticated && data.user) {
      setState({ configured: true, mode: 'ready', user: data.user, lastError: null });
      return data.user;
    }
    setState({ configured: true, mode: 'signed-out', user: null });
    return null;
  } catch {
    await refreshDirtyCount();
    setState({ configured: true, mode: 'offline-queued' });
    return null;
  }
}

export async function logoutSync(options: SyncClientOptions = {}): Promise<void> {
  const base = options.apiBaseUrl !== undefined ? options.apiBaseUrl : defaultApiBaseUrl();
  if (!base) return;
  const fetchFn = options.fetchImpl ?? fetch;
  try {
    await fetchFn(`${base}/api/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    });
  } finally {
    setState({ mode: 'signed-out', user: null, lastError: null });
  }
}

async function runSyncCycle(options: SyncClientOptions = {}): Promise<boolean> {
  const base = options.apiBaseUrl !== undefined ? options.apiBaseUrl : defaultApiBaseUrl();
  if (!base) {
    setState({ configured: false, mode: 'local-only' });
    return false;
  }

  const fetchFn = options.fetchImpl ?? fetch;
  const { SyncPullResponseSchema, SyncPushResponseSchema } =
    await import('@fullstack-lab/shared/schemas');

  setState({ configured: true, mode: 'syncing', lastError: null });

  try {
    const since = (await getSyncMeta<number>('last_pulled_at')) ?? 0;
    const pullRes = await fetchFn(`${base}/api/sync/pull?since=${encodeURIComponent(since)}`, {
      method: 'GET',
      credentials: 'include',
    });

    if (pullRes.status === 401 || pullRes.status === 403) {
      setState({ mode: 'signed-out', user: null });
      return false;
    }
    if (!pullRes.ok) {
      throw new Error(`Sync pull failed (${pullRes.status})`);
    }

    const pullBody = SyncPullResponseSchema.parse(await pullRes.json());
    if (pullBody.entities.length > 0 || pullBody.serverTime > since) {
      await applyRemoteSyncEntities(pullBody.entities, pullBody.serverTime);
    }

    // 分批推送 dirty_keys，最多循环直到队列清空（每次最多 100 条）
    let conflictsToApply: SyncEntity[] = [];
    for (;;) {
      const batch = await readDirtySyncBatch(100);
      if (batch.entities.length === 0) break;

      const pushRes = await fetchFn(`${base}/api/sync/push`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entities: batch.entities }),
      });

      if (pushRes.status === 401 || pushRes.status === 403) {
        setState({ mode: 'signed-out', user: null });
        return false;
      }
      if (!pushRes.ok) {
        throw new Error(`Sync push failed (${pushRes.status})`);
      }

      const pushBody = SyncPushResponseSchema.parse(await pushRes.json());
      await clearDirtyKeys(batch.keys);
      if (pushBody.conflicts.length > 0) {
        conflictsToApply = conflictsToApply.concat(pushBody.conflicts);
      }
      if (conflictsToApply.length > 0) {
        await applyRemoteSyncEntities(conflictsToApply, pushBody.serverTime);
        conflictsToApply = [];
      }
      if (batch.entities.length < 100) break;
    }

    const now = Date.now();
    await setSyncMeta('last_synced_at', now, now);
    await refreshDirtyCount();
    setState({ mode: 'ready', lastSyncedAt: now, lastError: null });
    return true;
  } catch (err) {
    await refreshDirtyCount();
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    setState({
      mode: offline || err instanceof TypeError ? 'offline-queued' : 'error',
      lastError: err instanceof Error ? err.message : String(err),
    });
    return false;
  }
}

export function syncNow(options: SyncClientOptions = {}): Promise<boolean> {
  if (!inFlightSync) {
    inFlightSync = runSyncCycle(options).finally(() => {
      inFlightSync = null;
    });
  }
  return inFlightSync;
}

export function initSyncLifecycle(): () => void {
  if (autoWired) return () => {};
  const base = defaultApiBaseUrl();
  if (!base) return () => {};

  autoWired = true;
  void refreshDirtyCount().then(() =>
    checkAuthSession().then((user) => {
      if (user) return syncNow();
      return false;
    }),
  );

  const scheduleSync = () => {
    void refreshDirtyCount();
    if (!currentState.user) return;
    if (autoTimer) clearTimeout(autoTimer);
    autoTimer = setTimeout(() => {
      if (currentState.user) {
        void syncNow();
      }
    }, 1500);
  };

  const unsubStorage = subscribeStorage(scheduleSync);
  const onOnline = () => {
    if (currentState.user || currentState.mode === 'offline-queued') {
      void checkAuthSession().then((user) => {
        if (user) return syncNow();
        return false;
      });
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('online', onOnline);
  }

  return () => {
    unsubStorage();
    if (autoTimer) clearTimeout(autoTimer);
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', onOnline);
    }
    autoWired = false;
  };
}

export function useSyncStatus(): SyncClientState {
  const [state, setLocalState] = useState<SyncClientState>(() => getSyncState());
  useEffect(() => {
    const unsubSync = subscribeSyncState(() => setLocalState(getSyncState()));
    const unsubLifecycle = initSyncLifecycle();
    return () => {
      unsubSync();
      unsubLifecycle();
    };
  }, []);
  return state;
}
