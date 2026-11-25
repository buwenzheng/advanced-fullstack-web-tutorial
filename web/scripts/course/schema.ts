import { z } from 'zod';

export const DOMAIN_IDS = [
  'workflow',
  'cs-web',
  'algorithms',
  'backend-data',
  'fullstack',
  'quality-security',
  'production',
  'ai-coding',
  'llm-agent',
  'design-collab',
] as const;
export type DomainId = (typeof DOMAIN_IDS)[number];

export const TIERS = ['core', 'elective', 'reference'] as const;
export type Tier = (typeof TIERS)[number];

const Slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, '只能使用小写字母、数字和连字符');
export const ConceptIdSchema = z
  .string()
  .regex(/^[a-z]+(?:-[a-z]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*$/, '概念 ID 形如 algo.sliding-window');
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
  minutes: z.number().int().min(5).max(30),
  tier: z.enum(TIERS),
  status: z.enum(['ready', 'planned']),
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

const activityBase = { id: Slug, title: Text };

export const PredictActivitySchema = z.strictObject({
  ...activityBase,
  kind: z.literal('predict'),
  prompt: Text,
  code: Text.optional(),
  options: z.array(OptionSchema).min(2).max(5),
  answer: Slug,
});

export const ExplainActivitySchema = z.strictObject({
  ...activityBase,
  kind: z.literal('explain'),
  blocks: z.array(BlockSchema).min(1),
});

export const TraceActivitySchema = z.strictObject({
  ...activityBase,
  kind: z.literal('trace'),
  prompt: Text,
  frame: z.array(z.union([z.string(), z.number()])).min(1).max(16).optional(),
  steps: z
    .array(
      z.strictObject({
        title: Text,
        body: Text,
        code: Text.optional(),
        highlight: z.tuple([z.number().int().min(0), z.number().int().min(0)]).optional(),
      }),
    )
    .min(2)
    .max(10),
});

export const ChoiceActivitySchema = z.strictObject({
  ...activityBase,
  kind: z.literal('choice'),
  mode: z.enum(['practice', 'debug', 'classify']),
  prompt: Text,
  code: Text.optional(),
  options: z.array(OptionSchema).min(2).max(5),
  answer: Slug,
});

export const CasesActivitySchema = z.strictObject({
  ...activityBase,
  kind: z.literal('cases'),
  prompt: Text,
  labels: z.array(z.strictObject({ id: Slug, label: Text })).min(2).max(5),
  cases: z
    .array(
      z.strictObject({
        id: Slug,
        title: Text,
        lines: z.array(Text).min(1).max(5),
        answer: Slug,
        feedback: Text,
        hint: Text,
      }),
    )
    .min(2)
    .max(5),
});

export const SelectActivitySchema = z.strictObject({
  ...activityBase,
  kind: z.literal('select'),
  prompt: Text,
  options: z
    .array(z.strictObject({ id: Slug, label: Text, required: z.boolean(), why: Text }))
    .min(3)
    .max(8),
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
  options: z.array(OptionSchema).min(2).max(5),
  answer: Slug,
});

export const ActivitySchema = z.discriminatedUnion('kind', [
  PredictActivitySchema,
  ExplainActivitySchema,
  TraceActivitySchema,
  ChoiceActivitySchema,
  CasesActivitySchema,
  SelectActivitySchema,
  CodeActivitySchema,
  RecallActivitySchema,
  TransferActivitySchema,
]);

export const ReviewQuestionSchema = z.strictObject({
  id: Slug,
  prompt: Text,
  code: Text.optional(),
  options: z.array(OptionSchema).min(2).max(5),
  answer: Slug,
});

export const LessonBodySchema = z.strictObject({
  id: Slug,
  scenario: Text,
  objectives: z.array(z.strictObject({ text: Text, evidence: Text })).min(1).max(4),
  activities: z.array(ActivitySchema).min(5).max(14),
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
export type TraceActivity = z.infer<typeof TraceActivitySchema>;
export type ChoiceActivity = z.infer<typeof ChoiceActivitySchema>;
export type CasesActivity = z.infer<typeof CasesActivitySchema>;
export type SelectActivity = z.infer<typeof SelectActivitySchema>;
export type CodeActivity = z.infer<typeof CodeActivitySchema>;
export type RecallActivity = z.infer<typeof RecallActivitySchema>;
export type TransferActivity = z.infer<typeof TransferActivitySchema>;
export type ReviewQuestion = z.infer<typeof ReviewQuestionSchema>;
export type LessonBody = z.infer<typeof LessonBodySchema>;
export type Milestone = z.infer<typeof MilestoneSchema>;
export type Project = z.infer<typeof ProjectSchema>;

export const PRACTICE_KINDS: ReadonlySet<ActivityKind> = new Set(['choice', 'cases', 'select', 'code']);
