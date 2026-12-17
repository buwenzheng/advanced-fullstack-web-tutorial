import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { createSkillProgress } from '@fullstack-lab/shared/learning';
import type {
  AdrRecord,
  AttemptSummaryRecord,
  CodeDraftRecord,
  ExportArchive,
  LessonProgressRecord,
  NoteRecord,
  NoteSnapshot,
  SkillProgressRecord,
  StageId,
  SyncEntity,
  SyncEntityType,
} from '@fullstack-lab/shared';

export const DB_NAME = 'fullstack_lab_v1';
export const DB_VERSION = 1;

export interface SyncMetaRecord {
  key: string;
  value: unknown;
  updatedAt: number;
}

interface LabDbSchema extends DBSchema {
  progress: {
    key: string;
    value: LessonProgressRecord;
    indexes: { by_updatedAt: number };
  };
  drafts: {
    key: string;
    value: CodeDraftRecord;
    indexes: { by_updatedAt: number };
  };
  reviews: {
    key: string;
    value: SkillProgressRecord;
    indexes: { by_dueAt: number; by_updatedAt: number };
  };
  attempts: {
    key: string;
    value: AttemptSummaryRecord;
    indexes: { by_lessonId: string; by_createdAt: number };
  };
  notes: {
    key: string;
    value: NoteRecord;
    indexes: { by_updatedAt: number };
  };
  adrs: {
    key: string;
    value: AdrRecord;
    indexes: { by_updatedAt: number };
  };
  sync_meta: {
    key: string;
    value: SyncMetaRecord;
  };
}

export interface LearningSnapshot {
  progress: LessonProgressRecord[];
  drafts: CodeDraftRecord[];
  reviews: SkillProgressRecord[];
  attempts: AttemptSummaryRecord[];
  notes: NoteRecord[];
  adrs: AdrRecord[];
}

let dbPromise: Promise<IDBPDatabase<LabDbSchema>> | null = null;
const changeListeners = new Set<() => void>();

function notifyChange(): void {
  for (const listener of changeListeners) {
    listener();
  }
}

export function subscribeStorage(listener: () => void): () => void {
  changeListeners.add(listener);
  return () => {
    changeListeners.delete(listener);
  };
}

export function getLabDb(): Promise<IDBPDatabase<LabDbSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<LabDbSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('progress')) {
          const store = db.createObjectStore('progress', { keyPath: 'lessonId' });
          store.createIndex('by_updatedAt', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('drafts')) {
          const store = db.createObjectStore('drafts', { keyPath: 'key' });
          store.createIndex('by_updatedAt', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('reviews')) {
          const store = db.createObjectStore('reviews', { keyPath: 'skillId' });
          store.createIndex('by_dueAt', 'dueAt');
          store.createIndex('by_updatedAt', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('attempts')) {
          const store = db.createObjectStore('attempts', { keyPath: 'id' });
          store.createIndex('by_lessonId', 'lessonId');
          store.createIndex('by_createdAt', 'createdAt');
        }
        if (!db.objectStoreNames.contains('notes')) {
          const store = db.createObjectStore('notes', { keyPath: 'id' });
          store.createIndex('by_updatedAt', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('adrs')) {
          const store = db.createObjectStore('adrs', { keyPath: 'milestoneId' });
          store.createIndex('by_updatedAt', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('sync_meta')) {
          db.createObjectStore('sync_meta', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export async function closeLabDb(): Promise<void> {
  if (!dbPromise) return;
  const db = await dbPromise;
  db.close();
  dbPromise = null;
}

async function trackDirty(
  db: IDBPDatabase<LabDbSchema>,
  entityType: string,
  entityId: string,
  now: number,
): Promise<void> {
  const existing = await db.get('sync_meta', 'dirty_keys');
  const set = new Set<string>(Array.isArray(existing?.value) ? (existing.value as string[]) : []);
  set.add(`${entityType}:${entityId}`);
  await db.put('sync_meta', {
    key: 'dirty_keys',
    value: Array.from(set),
    updatedAt: now,
  });
}

export async function loadLearningSnapshot(): Promise<LearningSnapshot> {
  const db = await getLabDb();
  const [progress, drafts, reviews, attempts, notes, adrs] = await Promise.all([
    db.getAll('progress'),
    db.getAll('drafts'),
    db.getAll('reviews'),
    db.getAll('attempts'),
    db.getAll('notes'),
    db.getAll('adrs'),
  ]);
  return { progress, drafts, reviews, attempts, notes, adrs };
}

export async function saveLessonProgress(
  input: Omit<LessonProgressRecord, 'version' | 'updatedAt'>,
  now = Date.now(),
): Promise<LessonProgressRecord> {
  const db = await getLabDb();
  const prev = await db.get('progress', input.lessonId);
  const record: LessonProgressRecord = {
    ...input,
    version: (prev?.version ?? 0) + 1,
    updatedAt: now,
  };
  await db.put('progress', record);
  await trackDirty(db, 'progress', record.lessonId, now);
  notifyChange();
  return record;
}

export async function markLessonsPlacedOut(
  items: { lessonId: string; conceptId: string }[],
  now = Date.now(),
): Promise<void> {
  const db = await getLabDb();
  const delay1d = 24 * 60 * 60 * 1000;
  const tx = db.transaction(['progress', 'reviews', 'sync_meta'], 'readwrite');
  const dirtyExisting = await tx.objectStore('sync_meta').get('dirty_keys');
  const dirtySet = new Set<string>(
    Array.isArray(dirtyExisting?.value) ? (dirtyExisting.value as string[]) : [],
  );

  for (const item of items) {
    const prevProg = await tx.objectStore('progress').get(item.lessonId);
    if (!prevProg || (prevProg.completedAt === null && prevProg.placedOutAt === null)) {
      const nextProg: LessonProgressRecord = {
        lessonId: item.lessonId,
        startedAt: prevProg?.startedAt ?? now,
        completedAt: prevProg?.completedAt ?? null,
        placedOutAt: now,
        completedActivities: prevProg?.completedActivities ?? [],
        lastActivityId: prevProg?.lastActivityId ?? null,
        confidence: prevProg?.confidence ?? 4,
        version: (prevProg?.version ?? 0) + 1,
        updatedAt: now,
      };
      await tx.objectStore('progress').put(nextProg);
      dirtySet.add(`progress:${item.lessonId}`);
    }

    const prevSkill = await tx.objectStore('reviews').get(item.conceptId);
    if (!prevSkill) {
      const seeded = createSkillProgress(item.conceptId, now);
      seeded.dueAt = now + delay1d;
      seeded.intervalIndex = 1;
      await tx.objectStore('reviews').put(seeded);
      dirtySet.add(`review:${item.conceptId}`);
    }
  }

  await tx.objectStore('sync_meta').put({
    key: 'dirty_keys',
    value: Array.from(dirtySet),
    updatedAt: now,
  });
  await tx.done;
  notifyChange();
}

export async function saveCodeDraft(
  input: {
    lessonId: string;
    activityId: string;
    lang: 'py' | 'js' | 'sql';
    code: string;
  },
  now = Date.now(),
): Promise<CodeDraftRecord> {
  const db = await getLabDb();
  const key = `${input.lessonId}:${input.activityId}:${input.lang}`;
  const prev = await db.get('drafts', key);
  const record: CodeDraftRecord = {
    key,
    lessonId: input.lessonId,
    activityId: input.activityId,
    lang: input.lang,
    code: input.code,
    version: (prev?.version ?? 0) + 1,
    updatedAt: now,
  };
  await db.put('drafts', record);
  await trackDirty(db, 'draft', key, now);
  notifyChange();
  return record;
}

export async function saveSkillProgress(record: SkillProgressRecord): Promise<void> {
  const db = await getLabDb();
  await db.put('reviews', record);
  await trackDirty(db, 'review', record.skillId, record.updatedAt);
  notifyChange();
}

export async function appendAttemptSummary(input: {
  id?: string;
  lessonId: string;
  stage: StageId;
  activityId: string;
  kind: AttemptSummaryRecord['kind'];
  outcome: 'correct' | 'wrong';
  confidence: number | null;
  isSecurityRelated?: boolean;
  source?: 'lesson' | 'review';
  createdAt?: number;
}): Promise<AttemptSummaryRecord> {
  const db = await getLabDb();
  const createdAt = input.createdAt ?? Date.now();
  const id = input.id ?? `att-${createdAt}-${Math.random().toString(36).slice(2, 7)}`;
  const record: AttemptSummaryRecord = {
    id,
    lessonId: input.lessonId,
    stage: input.stage,
    activityId: input.activityId,
    kind: input.kind,
    outcome: input.outcome,
    confidence: input.confidence,
    ...(input.isSecurityRelated !== undefined
      ? { isSecurityRelated: input.isSecurityRelated }
      : {}),
    ...(input.source !== undefined ? { source: input.source } : {}),
    createdAt,
  };
  await db.put('attempts', record);
  await trackDirty(db, 'attempt_summary', record.id, createdAt);
  notifyChange();
  return record;
}

export async function completeLessonProgress(input: {
  lessonId: string;
  conceptId: string;
  allActivityIds: string[];
  existingProgress: LessonProgressRecord | undefined;
  existingSkill: SkillProgressRecord | undefined;
}): Promise<void> {
  const now = Date.now();
  const db = await getLabDb();
  const tx = db.transaction(['progress', 'reviews', 'sync_meta'], 'readwrite');
  const dirtyExisting = await tx.objectStore('sync_meta').get('dirty_keys');
  const dirtySet = new Set<string>(
    Array.isArray(dirtyExisting?.value) ? (dirtyExisting.value as string[]) : [],
  );

  const prevProg = await tx.objectStore('progress').get(input.lessonId);
  const mergedIds = Array.from(
    new Set([
      ...(prevProg?.completedActivities ?? input.existingProgress?.completedActivities ?? []),
      ...input.allActivityIds,
    ]),
  );
  const nextProg: LessonProgressRecord = {
    lessonId: input.lessonId,
    startedAt: prevProg?.startedAt ?? input.existingProgress?.startedAt ?? now,
    completedAt: prevProg?.completedAt ?? input.existingProgress?.completedAt ?? now,
    placedOutAt: prevProg?.placedOutAt ?? input.existingProgress?.placedOutAt ?? null,
    completedActivities: mergedIds,
    lastActivityId: input.allActivityIds[input.allActivityIds.length - 1] ?? null,
    confidence: prevProg?.confidence ?? input.existingProgress?.confidence ?? null,
    version: (prevProg?.version ?? 0) + 1,
    updatedAt: now,
  };
  await tx.objectStore('progress').put(nextProg);
  dirtySet.add(`progress:${input.lessonId}`);

  const prevSkill = input.existingSkill ?? (await tx.objectStore('reviews').get(input.conceptId));
  if (!prevSkill) {
    const seeded = createSkillProgress(input.conceptId, now);
    seeded.dueAt = now + 24 * 60 * 60 * 1000;
    seeded.intervalIndex = 1;
    await tx.objectStore('reviews').put(seeded);
    dirtySet.add(`review:${input.conceptId}`);
  } else if (prevSkill.lastReviewedAt === null) {
    await tx.objectStore('reviews').put({
      ...prevSkill,
      dueAt: now + 24 * 60 * 60 * 1000,
      intervalIndex: Math.max(prevSkill.intervalIndex, 1),
      version: prevSkill.version + 1,
      updatedAt: now,
    });
    dirtySet.add(`review:${input.conceptId}`);
  }

  await tx.objectStore('sync_meta').put({
    key: 'dirty_keys',
    value: Array.from(dirtySet),
    updatedAt: now,
  });
  await tx.done;
  notifyChange();
}

export async function recordReviewDecision(input: {
  nextSkill: SkillProgressRecord;
  lessonId: string;
  stage: StageId;
  activityId: string;
  outcome: 'correct' | 'wrong';
  isSecurityRelated?: boolean;
  createdAt?: number;
}): Promise<void> {
  const createdAt = input.createdAt ?? Date.now();
  const db = await getLabDb();
  const tx = db.transaction(['reviews', 'attempts', 'sync_meta'], 'readwrite');
  const dirtyExisting = await tx.objectStore('sync_meta').get('dirty_keys');
  const dirtySet = new Set<string>(
    Array.isArray(dirtyExisting?.value) ? (dirtyExisting.value as string[]) : [],
  );

  await tx.objectStore('reviews').put(input.nextSkill);
  dirtySet.add(`review:${input.nextSkill.skillId}`);

  const attemptId = `att-${createdAt}-${Math.random().toString(36).slice(2, 7)}`;
  const attempt: AttemptSummaryRecord = {
    id: attemptId,
    lessonId: input.lessonId,
    stage: input.stage,
    activityId: input.activityId,
    kind: 'review',
    outcome: input.outcome,
    confidence: null,
    ...(input.isSecurityRelated !== undefined
      ? { isSecurityRelated: input.isSecurityRelated }
      : {}),
    source: 'review',
    createdAt,
  };
  await tx.objectStore('attempts').put(attempt);
  dirtySet.add(`attempt_summary:${attemptId}`);

  await tx.objectStore('sync_meta').put({
    key: 'dirty_keys',
    value: Array.from(dirtySet),
    updatedAt: createdAt,
  });
  await tx.done;
  notifyChange();
}

export async function recordActivityCompletion(input: {
  lessonId: string;
  existingProgress: LessonProgressRecord | undefined;
  activityId: string;
  confidence?: number | null;
}): Promise<void> {
  const now = Date.now();
  const db = await getLabDb();
  const tx = db.transaction(['progress', 'sync_meta'], 'readwrite');
  const prevProg = await tx.objectStore('progress').get(input.lessonId);
  const nextDone = Array.from(
    new Set([
      ...(prevProg?.completedActivities ?? input.existingProgress?.completedActivities ?? []),
      input.activityId,
    ]),
  );
  const nextProg: LessonProgressRecord = {
    lessonId: input.lessonId,
    startedAt: prevProg?.startedAt ?? input.existingProgress?.startedAt ?? now,
    completedAt: prevProg?.completedAt ?? input.existingProgress?.completedAt ?? null,
    placedOutAt: prevProg?.placedOutAt ?? input.existingProgress?.placedOutAt ?? null,
    completedActivities: nextDone,
    lastActivityId: input.activityId,
    confidence:
      input.confidence ?? prevProg?.confidence ?? input.existingProgress?.confidence ?? null,
    version: (prevProg?.version ?? 0) + 1,
    updatedAt: now,
  };
  await tx.objectStore('progress').put(nextProg);

  const dirtyExisting = await tx.objectStore('sync_meta').get('dirty_keys');
  const dirtySet = new Set<string>(
    Array.isArray(dirtyExisting?.value) ? (dirtyExisting.value as string[]) : [],
  );
  dirtySet.add(`progress:${input.lessonId}`);
  await tx.objectStore('sync_meta').put({
    key: 'dirty_keys',
    value: Array.from(dirtySet),
    updatedAt: now,
  });
  await tx.done;
  notifyChange();
}

export async function saveNoteMarkdown(
  targetType: 'lesson' | 'milestone',
  targetId: string,
  markdown: string,
  now = Date.now(),
): Promise<NoteRecord> {
  const db = await getLabDb();
  const id = `${targetType}:${targetId}`;
  const prev = await db.get('notes', id);
  const record: NoteRecord = {
    id,
    targetType,
    targetId,
    markdown,
    snapshots: prev?.snapshots ?? [],
    version: (prev?.version ?? 0) + 1,
    updatedAt: now,
  };
  await db.put('notes', record);
  await trackDirty(db, 'note', id, now);
  notifyChange();
  return record;
}

export async function appendNoteSnapshot(
  targetType: 'lesson' | 'milestone',
  targetId: string,
  snapshot: Omit<NoteSnapshot, 'id' | 'createdAt'>,
  now = Date.now(),
): Promise<NoteRecord> {
  const db = await getLabDb();
  const id = `${targetType}:${targetId}`;
  const prev = await db.get('notes', id);
  const nextSnap: NoteSnapshot = {
    id: `snap-${now}-${Math.random().toString(36).slice(2, 7)}`,
    ...snapshot,
    createdAt: now,
  };
  const nextSnaps = [...(prev?.snapshots ?? []), nextSnap].slice(-20);
  const record: NoteRecord = {
    id,
    targetType,
    targetId,
    markdown: prev?.markdown ?? '',
    snapshots: nextSnaps,
    version: (prev?.version ?? 0) + 1,
    updatedAt: now,
  };
  await db.put('notes', record);
  await trackDirty(db, 'note', id, now);
  notifyChange();
  return record;
}

export async function saveAdrRecord(
  input: Omit<AdrRecord, 'version' | 'updatedAt'>,
  now = Date.now(),
): Promise<AdrRecord> {
  const db = await getLabDb();
  const prev = await db.get('adrs', input.milestoneId);
  const record: AdrRecord = {
    ...input,
    version: (prev?.version ?? 0) + 1,
    updatedAt: now,
  };
  await db.put('adrs', record);
  await trackDirty(db, 'adr', record.milestoneId, now);
  notifyChange();
  return record;
}

export async function getSyncMeta<T = unknown>(key: string): Promise<T | null> {
  const db = await getLabDb();
  const rec = await db.get('sync_meta', key);
  return (rec?.value as T | undefined) ?? null;
}

export async function setSyncMeta(key: string, value: unknown, now = Date.now()): Promise<void> {
  const db = await getLabDb();
  await db.put('sync_meta', { key, value, updatedAt: now });
}

export async function exportArchive(now = Date.now()): Promise<ExportArchive> {
  const snapshot = await loadLearningSnapshot();
  return {
    schemaVersion: 1,
    exportedAt: now,
    ...snapshot,
  };
}

export async function importArchive(rawJson: string): Promise<ExportArchive> {
  const { ExportArchiveSchema } = await import('@fullstack-lab/shared/schemas');
  const parsed = ExportArchiveSchema.parse(JSON.parse(rawJson));
  const db = await getLabDb();
  const tx = db.transaction(
    ['progress', 'drafts', 'reviews', 'attempts', 'notes', 'adrs'],
    'readwrite',
  );
  await Promise.all([
    tx.objectStore('progress').clear(),
    tx.objectStore('drafts').clear(),
    tx.objectStore('reviews').clear(),
    tx.objectStore('attempts').clear(),
    tx.objectStore('notes').clear(),
    tx.objectStore('adrs').clear(),
  ]);
  for (const item of parsed.progress) await tx.objectStore('progress').put(item);
  for (const item of parsed.drafts) await tx.objectStore('drafts').put(item);
  for (const item of parsed.reviews) await tx.objectStore('reviews').put(item);
  for (const item of parsed.attempts) await tx.objectStore('attempts').put(item);
  for (const item of parsed.notes) await tx.objectStore('notes').put(item);
  for (const item of parsed.adrs) await tx.objectStore('adrs').put(item);
  await tx.done;
  notifyChange();
  return parsed;
}

const MAX_ENTITY_PAYLOAD_BYTES = 64 * 1024;
const VALID_SYNC_TYPES = new Set<SyncEntityType>([
  'progress',
  'draft',
  'review',
  'note',
  'adr',
  'attempt_summary',
]);

export async function readDirtySyncBatch(maxBatch = 100): Promise<{
  keys: string[];
  entities: SyncEntity[];
}> {
  const db = await getLabDb();
  const dirtyRec = await db.get('sync_meta', 'dirty_keys');
  const rawKeys = Array.isArray(dirtyRec?.value) ? (dirtyRec.value as string[]) : [];
  const slice = rawKeys.slice(0, maxBatch);
  const entities: SyncEntity[] = [];
  const keys: string[] = [];

  for (const dirtyKey of slice) {
    const sep = dirtyKey.indexOf(':');
    if (sep <= 0) continue;
    const entityType = dirtyKey.slice(0, sep) as SyncEntityType;
    const entityId = dirtyKey.slice(sep + 1);
    if (!VALID_SYNC_TYPES.has(entityType) || !entityId) continue;

    let rawRecord: unknown;
    let version = 1;
    let updatedAt = Date.now();

    if (entityType === 'progress') {
      const r = await db.get('progress', entityId);
      if (r) {
        rawRecord = r;
        version = r.version;
        updatedAt = r.updatedAt;
      }
    } else if (entityType === 'draft') {
      const r = await db.get('drafts', entityId);
      if (r) {
        rawRecord = r;
        version = r.version;
        updatedAt = r.updatedAt;
      }
    } else if (entityType === 'review') {
      const r = await db.get('reviews', entityId);
      if (r) {
        rawRecord = r;
        version = r.version;
        updatedAt = r.updatedAt;
      }
    } else if (entityType === 'note') {
      const r = await db.get('notes', entityId);
      if (r) {
        rawRecord = r;
        version = r.version;
        updatedAt = r.updatedAt;
      }
    } else if (entityType === 'adr') {
      const r = await db.get('adrs', entityId);
      if (r) {
        rawRecord = r;
        version = r.version;
        updatedAt = r.updatedAt;
      }
    } else if (entityType === 'attempt_summary') {
      const r = await db.get('attempts', entityId);
      if (r) {
        rawRecord = r;
        version = 1;
        updatedAt = r.createdAt;
      }
    }

    if (!rawRecord) continue;
    const payload = JSON.stringify(rawRecord);
    if (payload.length > MAX_ENTITY_PAYLOAD_BYTES) continue;

    keys.push(dirtyKey);
    entities.push({
      entityType,
      entityId,
      version,
      updatedAt,
      deleted: false,
      payload,
    });
  }

  return { keys, entities };
}

export async function clearDirtyKeys(clearedKeys: string[]): Promise<void> {
  if (clearedKeys.length === 0) return;
  const db = await getLabDb();
  const clearedSet = new Set(clearedKeys);
  const tx = db.transaction(['sync_meta'], 'readwrite');
  const existing = await tx.objectStore('sync_meta').get('dirty_keys');
  const list = Array.isArray(existing?.value) ? (existing.value as string[]) : [];
  const remaining = list.filter((k) => !clearedSet.has(k));
  await tx.objectStore('sync_meta').put({
    key: 'dirty_keys',
    value: remaining,
    updatedAt: Date.now(),
  });
  await tx.done;
}

export async function applyRemoteSyncEntities(
  entities: SyncEntity[],
  serverTime: number,
): Promise<number> {
  const db = await getLabDb();
  const tx = db.transaction(
    ['progress', 'drafts', 'reviews', 'attempts', 'notes', 'adrs', 'sync_meta'],
    'readwrite',
  );
  let applied = 0;

  for (const item of entities) {
    let parsedPayload: unknown;
    try {
      parsedPayload = JSON.parse(item.payload);
    } catch {
      continue;
    }

    const shouldApply = (localUpdatedAt: number | undefined, localVersion: number | undefined) =>
      localUpdatedAt === undefined ||
      item.updatedAt > localUpdatedAt ||
      (item.updatedAt === localUpdatedAt && item.version > (localVersion ?? 0));

    if (item.entityType === 'progress') {
      const store = tx.objectStore('progress');
      const local = await store.get(item.entityId);
      if (shouldApply(local?.updatedAt, local?.version)) {
        if (item.deleted) await store.delete(item.entityId);
        else await store.put(parsedPayload as LessonProgressRecord);
        applied += 1;
      }
    } else if (item.entityType === 'draft') {
      const store = tx.objectStore('drafts');
      const local = await store.get(item.entityId);
      if (shouldApply(local?.updatedAt, local?.version)) {
        if (item.deleted) await store.delete(item.entityId);
        else await store.put(parsedPayload as CodeDraftRecord);
        applied += 1;
      }
    } else if (item.entityType === 'review') {
      const store = tx.objectStore('reviews');
      const local = await store.get(item.entityId);
      if (shouldApply(local?.updatedAt, local?.version)) {
        if (item.deleted) await store.delete(item.entityId);
        else await store.put(parsedPayload as SkillProgressRecord);
        applied += 1;
      }
    } else if (item.entityType === 'note') {
      const store = tx.objectStore('notes');
      const local = await store.get(item.entityId);
      if (shouldApply(local?.updatedAt, local?.version)) {
        if (item.deleted) await store.delete(item.entityId);
        else await store.put(parsedPayload as NoteRecord);
        applied += 1;
      }
    } else if (item.entityType === 'adr') {
      const store = tx.objectStore('adrs');
      const local = await store.get(item.entityId);
      if (shouldApply(local?.updatedAt, local?.version)) {
        if (item.deleted) await store.delete(item.entityId);
        else await store.put(parsedPayload as AdrRecord);
        applied += 1;
      }
    } else if (item.entityType === 'attempt_summary') {
      const store = tx.objectStore('attempts');
      const local = await store.get(item.entityId);
      if (!local && !item.deleted) {
        await store.put(parsedPayload as AttemptSummaryRecord);
        applied += 1;
      }
    }
  }

  const metaStore = tx.objectStore('sync_meta');
  const prevPulled = await metaStore.get('last_pulled_at');
  const prevTime = typeof prevPulled?.value === 'number' ? prevPulled.value : 0;
  await metaStore.put({
    key: 'last_pulled_at',
    value: Math.max(prevTime, serverTime),
    updatedAt: Date.now(),
  });
  await tx.done;

  if (applied > 0) {
    notifyChange();
  }
  return applied;
}
