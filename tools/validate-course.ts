import { readdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { CONCEPTS, DOMAINS, LESSONS } from '../web/scripts/course/blueprint.js';
import { CAPSTONE } from '../web/scripts/course/project.js';
import { LessonBodySchema, type LessonBody } from '../web/scripts/course/schema.js';
import { SOURCES } from '../web/scripts/course/sources.js';
import { codeActivityIssues, validateCourse } from '../web/scripts/course/validate.js';

const ROOT = 'web/scripts/course/lessons';

const bodies: Record<string, unknown> = {};
for (const domain of readdirSync(ROOT)) {
  for (const file of readdirSync(path.join(ROOT, domain))) {
    if (!file.endsWith('.ts')) continue;
    const id = file.replace(/\.ts$/, '');
    const module = (await import(pathToFileURL(path.resolve(ROOT, domain, file)).href)) as { default: unknown };
    bodies[id] = module.default;
    const summary = LESSONS.find((lesson) => lesson.id === id);
    if (summary && summary.domain !== domain) {
      console.error(`FAIL ${id}: 文件位于 ${domain}，摘要领域为 ${summary.domain}`);
      process.exitCode = 1;
    }
  }
}

const issues = validateCourse({
  domains: DOMAINS,
  concepts: CONCEPTS,
  sources: SOURCES,
  lessons: LESSONS,
  bodies,
  project: CAPSTONE,
});
const parsed = Object.values(bodies)
  .map((body) => LessonBodySchema.safeParse(body))
  .filter((result) => result.success)
  .map((result) => result.data as LessonBody);
issues.push(...(await codeActivityIssues(parsed)));

for (const domain of DOMAINS) {
  const inDomain = LESSONS.filter((lesson) => lesson.domain === domain.id);
  const ready = inDomain.filter((lesson) => lesson.status === 'ready').length;
  console.log(`INFO ${domain.id.padEnd(18)} ready ${ready}/${inDomain.length}`);
}
const ready = LESSONS.filter((lesson) => lesson.status === 'ready').length;
console.log(`INFO total ready ${ready}/${LESSONS.length}, code activities checked`);

if (issues.length) {
  for (const issue of issues) console.error(`FAIL ${issue}`);
  process.exit(1);
}
console.log('PASS course contract');
