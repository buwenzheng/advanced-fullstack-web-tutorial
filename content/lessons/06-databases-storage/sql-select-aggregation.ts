import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'sql-select-aggregation',
  scenario:
    '运营看板要统计“每个作者已发布文章数”。SQL 写成 `COUNT(published_at)`，又把过滤条件放进 WHERE 时误伤 NULL。结果有的作者文章数偏少，有的分组在 HAVING 之前就被滤掉。更糟的是把 `COUNT(*)` 和 `COUNT(col)` 当成同一个函数。',
  objectives: [
    {
      text: '正确使用 WHERE、GROUP BY、HAVING，并分清 COUNT(*)、COUNT(col) 与 NULL 的关系',
      evidence: '写出按作者统计已发布文章数的聚合查询，并通过两组 seed',
    },
  ],
  activities: [
    {
      id: 'predict-count-null',
      kind: 'predict',
      title: '先猜一猜：COUNT(published_at) 会不会把未发布文章算进去？',
      prompt: '某作者有 3 篇文章，其中 1 篇 `published_at` 为 NULL。`COUNT(published_at)` 返回？',
      options: [
        {
          id: 'opt-count-two',
          label: '2。COUNT(col) 忽略该列为 NULL 的行',
          feedback: '对。要统计行数用 COUNT(*)，要统计非空值才用 COUNT(col)。',
        },
        {
          id: 'opt-count-three',
          label: '3。COUNT 总是数行数',
          feedback: '那是 COUNT(*) 的行为。',
        },
      ],
      answer: 'opt-count-two',
    },
    {
      id: 'explain-agg',
      kind: 'explain',
      title: '机制拆解：过滤发生在聚合前还是聚合后',
      blocks: [
        {
          type: 'text',
          text: '`WHERE` 在分组前过滤行，`HAVING` 在分组后过滤组。先 `WHERE published_at IS NOT NULL`，再 `GROUP BY author_id`，最后若只要“至少 2 篇”的作者，用 `HAVING COUNT(*) >= 2`。NULL 不等于任何值，包括不等于 NULL 自己；判断空值必须用 `IS NULL`。',
        },
        {
          type: 'compare',
          left: {
            title: 'WHERE',
            items: ['过滤原始行', '此时还没有聚合结果', '适合状态、时间范围、租户条件'],
          },
          right: {
            title: 'HAVING',
            items: ['过滤分组后的结果', '条件里可以出现 COUNT/SUM', '不能替代租户隔离这类行级条件'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：不要在应用里把全表拉回内存再分组。聚合应尽量下推到 SQL。涉及权限的行过滤必须在 WHERE 完成，不能指望 HAVING 或前端再筛。',
        },
      ],
    },
    {
      id: 'sql-author-counts',
      kind: 'sql',
      title: 'SQL：统计每位作者已发布文章数',
      prompt:
        '表 `articles(id, author_id, published_at)`。返回至少有 1 篇已发布文章的作者：`author_id` 与 `published_count`。只统计 `published_at IS NOT NULL` 的行，按 `author_id` 升序。',
      schemaSummary: [{ table: 'articles', columns: ['id', 'author_id', 'published_at'] }],
      starter: `SELECT author_id, COUNT(published_at) AS published_count
FROM articles
GROUP BY author_id;
`,
      checks: [
        {
          name: '忽略未发布并按作者汇总',
          ordered: true,
          seedSql: `
CREATE TABLE articles (id INTEGER PRIMARY KEY, author_id INTEGER NOT NULL, published_at TEXT);
INSERT INTO articles(id, author_id, published_at) VALUES
  (1, 2, '2026-01-01'),
  (2, 2, NULL),
  (3, 1, '2026-01-02'),
  (4, 1, '2026-01-03'),
  (5, 3, NULL);
`,
          expectedRows: [
            { author_id: 1, published_count: 2 },
            { author_id: 2, published_count: 1 },
          ],
        },
        {
          name: '另一组种子不含未发布作者',
          ordered: true,
          seedSql: `
CREATE TABLE articles (id INTEGER PRIMARY KEY, author_id INTEGER NOT NULL, published_at TEXT);
INSERT INTO articles(id, author_id, published_at) VALUES
  (10, 8, NULL),
  (11, 9, '2026-02-01'),
  (12, 9, '2026-02-02'),
  (13, 9, NULL);
`,
          expectedRows: [{ author_id: 9, published_count: 2 }],
        },
      ],
      hints: [
        '先 WHERE published_at IS NOT NULL，再 GROUP BY author_id。',
        'COUNT(*) 或 COUNT(published_at) 在已经排除 NULL 后结果相同。',
      ],
      solution: `SELECT author_id, COUNT(*) AS published_count
FROM articles
WHERE published_at IS NOT NULL
GROUP BY author_id
ORDER BY author_id ASC;
`,
    },
    {
      id: 'recall-agg',
      kind: 'recall',
      title: '遮蔽回忆：WHERE 和 HAVING 差在哪？',
      prompt: '合上讲解后回答：',
      checklist: ['COUNT(*) 与 COUNT(col) 对 NULL 的差别', '为什么租户过滤不能放到 HAVING'],
    },
    {
      id: 'transfer-having',
      kind: 'transfer',
      title: '迁移：只要高产作者',
      scenario: '看板改为“只显示已发布文章数 >= 5 的作者”。',
      prompt: '条件应写在哪里？',
      options: [
        {
          id: 'opt-having',
          label: '行级发布过滤仍放 WHERE，组级数量条件放 HAVING',
          feedback: '对。两个阶段职责不同。',
        },
        {
          id: 'opt-where-count',
          label: '把 COUNT(*) >= 5 写进 WHERE',
          feedback: 'WHERE 阶段还没有聚合结果。',
        },
      ],
      answer: 'opt-having',
    },
  ],
  review: {
    prompt: '复习聚合查询：',
    checklist: ['NULL 判断', 'WHERE 与 HAVING 分工'],
    questions: [
      {
        id: 'q-null-eq',
        prompt: '`WHERE published_at = NULL` 为什么得不到未发布行？',
        options: [
          {
            id: 'a-unknown',
            label: '与 NULL 比较结果是未知，WHERE 不会保留这些行',
            feedback: '正确。应写 IS NULL。',
          },
          {
            id: 'a-syntax',
            label: '因为 SQL 语法不允许 NULL 出现在等号右边',
            feedback: '语法允许，但语义不是“相等”。',
          },
        ],
        answer: 'a-unknown',
      },
    ],
  },
  evidence: {
    task: '完成作者发文统计 SQL，并通过两组 seed。',
    checklist: ['排除未发布', '按 author_id 升序'],
  },
  sources: ['sqlite-docs', 'python-docs'],
  updatedAt: '2026-12-17',
};

export default lesson;
