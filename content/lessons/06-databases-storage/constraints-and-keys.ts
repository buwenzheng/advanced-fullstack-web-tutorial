import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'constraints-and-keys',
  scenario:
    '注册接口只在前端检查邮箱格式。有人绕过页面直接打 API，写入了重复邮箱和空昵称；删除作者后，文章还挂着不存在的 author_id。报表一对账才发现“幽灵文章”。完整性如果只靠应用层自觉，漏一次就会留下脏数据。',
  objectives: [
    {
      text: '用主键、外键、UNIQUE、NOT NULL、CHECK 把完整性放到数据库边界',
      evidence: '写出能查出违约风险行的 SQL，并说明为何不能只靠前端校验',
    },
  ],
  activities: [
    {
      id: 'predict-frontend-only',
      kind: 'predict',
      title: '先猜一猜：只做前端校验，数据库会怎样？',
      prompt: '邮箱唯一只写在表单里，API 没有同等检查，表上也没有 UNIQUE。会发生什么？',
      options: [
        {
          id: 'opt-dup-email',
          label: '绕过页面的请求可以插入重复邮箱，登录和找回密码都会歧义',
          feedback: '对。完整性必须落在服务端和数据库约束。',
        },
        {
          id: 'opt-browser-enough',
          label: '用户都走页面，前端拦住就够了',
          feedback: 'API 始终可被直接调用。',
        },
      ],
      answer: 'opt-dup-email',
    },
    {
      id: 'explain-constraints',
      kind: 'explain',
      title: '机制拆解：约束是最后一道不会忘的闸',
      blocks: [
        {
          type: 'text',
          text: '主键保证一行可被稳定引用。UNIQUE 保证业务键不重复。NOT NULL 拒绝缺失必填值。CHECK 限制取值范围。外键保证引用的父行存在；删除策略要显式选择 RESTRICT、CASCADE 或 SET NULL，不能默认“先删了再说”。应用层校验负责给出友好错误，数据库约束负责即使有漏网请求也不让脏数据落地。',
        },
        {
          type: 'compare',
          left: {
            title: '约束该守住的',
            items: ['账号邮箱唯一', '订单金额不能为负', '文章必须指向存在的作者'],
          },
          right: {
            title: '约束替代不了的',
            items: ['复杂跨服务流程', '友好的表单提示文案', '授权：有外键不代表当前用户能改这行'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：不要用 CASCADE 图省事删掉用户的全部订单与审计记录。涉及账务和审计的父行删除应先归档或拒绝。SQLite 需开启 `PRAGMA foreign_keys = ON`，否则外键声明不会生效。',
        },
      ],
    },
    {
      id: 'sql-find-orphans',
      kind: 'sql',
      title: 'SQL：找出没有合法作者的文章',
      prompt:
        '表 `authors(id, email)` 与 `articles(id, author_id, title)`。请返回 `author_id` 在 authors 中不存在的文章，列出 `id` 与 `title`，按 `id` 升序。',
      schemaSummary: [
        { table: 'authors', columns: ['id', 'email'] },
        { table: 'articles', columns: ['id', 'author_id', 'title'] },
      ],
      starter: `SELECT id, title
FROM articles
ORDER BY id ASC;
`,
      checks: [
        {
          name: '找出悬空 author_id',
          ordered: true,
          seedSql: `
CREATE TABLE authors (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE);
CREATE TABLE articles (id INTEGER PRIMARY KEY, author_id INTEGER NOT NULL, title TEXT NOT NULL);
INSERT INTO authors(id, email) VALUES (1, 'a@example.com'), (2, 'b@example.com');
INSERT INTO articles(id, author_id, title) VALUES
  (10, 1, 'Indexed Search'),
  (11, 9, 'Orphan Draft'),
  (12, 2, 'Keys Matter');
`,
          expectedRows: [{ id: 11, title: 'Orphan Draft' }],
        },
        {
          name: '另一组种子里识别多篇幽灵文章',
          ordered: true,
          seedSql: `
CREATE TABLE authors (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE);
CREATE TABLE articles (id INTEGER PRIMARY KEY, author_id INTEGER NOT NULL, title TEXT NOT NULL);
INSERT INTO authors(id, email) VALUES (7, 'editor@example.com');
INSERT INTO articles(id, author_id, title) VALUES
  (1, 7, 'Owned'),
  (2, 8, 'Missing Parent'),
  (3, 0, 'Zero Author');
`,
          expectedRows: [
            { id: 2, title: 'Missing Parent' },
            { id: 3, title: 'Zero Author' },
          ],
        },
      ],
      hints: [
        '用 LEFT JOIN authors，再筛选 authors.id IS NULL。',
        '不要只查 author_id = 0，悬空 ID 不一定是 0。',
      ],
      solution: `SELECT articles.id, articles.title
FROM articles
LEFT JOIN authors ON authors.id = articles.author_id
WHERE authors.id IS NULL
ORDER BY articles.id ASC;
`,
    },
    {
      id: 'recall-constraints',
      kind: 'recall',
      title: '遮蔽回忆：约束和应用校验如何分工？',
      prompt: '合上讲解后回答：',
      checklist: ['为什么 UNIQUE 必须建在数据库', '外键开启失败时 SQLite 会怎样'],
    },
    {
      id: 'transfer-delete-author',
      kind: 'transfer',
      title: '迁移：删除作者时文章怎么办？',
      scenario: '作者申请注销，但其名下仍有已发布文章和审计记录。',
      prompt: '更稳妥的删除策略是？',
      options: [
        {
          id: 'opt-restrict',
          label: '外键 RESTRICT 或先转移/归档文章，禁止直接级联抹掉内容与审计',
          feedback: '对。账务与公开内容不能被一次注销悄悄删光。',
        },
        {
          id: 'opt-cascade-all',
          label: '作者一删，CASCADE 清掉全部文章和日志，省事',
          feedback: '这会破坏审计与公开引用。',
        },
      ],
      answer: 'opt-restrict',
    },
  ],
  review: {
    prompt: '复习约束：',
    checklist: ['数据库约束兜底', '删除策略要显式设计'],
    questions: [
      {
        id: 'q-pragma',
        prompt: 'SQLite 里声明了 FOREIGN KEY 但查询仍插入悬空引用，首先该检查什么？',
        options: [
          {
            id: 'a-pragma-on',
            label: '当前连接是否执行了 PRAGMA foreign_keys = ON',
            feedback: '正确。SQLite 默认可能不强制外键。',
          },
          {
            id: 'a-index',
            label: '是否缺少全文索引',
            feedback: '全文索引不负责外键 enforcement。',
          },
        ],
        answer: 'a-pragma-on',
      },
    ],
  },
  evidence: {
    task: '写出找出幽灵文章的 SQL，并通过两组 seed。',
    checklist: ['使用反连接或等价写法', '结果按 id 升序'],
  },
  sources: ['sqlite-docs', 'owasp-api-top-10'],
  updatedAt: '2026-12-17',
};

export default lesson;
