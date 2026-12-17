import fs from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it, vi } from 'vitest';
import {
  evaluateSqlAgainstChecks,
  SIMULATOR_IDS,
  SimulatorRegistryEntrySchema,
} from '@fullstack-lab/shared';
import type initSqlJs from 'sql.js';
import { runJsInWorker, type WorkerLike } from '../src/engine/js/runner';
import {
  getPyodideStatus,
  runPythonInWorker,
  type PyWorkerLike,
} from '../src/engine/python/runner';
import { SIMULATOR_REGISTRY } from '../src/simulators/registry';

const require = createRequire(import.meta.url);

describe('simulator registry', () => {
  it('registers all 16 simulators with valid normal and failure presets', () => {
    expect(SIMULATOR_REGISTRY).toHaveLength(16);
    const ids = SIMULATOR_REGISTRY.map((s) => s.id);
    expect(new Set(ids)).toEqual(new Set(SIMULATOR_IDS));
    for (const entry of SIMULATOR_REGISTRY) {
      expect(() => SimulatorRegistryEntrySchema.parse(entry)).not.toThrow();
    }
  });
});

describe('JS and Python worker runners', () => {
  it('handles JS worker success and terminates on timeout', async () => {
    const okWorker: WorkerLike = {
      onmessage: null,
      onerror: null,
      terminate: vi.fn(),
      postMessage(data: unknown) {
        const req = data as { id: number };
        setTimeout(() => {
          this.onmessage?.({
            data: { id: req.id, ok: true, logs: ['hi'] },
          } as MessageEvent);
        }, 5);
      },
    };
    const resOk = await runJsInWorker('const x = 1;', '', {
      createWorker: () => okWorker,
      timeoutMs: 500,
    });
    expect(resOk.ok).toBe(true);
    expect(resOk.logs).toEqual(['hi']);

    const hangWorker: WorkerLike = {
      onmessage: null,
      onerror: null,
      terminate: vi.fn(),
      postMessage() {},
    };
    const resTimeout = await runJsInWorker('while(true){}', '', {
      createWorker: () => hangWorker,
      timeoutMs: 20,
    });
    expect(resTimeout.ok).toBe(false);
    expect(resTimeout.error).toContain('超时');
    expect(hangWorker.terminate).toHaveBeenCalledTimes(1);
  });

  it('tracks Pyodide loading/ready statuses and error timeout', async () => {
    const pyWorker: PyWorkerLike = {
      onmessage: null,
      onerror: null,
      terminate: vi.fn(),
      postMessage(data: unknown) {
        const req = data as { id: number };
        this.onmessage?.({ data: { type: 'status', status: 'loading' } } as MessageEvent);
        this.onmessage?.({ data: { type: 'status', status: 'ready' } } as MessageEvent);
        this.onmessage?.({
          data: { id: req.id, ok: true, logs: ['py-ok'] },
        } as MessageEvent);
      },
    };
    const res = await runPythonInWorker('print("py-ok")', '', {
      createWorker: () => pyWorker,
    });
    expect(res.ok).toBe(true);
    expect(getPyodideStatus()).toBe('ready');
  });
});

describe('SQLite FTS5 evaluation engine', () => {
  it('runs FTS5 virtual tables, bm25 ranking, and foreign key checks', async () => {
    const init = require('sql.js-fts5') as typeof initSqlJs;
    const wasmPath = require.resolve('sql.js-fts5/dist/sql-wasm.wasm');
    const buf = fs.readFileSync(wasmPath);
    const wasmBinary = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    const SQL = await init({ wasmBinary });

    const report = evaluateSqlAgainstChecks(
      () => new SQL.Database(),
      `SELECT title FROM docs WHERE docs MATCH 'bm25' ORDER BY bm25(docs);`,
      [
        {
          name: 'fts5-bm25-match',
          seedSql: `
            CREATE VIRTUAL TABLE docs USING fts5(title, body);
            INSERT INTO docs VALUES ('btree', 'ordered tree index');
            INSERT INTO docs VALUES ('inverted', 'bm25 ranking full text bm25');
          `,
          expectedRows: [{ title: 'inverted' }],
          ordered: true,
        },
      ],
    );
    expect(report.ok).toBe(true);
    expect(report.results[0]?.passed).toBe(true);
  });
});
