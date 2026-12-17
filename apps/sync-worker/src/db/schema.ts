import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const syncEntities = sqliteTable(
  'sync_entities',
  {
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull(),
    version: integer('version').notNull(),
    updatedAt: integer('updated_at').notNull(),
    deleted: integer('deleted').notNull().default(0),
    payload: text('payload').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.entityType, table.entityId] }),
    index('idx_sync_updated').on(table.updatedAt),
  ],
);

export type SyncEntityRow = typeof syncEntities.$inferSelect;
