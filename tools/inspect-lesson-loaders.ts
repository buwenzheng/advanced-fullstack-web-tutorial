import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { LESSONS } from '../content/blueprint';

function inspectSimulators(): void {
  const registryPath = path.resolve('apps/web/src/simulators/registry.ts');
  const source = fs.readFileSync(registryPath, 'utf-8');
  const simIds = [...source.matchAll(/^ {4}id: '([^']+)',$/gm)].map((match) => match[1]);
  if (simIds.length !== 16) {
    throw new Error(`模拟器数量不是 16：${simIds.length}`);
  }

  for (const simId of simIds) {
    if (!simId) continue;
    const start = source.indexOf(`id: '${simId}'`);
    const next = simIds
      .map((id) => source.indexOf(`id: '${id}'`))
      .filter((index) => index > start)
      .sort((a, b) => a - b)[0];
    const block = source.slice(start, next ?? source.length);
    if (!block.includes("mode: 'normal'") || !block.includes("mode: 'failure'")) {
      throw new Error(`模拟器 ${simId} 缺少常态或故障预设`);
    }
  }
}

async function main(): Promise<void> {
  const loadersPath = path.resolve('content/generated/lesson-loaders.ts');
  if (!fs.existsSync(loadersPath)) {
    throw new Error('未找到 content/generated/lesson-loaders.ts，请先运行 pnpm content:build');
  }

  const mod = (await import(pathToFileURL(loadersPath).href)) as {
    LESSON_LOADERS?: Record<string, () => Promise<{ default: { id: string } }>>;
  };
  const loaders = mod.LESSON_LOADERS;
  if (!loaders) {
    throw new Error('lesson-loaders.ts 未导出 LESSON_LOADERS');
  }

  if (LESSONS.length !== 108) {
    throw new Error(`蓝图课时数不是 108：${LESSONS.length}`);
  }

  const missing: string[] = [];
  for (const lesson of LESSONS) {
    const loader = loaders[lesson.id];
    if (!loader) {
      missing.push(lesson.id);
      continue;
    }
    const body = (await loader()).default;
    if (body.id !== lesson.id) {
      throw new Error(`loader ${lesson.id} 返回了不一致的正文 id=${body.id}`);
    }
  }

  if (missing.length > 0) {
    throw new Error(`缺少课程 loader：${missing.join(', ')}`);
  }

  if (Object.keys(loaders).length !== 108) {
    throw new Error(`loader 数量不是 108：${Object.keys(loaders).length}`);
  }

  inspectSimulators();
  console.log('巡检通过：108 个课程 loader 可加载，16 个模拟器均含常态与故障预设。');
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
