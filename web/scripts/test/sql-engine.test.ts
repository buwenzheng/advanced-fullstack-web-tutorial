import { describe, expect, it } from 'vitest';
import { createDatabase, rowsEqual, runQuery } from '../engine/sql/index.js';
import { executeSqlChecks } from '../engine/sql/runner.js';

const seed = () =>
  createDatabase({
    users: [
      { id: 1, name: 'Ada', city: 'Berlin' },
      { id: 2, name: 'Lin', city: 'Shanghai' },
      { id: 3, name: 'Kai', city: null },
    ],
    orders: [
      { id: 10, user_id: 1, amount: 30 },
      { id: 11, user_id: 1, amount: 20 },
      { id: 12, user_id: 2, amount: 50 },
    ],
  });

describe('sql.js (SQLite WASM) engine', () => {
  it('SELECT / WHERE / 大小写与别名', async () => {
    const db = await seed();
    try {
      const outcome = runQuery(db, "select id, name as who from users where name = 'Ada'");
      expect(outcome.kind).toBe('select');
      expect(outcome.columns).toEqual(['id', 'who']);
      expect(outcome.rows).toEqual([{ id: 1, who: 'Ada' }]);
      expect(outcome.message).toBe('返回 1 行');
    } finally {
      db.close();
    }
  });

  it('ORDER BY / LIMIT / OFFSET', async () => {
    const db = await seed();
    try {
      const outcome = runQuery(db, 'SELECT id FROM orders ORDER BY amount DESC LIMIT 1 OFFSET 1');
      expect(outcome.rows).toEqual([{ id: 10 }]);
      expect(runQuery(db, 'SELECT id FROM orders ORDER BY amount DESC LIMIT 2').rows).toEqual([
        { id: 12 },
        { id: 10 },
      ]);
      expect(runQuery(db, 'SELECT id FROM orders ORDER BY amount LIMIT 10 OFFSET 2').rows).toEqual([
        { id: 12 },
      ]);
    } finally {
      db.close();
    }
  });

  it('聚合、GROUP BY、HAVING、COALESCE 与 DISTINCT', async () => {
    const db = await seed();
    try {
      const summary = runQuery(
        db,
        'SELECT COUNT(*) AS n, SUM(amount) AS total, AVG(amount) AS avg, MIN(amount) AS lo, MAX(amount) AS hi FROM orders',
      );
      expect(summary.rows).toHaveLength(1);
      const row = summary.rows[0]!;
      expect(row.n).toBe(3);
      expect(row.total).toBe(100);
      expect(row.avg).toBeCloseTo(100 / 3);
      expect(row.lo).toBe(20);
      expect(row.hi).toBe(50);

      const grouped = runQuery(
        db,
        'SELECT user_id, COUNT(*) AS n FROM orders GROUP BY user_id HAVING n >= 2 ORDER BY user_id',
      );
      expect(grouped.columns).toEqual(['user_id', 'n']);
      expect(grouped.rows).toEqual([{ user_id: 1, n: 2 }]);

      expect(runQuery(db, 'SELECT DISTINCT user_id FROM orders ORDER BY user_id').rows).toEqual([
        { user_id: 1 },
        { user_id: 2 },
      ]);
      expect(runQuery(db, 'SELECT COUNT(DISTINCT user_id) AS n FROM orders').rows).toEqual([
        { n: 2 },
      ]);
    } finally {
      db.close();
    }
  });

  it('JOIN：LEFT JOIN 保留空行，COUNT(col) 计为 0，支持 COALESCE', async () => {
    const db = await seed();
    try {
      const left = runQuery(
        db,
        'SELECT u.id AS user_id, COUNT(o.id) AS orders, COALESCE(SUM(o.amount), 0) AS spent FROM users u LEFT JOIN orders o ON o.user_id = u.id GROUP BY u.id ORDER BY user_id',
      );
      expect(left.rows).toEqual([
        { user_id: 1, orders: 2, spent: 50 },
        { user_id: 2, orders: 1, spent: 50 },
        { user_id: 3, orders: 0, spent: 0 },
      ]);
    } finally {
      db.close();
    }
  });

  it('NULL 三值逻辑：只能通过 IS [NOT] NULL 匹配', async () => {
    const db = await seed();
    try {
      expect(runQuery(db, 'SELECT id FROM users WHERE city IS NULL').rows).toEqual([{ id: 3 }]);
      expect(runQuery(db, 'SELECT id FROM users WHERE city IS NOT NULL ORDER BY id').rows).toEqual([
        { id: 1 },
        { id: 2 },
      ]);
      expect(runQuery(db, 'SELECT id FROM users WHERE city = NULL').rows).toEqual([]);
    } finally {
      db.close();
    }
  });

  it('CREATE / 外键约束 / INSERT / UPDATE / DELETE / EXPLAIN QUERY PLAN', async () => {
    const db = await createDatabase({});
    try {
      expect(
        runQuery(db, 'CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT UNIQUE)').kind,
      ).toBe('create');
      expect(
        runQuery(
          db,
          'CREATE TABLE items (id INTEGER PRIMARY KEY, uid INTEGER REFERENCES users(id))',
        ).kind,
      ).toBe('create');
      runQuery(db, "INSERT INTO users (id, email) VALUES (1, 'a@b.com')");
      expect(() => runQuery(db, 'INSERT INTO items (id, uid) VALUES (10, 999)')).toThrow();
      expect(runQuery(db, 'INSERT INTO items (id, uid) VALUES (10, 1)').affected).toBe(1);
      expect(runQuery(db, 'EXPLAIN QUERY PLAN SELECT * FROM users WHERE id = 1').kind).toBe(
        'explain',
      );
      expect(runQuery(db, 'UPDATE items SET id = 11 WHERE uid = 1').affected).toBe(1);
      expect(runQuery(db, 'DELETE FROM items WHERE id = 11').affected).toBe(1);
      expect(() => runQuery(db, '   ')).toThrow('请输入要执行的 SQL 语句');
      expect(() => runQuery(db, 'SELECT FROM users')).toThrow();
    } finally {
      db.close();
    }
  });

  it('rowsEqual 对齐列名并忽略多余实际列', async () => {
    const db = await seed();
    try {
      const outcome = runQuery(db, 'SELECT id, name FROM users WHERE id = 1');
      expect(rowsEqual(outcome.rows, [{ ID: 1, Name: 'Ada' }], outcome.columns)).toBe(true);
      expect(rowsEqual(outcome.rows, [{ id: 1 }], outcome.columns)).toBe(true);
      expect(rowsEqual(outcome.rows, [{ id: 1, missing: 'x' }], outcome.columns)).toBe(false);
      expect(rowsEqual(outcome.rows, [{ id: 2, name: 'Ada' }], outcome.columns)).toBe(false);
    } finally {
      db.close();
    }
  });

  it('无序校验支持列顺序不同、大小写差异、额外列与 schema 列合并', async () => {
    const res = await executeSqlChecks(
      'SELECT city, name AS Name, id FROM users ORDER BY city DESC',
      [
        {
          name: 'unordered-columns',
          ordered: false,
          seed: {
            users: [
              { id: 1, name: 'Ada' },
              { id: 2, name: 'Lin', city: 'Shanghai' },
            ],
          },
          expectedRows: [
            { id: 2, name: 'Lin' },
            { id: 1, name: 'Ada' },
          ],
        },
      ],
      [{ table: 'users', columns: ['id', 'name', 'city'] }],
    );
    expect(res.ok).toBe(true);
  });
});
