import type { z } from 'zod';
import { executeSuite } from '../engine/runner/core.js';
import { executeSqlChecks } from '../engine/sql/runner.js';
import {
  ConceptSchema,
  DomainSchema,
  LessonBodySchema,
  LessonSummarySchema,
  PRACTICE_KINDS,
  ProjectSchema,
  SourceSchema,
  type Activity,
  type CodeActivity,
  type LessonBody,
  type SqlActivity,
} from './schema.js';

export type CourseInput = {
  domains: unknown[];
  concepts: unknown[];
  sources: unknown[];
  lessons: unknown[];
  bodies: Record<string, unknown>;
  project: unknown;
};

function parseAll<T>(label: string, items: unknown[], schema: z.ZodType<T>, issues: string[]): T[] {
  const parsed: T[] = [];
  items.forEach((item, index) => {
    const result = schema.safeParse(item);
    if (result.success) parsed.push(result.data);
    else {
      for (const issue of result.error.issues) {
        issues.push(`${label}[${index}].${issue.path.map(String).join('.')}: ${issue.message}`);
      }
    }
  });
  return parsed;
}

function duplicates(ids: string[]): string[] {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) repeated.add(id);
    seen.add(id);
  }
  return [...repeated];
}

function optionIssues(where: string, options: { id: string }[], answer: string): string[] {
  const issues = duplicates(options.map((option) => option.id)).map(
    (id) => `${where}: 选项 ID 重复 ${id}`,
  );
  if (!options.some((option) => option.id === answer))
    issues.push(`${where}: 答案 ${answer} 不在选项中`);
  return issues;
}

function activityIssues(lessonId: string, activity: Activity): string[] {
  const where = `${lessonId}/${activity.id}`;
  switch (activity.kind) {
    case 'predict':
    case 'incident':
    case 'transfer':
      return optionIssues(where, activity.options, activity.answer);
    case 'diff': {
      const issues = duplicates(activity.hunks.map((item) => item.id)).map(
        (id) => `${where}: Diff Hunk ID 重复 ${id}`,
      );
      if (!activity.hunks.some((item) => item.id === activity.buggyHunk)) {
        issues.push(`${where}: buggyHunk ${activity.buggyHunk} 不在 hunks 中`);
      }
      return issues;
    }
    default:
      return [];
  }
}

export function lessonFlowIssues(body: LessonBody): string[] {
  const issues: string[] = [];
  const { activities } = body;
  const kinds = activities.map((activity) => activity.kind);
  if (kinds[0] !== 'predict') issues.push(`${body.id}: 第一项活动必须是预测（先激活再讲解）`);
  if (!kinds.includes('explain')) issues.push(`${body.id}: 缺少最小讲解`);
  if (!kinds.some((kind) => PRACTICE_KINDS.has(kind)))
    issues.push(`${body.id}: 缺少可判定的实战练习`);
  const recallIndexes = kinds.flatMap((kind, index) => (kind === 'recall' ? [index] : []));
  if (recallIndexes.length !== 1) issues.push(`${body.id}: 必须恰好一项无提示回忆`);
  const recallIndex = recallIndexes[0] ?? -1;
  const transferIndexes = kinds.flatMap((kind, index) => (kind === 'transfer' ? [index] : []));
  if (!transferIndexes.length) issues.push(`${body.id}: 缺少迁移任务`);
  if (transferIndexes.some((index) => index < recallIndex)) {
    issues.push(`${body.id}: 迁移任务必须排在回忆之后`);
  }
  const firstPractice = kinds.findIndex((kind) => PRACTICE_KINDS.has(kind));
  if (recallIndex >= 0 && firstPractice > recallIndex)
    issues.push(`${body.id}: 练习应排在回忆之前`);
  issues.push(
    ...duplicates(activities.map((activity) => activity.id)).map(
      (id) => `${body.id}: 活动 ID 重复 ${id}`,
    ),
  );
  for (const activity of activities) issues.push(...activityIssues(body.id, activity));
  issues.push(
    ...duplicates(body.review.questions.map((question) => question.id)).map(
      (id) => `${body.id}: 复习题 ID 重复 ${id}`,
    ),
  );
  for (const question of body.review.questions) {
    issues.push(
      ...optionIssues(`${body.id}/review/${question.id}`, question.options, question.answer),
    );
  }
  return issues;
}

function cycleIssues(prerequisites: Map<string, string[]>): string[] {
  const state = new Map<string, 'visiting' | 'done'>();
  const issues: string[] = [];
  const visit = (id: string, path: string[]) => {
    const current = state.get(id);
    if (current === 'done') return;
    if (current === 'visiting') {
      issues.push(`概念先修存在环：${[...path, id].join(' → ')}`);
      return;
    }
    state.set(id, 'visiting');
    for (const next of prerequisites.get(id) ?? []) visit(next, [...path, id]);
    state.set(id, 'done');
  };
  for (const id of prerequisites.keys()) visit(id, []);
  return issues;
}

export function validateCourse(input: CourseInput): string[] {
  const issues: string[] = [];
  const domains = parseAll('domains', input.domains, DomainSchema, issues);
  const concepts = parseAll('concepts', input.concepts, ConceptSchema, issues);
  const sources = parseAll('sources', input.sources, SourceSchema, issues);
  const lessons = parseAll('lessons', input.lessons, LessonSummarySchema, issues);
  const projectResult = ProjectSchema.safeParse(input.project);
  if (!projectResult.success) {
    for (const issue of projectResult.error.issues) {
      issues.push(`project.${issue.path.map(String).join('.')}: ${issue.message}`);
    }
  }

  for (const [label, ids] of [
    ['领域', domains.map((item) => item.id)],
    ['概念', concepts.map((item) => item.id)],
    ['来源', sources.map((item) => item.id)],
    ['课时', lessons.map((item) => item.id)],
  ] as const) {
    issues.push(...duplicates([...ids]).map((id) => `${label} ID 重复：${id}`));
  }

  const domainIds = new Set(domains.map((item) => item.id));
  const conceptIds = new Set(concepts.map((item) => item.id));
  const sourceIds = new Set(sources.map((item) => item.id));
  const lessonIds = new Set(lessons.map((item) => item.id));

  for (const concept of concepts) {
    if (!domainIds.has(concept.domain)) issues.push(`${concept.id}: 未知领域 ${concept.domain}`);
    for (const prerequisite of concept.prerequisites) {
      if (!conceptIds.has(prerequisite)) issues.push(`${concept.id}: 未知先修 ${prerequisite}`);
    }
  }
  issues.push(...cycleIssues(new Map(concepts.map((item) => [item.id, item.prerequisites]))));

  const conceptUse = new Map<string, number>();
  for (const lesson of lessons) {
    conceptUse.set(lesson.concept, (conceptUse.get(lesson.concept) ?? 0) + 1);
    const concept = concepts.find((item) => item.id === lesson.concept);
    if (!concept) issues.push(`${lesson.id}: 未知概念 ${lesson.concept}`);
    else if (concept.domain !== lesson.domain) issues.push(`${lesson.id}: 课时与概念领域不一致`);
    if (!Object.prototype.hasOwnProperty.call(input.bodies, lesson.id)) {
      issues.push(`${lesson.id}: 缺少课时正文（零空壳策略要求全部课时可学）`);
    }
  }
  for (const concept of concepts) {
    if (conceptUse.get(concept.id) !== 1)
      issues.push(`${concept.id}: 每个概念必须且只能对应一个课时`);
  }
  for (const domain of domains) {
    if (!lessons.some((lesson) => lesson.domain === domain.id)) {
      issues.push(`${domain.id}: 每个领域至少一节课时`);
    }
  }

  for (const [id, raw] of Object.entries(input.bodies)) {
    if (!lessonIds.has(id)) issues.push(`正文 ${id} 没有对应课时摘要`);
    const result = LessonBodySchema.safeParse(raw);
    if (!result.success) {
      for (const issue of result.error.issues) {
        issues.push(`${id}.${issue.path.map(String).join('.')}: ${issue.message}`);
      }
      continue;
    }
    const body = result.data;
    if (body.id !== id) issues.push(`${id}: 正文 id 不一致（${body.id}）`);
    issues.push(...lessonFlowIssues(body));
    for (const source of body.sources) {
      if (!sourceIds.has(source)) issues.push(`${id}: 未知来源 ${source}`);
    }
  }

  if (projectResult.success) {
    const project = projectResult.data;
    issues.push(
      ...duplicates(project.milestones.map((item) => item.id)).map((id) => `里程碑 ID 重复：${id}`),
    );
    for (const milestone of project.milestones) {
      for (const lessonId of milestone.lessons) {
        if (!lessonIds.has(lessonId)) issues.push(`${milestone.id}: 未知课时 ${lessonId}`);
      }
    }
  }
  return issues;
}

export async function codeActivityIssues(bodies: LessonBody[]): Promise<string[]> {
  const issues: string[] = [];
  const codeActivities = bodies.flatMap((body) =>
    body.activities
      .filter((activity): activity is CodeActivity => activity.kind === 'code')
      .map((activity) => ({ lessonId: body.id, activity })),
  );
  for (const { lessonId, activity } of codeActivities) {
    const solved = await executeSuite(activity.solution, activity.tests);
    if (!solved.ok) {
      const failed = solved.results
        .filter((item) => !item.ok)
        .map((item) => `${item.name}: ${item.error ?? ''}`);
      issues.push(`${lessonId}/${activity.id}: 参考解未通过测试 ${failed.join('; ')}`);
    }
    const starter = await executeSuite(activity.starter, activity.tests);
    if (starter.ok) issues.push(`${lessonId}/${activity.id}: 起始代码不应直接通过测试`);
    if (activity.python) {
      if (activity.python.starter.trim() === activity.python.solution.trim()) {
        issues.push(`${lessonId}/${activity.id}: Python 起始代码与参考实现不能相同`);
      }
      if (!activity.python.tests.includes('__run(')) {
        issues.push(`${lessonId}/${activity.id}: Python 测试缺少 __run(...) 断言`);
      }
    }
  }
  return issues;
}

export async function sqlActivityIssues(bodies: LessonBody[]): Promise<string[]> {
  const issues: string[] = [];
  const sqlActivities = bodies.flatMap((body) =>
    body.activities
      .filter((activity): activity is SqlActivity => activity.kind === 'sql')
      .map((activity) => ({ lessonId: body.id, activity })),
  );
  for (const { lessonId, activity } of sqlActivities) {
    const solved = await executeSqlChecks(
      activity.solution,
      activity.checks,
      activity.schemaSummary,
    );
    if (!solved.ok) {
      const failed = solved.results
        .filter((item) => !item.ok)
        .map((item) => `${item.name}: ${item.error ?? ''}`);
      issues.push(`${lessonId}/${activity.id}: SQL 参考解未通过测试 ${failed.join('; ')}`);
    }
    const starter = await executeSqlChecks(
      activity.starter,
      activity.checks,
      activity.schemaSummary,
    );
    if (starter.ok) issues.push(`${lessonId}/${activity.id}: SQL 起始查询不应直接通过测试`);
  }
  return issues;
}
