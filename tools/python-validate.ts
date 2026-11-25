import { spawnSync } from 'node:child_process';
import type { CodeActivity, LessonBody } from '../web/scripts/course/schema.js';
import { PYTHON_LAB_EXECUTOR } from '../web/scripts/engine/python/harness.js';

const PY_RUNNER = `
import asyncio, sys
${PYTHON_LAB_EXECUTOR}

async def main():
    source = sys.stdin.read()
    outcome = await __lab_execute(source)
    print(json.dumps({'ok': outcome['ok'], 'results': outcome['results']}))

asyncio.run(main())
`;

function runLocalPython(code: string, tests: string): { ok: boolean; error?: string } {
  const combined = `${code}\n\n${tests}\n`;
  const res = spawnSync('python', ['-c', PY_RUNNER], {
    input: combined,
    encoding: 'utf8',
    timeout: 10_000,
  });
  if (res.error) {
    throw res.error;
  }
  const stdout = res.stdout?.trim();
  if (!stdout) {
    return { ok: false, error: res.stderr?.trim() || 'no output' };
  }
  try {
    const parsed = JSON.parse(stdout) as {
      ok: boolean;
      results: { name: string; ok: boolean; error?: string }[];
    };
    const failed = parsed.results
      .filter((r) => !r.ok)
      .map((r) => `${r.name}: ${r.error ?? ''}`)
      .join('; ');
    return { ok: parsed.ok, error: failed || undefined };
  } catch {
    return { ok: false, error: stdout };
  }
}

function hasPythonCli(): boolean {
  const probe = spawnSync('python', ['--version'], { encoding: 'utf8', timeout: 5_000 });
  return !probe.error && probe.status === 0;
}

export function pythonDualTrackIssues(bodies: LessonBody[]): {
  checkedCount: number;
  issues: string[];
} {
  const issues: string[] = [];
  const pythonAvailable = hasPythonCli();
  const codeActivities = bodies.flatMap((body) =>
    body.activities
      .filter((activity): activity is CodeActivity => activity.kind === 'code')
      .map((activity) => ({ lessonId: body.id, activity })),
  );

  for (const { lessonId, activity } of codeActivities) {
    if (!activity.python) {
      issues.push(
        `${lessonId}/${activity.id}: 缺少 Python 双轨实现（python: { starter, tests, solution }）`,
      );
      continue;
    }
    if (!pythonAvailable) continue;
    const solved = runLocalPython(activity.python.solution, activity.python.tests);
    if (!solved.ok) {
      issues.push(`${lessonId}/${activity.id}: Python 参考解未通过测试 ${solved.error ?? ''}`);
    }
    const starter = runLocalPython(activity.python.starter, activity.python.tests);
    if (starter.ok) {
      issues.push(`${lessonId}/${activity.id}: Python 起始代码不应直接通过测试`);
    }
  }

  return { checkedCount: codeActivities.length, issues };
}
