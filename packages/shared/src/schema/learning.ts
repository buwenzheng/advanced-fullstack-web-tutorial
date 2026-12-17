import { z } from 'zod';
import { SlugSchema, StageIdSchema } from './course';

export const RecallQualitySchema = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
]);
export type RecallQuality = z.infer<typeof RecallQualitySchema>;

export const TimestampMsSchema = z.number().int().nonnegative();

export const LessonProgressRecordSchema = z.strictObject({
  lessonId: SlugSchema,
  startedAt: TimestampMsSchema,
  completedAt: TimestampMsSchema.nullable(),
  placedOutAt: TimestampMsSchema.nullable(),
  completedActivities: z.array(SlugSchema),
  lastActivityId: SlugSchema.nullable(),
  confidence: z.number().int().min(1).max(5).nullable(),
  version: z.number().int().nonnegative(),
  updatedAt: TimestampMsSchema,
});

export const CodeDraftRecordSchema = z.strictObject({
  key: z.string().min(1),
  lessonId: SlugSchema,
  activityId: SlugSchema,
  lang: z.enum(['py', 'js', 'sql']),
  code: z.string().max(48_000),
  version: z.number().int().nonnegative(),
  updatedAt: TimestampMsSchema,
});

export const SkillProgressRecordSchema = z.strictObject({
  skillId: z.string().min(1),
  reviewAttempts: z.number().int().nonnegative(),
  lastReviewedAt: TimestampMsSchema.nullable(),
  lastActivityAt: TimestampMsSchema.nullable(),
  dueAt: TimestampMsSchema,
  intervalIndex: z.number().int().nonnegative(),
  streak: z.number().int().nonnegative(),
  lapses: z.number().int().nonnegative(),
  lastQuality: RecallQualitySchema.nullable(),
  lastConfidence: z.number().int().min(1).max(5).nullable(),
  transferCount: z.number().int().nonnegative(),
  version: z.number().int().nonnegative(),
  updatedAt: TimestampMsSchema,
});

export const AttemptSummaryRecordSchema = z.strictObject({
  id: z.string().min(1),
  lessonId: SlugSchema,
  stage: StageIdSchema,
  activityId: SlugSchema,
  kind: z.enum([
    'predict',
    'simulator',
    'incident',
    'diff',
    'audit',
    'code',
    'sql',
    'recall',
    'transfer',
    'review',
  ]),
  outcome: z.enum(['correct', 'wrong']),
  confidence: z.number().int().min(1).max(5).nullable(),
  isSecurityRelated: z.boolean().optional(),
  source: z.enum(['lesson', 'review']).optional(),
  createdAt: TimestampMsSchema,
});

export const NoteSnapshotSchema = z.strictObject({
  id: z.string().min(1),
  kind: z.enum(['code', 'error', 'simulator', 'recall']),
  title: z.string().min(1),
  markdown: z.string().max(16_000),
  createdAt: TimestampMsSchema,
});

export const NoteRecordSchema = z.strictObject({
  id: z.string().min(1), // e.g. 'lesson:authz-idor-defense' or 'milestone:m1'
  targetType: z.enum(['lesson', 'milestone']),
  targetId: SlugSchema,
  markdown: z.string().max(48_000),
  snapshots: z.array(NoteSnapshotSchema).max(20),
  version: z.number().int().nonnegative(),
  updatedAt: TimestampMsSchema,
});

export const AdrRecordSchema = z.strictObject({
  milestoneId: SlugSchema,
  chosen: z.string().max(4_000),
  tradeoffRejected: z.string().max(4_000),
  evolutionTrigger: z.string().max(4_000),
  checkedItems: z.array(z.string()),
  evidenceSummary: z.string().max(8_000),
  version: z.number().int().nonnegative(),
  updatedAt: TimestampMsSchema,
});

export const ExportArchiveSchema = z.strictObject({
  schemaVersion: z.literal(1),
  exportedAt: TimestampMsSchema,
  progress: z.array(LessonProgressRecordSchema),
  drafts: z.array(CodeDraftRecordSchema),
  reviews: z.array(SkillProgressRecordSchema),
  attempts: z.array(AttemptSummaryRecordSchema),
  notes: z.array(NoteRecordSchema),
  adrs: z.array(AdrRecordSchema),
});

export type LessonProgressRecord = z.infer<typeof LessonProgressRecordSchema>;
export type CodeDraftRecord = z.infer<typeof CodeDraftRecordSchema>;
export type SkillProgressRecord = z.infer<typeof SkillProgressRecordSchema>;
export type AttemptSummaryRecord = z.infer<typeof AttemptSummaryRecordSchema>;
export type NoteSnapshot = z.infer<typeof NoteSnapshotSchema>;
export type NoteRecord = z.infer<typeof NoteRecordSchema>;
export type AdrRecord = z.infer<typeof AdrRecordSchema>;
export type ExportArchive = z.infer<typeof ExportArchiveSchema>;
