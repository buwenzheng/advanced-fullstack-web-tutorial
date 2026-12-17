import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'fts-inverted-index',
  scenario:
    "你在做一个个人技术笔记库（和高级 RAG 混合检索底座），刚开始只写了一句 `WHERE body LIKE '%bm25%'`。结果文档涨到 15 万篇时，用户一搜词就把数据库 CPU 跑满 100%，哪怕标题里一字不差命中搜索词的文章也没有排在第一。",
  objectives: [
    {
      text: '看懂 B+ 树索引为什么扛不住前导 `%关键词%` 模糊查询，而倒排索引可以',
      evidence: '在真实 SQLite FTS5 沙箱中建表查询，并按 `bm25()` 正确排出相关度名次',
    },
    {
      text: '分清词法全文检索（BM25）与语义向量检索在规模、成本和召回精度上的取舍边界',
      evidence: '完成检索架构选型 Audit，正确驳回全表 `LIKE` 与过早重装分布式搜索集群',
    },
  ],
  activities: [
    {
      id: 'predict-like',
      kind: 'predict',
      title: '先猜一猜：加了普通 B+ 树索引，为啥 LIKE "%fts5%" 还是全表扫描？',
      prompt:
        '你已经老老实实给 `docs(title)` 建好了 B+ 树索引 `CREATE INDEX idx_title ON docs(title)`。下面哪条语句依然被迫从第一行到最后一行做全表扫盘？',
      options: [
        {
          id: 'opt-prefix',
          label: "WHERE title LIKE 'sqlite%'",
          feedback: '右模糊固定了开头前缀 "sqlite"，B+ 树按字典序排列，可以直接定位起点范围！',
        },
        {
          id: 'opt-leading',
          label: "WHERE title LIKE '%sqlite%'",
          feedback:
            '完全正确！左边带通配符 `%` 代表任意开头字母，字典索引彻底不知道去哪里查首字母，只能翻整本书每一行。',
        },
        {
          id: 'opt-eq',
          label: "WHERE title = 'SQLite FTS5'",
          feedback: '等值匹配是 B+ 树最拿手的工作，log(N) 几次磁盘页读取就能命中。',
        },
      ],
      answer: 'opt-leading',
    },
    {
      id: 'explain-fts5',
      kind: 'explain',
      title: '机制拆解：从正排表“翻整本书”，变成书尾“词条索引表”',
      blocks: [
        {
          type: 'text',
          text: '普通数据表是一张**正排表**：`Doc #1 -> 整段正文`。如果你只想知道哪几篇文章里提到了 `BM25`，就得把每篇文章从头读到尾。而**倒排索引（Inverted Index）**则反过来建目录：`BM25 -> [Doc #1 (出现3次), Doc #7 (出现1次)]`。写文章时分词器（Tokenizer）先拆好词挂进倒排表，查询时不用读全文，直接取交并集并套用 **BM25 相关度公式**打分排序即可。',
        },
        {
          type: 'flow',
          caption: 'SQLite FTS5 写入分词与 MATCH 排序链路',
          nodes: [
            '写入文档正文',
            '分词器切出规范化词元 (Tokenizer)',
            '写入 Posting List (词 -> [doc_id, 词频])',
            '检索时执行 MATCH 快速交集',
            '按逆文档频率与词频计算 bm25() 负分（越负越相关）',
          ],
        },
        {
          type: 'code',
          lang: 'sql',
          caption:
            '注意 SQLite FTS5 的一个小习惯：bm25() 返回负值，所以 ASC 升序会把最相关排在第一位！',
          code: `SELECT doc_id, title
FROM docs_fts
WHERE docs_fts MATCH 'bm25'
ORDER BY bm25(docs_fts) ASC;`,
        },
        {
          type: 'compare',
          left: {
            title: 'LIKE "%关键词%" 全表扫',
            items: [
              '零索引构建开销',
              '行数过万即成为全链路慢查询雪崩点',
              '没有词频权重，无法按相关度排行',
            ],
          },
          right: {
            title: 'SQLite FTS5 / 倒排索引 + BM25',
            items: [
              '写入时建好倒排表，检索毫秒级命中',
              '精确命中错误码、专有名词、函数符号',
              '后文阶段 12 混合 RAG（BM25 + Vector RRF）的必需基座',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：1）FTS5 词法倒排虽快，但如果不配专门分词器，英文连字符或中文连续长句需要选对 `trigram` / 中文分词器，否则可能漏拆；2）倒排索引抓的是精确字面词根，不懂同义词（比如搜“鉴权”找不到只写了“RBAC”的文章），所以才需要与语义向量结合；3）几万篇笔记单机用 SQLite FTS5 足矣，千万别第一天就硬上三节点 Elasticsearch。',
        },
      ],
    },
    {
      id: 'sim-query-plan',
      kind: 'simulator',
      title: '对比演练：用 Query Plan 沙箱实测扫描行数与倒排表',
      simulator: 'query-plan',
      presetId: 'plan-index-seek',
      failureMode: 'plan-seq-scan',
      prompt:
        '切换顶部「常态：FTS5 倒排 + BM25」与「故障注入：%keyword% 全表扫描」，调到 10 万行数据并输入不同关键词（`bm25` / `fts5` / `sql`），观察执行计划与耗时差距。',
      explorationGoal:
        '确认为何 `%keyword%` 退化为 SCAN TABLE 检查全部 100,000 行，以及 FTS5 Posting List 如何把扫描量砍掉几个数量级。',
    },
    {
      id: 'sql-fts5-bm25',
      kind: 'sql',
      title: 'SQL 实战：在浏览器真实 SQLite FTS5 引擎完成 BM25 全文检索',
      fts5: true,
      prompt:
        '下面已经在内存 SQLite 初始化了一张 FTS5 虚表 `docs_fts`。请补全 SQL 查询：检索同时包含或匹配输入词的文档（按不同 seed 表中的数据用 FTS5 `MATCH` 查出含 `bm25` 的文档，返回 `doc_id` 与 `title` 两列，并严格按 `bm25(docs_fts) ASC, doc_id ASC` 相关度从高到低排序）。',
      schemaSummary: [
        {
          table: 'docs_fts (VIRTUAL TABLE USING fts5)',
          columns: ['doc_id UNINDEXED', 'title', 'body'],
        },
      ],
      starter: `-- 起始错误示例：误用了没有排序权重的 LIKE 全表匹配，无法通过相关性排序测试
SELECT doc_id, title
FROM docs_fts
WHERE body LIKE '%bm25%'
ORDER BY doc_id ASC;
`,
      checks: [
        {
          name: '按 BM25 相关度而非主键 ID 排列命中文档',
          ordered: true,
          seedSql: `
CREATE VIRTUAL TABLE docs_fts USING fts5(doc_id UNINDEXED, title, body);
INSERT INTO docs_fts(doc_id, title, body) VALUES
  ('101', 'Database Basics', 'Mention bm25 once at the end of note.'),
  ('102', 'BM25 Ranking Deep Dive', 'BM25 scores exact term frequency; bm25 dominates lexical search.'),
  ('103', 'Frontend Hooks', 'React useEffect cleanup prevents memory leaks.');
`,
          expectedRows: [
            { doc_id: '102', title: 'BM25 Ranking Deep Dive' },
            { doc_id: '101', title: 'Database Basics' },
          ],
        },
        {
          name: '仅标题命中 bm25 同样应被 FTS5 MATCH 索引召回（不漏标题）',
          ordered: true,
          seedSql: `
CREATE VIRTUAL TABLE docs_fts USING fts5(doc_id UNINDEXED, title, body);
INSERT INTO docs_fts(doc_id, title, body) VALUES
  ('201', 'BM25 Quick Card', 'Short cheat sheet for search tuning.'),
  ('202', 'Inverted Index Guide', 'Posting lists map tokens cleanly.');
`,
          expectedRows: [{ doc_id: '201', title: 'BM25 Quick Card' }],
        },
      ],
      hints: [
        "使用 WHERE docs_fts MATCH 'bm25' 可以同时跨 title 和 body 全部索引列检索。",
        'SQLite FTS5 中 bm25(docs_fts) 越负表示越相关，因此 ORDER BY bm25(docs_fts) ASC 会把相关性最高的 #102 排在第一位！',
      ],
      solution: `SELECT doc_id, title
FROM docs_fts
WHERE docs_fts MATCH 'bm25'
ORDER BY bm25(docs_fts) ASC, doc_id ASC;
`,
    },
    {
      id: 'audit-search-arch',
      kind: 'audit',
      title: '架构判断 Audit：审查知识库检索改造方案',
      prompt: '请逐条审核这份方案并做出工程判定（保留 / 精简 / 驳回）：',
      proposalTitle: '个人知识库站内检索 V2 技术方案（总数据量约 5 万篇笔记，单机容器运行）',
      constraints: [
        '免费个人服务器部署，内存上限 1GB',
        '必须毫秒级响应关键词与错误码精确检索',
        '避免运维外部多余有状态中间件',
      ],
      items: [
        {
          id: 'item-keep-fts5',
          title: '核心检索引擎：使用内嵌 SQLite FTS5 虚表 + triggers 自动同步索引并按 bm25() 排序',
          proposal: '随主数据库同文件存放倒排索引表，零网络跳数且内存占用仅几十 MB。',
          verdict: 'keep',
          feedback:
            '正确保留！在 5 万篇体量与 1GB 内存约束下，SQLite FTS5 无论速度、精确度还是零运维成本都是最优解。',
        },
        {
          id: 'item-simplify-es',
          title: '集群扩展：额外部署 3 节点 Elasticsearch 集群与 Logstash 同步管道',
          proposal: '为了“以后万一上千万条笔记”，第一期先跑起三节点 ES 集群备着。',
          verdict: 'simplify',
          feedback:
            '典型过度设计，应精简！单台 Elasticsearch 仅 JVM 堆内存就吃光 1GB 预算，当前规模远没到需要分布式全文集群的拐点。',
          recommendedFix: '坚持单机 SQLite FTS5，等文档真跨过百万/多机分片阈值后再按抽象接口迁出。',
        },
        {
          id: 'item-reject-like',
          title: '兜底降级：把用户搜索词直接用 LIKE "%keyword%" 全表扫库当备用接口',
          proposal: '万一 FTS5 没搜到就自动退回全表 LIKE 模糊查询所有正文行。',
          verdict: 'reject',
          feedback:
            '直接驳回！当恶意用户或高频输入生僻词全部触发全表扫兜底时，每次未命中都会变成全库慢查询彻底打满连接池。',
        },
      ],
    },
    {
      id: 'recall-fts',
      kind: 'recall',
      title: '遮蔽回忆：倒排索引与 BM25 三个关键点',
      prompt: '开启遮蔽开关，确认自己不看笔记就能向同伴讲清下面三题：',
      checklist: [
        '为什么 B+ 树索引能处理前缀 "abc%" 却会彻底败给前导 "%abc%"？',
        '倒排索引由哪两部分构成（词典 + Posting List）？为什么 bm25() 越小/越负反而排第一？',
        '什么情况下单纯依靠 BM25 倒排检索会漏召回，需要引入向量检索混合互补？',
      ],
    },
    {
      id: 'transfer-rag',
      kind: 'transfer',
      title: '跨情境迁移：企业 API 文档搜索为什么不能只用纯向量检索？',
      scenario:
        '公司 AI 助手上线时图省事只接了文本 Embedding 向量库（没有接 BM25 倒排检索）。用户输入报错码 `"ERR_ECONNRESET_504"` 或精准函数名 `buildUserSearchQuery` 提问，结果向量库总是返回似是而非的无关文章。',
      prompt: '下面哪个工程解释最切中要害？',
      options: [
        {
          id: 'opt-hybrid-bm25',
          label:
            '密集向量擅长捕获模糊语义却常常抹平罕见编号与精准符号；必须叠加 FTS5/BM25 倒排表做混合召回融合',
          feedback:
            '一针见血！报错码、工单号、专用 API 标识符几乎没有上下文近义词，恰恰是倒排词法索引的绝对主场。',
        },
        {
          id: 'opt-double-dim',
          label: '只要把 Embedding 向量从 1536 维翻倍到 3072 维就再也不需要倒排索引了',
          feedback: '只拉高向量维度对精确子串和生僻 ID 匹配依然不稳，且检索和存储成本线性翻倍。',
        },
      ],
      answer: 'opt-hybrid-bm25',
    },
  ],
  review: {
    prompt: '离开本课前快速核对两点全文检索直觉：',
    checklist: [
      '知道 SQLite FTS5 里 WHERE table MATCH 配合 ORDER BY bm25(table) ASC 用法',
      '记住小体量全栈与混合 RAG 前置基座优先选内嵌 FTS5，而不是全表 LIKE 或盲目上集群',
    ],
    questions: [
      {
        id: 'q-bm25-sign',
        prompt: '在 SQLite FTS5 中执行 ORDER BY bm25(docs_fts) 时为什么不写 DESC 而是默认升序？',
        options: [
          {
            id: 'a-negative',
            label: '因为 SQLite FTS5 规定 bm25() 返回负浮点数，相关度越高负得越多（数值越小）',
            feedback: '正确！比如 -4.8 比 -0.6 更相关，因此默认 ASC 就能直接把最匹配项放第一位。',
          },
          {
            id: 'a-bug',
            label: '这是浏览器的排序 Bug，实际生产 PostgreSQL 也返回负数',
            feedback:
              '这是 SQLite FTS5 官方刻意为了方便 `ORDER BY bm25()` 不用写 DESC 而做的负数约定。',
          },
        ],
        answer: 'a-negative',
      },
      {
        id: 'q-like-index',
        prompt: '某列已建好 B+ 树普通索引，以下哪个条件能直接走该索引范围扫描？',
        options: [
          {
            id: 'a-right-wildcard',
            label: "WHERE slug LIKE 'auth-%'",
            feedback: '精准！前缀固定了左边界，B+ 树可以直接锁定有序区间。',
          },
          {
            id: 'a-both-wildcard',
            label: "WHERE slug LIKE '%-auth-%'",
            feedback: '左边带 % 会导致 B+ 树无法确定起始字母区间而退化全表扫。',
          },
        ],
        answer: 'a-right-wildcard',
      },
    ],
  },
  evidence: {
    task: '在 `query-plan` 模拟器对比 10 万行全表扫与 FTS5 耗时，并在浏览器 `sql.js-fts5` 跑通两项 BM25 测试集。',
    checklist: [
      'SQL FTS5 查询按 bm25 升序（相关度降序）通过全部 checks',
      '记住不该给中小体量应用硬套三节点 ES 集群',
    ],
  },
  sources: ['sqlite-docs', 'system-design-primer'],
  updatedAt: '2026-12-17',
};

export default lesson;
