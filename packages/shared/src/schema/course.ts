import { z } from 'zod';
import { SimulatorIdSchema } from './simulator';

export const STAGE_IDS = [
  'dev-foundations',
  'network-http',
  'frontend-fullstack-bridge',
  'dsa-foundations',
  'dsa-algorithms',
  'databases-storage',
  'backend-engineering',
  'appsec-defense',
  'ops-observability-devops',
  'system-architecture',
  'ai-coding',
  'llm-rag-engineering',
  'ai-agents-evals',
] as const;

export type StageId = (typeof STAGE_IDS)[number];
export const StageIdSchema = z.enum(STAGE_IDS);

export const TRACK_IDS = ['fullstack-core', 'security', 'architecture', 'ai-engineering'] as const;

export type TrackId = (typeof TRACK_IDS)[number];
export const TrackIdSchema = z.enum(TRACK_IDS);

export const SlugSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, '只能使用小写字母、数字和连字符');

export const ConceptIdSchema = z
  .string()
  .regex(/^[a-z]+(?:-[a-z]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*$/, '概念 ID 形如 dev.cli-shell');

const IsoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '日期格式为 YYYY-MM-DD');
const TextSchema = z.string().trim().min(1);

export const StageSchema = z.strictObject({
  id: StageIdSchema,
  order: z.number().int().min(1).max(13),
  title: TextSchema,
  short: TextSchema.max(16),
  summary: TextSchema,
  outcome: TextSchema,
  evidence: TextSchema,
  boundary: TextSchema,
  primaryPractice: TextSchema,
  tracks: z.array(TrackIdSchema).min(1),
});

export const ConceptSchema = z.strictObject({
  id: ConceptIdSchema,
  stage: StageIdSchema,
  title: TextSchema,
  prerequisites: z.array(ConceptIdSchema),
});

export const SourceSchema = z.strictObject({
  id: SlugSchema,
  title: TextSchema,
  publisher: TextSchema,
  url: z.url({ protocol: /^https$/ }),
  kind: z.enum(['spec', 'doc', 'paper', 'book', 'article']),
  checkedAt: IsoDateSchema,
});

export const LESSON_FOCUSES = [
  '工程基石',
  '网络通信',
  '全栈前端',
  '数据结构',
  '核心算法',
  '存储引擎',
  '后端接口',
  '安全攻防',
  '可观测运维',
  '系统架构',
  'AI 协作',
  '大模型与 RAG',
  'Agent 与评测',
] as const;

export const LessonSummarySchema = z.strictObject({
  id: SlugSchema,
  order: z.number().int().min(1).max(108),
  stage: StageIdSchema,
  concept: ConceptIdSchema,
  title: TextSchema,
  lede: TextSchema,
  minutes: z.number().int().min(8).max(30),
  focus: z.enum(LESSON_FOCUSES),
  tracks: z.array(TrackIdSchema).min(1),
  isSecurityFocus: z.boolean().optional(),
  isJudgmentFocus: z.boolean().optional(),
});

const CODE_LANGS = ['js', 'ts', 'py', 'sql', 'http', 'bash', 'json', 'yaml', 'text'] as const;

export const BlockSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('text'), text: TextSchema }),
  z.strictObject({
    type: z.literal('code'),
    lang: z.enum(CODE_LANGS),
    code: TextSchema,
    caption: TextSchema.optional(),
  }),
  z.strictObject({
    type: z.literal('list'),
    ordered: z.boolean(),
    items: z.array(TextSchema).min(2),
  }),
  z.strictObject({
    type: z.literal('compare'),
    left: z.strictObject({ title: TextSchema, items: z.array(TextSchema).min(1) }),
    right: z.strictObject({ title: TextSchema, items: z.array(TextSchema).min(1) }),
  }),
  z.strictObject({
    type: z.literal('callout'),
    tone: z.enum(['boundary', 'tradeoff', 'tip', 'warning']),
    text: TextSchema,
  }),
  z.strictObject({
    type: z.literal('flow'),
    caption: TextSchema,
    nodes: z.array(TextSchema).min(2).max(8),
  }),
]);

export const OptionSchema = z.strictObject({
  id: SlugSchema,
  label: TextSchema,
  feedback: TextSchema,
});

const activityBase = { id: SlugSchema, title: TextSchema };

export const PredictActivitySchema = z.strictObject({
  ...activityBase,
  kind: z.literal('predict'),
  prompt: TextSchema,
  code: TextSchema.optional(),
  options: z.array(OptionSchema).min(2).max(4),
  answer: SlugSchema,
});

export const ExplainActivitySchema = z.strictObject({
  ...activityBase,
  kind: z.literal('explain'),
  blocks: z.array(BlockSchema).min(1),
});

export const SimulatorActivitySchema = z.strictObject({
  ...activityBase,
  kind: z.literal('simulator'),
  simulator: SimulatorIdSchema,
  presetId: SlugSchema.optional(),
  failureMode: SlugSchema.optional(),
  prompt: TextSchema,
  explorationGoal: TextSchema,
});

export const IncidentActivitySchema = z.strictObject({
  ...activityBase,
  kind: z.literal('incident'),
  prompt: TextSchema,
  service: TextSchema,
  metrics: z
    .array(
      z.strictObject({
        label: TextSchema,
        value: TextSchema,
        tone: z.enum(['ok', 'warn', 'error']).optional(),
      }),
    )
    .min(2)
    .max(6),
  logs: z
    .array(
      z.strictObject({
        time: TextSchema,
        level: z.enum(['INFO', 'WARN', 'ERROR']),
        message: TextSchema,
      }),
    )
    .min(3)
    .max(12),
  options: z.array(OptionSchema).min(2).max(4),
  answer: SlugSchema,
});

export const DiffHunkSchema = z.strictObject({
  id: SlugSchema,
  file: TextSchema,
  header: TextSchema,
  lines: z.array(z.strictObject({ op: z.enum(['ctx', 'add', 'del']), text: z.string() })).min(2),
  feedback: TextSchema,
});

export const DiffActivitySchema = z.strictObject({
  ...activityBase,
  kind: z.literal('diff'),
  prompt: TextSchema,
  prTitle: TextSchema,
  hunks: z.array(DiffHunkSchema).min(2).max(4),
  buggyHunk: SlugSchema,
});

export const AuditItemSchema = z.strictObject({
  id: SlugSchema,
  title: TextSchema,
  proposal: TextSchema,
  verdict: z.enum(['keep', 'simplify', 'reject']),
  feedback: TextSchema,
  recommendedFix: TextSchema.optional(),
});

export const AuditActivitySchema = z
  .strictObject({
    ...activityBase,
    kind: z.literal('audit'),
    prompt: TextSchema,
    proposalTitle: TextSchema,
    constraints: z.array(TextSchema).min(2).max(5),
    items: z.array(AuditItemSchema).min(2).max(6),
  })
  .superRefine((audit, ctx) => {
    const hasKeep = audit.items.some((item) => item.verdict === 'keep');
    const hasChallenge = audit.items.some(
      (item) => item.verdict === 'simplify' || item.verdict === 'reject',
    );
    if (!hasKeep || !hasChallenge) {
      ctx.addIssue({
        code: 'custom',
        message:
          'audit 活动必须至少包含 1 项合理设计（keep）与 1 项需精简/驳回的设计（simplify/reject）',
      });
    }
  });

export const CodeTrackSchema = z.strictObject({
  starter: TextSchema,
  tests: TextSchema,
  solution: TextSchema,
});

export const CodeActivitySchema = z
  .strictObject({
    ...activityBase,
    kind: z.literal('code'),
    prompt: TextSchema,
    hints: z.array(TextSchema).min(1).max(4),
    python: CodeTrackSchema.optional(),
    js: CodeTrackSchema.optional(),
  })
  .superRefine((activity, ctx) => {
    if (!activity.python && !activity.js) {
      ctx.addIssue({
        code: 'custom',
        message: 'code 活动至少需要提供 python 或 js 中的一个可执行轨道',
      });
    }
  });

const SqlValueSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);
const SqlRowSchema = z.record(z.string(), SqlValueSchema);

export const SqlActivitySchema = z.strictObject({
  ...activityBase,
  kind: z.literal('sql'),
  fts5: z.boolean().optional(),
  prompt: TextSchema,
  schemaSummary: z
    .array(z.strictObject({ table: TextSchema, columns: z.array(TextSchema).min(1) }))
    .min(1),
  starter: TextSchema,
  checks: z
    .array(
      z.strictObject({
        name: TextSchema,
        seedSql: TextSchema.optional(),
        seed: z.record(z.string(), z.array(SqlRowSchema)).optional(),
        expectedRows: z.array(SqlRowSchema),
        ordered: z.boolean().optional(),
      }),
    )
    .min(1),
  hints: z.array(TextSchema).min(1).max(4),
  solution: TextSchema,
});

export const RecallActivitySchema = z.strictObject({
  ...activityBase,
  kind: z.literal('recall'),
  prompt: TextSchema,
  checklist: z.array(TextSchema).min(2).max(6),
});

export const TransferActivitySchema = z.strictObject({
  ...activityBase,
  kind: z.literal('transfer'),
  scenario: TextSchema,
  prompt: TextSchema,
  code: TextSchema.optional(),
  options: z.array(OptionSchema).min(2).max(4),
  answer: SlugSchema,
});

export const ActivitySchema = z.discriminatedUnion('kind', [
  PredictActivitySchema,
  ExplainActivitySchema,
  SimulatorActivitySchema,
  IncidentActivitySchema,
  DiffActivitySchema,
  AuditActivitySchema,
  CodeActivitySchema,
  SqlActivitySchema,
  RecallActivitySchema,
  TransferActivitySchema,
]);

export const ReviewQuestionSchema = z.strictObject({
  id: SlugSchema,
  prompt: TextSchema,
  code: TextSchema.optional(),
  options: z.array(OptionSchema).min(2).max(4),
  answer: SlugSchema,
});

export const STRONG_PRACTICE_KINDS = new Set([
  'simulator',
  'incident',
  'diff',
  'audit',
  'code',
  'sql',
]);

export const LessonBodySchema = z
  .strictObject({
    id: SlugSchema,
    scenario: TextSchema,
    objectives: z
      .array(z.strictObject({ text: TextSchema, evidence: TextSchema }))
      .min(1)
      .max(3),
    activities: z.array(ActivitySchema).min(5).max(14),
    review: z.strictObject({
      prompt: TextSchema,
      checklist: z.array(TextSchema).min(2).max(6),
      questions: z.array(ReviewQuestionSchema).min(1).max(4),
    }),
    evidence: z.strictObject({ task: TextSchema, checklist: z.array(TextSchema).min(1).max(5) }),
    sources: z.array(SlugSchema).min(1),
    updatedAt: IsoDateSchema,
  })
  .superRefine((lesson, ctx) => {
    const hasPractice = lesson.activities.some((a) => STRONG_PRACTICE_KINDS.has(a.kind));
    if (!hasPractice) {
      ctx.addIssue({
        code: 'custom',
        message: `课程 ${lesson.id} 必须至少包含 1 个强动手环节（simulator/incident/diff/audit/code/sql）`,
      });
    }
    const explainBlocks = lesson.activities
      .filter((a): a is z.infer<typeof ExplainActivitySchema> => a.kind === 'explain')
      .flatMap((a) => a.blocks);
    const hasBoundaryOrTradeoff = explainBlocks.some(
      (b) =>
        b.type === 'compare' ||
        (b.type === 'callout' && (b.tone === 'boundary' || b.tone === 'tradeoff')),
    );
    if (!hasBoundaryOrTradeoff) {
      ctx.addIssue({
        code: 'custom',
        message: `课程 ${lesson.id} 的 explain 讲解必须包含代价权衡或反模式边界（compare 或 boundary/tradeoff callout）`,
      });
    }
  });

export const PlacementQuestionSchema = z.strictObject({
  id: SlugSchema,
  prompt: TextSchema,
  code: TextSchema.optional(),
  options: z.array(OptionSchema).min(2).max(4),
  answer: SlugSchema,
  coversLessons: z.array(SlugSchema).min(1),
});

export const StagePlacementSchema = z.strictObject({
  stage: StageIdSchema,
  passThreshold: z.number().int().min(1),
  questions: z.array(PlacementQuestionSchema).min(2).max(6),
});

export const MilestoneSchema = z.strictObject({
  id: SlugSchema,
  title: TextSchema,
  stages: z.array(StageIdSchema).min(1),
  lessons: z.array(SlugSchema).min(1),
  deliverable: TextSchema,
  checklist: z.array(TextSchema).min(2).max(8),
  adrPrompt: z.strictObject({
    decisionFocus: TextSchema,
    rejectedAlternativeHint: TextSchema,
    evolutionTriggerHint: TextSchema,
  }),
  localScaffoldNote: TextSchema.optional(),
});

export const CapstoneProjectSchema = z.strictObject({
  id: SlugSchema,
  title: TextSchema,
  summary: TextSchema,
  milestones: z.array(MilestoneSchema).min(2),
});

export type Stage = z.infer<typeof StageSchema>;
export type Concept = z.infer<typeof ConceptSchema>;
export type Source = z.infer<typeof SourceSchema>;
export type LessonSummary = z.infer<typeof LessonSummarySchema>;
export type Block = z.infer<typeof BlockSchema>;
export type ActivityOption = z.infer<typeof OptionSchema>;
export type Activity = z.infer<typeof ActivitySchema>;
export type ActivityKind = Activity['kind'];
export type PredictActivity = z.infer<typeof PredictActivitySchema>;
export type ExplainActivity = z.infer<typeof ExplainActivitySchema>;
export type SimulatorActivity = z.infer<typeof SimulatorActivitySchema>;
export type IncidentActivity = z.infer<typeof IncidentActivitySchema>;
export type DiffActivity = z.infer<typeof DiffActivitySchema>;
export type AuditItem = z.infer<typeof AuditItemSchema>;
export type AuditActivity = z.infer<typeof AuditActivitySchema>;
export type CodeTrack = z.infer<typeof CodeTrackSchema>;
export type CodeActivity = z.infer<typeof CodeActivitySchema>;
export type SqlActivity = z.infer<typeof SqlActivitySchema>;
export type RecallActivity = z.infer<typeof RecallActivitySchema>;
export type TransferActivity = z.infer<typeof TransferActivitySchema>;
export type ReviewQuestion = z.infer<typeof ReviewQuestionSchema>;
export type LessonBody = z.infer<typeof LessonBodySchema>;
export type PlacementQuestion = z.infer<typeof PlacementQuestionSchema>;
export type StagePlacement = z.infer<typeof StagePlacementSchema>;
export type Milestone = z.infer<typeof MilestoneSchema>;
export type CapstoneProject = z.infer<typeof CapstoneProjectSchema>;
