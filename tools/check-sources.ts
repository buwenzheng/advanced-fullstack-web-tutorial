import { SOURCES } from '../web/scripts/course/sources.js';

const TIMEOUT_MS = 15_000;

async function probe(url: string): Promise<string | null> {
  for (const method of ['HEAD', 'GET'] as const) {
    try {
      const response = await fetch(url, {
        method,
        redirect: 'follow',
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { 'user-agent': 'course-source-check/1.0' },
      });
      if (response.ok) return null;
      // Some hosts reject HEAD but serve GET.
      if (method === 'GET') return `HTTP ${response.status}`;
    } catch (error) {
      if (method === 'GET') return error instanceof Error ? error.message : String(error);
    }
  }
  return 'unreachable';
}

const results = await Promise.all(
  SOURCES.map(async (source) => ({ source, problem: await probe(source.url) })),
);
const failed = results.filter((item) => item.problem);
for (const { source, problem } of results) {
  console.log(
    `${problem ? 'FAIL' : 'PASS'} ${source.id.padEnd(28)} ${source.url}${problem ? ` (${problem})` : ''}`,
  );
}
console.log(`INFO ${results.length - failed.length}/${results.length} sources reachable`);
process.exit(failed.length ? 1 : 0);
