import { LessonBodySchema, type LessonBody } from './schema.js';

const loaders = import.meta.glob<{ default: LessonBody }>('./lessons/*/*.ts');

const loaderById = new Map(
  Object.entries(loaders).map(([path, load]) => [path.replace(/^.*\/([^/]+)\.ts$/, '$1'), load]),
);

const cache = new Map<string, Promise<LessonBody | null>>();

export function hasLessonBody(id: string): boolean {
  return loaderById.has(id);
}

export function loadLesson(id: string): Promise<LessonBody | null> {
  const cached = cache.get(id);
  if (cached) return cached;
  const load = loaderById.get(id);
  const pending = load
    ? load().then((module) => LessonBodySchema.parse(module.default))
    : Promise.resolve(null);
  cache.set(id, pending);
  return pending;
}

export async function loadLessons(ids: string[]): Promise<LessonBody[]> {
  const bodies = await Promise.all(ids.map((id) => loadLesson(id)));
  return bodies.filter((body): body is LessonBody => body !== null);
}
