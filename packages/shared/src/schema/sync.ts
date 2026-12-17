import { z } from 'zod';

export const SYNC_ENTITY_TYPES = [
  'progress',
  'draft',
  'review',
  'note',
  'adr',
  'attempt_summary',
] as const;

export const SyncEntityTypeSchema = z.enum(SYNC_ENTITY_TYPES);
export type SyncEntityType = z.infer<typeof SyncEntityTypeSchema>;

export const MAX_SYNC_PAYLOAD_BYTES = 64 * 1024;
export const MAX_SYNC_PUSH_BATCH = 100;

export const SyncEntitySchema = z.strictObject({
  entityType: SyncEntityTypeSchema,
  entityId: z.string().min(1).max(200),
  version: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
  deleted: z.boolean(),
  payload: z.string().max(MAX_SYNC_PAYLOAD_BYTES),
});

export const SyncPushRequestSchema = z.strictObject({
  entities: z.array(SyncEntitySchema).min(1).max(MAX_SYNC_PUSH_BATCH),
});

export const SyncPushResponseSchema = z.strictObject({
  accepted: z.number().int().nonnegative(),
  conflicts: z.array(SyncEntitySchema),
  serverTime: z.number().int().nonnegative(),
});

export const SyncPullResponseSchema = z.strictObject({
  entities: z.array(SyncEntitySchema),
  serverTime: z.number().int().nonnegative(),
});

export const AuthUserSchema = z.strictObject({
  id: z.string().min(1),
  login: z.string().min(1),
  avatarUrl: z.string().url().optional(),
});

export type SyncEntity = z.infer<typeof SyncEntitySchema>;
export type SyncPushRequest = z.infer<typeof SyncPushRequestSchema>;
export type SyncPushResponse = z.infer<typeof SyncPushResponseSchema>;
export type SyncPullResponse = z.infer<typeof SyncPullResponseSchema>;
export type AuthUser = z.infer<typeof AuthUserSchema>;
