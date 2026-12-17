import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { LESSONS, STAGES } from '../content/blueprint';
import { stageDirName, validateLessonContent } from './lib/lesson-runner';

async function main(): Promise<void> {
  const lessonId = process.argv[2];
  if (!lessonId) {
    console.error('用法：pnpm validate:lesson <lesson-id>');
    process.exit(1);
  }

  const summary = LESSONS.find((l) => l.id === lessonId);
  if (!summary) {
    console.error(`未在 blueprint 中找到课程 ID: ${lessonId}`);
    process.exit(1);
  }
  const stage = STAGES.find((s) => s.id === summary.stage);
  if (!stage) {
    console.error(`未找到对应阶段: ${summary.stage}`);
    process.exit(1);
  }

  const targetFile = path.resolve(
    'content/lessons',
    stageDirName(stage.order, stage.id),
    `${summary.id}.ts`,
  );
  if (!fs.existsSync(targetFile)) {
    console.error(`课程文件不存在: ${targetFile}`);
    process.exit(1);
  }

  const mod = (await import(pathToFileURL(targetFile).href)) as { default?: unknown };
  await validateLessonContent(mod.default, summary, targetFile);
  console.log(`单课校验通过：${summary.order}. ${summary.id} (${summary.title})`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
