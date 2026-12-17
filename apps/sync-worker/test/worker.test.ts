import { afterEach, describe, expect, it } from 'vitest';
import { createSyncApp } from '../src/index';
import type { SyncBindings } from '../src/env';
import { createMigratedTestD1 } from './d1-shim';

const TEST_ORIGIN = 'https://owner.github.io';
const SECRET = 'super-secret-signing-key-for-tests-32b';

function extractCookies(res: Response): Record<string, string> {
  const headerGetter = res.headers as Headers & { getSetCookie?: () => string[] };
  const lines = headerGetter.getSetCookie
    ? headerGetter.getSetCookie()
    : [res.headers.get('Set-Cookie') ?? ''].filter(Boolean);
  const map: Record<string, string> = {};
  for (const line of lines) {
    const first = line.split(';')[0] ?? '';
    const eq = first.indexOf('=');
    if (eq > 0) {
      map[first.slice(0, eq)] = first.slice(eq + 1);
    }
  }
  return map;
}

describe('sync-worker security, OAuth allowlist, and D1 LWW sync', () => {
  const cleanups: (() => void)[] = [];

  afterEach(() => {
    while (cleanups.length > 0) {
      cleanups.pop()?.();
    }
  });

  function makeEnv(db: D1Database): SyncBindings {
    return {
      DB: db,
      OWNER_GITHUB_ID: '12345',
      GITHUB_CLIENT_ID: 'gh-client-1',
      GITHUB_CLIENT_SECRET: 'gh-secret-1',
      SESSION_SECRET: SECRET,
      ALLOWED_ORIGIN: TEST_ORIGIN,
    };
  }

  it('rejects non-owner GitHub account with 403 and issues signed HttpOnly/Secure/SameSite=None cookie for owner', async () => {
    const { db, close } = await createMigratedTestD1();
    cleanups.push(close);

    let githubUserId = 999999;
    const mockFetch: typeof fetch = async (input) => {
      const url =
        typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('login/oauth/access_token')) {
        return Response.json({ access_token: 'mock-tok' }, { status: 200 });
      }
      if (url.includes('api.github.com/user')) {
        return Response.json(
          { id: githubUserId, login: githubUserId === 12345 ? 'owner' : 'stranger' },
          { status: 200 },
        );
      }
      return new Response('not found', { status: 404 });
    };

    const app = createSyncApp({ fetchImpl: mockFetch, now: () => 1_700_000_000_000 });
    const env = makeEnv(db);

    // 1. Login strips disallowed open-redirect returnTo and issues state cookie
    const loginRes = await app.request(
      'https://sync.example.workers.dev/api/auth/login?returnTo=https://evil.com/phish',
      { method: 'GET' },
      env,
    );
    expect(loginRes.status).toBe(302);
    const loginCookies = extractCookies(loginRes);
    expect(loginCookies['lab_oauth_state']).toBeTruthy();

    const ghRedirect = new URL(loginRes.headers.get('Location')!);
    const state = ghRedirect.searchParams.get('state')!;
    const stateCookieHeader = `lab_oauth_state=${loginCookies['lab_oauth_state']}`;

    // 2. Non-owner account hits 403 and gets NO session cookie
    githubUserId = 999999;
    const denyRes = await app.request(
      `https://sync.example.workers.dev/api/auth/callback?code=c1&state=${state}`,
      { method: 'GET', headers: { Cookie: stateCookieHeader } },
      env,
    );
    expect(denyRes.status).toBe(403);
    expect(extractCookies(denyRes)['lab_session']).toBeUndefined();

    // 3. Owner account succeeds, resets returnTo safely to ALLOWED_ORIGIN, sets secure SameSite=None cookie
    githubUserId = 12345;
    const allowRes = await app.request(
      `https://sync.example.workers.dev/api/auth/callback?code=c2&state=${state}`,
      { method: 'GET', headers: { Cookie: stateCookieHeader } },
      env,
    );
    expect(allowRes.status).toBe(302);
    expect(allowRes.headers.get('Location')).toBe(`${TEST_ORIGIN}/`);
    const setCookies = (
      allowRes.headers as Headers & { getSetCookie?: () => string[] }
    ).getSetCookie?.() ?? [allowRes.headers.get('Set-Cookie') ?? ''];
    const sessionLine = setCookies.find((line) => line.startsWith('lab_session='));
    expect(sessionLine).toContain('HttpOnly');
    expect(sessionLine).toContain('Secure');
    expect(sessionLine).toContain('SameSite=None');
  });

  it('enforces Origin check, strict CORS, auth 401, Zod bounds, LWW push/pull idempotency, and rate limits', async () => {
    const { db, close } = await createMigratedTestD1();
    cleanups.push(close);

    let clock = 1_700_000_000_000;
    const mockFetch: typeof fetch = async (input) => {
      const url =
        typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('access_token')) {
        return Response.json({ access_token: 'ok' }, { status: 200 });
      }
      return Response.json({ id: 12345, login: 'owner' }, { status: 200 });
    };

    const app = createSyncApp({ fetchImpl: mockFetch, now: () => clock, rateLimitMax: 20 });
    const env = makeEnv(db);

    // Mint valid owner session cookie
    const loginRes = await app.request('https://sync.example.workers.dev/api/auth/login', {}, env);
    const state = new URL(loginRes.headers.get('Location')!).searchParams.get('state')!;
    const stateCookie = extractCookies(loginRes)['lab_oauth_state']!;
    const cbRes = await app.request(
      `https://sync.example.workers.dev/api/auth/callback?code=ok&state=${state}`,
      { headers: { Cookie: `lab_oauth_state=${stateCookie}` } },
      env,
    );
    const sessionVal = extractCookies(cbRes)['lab_session']!;
    const authCookie = `lab_session=${sessionVal}`;

    // Disallowed Origin or missing Origin on POST must fail with 403
    const badOriginPush = await app.request(
      'https://sync.example.workers.dev/api/sync/push',
      {
        method: 'POST',
        headers: {
          Origin: 'https://attacker.evil',
          Cookie: authCookie,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ entities: [] }),
      },
      env,
    );
    expect(badOriginPush.status).toBe(403);

    const noOriginPush = await app.request(
      'https://sync.example.workers.dev/api/sync/push',
      {
        method: 'POST',
        headers: { Cookie: authCookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({ entities: [] }),
      },
      env,
    );
    expect(noOriginPush.status).toBe(403);

    // Missing session returns 401
    const unauthPull = await app.request(
      'https://sync.example.workers.dev/api/sync/pull?since=0',
      { headers: { Origin: TEST_ORIGIN } },
      env,
    );
    expect(unauthPull.status).toBe(401);

    // Oversized payload > 64KB rejected with 400
    const oversizePush = await app.request(
      'https://sync.example.workers.dev/api/sync/push',
      {
        method: 'POST',
        headers: { Origin: TEST_ORIGIN, Cookie: authCookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entities: [
            {
              entityType: 'note',
              entityId: 'lesson:cli-shell-filesystem',
              version: 1,
              updatedAt: 1000,
              deleted: false,
              payload: 'x'.repeat(70_000),
            },
          ],
        }),
      },
      env,
    );
    expect(oversizePush.status).toBe(400);

    // Valid push inserts into D1 SQLite and echoes CORS headers
    const entityV2 = {
      entityType: 'note',
      entityId: 'lesson:cli-shell-filesystem',
      version: 2,
      updatedAt: 2000,
      deleted: false,
      payload: JSON.stringify({ id: 'lesson:cli-shell-filesystem', markdown: 'updated' }),
    };
    const pushRes1 = await app.request(
      'https://sync.example.workers.dev/api/sync/push',
      {
        method: 'POST',
        headers: { Origin: TEST_ORIGIN, Cookie: authCookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({ entities: [entityV2] }),
      },
      env,
    );
    expect(pushRes1.status).toBe(200);
    expect(pushRes1.headers.get('Access-Control-Allow-Origin')).toBe(TEST_ORIGIN);
    expect(await pushRes1.json()).toMatchObject({ accepted: 1, conflicts: [] });

    // Re-pushing identical version is idempotent (accepted: 1, conflicts: [])
    const pushIdempotent = await app.request(
      'https://sync.example.workers.dev/api/sync/push',
      {
        method: 'POST',
        headers: { Origin: TEST_ORIGIN, Cookie: authCookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({ entities: [entityV2] }),
      },
      env,
    );
    expect(await pushIdempotent.json()).toMatchObject({ accepted: 1, conflicts: [] });

    // Older push triggers LWW conflict without overwriting server state
    const stalePush = await app.request(
      'https://sync.example.workers.dev/api/sync/push',
      {
        method: 'POST',
        headers: { Origin: TEST_ORIGIN, Cookie: authCookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entities: [{ ...entityV2, version: 1, updatedAt: 1000, payload: '{"stale":true}' }],
        }),
      },
      env,
    );
    const staleBody = (await stalePush.json()) as { accepted: number; conflicts: unknown[] };
    expect(staleBody.accepted).toBe(0);
    expect(staleBody.conflicts).toHaveLength(1);

    // Pull returns persisted record cleanly when since < 2000, and empty when since >= 2000
    clock = 5000;
    const pullSince0 = await app.request(
      'https://sync.example.workers.dev/api/sync/pull?since=0',
      { headers: { Origin: TEST_ORIGIN, Cookie: authCookie } },
      env,
    );
    const pullData = (await pullSince0.json()) as { entities: { payload: string }[] };
    expect(pullData.entities).toHaveLength(1);
    expect(pullData.entities[0]?.payload).toContain('updated');

    const pullSince2000 = await app.request(
      'https://sync.example.workers.dev/api/sync/pull?since=2000',
      { headers: { Origin: TEST_ORIGIN, Cookie: authCookie } },
      env,
    );
    expect(((await pullSince2000.json()) as { entities: unknown[] }).entities).toHaveLength(0);

    // Rate limit enforcement (limit 2 for a tight window app instance)
    const tightApp = createSyncApp({ rateLimitMax: 2, now: () => 9_000 });
    expect(
      (await tightApp.request('https://sync.example.workers.dev/api/auth/me', {}, env)).status,
    ).toBe(200);
    expect(
      (await tightApp.request('https://sync.example.workers.dev/api/auth/me', {}, env)).status,
    ).toBe(200);
    const limitedRes = await tightApp.request(
      'https://sync.example.workers.dev/api/auth/me',
      {},
      env,
    );
    expect(limitedRes.status).toBe(429);
    expect(limitedRes.headers.get('Retry-After')).toBeTruthy();
  });
});
