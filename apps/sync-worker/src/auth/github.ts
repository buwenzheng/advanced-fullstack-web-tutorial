import { Hono } from 'hono';
import { AuthUserSchema, type AuthUser } from '@fullstack-lab/shared';
import type { AppEnv, SyncAppOptions } from '../env';
import { parseAllowedOrigins } from '../middleware/security';
import { parseCookieHeader, randomHex, serializeCookie, signToken, verifyToken } from './crypto';

export const SESSION_COOKIE_NAME = 'lab_session';
export const STATE_COOKIE_NAME = 'lab_oauth_state';
const SESSION_TTL_SEC = 7 * 24 * 60 * 60;
const STATE_TTL_SEC = 10 * 60;

interface SessionPayload extends Record<string, unknown> {
  sub: string;
  login: string;
  avatarUrl?: string;
  exp: number;
}

interface StatePayload extends Record<string, unknown> {
  nonce: string;
  returnTo: string;
  exp: number;
}

function resolveSafeReturnUrl(candidate: string | undefined, allowed: Set<string>): string {
  const fallback = Array.from(allowed)[0] ?? '/';
  if (!candidate) return fallback;
  try {
    const parsed = new URL(candidate);
    if (allowed.has(parsed.origin)) {
      return parsed.toString();
    }
  } catch {
    // ignore invalid URL
  }
  return fallback;
}

export async function readVerifiedSessionUser(
  cookieHeader: string | undefined,
  secret: string,
  ownerGithubId: string,
  nowMs: number,
): Promise<AuthUser | null> {
  const raw = parseCookieHeader(cookieHeader, SESSION_COOKIE_NAME);
  if (!raw || !secret || !ownerGithubId) return null;
  const payload = await verifyToken<SessionPayload>(raw, secret, nowMs);
  if (!payload || payload.sub !== ownerGithubId) return null;

  const candidate: AuthUser = {
    id: payload.sub,
    login: payload.login,
    ...(payload.avatarUrl ? { avatarUrl: payload.avatarUrl } : {}),
  };
  const checked = AuthUserSchema.safeParse(candidate);
  return checked.success ? checked.data : null;
}

export function createAuthRoutes(options: SyncAppOptions = {}): Hono<AppEnv> {
  const app = new Hono<AppEnv>();
  const fetchFn = options.fetchImpl ?? fetch;
  const nowFn = options.now ?? (() => Date.now());

  app.get('/login', async (c) => {
    const allowed = parseAllowedOrigins(c.env.ALLOWED_ORIGIN);
    const returnTo = resolveSafeReturnUrl(c.req.query('returnTo'), allowed);
    const nonce = randomHex(16);
    const exp = nowFn() + STATE_TTL_SEC * 1000;
    const stateToken = await signToken<StatePayload>(
      { nonce, returnTo, exp },
      c.env.SESSION_SECRET,
    );

    const callbackUrl = new URL('/api/auth/callback', c.req.url).toString();
    const githubAuthUrl = new URL('https://github.com/login/oauth/authorize');
    githubAuthUrl.searchParams.set('client_id', c.env.GITHUB_CLIENT_ID);
    githubAuthUrl.searchParams.set('redirect_uri', callbackUrl);
    githubAuthUrl.searchParams.set('scope', 'read:user');
    githubAuthUrl.searchParams.set('state', nonce);

    c.header(
      'Set-Cookie',
      serializeCookie(STATE_COOKIE_NAME, stateToken, {
        maxAgeSec: STATE_TTL_SEC,
        sameSite: 'Lax',
        secure: true,
      }),
    );
    return c.redirect(githubAuthUrl.toString(), 302);
  });

  app.get('/callback', async (c) => {
    const code = c.req.query('code');
    const state = c.req.query('state');
    const stateCookie = parseCookieHeader(c.req.header('Cookie'), STATE_COOKIE_NAME);
    if (!code || !state || !stateCookie) {
      return c.json({ error: 'Invalid OAuth callback state or code' }, 400);
    }

    const statePayload = await verifyToken<StatePayload>(
      stateCookie,
      c.env.SESSION_SECRET,
      nowFn(),
    );
    if (!statePayload || statePayload.nonce !== state) {
      return c.json({ error: 'OAuth state verification failed' }, 403);
    }

    const tokenRes = await fetchFn('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: c.env.GITHUB_CLIENT_ID,
        client_secret: c.env.GITHUB_CLIENT_SECRET,
        code,
      }),
    });

    if (!tokenRes.ok) {
      return c.json({ error: 'Failed to exchange GitHub OAuth code' }, 502);
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return c.json({ error: 'Missing GitHub access_token' }, 502);
    }

    const userRes = await fetchFn('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'fullstack-lab-sync',
      },
    });
    if (!userRes.ok) {
      return c.json({ error: 'Failed to fetch GitHub user profile' }, 502);
    }

    const ghUser = (await userRes.json()) as {
      id?: number | string;
      login?: string;
      avatar_url?: string;
    };

    const userIdStr = ghUser.id !== undefined ? String(ghUser.id) : '';
    if (!userIdStr || userIdStr !== c.env.OWNER_GITHUB_ID) {
      // 严守单人白名单底线：非 OWNER_GITHUB_ID 直接 403，不签发 Cookie
      c.header(
        'Set-Cookie',
        serializeCookie(STATE_COOKIE_NAME, '', { maxAgeSec: 0, sameSite: 'Lax', secure: true }),
      );
      return c.json({ error: 'Forbidden: account is not authorized as lab owner' }, 403);
    }

    const sessionPayload: SessionPayload = {
      sub: userIdStr,
      login: ghUser.login ?? 'owner',
      ...(ghUser.avatar_url ? { avatarUrl: ghUser.avatar_url } : {}),
      exp: nowFn() + SESSION_TTL_SEC * 1000,
    };
    const signedSession = await signToken(sessionPayload, c.env.SESSION_SECRET);

    c.header(
      'Set-Cookie',
      serializeCookie(STATE_COOKIE_NAME, '', { maxAgeSec: 0, sameSite: 'Lax', secure: true }),
    );
    c.header(
      'Set-Cookie',
      serializeCookie(SESSION_COOKIE_NAME, signedSession, {
        maxAgeSec: SESSION_TTL_SEC,
        sameSite: 'None',
        secure: true,
      }),
      { append: true },
    );

    const allowed = parseAllowedOrigins(c.env.ALLOWED_ORIGIN);
    const redirectTarget = resolveSafeReturnUrl(statePayload.returnTo, allowed);
    return c.redirect(redirectTarget, 302);
  });

  app.get('/me', async (c) => {
    const user = await readVerifiedSessionUser(
      c.req.header('Cookie'),
      c.env.SESSION_SECRET,
      c.env.OWNER_GITHUB_ID,
      nowFn(),
    );
    if (!user) {
      return c.json({ authenticated: false, user: null }, 200);
    }
    return c.json({ authenticated: true, user }, 200);
  });

  app.post('/logout', (c) => {
    c.header(
      'Set-Cookie',
      serializeCookie(SESSION_COOKIE_NAME, '', { maxAgeSec: 0, sameSite: 'None', secure: true }),
    );
    return c.json({ ok: true }, 200);
  });

  return app;
}
