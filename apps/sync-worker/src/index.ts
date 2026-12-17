import { Hono } from 'hono';
import { createAuthRoutes } from './auth/github';
import type { AppEnv, SyncAppOptions } from './env';
import { createCorsAndOriginMiddleware, createRateLimitMiddleware } from './middleware/security';
import { createSyncRoutes } from './routes/sync';

export function createSyncApp(options: SyncAppOptions = {}): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  app.get('/health', (c) => c.json({ ok: true, service: 'fullstack-lab-sync' }, 200));

  app.use('/api/*', createRateLimitMiddleware(options.rateLimitMax ?? 120, options.now));
  app.use('/api/*', createCorsAndOriginMiddleware());

  app.route('/api/auth', createAuthRoutes(options));
  app.route('/api/sync', createSyncRoutes(options));

  return app;
}

const defaultApp = createSyncApp();

export default {
  fetch: defaultApp.fetch,
};
