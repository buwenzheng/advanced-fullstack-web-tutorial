import type { Database as SqlJsDatabase, SqlJsStatic, SqlValue as RawSqlValue } from 'sql.js';

/**
 * 基于 sql.js（SQLite WebAssembly）的离线关系数据库引擎。
 * 浏览器端从 ./sql-wasm-browser.wasm 加载，Node/Vitest 测试环境直接读取 node_modules 中的 WASM。
 */
export type SqlValue = string | number | boolean | null | undefined;
export type SqlRow = Record<string, SqlValue>;

export interface Database {
  raw: SqlJsDatabase;
  close: () => void;
}

export interface QueryOutcome {
  kind: 'select' | 'explain' | 'create' | 'insert' | 'update' | 'delete' | 'drop' | 'other';
  message: string;
  columns: string[];
  rows: SqlRow[];
  affected?: number;
}

let enginePromise: Promise<SqlJsStatic> | null = null;

async function getSqlEngine(): Promise<SqlJsStatic> {
  if (enginePromise) return enginePromise;
  enginePromise = (async () => {
    const mod = await import('sql.js');
    const initSqlJs = (mod.default ?? mod) as unknown as (config?: {
      locateFile?: (file: string) => string;
      wasmBinary?: ArrayBuffer;
    }) => Promise<SqlJsStatic>;

    const nodeProcess = (
      globalThis as {
        process?: { versions?: { node?: string }; cwd?: () => string };
      }
    ).process;
    if (nodeProcess?.versions?.node && typeof nodeProcess.cwd === 'function') {
      const fsMod = (await import(/* @vite-ignore */ ['node', 'fs'].join(':'))) as {
        readFileSync: (filePath: string) => Uint8Array;
      };
      const pathMod = (await import(/* @vite-ignore */ ['node', 'path'].join(':'))) as {
        resolve: (...parts: string[]) => string;
      };
      const wasmPath = pathMod.resolve(nodeProcess.cwd(), 'node_modules/sql.js/dist/sql-wasm.wasm');
      const buf = fsMod.readFileSync(wasmPath);
      const wasmBinary = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
      return initSqlJs({ wasmBinary: wasmBinary as ArrayBuffer });
    }

    return initSqlJs({
      locateFile: (file: string) =>
        typeof document !== 'undefined' && document.baseURI
          ? new URL(file, document.baseURI).href
          : `./${file}`,
    });
  })();
  return enginePromise;
}

function inferColumnType(rows: SqlRow[], col: string): string {
  let hasInt = false;
  let hasFloat = false;
  for (const row of rows) {
    const val = row[col];
    if (val === null || val === undefined) continue;
    if (typeof val === 'number') {
      if (Number.isInteger(val)) hasInt = true;
      else hasFloat = true;
    } else if (typeof val === 'boolean') {
      hasInt = true;
    } else {
      return 'TEXT';
    }
  }
  if (hasFloat) return 'REAL';
  if (hasInt) return 'INTEGER';
  return 'TEXT';
}

function toBindValue(val: SqlValue): RawSqlValue {
  if (val === undefined) return null;
  if (typeof val === 'boolean') return val ? 1 : 0;
  return val;
}

export async function createDatabase(
  seed: Record<string, SqlRow[]> = {},
  schema: { table: string; columns: string[] }[] = [],
): Promise<Database> {
  const SQL = await getSqlEngine();
  const db = new SQL.Database();
  db.run('PRAGMA foreign_keys = ON;');
  const schemaMap = new Map(schema.map((item) => [item.table, item.columns]));

  for (const [tableName, rows] of Object.entries(seed)) {
    const safeTable = `"${tableName.replace(/"/g, '""')}"`;
    const colSet = new Set<string>();
    for (const row of rows) {
      for (const col of Object.keys(row)) colSet.add(col);
    }
    for (const col of schemaMap.get(tableName) ?? []) colSet.add(col);
    const cols = [...colSet];
    if (cols.length === 0) {
      db.run(`CREATE TABLE ${safeTable} (id INTEGER);`);
      continue;
    }
    const colDefs = cols
      .map((col) => `"${col.replace(/"/g, '""')}" ${inferColumnType(rows, col)}`)
      .join(', ');
    db.run(`CREATE TABLE ${safeTable} (${colDefs});`);

    if (rows.length === 0) continue;
    const placeholders = cols.map(() => '?').join(', ');
    const colList = cols.map((col) => `"${col.replace(/"/g, '""')}"`).join(', ');
    const stmt = db.prepare(`INSERT INTO ${safeTable} (${colList}) VALUES (${placeholders});`);
    try {
      for (const row of rows) {
        stmt.run(cols.map((col) => toBindValue(row[col])));
      }
    } finally {
      stmt.free();
    }
  }

  return {
    raw: db,
    close: () => db.close(),
  };
}

function detectKind(sql: string): QueryOutcome['kind'] {
  const cleaned = sql
    .replace(/--[^\n]*/g, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .trim();
  const first = cleaned.split(/\s+/)[0]?.toUpperCase() ?? '';
  if (first === 'SELECT' || first === 'WITH' || first === 'PRAGMA') return 'select';
  if (first === 'EXPLAIN') return 'explain';
  if (first === 'CREATE') return 'create';
  if (first === 'INSERT') return 'insert';
  if (first === 'UPDATE') return 'update';
  if (first === 'DELETE') return 'delete';
  if (first === 'DROP') return 'drop';
  return 'other';
}

export function runQuery(db: Database, sql: string): QueryOutcome {
  const trimmed = sql.trim();
  if (!trimmed) throw new Error('请输入要执行的 SQL 语句');

  const statements = trimmed
    .split(/;\s*(?=(?:[^']*'[^']*')*[^']*$)/)
    .map((s) => s.trim())
    .filter(Boolean);
  const lastStmt = statements.at(-1) ?? trimmed;
  const kind = detectKind(lastStmt);

  if (kind === 'select' || kind === 'explain') {
    const sets = db.raw.exec(trimmed);
    const last = sets.at(-1);
    if (!last) {
      return {
        kind,
        message: '返回 0 行',
        columns: [],
        rows: [],
      };
    }
    const columns = last.columns;
    const rows: SqlRow[] = last.values.map((vals) => {
      const row: SqlRow = {};
      columns.forEach((col, idx) => {
        if (!(col in row)) {
          row[col] = vals[idx] as SqlValue;
        }
      });
      return row;
    });
    return {
      kind,
      message: `返回 ${rows.length} 行`,
      columns,
      rows,
    };
  }

  db.raw.run(trimmed);
  const affected = db.raw.getRowsModified();
  return {
    kind,
    message: affected ? `执行成功，影响 ${affected} 行` : '执行成功',
    columns: [],
    rows: [],
    affected,
  };
}

function normalizeValue(val: SqlValue): string | number | boolean | null {
  if (val === undefined || val === null) return null;
  return val;
}

export function rowsEqual(
  actual: SqlRow[],
  expected: SqlRow[],
  actualColumns: string[] = [],
): boolean {
  if (actual.length !== expected.length) return false;
  if (expected.length === 0) return true;

  const actualLowerMap = new Map(actualColumns.map((col) => [col.toLowerCase(), col]));

  return expected.every((expRow, index) => {
    const actRow = actual[index];
    if (!actRow) return false;
    const actKeys = new Map(Object.keys(actRow).map((k) => [k.toLowerCase(), k]));
    return Object.entries(expRow).every(([key, expVal]) => {
      const lower = key.toLowerCase();
      const matchedKey = actKeys.get(lower) ?? actualLowerMap.get(lower) ?? key;
      if (!(matchedKey in actRow)) return false;
      const a = normalizeValue(actRow[matchedKey]);
      const e = normalizeValue(expVal);
      if (typeof a === 'number' && typeof e === 'number') {
        return Math.abs(a - e) < 1e-9;
      }
      return a === e;
    });
  });
}
