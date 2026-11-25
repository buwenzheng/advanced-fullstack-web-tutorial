import { z } from 'zod';
import {
  applyReview,
  createSkillProgress,
  dueSkills,
  markTransfer,
  type RecallQuality,
  type SkillProgress,
} from './review-scheduler.js';

export const LEARNING_STORAGE_KEY = 'ai-programmer-learning-v2';
export const LEARNING_SCHEMA_VERSION = 1;

export const ATTEMPT_KINDS = [
  'predict',
  'explain',
  'simulator',
  'incident',
  'diff',
  'code',
  'sql',
  'recall',
  'transfer',
] as const;
export type AttemptKind = (typeof ATTEMPT_KINDS)[number];
export type ActivityOutcome = 'correct' | 'partial' | 'incorrect';

const TimestampSchema = z.number().int().nonnegative().safe();
const ConfidenceSchema = z.number().int().min(1).max(5);
const RecallQualitySchema = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
]);

const SkillProgressSchema = z.strictObject({
  skillId: z.string().min(1),
  reviewAttempts: z.number().int().nonnegative(),
  lastReviewedAt: TimestampSchema.nullable(),
  lastActivityAt: TimestampSchema.nullable(),
  dueAt: TimestampSchema,
  intervalIndex: z.number().int().min(0).max(4),
  streak: z.number().int().nonnegative(),
  lapses: z.number().int().nonnegative(),
  lastQuality: RecallQualitySchema.nullable(),
  lastConfidence: ConfidenceSchema.nullable(),
  transferCount: z.number().int().nonnegative(),
});

const ActivityAttemptSchema = z.strictObject({
  id: z.string().min(1),
  lessonId: z.string().min(1),
  skillId: z.string().min(1),
  activityId: z.string().min(1),
  kind: z.enum(ATTEMPT_KINDS),
  outcome: z.enum(['correct', 'partial', 'incorrect']),
  confidence: ConfidenceSchema.nullable(),
  response: z.string().max(4000).optional(),
  at: TimestampSchema,
  transfer: z.boolean(),
});

const ReviewEventSchema = z.strictObject({
  id: z.string().min(1),
  skillId: z.string().min(1),
  quality: RecallQualitySchema,
  confidence: ConfidenceSchema.nullable(),
  at: TimestampSchema,
  source: z.enum(['lesson', 'review']),
});

const EvidenceSchema = z.strictObject({
  id: z.string().min(1),
  targetId: z.string().min(1),
  kind: z.enum(['lesson', 'milestone']),
  note: z.string().trim().min(1).max(4000),
  checks: z.array(z.number().int().nonnegative()).max(10),
  at: TimestampSchema,
});

function duplicateIssues(
  context: z.RefinementCtx,
  field: string,
  items: { id: string }[],
  message: string,
): void {
  const seen = new Set<string>();
  items.forEach((item, index) => {
    if (seen.has(item.id))
      context.addIssue({ code: 'custom', path: [field, index, 'id'], message });
    seen.add(item.id);
  });
}

const LearningStateSchema = z
  .strictObject({
    schemaVersion: z.literal(LEARNING_SCHEMA_VERSION),
    startedAt: TimestampSchema,
    skills: z.record(z.string(), SkillProgressSchema),
    attempts: z.array(ActivityAttemptSchema),
    reviews: z.array(ReviewEventSchema),
    completions: z.record(z.string(), TimestampSchema),
    evidence: z.array(EvidenceSchema),
  })
  .superRefine((value, context) => {
    for (const [key, skill] of Object.entries(value.skills)) {
      if (key !== skill.skillId) {
        context.addIssue({
          code: 'custom',
          path: ['skills', key],
          message: '技能键必须匹配 skillId',
        });
      }
    }
    duplicateIssues(context, 'attempts', value.attempts, '活动记录 ID 重复');
    duplicateIssues(context, 'reviews', value.reviews, '复习记录 ID 重复');
    duplicateIssues(context, 'evidence', value.evidence, '证据记录 ID 重复');
  });

export type ActivityAttempt = z.infer<typeof ActivityAttemptSchema>;
export type ReviewEvent = z.infer<typeof ReviewEventSchema>;
export type EvidenceEntry = z.infer<typeof EvidenceSchema>;
export type LearningState = z.infer<typeof LearningStateSchema>;

type AttemptInput = Omit<ActivityAttempt, 'id' | 'at' | 'confidence'> & {
  id?: string;
  at?: number;
  confidence?: number | null;
};
type ReviewInput = {
  id?: string;
  skillId: string;
  quality: RecallQuality;
  confidence?: number;
  source: ReviewEvent['source'];
  now?: number;
};
type EvidenceInput = Omit<EvidenceEntry, 'id' | 'at'> & { at?: number };

export function blankLearningState(now = Date.now()): LearningState {
  return {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    startedAt: now,
    skills: {},
    attempts: [],
    reviews: [],
    completions: {},
    evidence: [],
  };
}

export function parseLearningState(raw: string): LearningState | null {
  try {
    const result = LearningStateSchema.safeParse(JSON.parse(raw) as unknown);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

function readState(): LearningState {
  try {
    const raw = localStorage.getItem(LEARNING_STORAGE_KEY);
    return (raw && parseLearningState(raw)) || blankLearningState();
  } catch {
    return blankLearningState();
  }
}

let state = readState();
let version = 0;
let seq = 0;
let persistFailed = false;
const listeners = new Set<() => void>();

function persist(): void {
  try {
    localStorage.setItem(LEARNING_STORAGE_KEY, JSON.stringify(state));
    persistFailed = false;
  } catch {
    // Quota/private mode failures keep the in-memory learning session usable.
    persistFailed = true;
  }
}

function commit(next: LearningState, write = true): void {
  state = next;
  version += 1;
  if (write) persist();
  listeners.forEach((listener) => listener());
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== LEARNING_STORAGE_KEY) return;
    const next = event.newValue ? parseLearningState(event.newValue) : blankLearningState();
    if (next) commit(next, false);
  });
}

function ensureSkill(skillId: string, now: number): SkillProgress {
  if (!skillId) throw new Error('skillId 不能为空');
  return state.skills[skillId] ?? createSkillProgress(skillId, now);
}

function sameRecord(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export const learningStore = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  sync(): void {
    commit(readState(), false);
  },

  getVersion(): number {
    return version;
  },

  get(): LearningState {
    return state;
  },

  persistenceFailed(): boolean {
    return persistFailed;
  },

  skill(skillId: string, now = Date.now()): SkillProgress {
    return ensureSkill(skillId, now);
  },

  recordAttempt(input: AttemptInput): ActivityAttempt {
    const at = input.at ?? Date.now();
    const attempt = ActivityAttemptSchema.parse({
      ...input,
      id: input.id ?? `${input.lessonId}:${input.activityId}:${at}:${++seq}`,
      at,
      confidence: input.confidence ?? null,
    });
    const duplicate = state.attempts.find((item) => item.id === attempt.id);
    if (duplicate) {
      if (!sameRecord(duplicate, attempt)) throw new Error('活动记录 ID 重复');
      return duplicate;
    }
    const skill = ensureSkill(attempt.skillId, at);
    commit({
      ...state,
      skills: {
        ...state.skills,
        [attempt.skillId]: {
          ...(attempt.transfer && attempt.outcome === 'correct' ? markTransfer(skill) : skill),
          lastActivityAt: skill.lastActivityAt === null ? at : Math.max(skill.lastActivityAt, at),
        },
      },
      attempts: [...state.attempts, attempt],
    });
    return attempt;
  },

  recordReview(input: ReviewInput): SkillProgress {
    const now = input.now ?? Date.now();
    const event = ReviewEventSchema.parse({
      id: input.id ?? `${input.skillId}:review:${now}:${++seq}`,
      skillId: input.skillId,
      quality: input.quality,
      confidence: input.confidence ?? null,
      at: now,
      source: input.source,
    });
    const duplicate = state.reviews.find((item) => item.id === event.id);
    if (duplicate) {
      if (!sameRecord(duplicate, event)) throw new Error('复习记录 ID 重复');
      return ensureSkill(event.skillId, now);
    }
    const next = applyReview(ensureSkill(event.skillId, now), event.quality, now, input.confidence);
    commit({
      ...state,
      skills: {
        ...state.skills,
        [event.skillId]: {
          ...next,
          lastActivityAt: next.lastActivityAt === null ? now : Math.max(next.lastActivityAt, now),
        },
      },
      reviews: [...state.reviews, event],
    });
    return state.skills[event.skillId]!;
  },

  completeLesson(lessonId: string, at = Date.now()): void {
    if (!lessonId) throw new Error('lessonId 不能为空');
    if (state.completions[lessonId] !== undefined) return;
    commit({
      ...state,
      completions: { ...state.completions, [lessonId]: TimestampSchema.parse(at) },
    });
  },

  saveEvidence(input: EvidenceInput): EvidenceEntry {
    const entry = EvidenceSchema.parse({
      ...input,
      id: `${input.kind}:${input.targetId}`,
      at: input.at ?? Date.now(),
    });
    commit({
      ...state,
      evidence: [...state.evidence.filter((item) => item.id !== entry.id), entry],
    });
    return entry;
  },

  due(now = Date.now()): SkillProgress[] {
    return dueSkills(Object.values(state.skills), now);
  },

  reset(now = Date.now()): void {
    commit(blankLearningState(now));
  },

  resetLesson(lessonId: string, skillId: string): void {
    const skills = { ...state.skills };
    delete skills[skillId];
    const completions = { ...state.completions };
    delete completions[lessonId];
    commit({
      ...state,
      skills,
      completions,
      attempts: state.attempts.filter((attempt) => attempt.lessonId !== lessonId),
      reviews: state.reviews.filter((review) => review.skillId !== skillId),
      evidence: state.evidence.filter(
        (item) => !(item.kind === 'lesson' && item.targetId === lessonId),
      ),
    });
  },

  export(): string {
    return JSON.stringify(state, null, 2);
  },

  import(raw: string): boolean {
    const parsed = parseLearningState(raw);
    if (!parsed) return false;
    commit(parsed);
    return true;
  },
};
