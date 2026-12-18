import type { CapstoneProject, Source, StageId, StagePlacement } from '@fullstack-lab/shared';
import rawExtras from '@generated/catalog-extras.json';

interface CatalogExtrasPayload {
  sources: Source[];
  capstone: CapstoneProject;
}

const extras = rawExtras as CatalogExtrasPayload;

export const SOURCES: Source[] = extras.sources;
export const CAPSTONE: CapstoneProject = extras.capstone;
export const SOURCE_MAP = new Map<string, Source>(SOURCES.map((s) => [s.id, s]));

let cachedPlacements: StagePlacement[] | null = null;

export async function loadStagePlacement(stageId: StageId): Promise<StagePlacement | null> {
  if (!cachedPlacements) {
    const mod = await import('@generated/placements.json');
    cachedPlacements = mod.default as StagePlacement[];
  }
  return cachedPlacements.find((item) => item.stage === stageId) ?? null;
}
