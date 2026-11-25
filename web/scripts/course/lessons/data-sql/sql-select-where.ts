import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'sql-select-where',
  scenario:
    '你在前端早就用熟了数组的 `.filter()`、`.sort()` 和 `.slice()`。其实 SQL 的基本查询就跟它们一模一样——只是换了一套英文关键字，而且能直接对几百万行数据发号施令。',
  objectives: [
    {
      text: '把数组的 filter/map/sort/slice 对应到 SQL 的 WHERE / SELECT / ORDER BY / LIMIT',
      evidence: '在浏览器内置 SQL 引擎写出排序与分页查询并通过测试',
    },
    {
      text: '避开初学者 90% 会踩的坑：NULL 不能用 = NULL 判断，必须用 IS NULL',
      evidence: '在 SQL 沙箱正确处理空值过滤',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '用户表 `users` 里有个新用户小李还没填城市（`city` 列是 `NULL`）。你运行 `SELECT name FROM users WHERE city = NULL`，能查到小李吗？',
      options: [
        {
          id: 'empty-result',
          label:
            '查不到！在 SQL 里 NULL 代表“未知”，任何值跟 NULL 做 = 比较结果都是未知（不匹配），必须写 IS NULL',
          feedback:
            '猜得太准了！这是 SQL 最著名的“三值逻辑”陷阱：`= NULL` 永远返回 0 行，必须用 `IS NULL` 或 `IS NOT NULL`。',
        },
        {
          id: 'finds-li',
          label: '能查到小李，因为 city 确实等于空',
          feedback:
            '在 JS 里 `null === null` 是 true，但在 SQL 里 NULL 表示“未知”，`未知 = 未知` 结果仍是未知，WHERE 不会放行。',
        },
      ],
      answer: 'empty-result',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '前端数组方法 ↔ SQL 查询语句对照表',
      blocks: [
        {
          type: 'text',
          text: '别死背 SQL 语法，把数据库表想象成一个对象数组 `rows`，每一句 SQL 子句就是你在前端天天写的链式调用：',
        },
        {
          type: 'compare',
          left: {
            title: '你熟悉的 JS 数组操作',
            items: [
              '.filter(row => row.price >= 50)',
              '.map(row => ({ id: row.id, name: row.name }))',
              '.sort((a, b) => b.price - a.price)',
              '.slice(offset, offset + limit)',
            ],
          },
          right: {
            title: '对应的 SQL 子句',
            items: [
              'WHERE price >= 50',
              'SELECT id, name',
              'ORDER BY price DESC',
              'LIMIT 10 OFFSET 0',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'tip',
          text: '记牢 SQL 的执行顺序：先 `FROM` 拿表 → 再 `WHERE` 过滤行 → 再 `ORDER BY` 排序 → `LIMIT` 截取 → 最后投影 `SELECT` 挑出你要的列。',
        },
      ],
    },
    {
      id: 'sql-lab',
      kind: 'sql',
      title: 'SQL 沙箱实战：过滤未填写城市的用户并分页',
      prompt:
        '表 `users(id, name, city, score)` 已建好。请写一条 SELECT 查询：找出**还没有填写城市（`city IS NULL`）且积分 `score >= 60`** 的用户，返回 `id` 和 `name` 两列，按 `score` **从高到低**排序，只取前 `2` 名。',
      schemaSummary: [{ table: 'users', columns: ['id', 'name', 'city', 'score'] }],
      starter:
        'SELECT id, name\nFROM users\nWHERE city = NULL AND score >= 60\nORDER BY score ASC\nLIMIT 2;',
      checks: [
        {
          name: '正确使用 IS NULL 且按 score 降序取前 2 条',
          ordered: true,
          seed: {
            users: [
              { id: 1, name: '小张', city: '上海', score: 95 },
              { id: 2, name: '小李', city: null, score: 70 },
              { id: 3, name: '小王', city: null, score: 90 },
              { id: 4, name: '小赵', city: null, score: 40 },
              { id: 5, name: '小周', city: null, score: 85 },
            ],
          },
          expectedRows: [
            { id: 3, name: '小王' },
            { id: 5, name: '小周' },
          ],
        },
      ],
      hints: [
        '把 `city = NULL` 改成 `city IS NULL`。',
        '从高到低排序要把 `ORDER BY score ASC` 改成 `ORDER BY score DESC`。',
      ],
      solution:
        'SELECT id, name\nFROM users\nWHERE city IS NULL AND score >= 60\nORDER BY score DESC\nLIMIT 2;',
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看前文，写出：1）为什么不能写 `WHERE phone = NULL`；2）SQL 查询里 `WHERE`、`ORDER BY`、`LIMIT` 的先后顺序。',
      checklist: [
        'SQL 中 NULL 代表未知值，用 = NULL 永远不会匹配任何行，必须用 IS NULL / IS NOT NULL',
        '先 FROM → WHERE（过滤）→ ORDER BY（排序）→ LIMIT/OFFSET（分页截取）',
        'DESC 是从大到小降序，ASC 是从小到大升序',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario: '你要实现列表“第 3 页，每页 20 条”的分页接口，按创建时间最新到最旧展示。',
      prompt: '哪条 SQL 子句能精确拿出第 3 页（第 41–60 条）？',
      options: [
        {
          id: 'page-3',
          label: 'ORDER BY created_at DESC LIMIT 20 OFFSET 40',
          feedback:
            '完全正确！第 1 页跳过 0 条，第 2 页跳过 20 条，第 3 页就是 OFFSET 40 LIMIT 20。',
        },
        {
          id: 'page-offset-3',
          label: 'ORDER BY created_at DESC LIMIT 20 OFFSET 3',
          feedback: 'OFFSET 跳过的是“行数”不是“页码”，OFFSET 3 只跳过了前 3 条记录。',
        },
      ],
      answer: 'page-3',
    },
  ],
  review: {
    prompt: '总结 SQL 单表查询四件套（SELECT/WHERE/ORDER BY/LIMIT）及 NULL 比较坑。',
    checklist: [
      'WHERE 相当于 filter',
      'IS NULL 判断空值',
      'ORDER BY DESC 降序 + LIMIT/OFFSET 分页',
    ],
    questions: [
      {
        id: 'q1',
        prompt: '下面哪条语句能正确查出“已经填了邮箱（email 不为空）”的用户？',
        options: [
          {
            id: 'is-not-null',
            label: 'SELECT * FROM users WHERE email IS NOT NULL',
            feedback: '正确。',
          },
          {
            id: 'ne-null',
            label: 'SELECT * FROM users WHERE email != NULL',
            feedback: '!= NULL 一样会返回空结果集，必须使用 IS NOT NULL。',
          },
        ],
        answer: 'is-not-null',
      },
    ],
  },
  evidence: {
    task: '用一条包含 WHERE、ORDER BY DESC 和 LIMIT 的 SQL 写出你产品里“最新 10 条动态”的查询。',
    checklist: ['包含过滤条件', '明确按时间或主键倒序并限制条数'],
  },
  sources: ['postgres-docs'],
  updatedAt: '2026-11-25',
};

export default lesson;
