import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { LessonBodySchema, type LessonBody } from '@fullstack-lab/shared';
import { CAPSTONE, CONCEPTS, LESSONS, STAGES } from '../content/blueprint';
import { STAGE_PLACEMENTS } from '../content/placements';
import { SOURCES } from '../content/sources';
import { stageDirName } from './lib/lesson-runner';

const require = createRequire(import.meta.url);

function syncSqliteWasmAsset(): void {
  const srcWasm = require.resolve('sql.js-fts5/dist/sql-wasm.wasm');
  const destDir = path.resolve('apps/web/public/wasm');
  fs.mkdirSync(destDir, { recursive: true });
  fs.copyFileSync(srcWasm, path.join(destDir, 'sql-wasm.wasm'));
}

function collectLessonFiles(): string[] {
  const root = path.resolve('content/lessons');
  if (!fs.existsSync(root)) return [];
  const files: string[] = [];
  for (const stageEntry of fs.readdirSync(root, { withFileTypes: true })) {
    if (!stageEntry.isDirectory()) continue;
    const stagePath = path.join(root, stageEntry.name);
    for (const fileEntry of fs.readdirSync(stagePath, { withFileTypes: true })) {
      if (fileEntry.isFile() && fileEntry.name.endsWith('.ts')) {
        files.push(path.join(stagePath, fileEntry.name));
      }
    }
  }
  return files.sort((a, b) => a.localeCompare(b));
}

function extractSearchText(lesson: LessonBody): string {
  const chunks: string[] = [lesson.scenario, ...lesson.objectives.map((o) => o.text)];
  for (const act of lesson.activities) {
    if ('title' in act && typeof act.title === 'string') chunks.push(act.title);
    if ('prompt' in act && typeof act.prompt === 'string') chunks.push(act.prompt);
    if (act.kind === 'explain') {
      for (const b of act.blocks) {
        if (b.type === 'text' || b.type === 'callout') chunks.push(b.text);
        else if (b.type === 'list') chunks.push(...b.items);
        else if (b.type === 'compare') {
          chunks.push(b.left.title, ...b.left.items, b.right.title, ...b.right.items);
        } else if (b.type === 'flow') {
          chunks.push(b.caption, ...b.nodes);
        }
      }
    }
  }
  return chunks.join(' ').replace(/\s+/g, ' ').trim().slice(0, 1200);
}

async function main(): Promise<void> {
  const stageMap = new Map(STAGES.map((s) => [s.id, s]));
  const lessonMap = new Map(LESSONS.map((l) => [l.id, l]));
  const files = collectLessonFiles();

  const authoredIds: string[] = [];
  const loaderEntries: string[] = [];
  const authoredTextMap = new Map<string, string>();
  const generatedDir = path.resolve('content/generated');
  fs.mkdirSync(generatedDir, { recursive: true });

  for (const absFile of files) {
    const mod = (await import(pathToFileURL(absFile).href)) as { default?: unknown };
    const parsed = LessonBodySchema.parse(mod.default);
    const summary = lessonMap.get(parsed.id);
    if (!summary) {
      throw new Error(`未在 blueprint 中找到课程: ${parsed.id} (${absFile})`);
    }
    const stage = stageMap.get(summary.stage);
    if (!stage) {
      throw new Error(`未知阶段: ${summary.stage}`);
    }
    const expectedRel = path.join(stageDirName(stage.order, stage.id), `${summary.id}.ts`);
    const actualRel = path.relative(path.resolve('content/lessons'), absFile);
    if (actualRel !== expectedRel) {
      throw new Error(`文件路径不规范：应为 ${expectedRel}，实际为 ${actualRel}`);
    }

    authoredIds.push(parsed.id);
    authoredTextMap.set(parsed.id, extractSearchText(parsed));
    const importRel = path.relative(generatedDir, absFile).replace(/\\/g, '/').replace(/\.ts$/, '');
    loaderEntries.push(`  '${parsed.id}': () => import('${importRel}'),`);
  }

  const catalog = {
    stages: STAGES,
    lessons: LESSONS,
    concepts: CONCEPTS,
    authoredLessonIds: authoredIds,
  };

  const catalogExtras = {
    sources: SOURCES,
    capstone: CAPSTONE,
  };

  const searchIndex = LESSONS.map((l) => ({
    id: l.id,
    order: l.order,
    stage: l.stage,
    title: l.title,
    lede: l.lede,
    focus: l.focus,
    tracks: l.tracks,
    authored: authoredTextMap.has(l.id),
    bodyText: authoredTextMap.get(l.id) ?? '',
  }));

  fs.writeFileSync(
    path.join(generatedDir, 'catalog.json'),
    JSON.stringify(catalog, null, 2) + '\n',
    'utf-8',
  );
  fs.writeFileSync(
    path.join(generatedDir, 'catalog-extras.json'),
    JSON.stringify(catalogExtras, null, 2) + '\n',
    'utf-8',
  );
  fs.writeFileSync(
    path.join(generatedDir, 'placements.json'),
    JSON.stringify(STAGE_PLACEMENTS, null, 2) + '\n',
    'utf-8',
  );
  fs.writeFileSync(
    path.join(generatedDir, 'search-index.json'),
    JSON.stringify(searchIndex, null, 2) + '\n',
    'utf-8',
  );

  const loadersTs = `// 此文件由 tools/build-content.ts 自动生成，禁止手工修改！
import type { LessonBody } from '@fullstack-lab/shared';

export const LESSON_LOADERS: Record<string, () => Promise<{ default: LessonBody }>> = {
${loaderEntries.join('\n')}
};
`;
  fs.writeFileSync(path.join(generatedDir, 'lesson-loaders.ts'), loadersTs, 'utf-8');
  syncSqliteWasmAsset();

  console.log(
    `内容构建完成：已收录 ${authoredIds.length} / ${LESSONS.length} 节已编写课时，产物已输出至 content/generated/。`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
