import type { MiddlewareHandler } from 'hono';
import type { AppEnv } from '../env';

export function parseAllowedOrigins(raw: string | undefined): Set<string> {
  const result = new Set<string>();
  if (!raw) return result;
  for (const item of raw.split(',')) {
    const trimmed = item.trim().replace(/\/+$/, '');
    if (!trimmed || trimmed === '*') continue;
    try {
      const url = new URL(trimmed);
      if (url.protocol === 'https:' || url.protocol === 'http:') {
        result.add(url.origin);
      }
    } catch {
      // ignore invalid origin strings
    }
  }
  return result;
}

export function createCorsAndOriginMiddleware(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const allowed = parseAllowedOrigins(c.env.ALLOWED_ORIGIN);
    const originHeader = c.req.header('Origin');
    const originAllowed = Boolean(originHeader && allowed.has(originHeader));

    if (originAllowed && originHeader) {
      c.header('Access-Control-Allow-Origin', originHeader);
      c.header('Access-Control-Allow-Credentials', 'true');
      c.header('Vary', 'Origin');
      c.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      c.header('Access-Control-Allow-Headers', 'Content-Type');
    }

    if (c.req.method === 'OPTIONS') {
      if (!originAllowed) {
        return c.json({ error: 'Forbidden CORS origin' }, 403);
      }
      return c.body(null, 204);
    }

    // 对所有写操作（包括 /api/sync/push 和 /api/auth/logout）强制检查 Origin 与白名单一致
    const mutating = c.req.method !== 'GET' && c.req.method !== 'HEAD';
    if (mutating && !originAllowed) {
      return c.json({ error: 'Forbidden: invalid or missing Origin header' }, 403);
    }

    await next();
    return undefined;
  };
}

export function createRateLimitMiddleware(
  maxPerMinute = 120,
  nowMs: () => number = () => Date.now(),
): MiddlewareHandler<AppEnv> {
  const buckets = new Map<string, { windowStart: number; count: number }>();

  return async (c, next) => {
    const ip =
      c.req.header('CF-Connecting-IP') ??
      c.req.header('X-Forwarded-For')?.split(',')[0]?.trim() ??
      'local';
    const now = nowMs();
    const current = buckets.get(ip);

    if (!current || now - current.windowStart >= 60_000) {
      buckets.set(ip, { windowStart: now, count: 1 });
      await next();
      return undefined;
    }

    if (current.count >= maxPerMinute) {
      const retrySec = Math.max(1, Math.ceil((current.windowStart + 60_000 - now) / 1000));
      c.header('Retry-After', String(retrySec));
      return c.json({ error: 'Too many requests' }, 429);
    }

    current.count += 1;
    await next();
    return undefined;
  };
}
