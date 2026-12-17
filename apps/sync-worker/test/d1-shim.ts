import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

interface SqlJsStatement {
  bind(params?: unknown[]): void;
  step(): boolean;
  get(): unknown[];
  getAsObject(): Record<string, unknown>;
  getColumnNames(): string[];
  free(): void;
}

interface SqlJsDatabase {
  run(sql: string, params?: unknown[]): void;
  exec(sql: string): unknown[];
  prepare(sql: string): SqlJsStatement;
  close(): void;
}

type InitSqlJsFn = (opts: { wasmBinary: ArrayBuffer }) => Promise<{
  Database: new () => SqlJsDatabase;
}>;

const require = createRequire(import.meta.url);
let cachedInit: Promise<{ Database: new () => SqlJsDatabase }> | null = null;

async function loadSqlJs() {
  if (!cachedInit) {
    cachedInit = (async () => {
      const init = require('sql.js-fts5') as InitSqlJsFn;
      const wasmPath = require.resolve('sql.js-fts5/dist/sql-wasm.wasm');
      const buf = fs.readFileSync(wasmPath);
      const wasmBinary = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
      return init({ wasmBinary });
    })();
  }
  return cachedInit;
}

function makeMeta(): D1Meta & Record<string, unknown> {
  return {
    duration: 0,
    size_after: 0,
    rows_read: 0,
    rows_written: 0,
    last_row_id: 0,
    changed_db: true,
    changes: 0,
  };
}

class SqlJsD1PreparedStatement implements D1PreparedStatement {
  private readonly params: unknown[] = [];

  constructor(
    private readonly db: SqlJsDatabase,
    private readonly query: string,
    params: unknown[] = [],
  ) {
    this.params = params;
  }

  bind(...values: unknown[]): D1PreparedStatement {
    return new SqlJsD1PreparedStatement(this.db, this.query, values);
  }

  private execRows(): {
    columns: string[];
    arrays: unknown[][];
    objects: Record<string, unknown>[];
  } {
    const stmt = this.db.prepare(this.query);
    try {
      if (this.params.length > 0) {
        stmt.bind(this.params);
      }
      const columns = stmt.getColumnNames();
      const arrays: unknown[][] = [];
      const objects: Record<string, unknown>[] = [];
      while (stmt.step()) {
        arrays.push(stmt.get());
        objects.push(stmt.getAsObject());
      }
      return { columns, arrays, objects };
    } finally {
      stmt.free();
    }
  }

  async first<T = unknown>(colName?: string): Promise<T | null> {
    const { objects } = this.execRows();
    const row = objects[0];
    if (!row) return null;
    if (colName !== undefined) {
      return ((row[colName] as T | undefined) ?? null) as T | null;
    }
    return row as T;
  }

  async run<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    this.db.run(this.query, this.params);
    return { results: [], success: true, meta: makeMeta() };
  }

  async all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    const { objects } = this.execRows();
    return { results: objects as T[], success: true, meta: makeMeta() };
  }

  raw<T = unknown[]>(options: { columnNames: true }): Promise<[string[], ...T[]]>;
  raw<T = unknown[]>(options?: { columnNames?: false }): Promise<T[]>;
  async raw<T = unknown[]>(options?: { columnNames?: boolean }): Promise<unknown[]> {
    const { columns, arrays } = this.execRows();
    if (options?.columnNames) {
      return [columns, ...(arrays as T[])];
    }
    return arrays as T[];
  }
}

export async function createMigratedTestD1(): Promise<{ db: D1Database; close: () => void }> {
  const SQL = await loadSqlJs();
  const rawDb = new SQL.Database();
  const migrationSql = fs.readFileSync(
    path.resolve(import.meta.dirname, '../migrations/0001_init.sql'),
    'utf-8',
  );
  rawDb.exec(migrationSql);

  const d1 = {
    prepare(query: string): D1PreparedStatement {
      return new SqlJsD1PreparedStatement(rawDb, query);
    },
    async batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
      const results: D1Result<T>[] = [];
      for (const stmt of statements) {
        results.push(await stmt.all<T>());
      }
      return results;
    },
    async exec(query: string): Promise<D1ExecResult> {
      rawDb.exec(query);
      return { count: 1, duration: 0 };
    },
    async dump(): Promise<ArrayBuffer> {
      return new ArrayBuffer(0);
    },
  } as unknown as D1Database;

  return { db: d1, close: () => rawDb.close() };
}
