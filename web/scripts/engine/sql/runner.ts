import { createDatabase, rowsEqual, runQuery, type QueryOutcome, type SqlRow } from './index.js';
import type { RunResult } from '../runner/protocol.js';

export type SqlCheck = {
  name: string;
  seed: Record<string, SqlRow[]>;
  expectedRows: SqlRow[];
  ordered?: boolean;
};

export async function executeSqlChecks(
  query: string,
  checks: SqlCheck[],
  schema: { table: string; columns: string[] }[] = [],
): Promise<RunResult & { preview?: QueryOutcome }> {
  const results: RunResult['results'] = [];
  let preview: QueryOutcome | undefined;
  const trimmed = query.trim();

  if (!trimmed) {
    return {
      ok: false,
      results: [{ name: 'SQL 语法检查', ok: false, error: '请先输入一条 SELECT 查询语句' }],
      logs: [],
    };
  }

  for (const check of checks) {
    let db: Awaited<ReturnType<typeof createDatabase>> | null = null;
    try {
      db = await createDatabase(check.seed, schema);
      const outcome = runQuery(db, trimmed);
      if (!preview) preview = outcome;
      if (outcome.kind !== 'select') {
        results.push({
          name: check.name,
          ok: false,
          error: `期望 SELECT 查询，实际执行了 ${outcome.kind}`,
        });
        continue;
      }
      const sortKeys = check.ordered ? [] : collectExpectedKeys(check.expectedRows);
      const actual = check.ordered ? outcome.rows : sortRows(outcome.rows, sortKeys);
      const expected = check.ordered ? check.expectedRows : sortRows(check.expectedRows, sortKeys);
      const ok = rowsEqual(actual, expected, outcome.columns);
      results.push({
        name: check.name,
        ok,
        error: ok
          ? undefined
          : `结果集不匹配：返回 ${outcome.rows.length} 行（期望 ${check.expectedRows.length} 行）`,
      });
    } catch (error) {
      results.push({
        name: check.name,
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      });
    } finally {
      db?.close();
    }
  }

  return {
    ok: results.length > 0 && results.every((item) => item.ok),
    results,
    logs: preview ? [{ level: 'log', text: preview.message }] : [],
    preview,
  };
}

function collectExpectedKeys(rows: SqlRow[]): string[] {
  const keys = new Set<string>();
  for (const row of rows) {
    for (const key of Object.keys(row)) keys.add(key.toLowerCase());
  }
  return [...keys].sort();
}

function canonicalRowKey(row: SqlRow, expectedKeys: string[]): string {
  const lowerMap = new Map(Object.entries(row).map(([k, v]) => [k.toLowerCase(), v]));
  const tuple = expectedKeys.map((key) => {
    const val = lowerMap.get(key);
    if (val === undefined || val === null) return null;
    if (typeof val === 'number') return Number(val.toFixed(9));
    return val;
  });
  return JSON.stringify(tuple);
}

function sortRows(rows: SqlRow[], expectedKeys: string[]): SqlRow[] {
  return [...rows].sort((a, b) =>
    canonicalRowKey(a, expectedKeys).localeCompare(canonicalRowKey(b, expectedKeys)),
  );
}
