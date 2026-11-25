import { describe, expect, it, vi } from 'vitest';
import {
  CONCEPTS,
  DOMAINS,
  LESSONS,
  getConcept,
  getDomain,
  getLesson,
  lessonForConcept,
  lessonsInDomain,
  prerequisiteLessons,
} from '../course/blueprint.js';
import { hasLessonBody, loadLesson, loadLessons } from '../course/lessons.js';
import { CAPSTONE } from '../course/project.js';
import { SOURCES } from '../course/sources.js';
import {
  codeActivityIssues,
  lessonFlowIssues,
  sqlActivityIssues,
  validateCourse,
} from '../course/validate.js';
import { pythonHarness } from '../engine/python/harness.js';
import { executeSqlChecks } from '../engine/sql/runner.js';

describe('course blueprint, loaders, and validation', () => {
  it('loads all 45 lesson bodies across 9 domains and passes full contract + JS/SQLite suite checks', async () => {
    expect(DOMAINS).toHaveLength(9);
    expect(LESSONS).toHaveLength(45);
    expect(getDomain('backend-basics')?.title).toContain('后端');
    expect(getDomain('system-architecture')?.title).toContain('架构');
    expect(getConcept('basics.what-is-backend')?.domain).toBe('backend-basics');
    expect(lessonForConcept('basics.what-is-backend')?.id).toBe('what-is-backend');
    expect(lessonsInDomain('dsa-foundations')).toHaveLength(6);
    expect(lessonsInDomain('dsa-algorithms')).toHaveLength(6);
    expect(lessonsInDomain('system-architecture')).toHaveLength(5);
    expect(lessonsInDomain('llm-engineering')).toHaveLength(4);
    expect(prerequisiteLessons(getLesson('http-anatomy')!).map((i) => i.id)).toEqual([
      'what-is-backend',
    ]);

    for (const lesson of LESSONS) {
      expect(hasLessonBody(lesson.id)).toBe(true);
    }
    expect(hasLessonBody('missing-lesson')).toBe(false);
    expect(await loadLesson('missing-lesson')).toBeNull();

    const loaded = await loadLessons(LESSONS.map((item) => item.id));
    expect(loaded).toHaveLength(45);
    const bodies = Object.fromEntries(loaded.map((body) => [body.id, body]));

    expect(
      validateCourse({
        domains: DOMAINS,
        concepts: CONCEPTS,
        sources: SOURCES,
        lessons: LESSONS,
        bodies,
        project: CAPSTONE,
      }),
    ).toEqual([]);
    expect(await codeActivityIssues(loaded)).toEqual([]);
    expect(await sqlActivityIssues(loaded)).toEqual([]);
  });

  it('catches invalid schema, duplicate IDs, prerequisite cycles, and broken flow', () => {
    const sample = {
      domains: DOMAINS,
      concepts: [
        { id: 'basics.a', domain: 'backend-basics', title: 'A', prerequisites: ['basics.b'] },
        { id: 'basics.b', domain: 'backend-basics', title: 'B', prerequisites: ['basics.a'] },
      ],
      sources: SOURCES,
      lessons: [
        {
          id: 'l-a',
          domain: 'backend-basics',
          concept: 'basics.a',
          title: 'A',
          lede: 'x',
          minutes: 10,
          focus: '机制模拟',
        },
        {
          id: 'l-b',
          domain: 'backend-basics',
          concept: 'basics.b',
          title: 'B',
          lede: 'x',
          minutes: 10,
          focus: '机制模拟',
        },
      ],
      bodies: {},
      project: { id: 'p', title: 'P', summary: 'S', milestones: [] },
    };
    const issues = validateCourse(sample);
    expect(issues.some((msg) => msg.includes('环'))).toBe(true);
    expect(issues.some((msg) => msg.includes('缺少课时正文'))).toBe(true);

    const flowIssues = lessonFlowIssues({
      id: 'bad',
      scenario: 's',
      objectives: [{ text: 't', evidence: 'e' }],
      activities: [
        {
          id: 'e',
          kind: 'explain',
          title: 'E',
          blocks: [{ type: 'text', text: 'x' }],
        },
        {
          id: 't',
          kind: 'transfer',
          title: 'T',
          scenario: 'sc',
          prompt: 'p',
          options: [
            { id: 'a', label: 'a', feedback: 'f' },
            { id: 'b', label: 'b', feedback: 'f' },
          ],
          answer: 'missing',
        },
        {
          id: 'r',
          kind: 'recall',
          title: 'R',
          prompt: 'p',
          checklist: ['1', '2'],
        },
        {
          id: 'd',
          kind: 'diff',
          title: 'D',
          prTitle: 'pr',
          prompt: 'p',
          hunks: [
            {
              id: 'h1',
              file: 'a.ts',
              header: '@@',
              lines: [
                { op: 'ctx', text: 'a' },
                { op: 'add', text: 'b' },
              ],
              feedback: 'f',
            },
            {
              id: 'h1',
              file: 'b.ts',
              header: '@@',
              lines: [
                { op: 'ctx', text: 'a' },
                { op: 'add', text: 'b' },
              ],
              feedback: 'f',
            },
          ],
          buggyHunk: 'nope',
        },
        {
          id: 'r',
          kind: 'recall',
          title: 'R2',
          prompt: 'p',
          checklist: ['1', '2'],
        },
      ],
      review: {
        prompt: 'p',
        checklist: ['1', '2'],
        questions: [
          {
            id: 'q1',
            prompt: 'p',
            options: [
              { id: 'a', label: 'a', feedback: 'f' },
              { id: 'a', label: 'b', feedback: 'f' },
            ],
            answer: 'z',
          },
        ],
      },
      evidence: { task: 't', checklist: ['c'] },
      sources: ['unknown'],
      updatedAt: '2026-11-25',
    });
    expect(flowIssues.length).toBeGreaterThan(4);
  });

  it('validates SQL runner edge cases and Python harness + worker errors', async () => {
    const empty = await executeSqlChecks('   ', []);
    expect(empty.ok).toBe(false);

    const nonSelect = await executeSqlChecks('DELETE FROM t', [
      { name: 'c1', seed: { t: [{ id: 1 }] }, expectedRows: [{ id: 1 }] },
    ]);
    expect(nonSelect.ok).toBe(false);

    const syntaxErr = await executeSqlChecks('SELECT * FROM missing_tbl', [
      { name: 'c1', seed: { t: [{ id: 1 }] }, expectedRows: [{ id: 1 }] },
    ]);
    expect(syntaxErr.ok).toBe(false);

    expect(pythonHarness([{ name: 't1', code: 'assert_eq(1, 1)' }])).toContain('__run("t1"');

    vi.resetModules();
    const py = await import('../engine/python/index.js');
    expect(py.pythonStatus()).toBe('idle');
    expect(py.pythonReady()).toBe(false);
    expect(py.pythonLoadError()).toBeNull();
    const unsub = py.onPythonStatus(() => {});
    unsub();
    await expect(py.runPythonTests('x = 1', '')).rejects.toThrow();
  });
});

describe('validateCourse extra branches & python worker', () => {
  it('detects duplicate IDs, bad references, and failing code/sql activity checks', async () => {
    const baseBody = (await loadLesson('event-loop-node'))!;
    const sqlBody = (await loadLesson('sql-join-groupby'))!;
    const dupIssues = validateCourse({
      domains: [...DOMAINS, { ...DOMAINS[0]!, id: 'backend-basics' }],
      concepts: [
        { id: 'basics.x', domain: 'unknown-domain', title: 'X', prerequisites: ['missing.req'] },
        { id: 'basics.x', domain: 'backend-basics', title: 'X', prerequisites: [] },
      ],
      sources: [...SOURCES, { ...SOURCES[0]! }],
      lessons: [
        {
          id: 'l1',
          domain: 'data-sql',
          concept: 'basics.x',
          title: 'T',
          lede: 'L',
          minutes: 10,
          focus: '机制模拟',
        },
        {
          id: 'l1',
          domain: 'backend-basics',
          concept: 'missing.c',
          title: 'T',
          lede: 'L',
          minutes: 10,
          focus: '机制模拟',
        },
      ],
      bodies: {
        orphan: baseBody,
        l1: { ...baseBody, id: 'mismatch', sources: ['nope'] },
        bad: { id: 'bad' },
      },
      project: {
        id: 'p',
        title: 'P',
        summary: 'S',
        milestones: [
          {
            id: 'm1',
            title: 'M',
            domain: 'backend-basics',
            lessons: ['no-lesson'],
            deliverable: 'd',
            checklist: ['a', 'b'],
          },
          {
            id: 'm1',
            title: 'M',
            domain: 'backend-basics',
            lessons: ['l1'],
            deliverable: 'd',
            checklist: ['a', 'b'],
          },
        ],
      },
    });
    expect(dupIssues.length).toBeGreaterThan(8);

    const brokenCodeBody = {
      ...baseBody,
      activities: baseBody.activities.map((a) =>
        a.kind === 'code'
          ? {
              ...a,
              solution: 'async function chunkedSum() { return { total: 0, yields: 0 }; }',
              starter: a.solution,
            }
          : a,
      ),
    };
    const codeErrs = await codeActivityIssues([brokenCodeBody]);
    expect(codeErrs).toHaveLength(2);

    const brokenSqlBody = {
      ...sqlBody,
      activities: sqlBody.activities.map((a) =>
        a.kind === 'sql' ? { ...a, solution: 'SELECT 1', starter: a.solution } : a,
      ),
    };
    const sqlErrs = await sqlActivityIssues([brokenSqlBody]);
    expect(sqlErrs).toHaveLength(2);
  });

  it('handles Python worker lifecycle (ready, run, error, fatal) with mocked Worker', async () => {
    vi.resetModules();
    const origWorker = globalThis.Worker;
    const origCreateUrl = URL.createObjectURL;
    const origRevokeUrl = URL.revokeObjectURL;
    const instances: MockWorker[] = [];

    class MockWorker {
      onmessage: ((e: MessageEvent) => void) | null = null;
      onerror: ((e: ErrorEvent) => void) | null = null;
      constructor() {
        instances.push(this);
      }
      postMessage(msg: { id: number }) {
        setTimeout(() => {
          this.onmessage?.({ data: { type: 'ready' } } as MessageEvent);
          this.onmessage?.({
            data: {
              id: msg.id,
              ok: true,
              payload: JSON.stringify({ results: [{ name: 't', ok: true }], logs: 'hi\n' }),
            },
          } as MessageEvent);
        }, 0);
      }
      terminate() {}
    }

    globalThis.Worker = MockWorker as unknown as typeof Worker;
    URL.createObjectURL = () => 'blob:mock';
    URL.revokeObjectURL = () => {};

    try {
      const py = await import('../engine/python/index.js');
      py.warmPython();
      const res = await py.runPythonTests('print("hi")', '');
      expect(res.results).toEqual([{ name: 't', ok: true }]);
      expect(res.logs).toEqual([{ level: 'log', text: 'hi' }]);
      expect(py.pythonReady()).toBe(true);
      expect(py.pythonStatus()).toBe('ready');

      instances[0]?.onmessage?.({ data: { type: 'fatal', error: 'boom' } } as MessageEvent);
      expect(py.pythonStatus()).toBe('error');
      expect(py.pythonLoadError()).toBe('boom');
      await expect(py.runPythonTests('x=1', '')).rejects.toThrow('boom');
    } finally {
      globalThis.Worker = origWorker;
      URL.createObjectURL = origCreateUrl;
      URL.revokeObjectURL = origRevokeUrl;
    }
  });
});
