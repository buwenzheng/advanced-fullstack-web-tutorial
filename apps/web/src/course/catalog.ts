import type {
  CapstoneProject,
  Concept,
  LessonBody,
  LessonSummary,
  Source,
  Stage,
  StageId,
  TrackId,
} from '@fullstack-lab/shared';
import rawCatalog from '@generated/catalog.json';
import { LESSON_LOADERS } from '@generated/lesson-loaders';

export interface SearchEntry {
  id: string;
  order: number;
  stage: StageId;
  title: string;
  lede: string;
  focus: LessonSummary['focus'];
  tracks: TrackId[];
  authored: boolean;
  bodyText: string;
}

interface CatalogPayload {
  stages: Stage[];
  lessons: LessonSummary[];
  concepts: Concept[];
  sources: Source[];
  capstone: CapstoneProject;
  authoredLessonIds: string[];
}

const catalog = rawCatalog as CatalogPayload;

export const STAGES: Stage[] = catalog.stages;
export const LESSONS: LessonSummary[] = catalog.lessons;
export const CONCEPTS: Concept[] = catalog.concepts;
export const SOURCES: Source[] = catalog.sources;
export const CAPSTONE: CapstoneProject = catalog.capstone;
export const AUTHORED_LESSON_IDS = new Set<string>(catalog.authoredLessonIds);

export const STAGE_MAP = new Map<StageId, Stage>(STAGES.map((s) => [s.id, s]));
export const LESSON_MAP = new Map<string, LessonSummary>(LESSONS.map((l) => [l.id, l]));
export const SOURCE_MAP = new Map<string, Source>(SOURCES.map((s) => [s.id, s]));

let cachedSearchIndex: SearchEntry[] | null = null;

export async function loadSearchIndex(): Promise<SearchEntry[]> {
  if (cachedSearchIndex) return cachedSearchIndex;
  const mod = await import('@generated/search-index.json');
  cachedSearchIndex = mod.default as SearchEntry[];
  return cachedSearchIndex;
}

export async function loadLessonBody(lessonId: string): Promise<LessonBody | null> {
  const loader = LESSON_LOADERS[lessonId];
  if (!loader) return null;
  const mod = await loader();
  return mod.default;
}

export function filterSearchEntries(
  entries: SearchEntry[],
  query: string,
  limit = 12,
): SearchEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const tokens = q.split(/\s+/).filter(Boolean);
  const scored: { entry: SearchEntry; score: number }[] = [];

  for (const entry of entries) {
    const title = entry.title.toLowerCase();
    const lede = entry.lede.toLowerCase();
    const body = entry.bodyText.toLowerCase();
    const id = entry.id.toLowerCase();
    let score = 0;

    for (const token of tokens) {
      if (id.includes(token)) score += 6;
      if (title.includes(token)) score += 5;
      if (lede.includes(token)) score += 3;
      if (entry.focus.toLowerCase().includes(token)) score += 2;
      if (body.includes(token)) score += 1;
    }

    if (score > 0) {
      scored.push({ entry, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score || a.entry.order - b.entry.order)
    .slice(0, limit)
    .map((item) => item.entry);
}
