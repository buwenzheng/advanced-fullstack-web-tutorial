import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'sql-join-subquery-cte',
  scenario:
    '文章列表页先查 20 篇文章，再对每篇文章单独查作者名，一次请求打出 21 条 SQL。流量上来后数据库连接被 N+1 查询占满。另一处用 INNER JOIN 拉评论，没有评论的文章从列表里消失，产品以为“文章丢了”。',
  objectives: [
    {
      text: '用 JOIN、子查询和 CTE 一次取回关联数据，并分清 INNER 与 LEFT 对“没有匹配行”的影响',
      evidence: '写出保留无评论作者的联结查询，并通过两组 seed',
    },
  ],
  activities: [
    {
      id: 'predict-inner-join',
      kind: 'predict',
      title: '先猜一猜：INNER JOIN 评论表会怎样对待零评论文章？',
      prompt: '文章列表 `articles INNER JOIN comments`。没有评论的文章会怎样？',
      options: [
        {
          id: 'opt-drop',
          label: '这些文章不会出现在结果里，因为 INNER JOIN 只保留匹配成功的行',
          feedback: '对。要保留“没有评论”的文章，应使用 LEFT JOIN。',
        },
        {
          id: 'opt-null-comment',
          label: '文章还在，评论字段自动为 NULL',
          feedback: '那是 LEFT JOIN 的行为。',
        },
      ],
      answer: 'opt-drop',
    },
    {
      id: 'explain-join',
      kind: 'explain',
      title: '机制拆解：一次联结，消灭 N+1',
      blocks: [
        {
          type: 'text',
          text: 'N+1 是先查主列表，再对每一行发一条关联查询。正确做法是用 JOIN 或 `WHERE id IN (...)` 一次取回。CTE（`WITH ... AS`）把中间结果命名，让复杂查询可读。窗口函数如 `COUNT(*) OVER (PARTITION BY article_id)` 能在保留明细行的同时给出分组统计，适合“每篇文章带评论数”这种列表。',
        },
        {
          type: 'compare',
          left: {
            title: 'INNER JOIN',
            items: [
              '只保留两边都匹配的行',
              '适合“必须有作者的文章”这类强依赖',
              '会丢掉没有匹配的主行',
            ],
          },
          right: {
            title: 'LEFT JOIN',
            items: ['保留左表全部行', '右表缺失时右列是 NULL', '适合列表页展示“可能还没有评论”'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：不要在循环里查数据库。也不要为了“一条 SQL 走天下”写出无法解释的多层子查询；CTE 的价值是可读和可测。权限过滤仍要写进每一层会返回数据的查询。',
        },
      ],
    },
    {
      id: 'sql-left-join-comments',
      kind: 'sql',
      title: 'SQL：文章列表带评论数',
      prompt:
        '表 `articles(id, title)`、`comments(id, article_id)`。返回每篇文章的 `id`、`title`、`comment_count`。没有评论的文章也要出现，计数为 0。按文章 `id` 升序。',
      schemaSummary: [
        { table: 'articles', columns: ['id', 'title'] },
        { table: 'comments', columns: ['id', 'article_id'] },
      ],
      starter: `SELECT articles.id, articles.title, COUNT(comments.id) AS comment_count
FROM articles
INNER JOIN comments ON comments.article_id = articles.id
GROUP BY articles.id, articles.title
ORDER BY articles.id ASC;
`,
      checks: [
        {
          name: '保留零评论文章',
          ordered: true,
          seedSql: `
CREATE TABLE articles (id INTEGER PRIMARY KEY, title TEXT NOT NULL);
CREATE TABLE comments (id INTEGER PRIMARY KEY, article_id INTEGER NOT NULL);
INSERT INTO articles(id, title) VALUES (1, 'Join Basics'), (2, 'No Comments'), (3, 'Two Notes');
INSERT INTO comments(id, article_id) VALUES (10, 1), (11, 3), (12, 3);
`,
          expectedRows: [
            { id: 1, title: 'Join Basics', comment_count: 1 },
            { id: 2, title: 'No Comments', comment_count: 0 },
            { id: 3, title: 'Two Notes', comment_count: 2 },
          ],
        },
        {
          name: '另一组种子全部无评论',
          ordered: true,
          seedSql: `
CREATE TABLE articles (id INTEGER PRIMARY KEY, title TEXT NOT NULL);
CREATE TABLE comments (id INTEGER PRIMARY KEY, article_id INTEGER NOT NULL);
INSERT INTO articles(id, title) VALUES (5, 'Quiet'), (6, 'Also Quiet');
`,
          expectedRows: [
            { id: 5, title: 'Quiet', comment_count: 0 },
            { id: 6, title: 'Also Quiet', comment_count: 0 },
          ],
        },
      ],
      hints: ['用 LEFT JOIN comments。', 'COUNT(comments.id) 在右表缺失时会计成 0。'],
      solution: `SELECT articles.id, articles.title, COUNT(comments.id) AS comment_count
FROM articles
LEFT JOIN comments ON comments.article_id = articles.id
GROUP BY articles.id, articles.title
ORDER BY articles.id ASC;
`,
    },
    {
      id: 'recall-join',
      kind: 'recall',
      title: '遮蔽回忆：N+1 和 JOIN 类型',
      prompt: '合上讲解后回答：',
      checklist: ['N+1 为什么会打满连接', '何时必须 LEFT JOIN'],
    },
    {
      id: 'transfer-author-list',
      kind: 'transfer',
      title: '迁移：作者列表要带文章数',
      scenario: '有的作者还没发文，运营仍要在列表里看到他们。',
      prompt: '查询该怎么写？',
      options: [
        {
          id: 'opt-left-authors',
          label: 'authors LEFT JOIN articles，再按作者聚合，零文章作者计数为 0',
          feedback: '对。主实体在左表。',
        },
        {
          id: 'opt-inner-authors',
          label: 'INNER JOIN 即可，没发文的作者本来也不重要',
          feedback: '这会把未发文作者从运营列表抹掉。',
        },
      ],
      answer: 'opt-left-authors',
    },
  ],
  review: {
    prompt: '复习联结查询：',
    checklist: ['LEFT 保留左表', '禁止循环查询'],
    questions: [
      {
        id: 'q-cte',
        prompt: 'CTE 最主要的工程价值是什么？',
        options: [
          {
            id: 'a-readable',
            label: '给中间结果起名，让复杂查询可分段理解和测试',
            feedback: '正确。',
          },
          {
            id: 'a-always-faster',
            label: 'CTE 一定比子查询更快',
            feedback: '可读性是主收益，性能取决于优化器与写法。',
          },
        ],
        answer: 'a-readable',
      },
    ],
  },
  evidence: {
    task: '完成带评论数的文章列表 SQL。',
    checklist: ['零评论文章仍返回', '计数正确'],
  },
  sources: ['sqlite-docs', 'system-design-primer'],
  updatedAt: '2026-12-17',
};

export default lesson;
