import { z } from 'zod';

export const DOMAIN_IDS = [
  'backend-basics',
  'dsa-foundations',
  'dsa-algorithms',
  'data-sql',
  'api-reliability',
  'fullstack-ops',
  'system-architecture',
  'ai-coding',
  'llm-engineering',
] as const;
export type DomainId = (typeof DOMAIN_IDS)[number];

const Slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, '只能使用小写字母、数字和连字符');
export const ConceptIdSchema = z
  .string()
  .regex(/^[a-z]+(?:-[a-z]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*$/, '概念 ID 形如 basics.what-is-backend');
const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '日期格式为 YYYY-MM-DD');
const Text = z.string().trim().min(1);

export const DomainSchema = z.strictObject({
  id: z.enum(DOMAIN_IDS),
  title: Text,
  short: Text.max(10),
  summary: Text,
  outcome: Text,
  evidence: Text,
  boundary: Text,
});

export const ConceptSchema = z.strictObject({
  id: ConceptIdSchema,
  domain: z.enum(DOMAIN_IDS),
  title: Text,
  prerequisites: z.array(ConceptIdSchema),
});

export const SourceSchema = z.strictObject({
  id: Slug,
  title: Text,
  publisher: Text,
  url: z.url({ protocol: /^https$/ }),
  kind: z.enum(['spec', 'doc', 'paper', 'book', 'article']),
  checkedAt: IsoDate,
});

export const LessonSummarySchema = z.strictObject({
  id: Slug,
  domain: z.enum(DOMAIN_IDS),
  concept: ConceptIdSchema,
  title: Text,
  lede: Text,
  minutes: z.number().int().min(8).max(25),
  focus: z.enum([
    '入门破冰',
    '数据结构',
    '算法推演',
    '机制模拟',
    'SQL 沙箱',
    '排障审查',
    '架构设计',
    'AI 护栏',
  ]),
});

const CODE_LANGS = ['js', 'ts', 'py', 'sql', 'http', 'bash', 'json', 'text'] as const;

export const BlockSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('text'), text: Text }),
  z.strictObject({
    type: z.literal('code'),
    lang: z.enum(CODE_LANGS),
    code: Text,
    caption: Text.optional(),
  }),
  z.strictObject({
    type: z.literal('list'),
    ordered: z.boolean(),
    items: z.array(Text).min(2),
  }),
  z.strictObject({
    type: z.literal('compare'),
    left: z.strictObject({ title: Text, items: z.array(Text).min(1) }),
    right: z.strictObject({ title: Text, items: z.array(Text).min(1) }),
  }),
  z.strictObject({
    type: z.literal('callout'),
    tone: z.enum(['boundary', 'tip', 'warning']),
    text: Text,
  }),
  z.strictObject({
    type: z.literal('flow'),
    caption: Text,
    nodes: z.array(Text).min(2).max(7),
  }),
]);

export const OptionSchema = z.strictObject({ id: Slug, label: Text, feedback: Text });

export const SIMULATOR_KINDS = [
  'http-anatomy',
  'http-cors',
  'dsa-visualizer',
  'query-plan',
  'redis-cache',
  'tx-concurrency',
  'event-loop',
  'ui-state-machine',
  'arch-scale',
  'rag-pipeline',
] as const;
export type SimulatorKind = (typeof SIMULATOR_KINDS)[number];

const activityBase = { id: Slug, title: Text };

export const PredictActivitySchema = z.strictObject({
  ...activityBase,
  kind: z.literal('predict'),
  prompt: Text,
  code: Text.optional(),
  options: z.array(OptionSchema).min(2).max(4),
  answer: Slug,
});

export const ExplainActivitySchema = z.strictObject({
  ...activityBase,
  kind: z.literal('explain'),
  blocks: z.array(BlockSchema).min(1),
});

export const SimulatorActivitySchema = z.strictObject({
  ...activityBase,
  kind: z.literal('simulator'),
  simulator: z.enum(SIMULATOR_KINDS),
  prompt: Text,
  explorationGoal: Text,
});

export const IncidentActivitySchema = z.strictObject({
  ...activityBase,
  kind: z.literal('incident'),
  prompt: Text,
  service: Text,
  metrics: z
    .array(
      z.strictObject({
        label: Text,
        value: Text,
        tone: z.enum(['ok', 'warn', 'error']).optional(),
      }),
    )
    .min(2)
    .max(6),
  logs: z
    .array(
      z.strictObject({
        time: Text,
        level: z.enum(['INFO', 'WARN', 'ERROR']),
        message: Text,
      }),
    )
    .min(3)
    .max(10),
  options: z.array(OptionSchema).min(2).max(4),
  answer: Slug,
});

export const DiffHunkSchema = z.strictObject({
  id: Slug,
  file: Text,
  header: Text,
  lines: z.array(z.strictObject({ op: z.enum(['ctx', 'add', 'del']), text: z.string() })).min(2),
  feedback: Text,
});

export const DiffActivitySchema = z.strictObject({
  ...activityBase,
  kind: z.literal('diff'),
  prompt: Text,
  prTitle: Text,
  hunks: z.array(DiffHunkSchema).min(2).max(4),
  buggyHunk: Slug,
});

export const CodeActivitySchema = z.strictObject({
  ...activityBase,
  kind: z.literal('code'),
  runtime: z.literal('js'),
  prompt: Text,
  starter: Text,
  tests: Text,
  hints: z.array(Text).min(1).max(4),
  solution: Text,
  python: z
    .strictObject({
      starter: Text,
      tests: Text,
      solution: Text,
    })
    .optional(),
});

const SqlValueSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);
const SqlRowSchema = z.record(z.string(), SqlValueSchema);

export const SqlActivitySchema = z.strictObject({
  ...activityBase,
  kind: z.literal('sql'),
  prompt: Text,
  schemaSummary: z.array(z.strictObject({ table: Text, columns: z.array(Text).min(1) })).min(1),
  starter: Text,
  checks: z
    .array(
      z.strictObject({
        name: Text,
        seed: z.record(z.string(), z.array(SqlRowSchema)),
        expectedRows: z.array(SqlRowSchema),
        ordered: z.boolean().optional(),
      }),
    )
    .min(1),
  hints: z.array(Text).min(1).max(4),
  solution: Text,
});

export const RecallActivitySchema = z.strictObject({
  ...activityBase,
  kind: z.literal('recall'),
  prompt: Text,
  checklist: z.array(Text).min(2).max(6),
});

export const TransferActivitySchema = z.strictObject({
  ...activityBase,
  kind: z.literal('transfer'),
  scenario: Text,
  prompt: Text,
  code: Text.optional(),
  options: z.array(OptionSchema).min(2).max(4),
  answer: Slug,
});

export const ActivitySchema = z.discriminatedUnion('kind', [
  PredictActivitySchema,
  ExplainActivitySchema,
  SimulatorActivitySchema,
  IncidentActivitySchema,
  DiffActivitySchema,
  CodeActivitySchema,
  SqlActivitySchema,
  RecallActivitySchema,
  TransferActivitySchema,
]);

export const ReviewQuestionSchema = z.strictObject({
  id: Slug,
  prompt: Text,
  code: Text.optional(),
  options: z.array(OptionSchema).min(2).max(4),
  answer: Slug,
});

export const LessonBodySchema = z.strictObject({
  id: Slug,
  scenario: Text,
  objectives: z
    .array(z.strictObject({ text: Text, evidence: Text }))
    .min(1)
    .max(3),
  activities: z.array(ActivitySchema).min(5).max(12),
  review: z.strictObject({
    prompt: Text,
    checklist: z.array(Text).min(2).max(6),
    questions: z.array(ReviewQuestionSchema).min(1).max(4),
  }),
  evidence: z.strictObject({ task: Text, checklist: z.array(Text).min(1).max(5) }),
  sources: z.array(Slug).min(1),
  updatedAt: IsoDate,
});

export const MilestoneSchema = z.strictObject({
  id: Slug,
  title: Text,
  domain: z.enum(DOMAIN_IDS),
  lessons: z.array(Slug).min(1),
  deliverable: Text,
  checklist: z.array(Text).min(2).max(6),
});

export const ProjectSchema = z.strictObject({
  id: Slug,
  title: Text,
  summary: Text,
  milestones: z.array(MilestoneSchema).min(2),
});

export type Domain = z.infer<typeof DomainSchema>;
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
export type CodeActivity = z.infer<typeof CodeActivitySchema>;
export type SqlActivity = z.infer<typeof SqlActivitySchema>;
export type RecallActivity = z.infer<typeof RecallActivitySchema>;
export type TransferActivity = z.infer<typeof TransferActivitySchema>;
export type ReviewQuestion = z.infer<typeof ReviewQuestionSchema>;
export type LessonBody = z.infer<typeof LessonBodySchema>;
export type Milestone = z.infer<typeof MilestoneSchema>;
export type Project = z.infer<typeof ProjectSchema>;

export const PRACTICE_KINDS: ReadonlySet<ActivityKind> = new Set([
  'incident',
  'diff',
  'code',
  'sql',
]);
