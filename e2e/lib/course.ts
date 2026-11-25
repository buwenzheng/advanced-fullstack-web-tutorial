import { DOMAINS, LESSONS } from '../../web/scripts/course/blueprint';

export const READY_LESSON = 'algo-sliding-window';
export const READY_CASES_LESSON = 'llm-rag-evaluation';
const PLANNED_LESSON = LESSONS.find((lesson) => lesson.status === 'planned')?.id;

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
  '#/domain/algorithms',
  `#/learn/${READY_LESSON}`,
  `#/learn/${READY_CASES_LESSON}`,
  ...(PLANNED_LESSON ? [`#/learn/${PLANNED_LESSON}`] : []),
  '#/review',
  '#/report',
  '#/project',
  '#/method',
];

export { DOMAINS, LESSONS };
