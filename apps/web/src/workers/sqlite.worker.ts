import initSqlJs from 'sql.js-fts5';
import type { SqlActivity } from '@fullstack-lab/shared';
import { evaluateSqlAgainstChecks, type SqlEvaluationReport } from '@fullstack-lab/shared/learning';

interface SqlWorkerRequest {
  id: number;
  sql: string;
  checks: SqlActivity['checks'];
  wasmUrl: string;
}

interface SqlWorkerResponse {
  id: number;
  ok: boolean;
  report?: SqlEvaluationReport;
  error?: string;
}

let sqlJsPromise: ReturnType<typeof initSqlJs> | null = null;

function getSqlJs(wasmUrl: string) {
  if (!sqlJsPromise) {
    sqlJsPromise = initSqlJs({
      locateFile: () => wasmUrl,
    });
  }
  return sqlJsPromise;
}

self.onmessage = async (event: MessageEvent<SqlWorkerRequest>) => {
  const { id, sql, checks, wasmUrl } = event.data;
  try {
    const SQL = await getSqlJs(wasmUrl);
    const report = evaluateSqlAgainstChecks(() => new SQL.Database(), sql, checks);
    const res: SqlWorkerResponse = {
      id,
      ok: report.ok,
      report,
    };
    self.postMessage(res);
  } catch (err) {
    const res: SqlWorkerResponse = {
      id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
    self.postMessage(res);
  }
};
