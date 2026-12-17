import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'btree-index-explain',
  scenario:
    '文章表有 80 万行。列表接口按 `author_id` 过滤再按 `created_at` 排序，却只给 `created_at` 建了单列索引。EXPLAIN 显示仍在扫描大量行，P95 升到 1.8 秒。有人又给 `LIKE "%keyword%"` 加 B+ 树索引，发现根本用不上。',
  objectives: [
    {
      text: '理解 B+ 树索引如何缩小扫描范围，以及联合索引最左前缀与回表代价',
      evidence: '结合执行计划模拟器与 SQL，选出能命中过滤条件的查询',
    },
  ],
  activities: [
    {
      id: 'predict-leftmost',
      kind: 'predict',
      title: '先猜一猜：联合索引 (author_id, created_at) 能否服务只按 created_at 的查询？',
      prompt: '索引列顺序是 author_id 在前。查询只有 `WHERE created_at > ?` 时，通常会怎样？',
      options: [
        {
          id: 'opt-no-leftmost',
          label: '缺少最左列 author_id，这个联合索引通常无法高效定位',
          feedback: '对。最左前缀原则要求从左边第一列开始用。',
        },
        {
          id: 'opt-any-column',
          label: '联合索引里的每一列都能单独当独立索引',
          feedback: 'B+ 树按列顺序组织，跳过左列就失去有序定位。',
        },
      ],
      answer: 'opt-no-leftmost',
    },
    {
      id: 'explain-btree',
      kind: 'explain',
      title: '机制拆解：索引缩小范围，不是魔法加速',
      blocks: [
        {
          type: 'text',
          text: 'B+ 树把键排序后分层存放，叶子节点串成链表，适合等值、范围和排序。查询若只拿到二级索引里的列，可能还要回表取完整行。覆盖索引让查询所需列都在索引中，避免回表。前导模糊 `LIKE "%x"`、对索引列做函数、或类型不一致，都会让索引失效。用 `EXPLAIN QUERY PLAN` 看是 SEARCH 还是 SCAN。',
        },
        {
          type: 'compare',
          left: {
            title: '索引友好',
            items: ['等值或左闭右开范围', '联合索引按最左列过滤', '查询列尽量被索引覆盖'],
          },
          right: {
            title: '索引失效常见原因',
            items: ['前导通配符', '对列包函数后再比较', '低选择性列单独建索引，过滤不掉多少行'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：不是索引越多越好。每个索引都会拖慢写入并占用空间。先用 EXPLAIN 和慢查询证明，再加能服务真实 WHERE/ORDER BY 的索引。',
        },
      ],
    },
    {
      id: 'sim-query-plan',
      kind: 'simulator',
      title: '对照：索引定位与全表扫描',
      simulator: 'query-plan',
      presetId: 'plan-index-seek',
      failureMode: 'plan-seq-scan',
      prompt: '先看命中索引时的扫描行数，再注入前导通配或无法定位的查询，观察退化成全表扫描。',
      explorationGoal: '把 EXPLAIN 里的 SCAN/SEARCH 和真实扫描量对应起来。',
    },
    {
      id: 'sql-author-recent',
      kind: 'sql',
      title: 'SQL：取出某作者最近文章',
      prompt:
        '表 `articles(id, author_id, title, created_at)`。返回 `author_id = 7` 的文章 `id` 与 `title`，按 `created_at` 降序、`id` 降序。',
      schemaSummary: [{ table: 'articles', columns: ['id', 'author_id', 'title', 'created_at'] }],
      starter: `SELECT id, title
FROM articles
ORDER BY created_at DESC;
`,
      checks: [
        {
          name: '只返回作者 7 并按时间倒序',
          ordered: true,
          seedSql: `
CREATE TABLE articles (id INTEGER PRIMARY KEY, author_id INTEGER NOT NULL, title TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE INDEX idx_articles_author_created ON articles(author_id, created_at);
INSERT INTO articles(id, author_id, title, created_at) VALUES
  (1, 7, 'Older', '2026-01-01'),
  (2, 8, 'Other Author', '2026-03-01'),
  (3, 7, 'Newer', '2026-02-01');
`,
          expectedRows: [
            { id: 3, title: 'Newer' },
            { id: 1, title: 'Older' },
          ],
        },
        {
          name: '另一组种子过滤掉其他作者',
          ordered: true,
          seedSql: `
CREATE TABLE articles (id INTEGER PRIMARY KEY, author_id INTEGER NOT NULL, title TEXT NOT NULL, created_at TEXT NOT NULL);
INSERT INTO articles(id, author_id, title, created_at) VALUES
  (4, 7, 'Only Hit', '2026-04-01'),
  (5, 1, 'Skip', '2026-05-01');
`,
          expectedRows: [{ id: 4, title: 'Only Hit' }],
        },
      ],
      hints: ['WHERE author_id = 7', 'ORDER BY created_at DESC, id DESC'],
      solution: `SELECT id, title
FROM articles
WHERE author_id = 7
ORDER BY created_at DESC, id DESC;
`,
    },
    {
      id: 'recall-index',
      kind: 'recall',
      title: '遮蔽回忆：索引什么时候帮不上忙？',
      prompt: '合上讲解后回答：',
      checklist: ['最左前缀', '为什么前导 % 用不上 B+ 树'],
    },
    {
      id: 'transfer-index-choice',
      kind: 'transfer',
      title: '迁移：列表查询该建什么索引？',
      scenario: '查询固定为 `WHERE author_id = ? ORDER BY created_at DESC LIMIT 20`。',
      prompt: '更合适的索引是？',
      options: [
        {
          id: 'opt-composite',
          label: '联合索引 `(author_id, created_at)`，让过滤和排序走同一棵树',
          feedback: '对。这正好匹配最左过滤加后续排序。',
        },
        {
          id: 'opt-title-index',
          label: '给 title 建索引，因为标题看起来更常被搜索',
          feedback: '当前慢查询并没有按 title 过滤。',
        },
      ],
      answer: 'opt-composite',
    },
  ],
  review: {
    prompt: '复习索引：',
    checklist: ['EXPLAIN 看 SCAN/SEARCH', '按真实查询建联合索引'],
    questions: [
      {
        id: 'q-cover',
        prompt: '覆盖索引减少的是哪类代价？',
        options: [
          {
            id: 'a-lookup',
            label: '回表读取完整行的额外查找',
            feedback: '正确。',
          },
          {
            id: 'a-network',
            label: '浏览器到 CDN 的网络延迟',
            feedback: '那不是数据库回表。',
          },
        ],
        answer: 'a-lookup',
      },
    ],
  },
  evidence: {
    task: '完成作者最近文章查询，并在模拟器里对照扫描方式。',
    checklist: ['过滤 author_id', '排序稳定'],
  },
  sources: ['sqlite-docs', 'system-design-primer'],
  updatedAt: '2026-12-17',
};

export default lesson;
