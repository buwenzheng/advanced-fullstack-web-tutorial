import type { Concept, LessonSummary, StageId, TrackId } from '../schema/course';
import type { LessonProgressRecord } from '../schema/learning';

export function isLessonDone(record: LessonProgressRecord | undefined): boolean {
  if (!record) return false;
  return record.completedAt !== null || record.placedOutAt !== null;
}

export function filterLessonsByTrack(lessons: LessonSummary[], track: TrackId): LessonSummary[] {
  if (track === 'fullstack-core') return lessons;
  return lessons.filter((l) => l.tracks.includes(track));
}

export function missingPrerequisites(
  lesson: LessonSummary,
  concepts: Concept[],
  lessons: LessonSummary[],
  progressMap: ReadonlyMap<string, LessonProgressRecord>,
): LessonSummary[] {
  const conceptMap = new Map(concepts.map((c) => [c.id, c]));
  const lessonByConcept = new Map(lessons.map((l) => [l.concept, l]));
  const currentConcept = conceptMap.get(lesson.concept);
  if (!currentConcept) return [];

  const missing: LessonSummary[] = [];
  for (const preConceptId of currentConcept.prerequisites) {
    const preLesson = lessonByConcept.get(preConceptId);
    if (preLesson && !isLessonDone(progressMap.get(preLesson.id))) {
      missing.push(preLesson);
    }
  }
  return missing;
}

export function lastActiveLesson(
  lessons: LessonSummary[],
  progressMap: ReadonlyMap<string, LessonProgressRecord>,
): LessonSummary | null {
  let latestRecord: LessonProgressRecord | null = null;
  for (const rec of progressMap.values()) {
    if (isLessonDone(rec)) continue;
    if (!latestRecord || rec.updatedAt > latestRecord.updatedAt) {
      latestRecord = rec;
    }
  }
  if (!latestRecord) return null;
  return lessons.find((l) => l.id === latestRecord.lessonId) ?? null;
}

export function recommendNextLesson(
  lessons: LessonSummary[],
  concepts: Concept[],
  progressMap: ReadonlyMap<string, LessonProgressRecord>,
  track: TrackId = 'fullstack-core',
): LessonSummary | null {
  const filtered = filterLessonsByTrack(lessons, track);
  const candidates = filtered.filter((l) => !isLessonDone(progressMap.get(l.id)));
  if (candidates.length === 0) return null;

  for (const candidate of candidates) {
    const missing = missingPrerequisites(candidate, concepts, lessons, progressMap);
    if (missing.length === 0) {
      return candidate;
    }
  }
  return candidates[0] ?? null;
}

export function stageCompletionStats(
  stageId: StageId,
  lessons: LessonSummary[],
  progressMap: ReadonlyMap<string, LessonProgressRecord>,
): { total: number; completed: number; placedOut: number } {
  const stageLessons = lessons.filter((l) => l.stage === stageId);
  let completed = 0;
  let placedOut = 0;
  for (const lesson of stageLessons) {
    const rec = progressMap.get(lesson.id);
    if (!rec) continue;
    if (rec.completedAt !== null) completed += 1;
    else if (rec.placedOutAt !== null) placedOut += 1;
  }
  return { total: stageLessons.length, completed, placedOut };
}
