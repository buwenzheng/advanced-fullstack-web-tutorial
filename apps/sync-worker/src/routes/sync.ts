import { and, asc, eq, gt } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { Hono } from 'hono';
import {
  SyncEntitySchema,
  SyncPullResponseSchema,
  SyncPushRequestSchema,
  SyncPushResponseSchema,
  type SyncEntity,
  type SyncEntityType,
} from '@fullstack-lab/shared';
import { syncEntities } from '../db/schema';
import { readVerifiedSessionUser } from '../auth/github';
import type { AppEnv, SyncAppOptions } from '../env';

function mapRowToEntity(row: typeof syncEntities.$inferSelect): SyncEntity {
  return SyncEntitySchema.parse({
    entityType: row.entityType as SyncEntityType,
    entityId: row.entityId,
    version: row.version,
    updatedAt: row.updatedAt,
    deleted: Boolean(row.deleted),
    payload: row.payload,
  });
}

export function createSyncRoutes(options: SyncAppOptions = {}): Hono<AppEnv> {
  const app = new Hono<AppEnv>();
  const nowFn = options.now ?? (() => Date.now());

  app.use('*', async (c, next) => {
    const user = await readVerifiedSessionUser(
      c.req.header('Cookie'),
      c.env.SESSION_SECRET,
      c.env.OWNER_GITHUB_ID,
      nowFn(),
    );
    if (!user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }
    c.set('user', user);
    await next();
    return undefined;
  });

  app.get('/pull', async (c) => {
    const sinceRaw = c.req.query('since') ?? '0';
    const sinceNum = Number(sinceRaw);
    if (!Number.isFinite(sinceNum) || sinceNum < 0) {
      return c.json({ error: 'Invalid query parameter: since' }, 400);
    }

    const db = drizzle(c.env.DB);
    const rows = await db
      .select()
      .from(syncEntities)
      .where(gt(syncEntities.updatedAt, Math.floor(sinceNum)))
      .orderBy(asc(syncEntities.updatedAt));

    const entities = rows.map(mapRowToEntity);
    const body = SyncPullResponseSchema.parse({
      entities,
      serverTime: nowFn(),
    });
    return c.json(body, 200);
  });

  app.post('/push', async (c) => {
    let rawJson: unknown;
    try {
      rawJson = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body' }, 400);
    }

    const parsed = SyncPushRequestSchema.safeParse(rawJson);
    if (!parsed.success) {
      return c.json(
        { error: 'Invalid sync push payload', issues: parsed.error.issues.slice(0, 5) },
        400,
      );
    }

    const db = drizzle(c.env.DB);
    let accepted = 0;
    const conflicts: SyncEntity[] = [];

    for (const item of parsed.data.entities) {
      const existingList = await db
        .select()
        .from(syncEntities)
        .where(
          and(
            eq(syncEntities.entityType, item.entityType),
            eq(syncEntities.entityId, item.entityId),
          ),
        )
        .limit(1);

      const existing = existingList[0];
      if (!existing) {
        await db.insert(syncEntities).values({
          entityType: item.entityType,
          entityId: item.entityId,
          version: item.version,
          updatedAt: item.updatedAt,
          deleted: item.deleted ? 1 : 0,
          payload: item.payload,
        });
        accepted += 1;
        continue;
      }

      const incomingWins =
        item.updatedAt > existing.updatedAt ||
        (item.updatedAt === existing.updatedAt && item.version > existing.version);

      if (incomingWins) {
        await db
          .update(syncEntities)
          .set({
            version: item.version,
            updatedAt: item.updatedAt,
            deleted: item.deleted ? 1 : 0,
            payload: item.payload,
          })
          .where(
            and(
              eq(syncEntities.entityType, item.entityType),
              eq(syncEntities.entityId, item.entityId),
            ),
          );
        accepted += 1;
      } else if (item.updatedAt === existing.updatedAt && item.version === existing.version) {
        // 幂等重复推送：与服务端一致时不视为冲突也不重复计数
        accepted += 1;
      } else {
        conflicts.push(mapRowToEntity(existing));
      }
    }

    const body = SyncPushResponseSchema.parse({
      accepted,
      conflicts,
      serverTime: nowFn(),
    });
    return c.json(body, 200);
  });

  return app;
}
