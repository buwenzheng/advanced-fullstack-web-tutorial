import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { LESSONS, STAGES } from '../content/blueprint';
import { stageDirName, validateLessonContent } from './lib/lesson-runner';

async function main(): Promise<void> {
  const requireAll = process.argv.includes('--require-all');
  const stageMap = new Map(STAGES.map((s) => [s.id, s]));

  let authoredCount = 0;
  const missingIds: string[] = [];

  for (const summary of LESSONS) {
    const stage = stageMap.get(summary.stage);
    if (!stage) {
      throw new Error(`未知阶段: ${summary.stage}`);
    }
    const targetFile = path.resolve(
      'content/lessons',
      stageDirName(stage.order, stage.id),
      `${summary.id}.ts`,
    );
    if (!fs.existsSync(targetFile)) {
      missingIds.push(summary.id);
      continue;
    }

    const mod = (await import(pathToFileURL(targetFile).href)) as { default?: unknown };
    await validateLessonContent(mod.default, summary, targetFile);
    authoredCount += 1;
  }

  if (requireAll && missingIds.length > 0) {
    throw new Error(
      `尚有 ${missingIds.length} 节课程未完成编写：${missingIds.slice(0, 5).join(', ')}...`,
    );
  }

  console.log(
    `全量校验通过：已严格校验 ${authoredCount} 节已编写课程（总蓝图 ${LESSONS.length} 节）。`,
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
