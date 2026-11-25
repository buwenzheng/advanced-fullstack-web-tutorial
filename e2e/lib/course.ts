import { DOMAINS, LESSONS } from '../../web/scripts/course/blueprint';

export const PRIMARY_LESSON = 'event-loop-node';
export const SQL_LESSON = 'sql-join-groupby';
export const DIFF_LESSON = 'ai-diff-review';
export const RAG_LESSON = 'llm-rag-eval-safety';

export const ALL_ROUTES = [
  '#/',
  ...DOMAINS.map((domain) => `#/domain/${domain.id}`),
  ...LESSONS.map((lesson) => `#/learn/${lesson.id}`),
  '#/review',
  '#/report',
  '#/project',
  '#/method',
  '#/no-such-page',
];

export const KEY_PAGES = [
  '#/',
  '#/domain/backend-basics',
  '#/domain/dsa-foundations',
  '#/domain/system-architecture',
  `#/learn/${PRIMARY_LESSON}`,
  `#/learn/${SQL_LESSON}`,
  `#/learn/${DIFF_LESSON}`,
  `#/learn/${RAG_LESSON}`,
  '#/review',
  '#/report',
  '#/project',
  '#/method',
];

export { DOMAINS, LESSONS };
