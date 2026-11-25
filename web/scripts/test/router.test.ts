import { describe, expect, it } from 'vitest';
import { matchRoutes } from 'react-router';
import { routes } from '../app/router';
import { DOMAINS, LESSONS } from '../course/blueprint';

const paths = [
  '/',
  ...DOMAINS.map((domain) => `/domain/${domain.id}`),
  ...LESSONS.map((lesson) => `/learn/${lesson.id}`),
  '/review',
  '/report',
  '/project',
  '/method',
];

describe('router', () => {
  it.each(paths)('matches %s', (path) => {
    expect(matchRoutes(routes, path)?.at(-1)?.route.path).not.toBe('*');
  });

  it.each(['/nope', '/lesson/m1-http', '/stage/m1', '/lab', '/learning/sliding-window'])(
    'sends retired or unknown path %s to the not-found page',
    (path) => {
      expect(matchRoutes(routes, path)?.at(-1)?.route.path).toBe('*');
    },
  );
});
