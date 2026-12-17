import type { SqlActivity } from '../schema/course';

export type SqlCheckValue = string | number | boolean | null;
export type SqlCheckRow = Record<string, SqlCheckValue>;

export interface SqlQueryExecResult {
  columns: string[];
  values: unknown[][];
}

export interface SqlDatabaseLike {
  run(sql: string): unknown;
  exec(sql: string): SqlQueryExecResult[];
  prepare(sql: string): {
    run(params?: (string | number | Uint8Array | null)[]): void;
    free(): void;
  };
  close(): void;
}

export interface SqlCheckItemResult {
  name: string;
  passed: boolean;
  expectedRows: SqlCheckRow[];
  actualRows?: SqlCheckRow[];
  error?: string;
}

export interface SqlEvaluationReport {
  ok: boolean;
  results: SqlCheckItemResult[];
}

export function normalizeSqlValue(v: unknown): SqlCheckValue {
  if (v === null || v === undefined) return null;
  if (v instanceof Uint8Array) {
    return Array.from(v)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  if (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') return v;
  return String(v);
}

export function seedCheckDatabase(db: SqlDatabaseLike, check: SqlActivity['checks'][number]): void {
  db.run('PRAGMA foreign_keys = ON;');
  if (check.seedSql) {
    db.exec(check.seedSql);
  }
  if (check.seed) {
    for (const [table, rows] of Object.entries(check.seed)) {
      if (rows.length === 0) continue;
      const firstRow = rows[0];
      if (!firstRow) continue;
      const cols = Object.keys(firstRow);
      if (cols.length === 0) continue;
      const placeholders = cols.map(() => '?').join(', ');
      const stmt = db.prepare(
        `INSERT INTO "${table}" (${cols.map((c) => `"${c}"`).join(', ')}) VALUES (${placeholders});`,
      );
      try {
        for (const row of rows) {
          stmt.run(
            cols.map((c) => {
              const val = row[c];
              if (typeof val === 'boolean') return val ? 1 : 0;
              return val ?? null;
            }),
          );
        }
      } finally {
        stmt.free();
      }
    }
  }
}

export function rowsFromExec(results: SqlQueryExecResult[]): SqlCheckRow[] {
  const last = results[results.length - 1];
  if (!last) return [];
  return last.values.map((vals) => {
    const obj: SqlCheckRow = {};
    for (const [idx, col] of last.columns.entries()) {
      obj[col] = normalizeSqlValue(vals[idx]);
    }
    return obj;
  });
}

function canonicalRowKey(row: SqlCheckRow): string {
  const sorted = Object.keys(row)
    .sort()
    .map((k) => [k, row[k]]);
  return JSON.stringify(sorted);
}

export function rowsMatch(
  actual: SqlCheckRow[],
  expected: SqlCheckRow[],
  ordered: boolean,
): boolean {
  if (actual.length !== expected.length) return false;
  if (ordered) {
    return actual.every((row, i) => {
      const exp = expected[i];
      return exp !== undefined && canonicalRowKey(row) === canonicalRowKey(exp);
    });
  }
  const actualSorted = actual.map(canonicalRowKey).sort();
  const expectedSorted = expected.map(canonicalRowKey).sort();
  return actualSorted.every((k, i) => k === expectedSorted[i]);
}

export function evaluateSqlAgainstChecks(
  createDb: () => SqlDatabaseLike,
  sqlText: string,
  checks: SqlActivity['checks'],
): SqlEvaluationReport {
  const results: SqlCheckItemResult[] = [];
  let allPassed = true;

  for (const check of checks) {
    const db = createDb();
    try {
      seedCheckDatabase(db, check);
      const execOut = db.exec(sqlText);
      const actualRows = rowsFromExec(execOut);
      const passed = rowsMatch(actualRows, check.expectedRows, Boolean(check.ordered));
      if (!passed) allPassed = false;
      results.push({
        name: check.name,
        passed,
        expectedRows: check.expectedRows,
        actualRows,
        ...(passed ? {} : { error: '查询结果与预期行不匹配' }),
      });
    } catch (err) {
      allPassed = false;
      results.push({
        name: check.name,
        passed: false,
        expectedRows: check.expectedRows,
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      db.close();
    }
  }

  return { ok: allPassed, results };
}
