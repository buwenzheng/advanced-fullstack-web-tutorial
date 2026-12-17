import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'why-database-modeling',
  scenario:
    '知识库第一版把文章、作者、标签全塞进一个 JSON 文件。两人同时保存时后写覆盖先写；改作者笔名要扫完全部文章；按标签筛选只能把整个文件读进内存。数据一过几千条，备份和局部更新都开始互相踩踏。',
  objectives: [
    {
      text: '把业务对象拆成实体与关系，分清 1:1、1:N、M:N，并知道何时该建模而不是继续堆文件',
      evidence: '完成建模审校，指出把多对多硬塞进单字段的设计缺陷',
    },
  ],
  activities: [
    {
      id: 'predict-json-file',
      kind: 'predict',
      title: '先猜一猜：一个 JSON 文件为什么撑不住多人同时改？',
      prompt: '两个编辑同时读取同一份 `articles.json`，各自改不同文章后写回。最常见结果是？',
      options: [
        {
          id: 'opt-lost-update',
          label: '后写回的人覆盖整个文件，先保存的修改丢失',
          feedback: '对。文件级读写没有行级并发控制。',
        },
        {
          id: 'opt-auto-merge',
          label: '操作系统会自动按文章合并两次写入',
          feedback: '普通文件写入不会理解 JSON 结构。',
        },
      ],
      answer: 'opt-lost-update',
    },
    {
      id: 'explain-modeling',
      kind: 'explain',
      title: '机制拆解：实体、关系与适度反范式',
      blocks: [
        {
          type: 'text',
          text: '建模先问三句话：有哪些独立事物？它们如何关联？哪些字段必须保持一致？作者与文章是 1:N，用 `articles.author_id`；文章与标签是 M:N，用中间表 `article_tags`。把标签数组塞进文章行，短期省事，长期无法高效反查“某标签下全部文章”，也难加唯一约束。反范式只在读路径被测量证明确实痛时再做，并且要写清同步策略。',
        },
        {
          type: 'compare',
          left: {
            title: '关系建模适合',
            items: ['多人并发读写', '按多种条件查询与约束', '需要事务保证多表同时成功或失败'],
          },
          right: {
            title: '继续单文件的代价',
            items: [
              '整文件覆盖导致丢失更新',
              '局部查询也要加载全部数据',
              '缺少外键与唯一约束，脏数据 silently 堆积',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：不要为了“以后可能很大”一上来拆十张表。也不要在已经出现并发写、关联查询和完整性要求后，继续用单个 JSON 文件当数据库。',
        },
      ],
    },
    {
      id: 'audit-article-model',
      kind: 'audit',
      title: '审校：知识库第一版数据方案',
      prompt: '按当前规模（约 2 万篇文章、多人同时编辑）逐项判定。',
      proposalTitle: '用一个 JSON 文件保存全部文章、作者与标签',
      constraints: ['多人同时编辑', '要按标签反查文章', '作者改名后历史文章展示必须一致'],
      items: [
        {
          id: 'item-keep-ids',
          title: '给文章和作者稳定 ID',
          proposal: '即使早期导出 JSON，也先分配不可变 ID，避免用标题当主键。',
          verdict: 'keep',
          feedback: '稳定 ID 是后续迁到数据库的前提。',
        },
        {
          id: 'item-reject-json-db',
          title: '继续用单文件当主存储',
          proposal: '所有读写都 load/save 整个 articles.json。',
          verdict: 'reject',
          feedback: '并发覆盖和全量读写已经超过文件方案边界。',
          recommendedFix: '迁到带事务的数据库，文章、作者、标签分表。',
        },
        {
          id: 'item-simplify-tags',
          title: '文章行内保存标签数组',
          proposal: 'tags: ["sql","index"] 直接写在文章对象里。',
          verdict: 'simplify',
          feedback: '展示可以冗余，但主关系应落到 article_tags 中间表。',
          recommendedFix: '查询以中间表为准，必要时再缓存展示字段。',
        },
      ],
    },
    {
      id: 'recall-modeling',
      kind: 'recall',
      title: '遮蔽回忆：什么时候必须拆表？',
      prompt: '合上讲解后回答：',
      checklist: ['M:N 为什么需要中间表', '单文件方案在并发写下会怎样失败'],
    },
    {
      id: 'transfer-comments',
      kind: 'transfer',
      title: '迁移：评论要不要独立成表？',
      scenario: '文章详情要分页加载评论，并按用户统计评论数。',
      prompt: '哪种建模更合适？',
      options: [
        {
          id: 'opt-comment-table',
          label: '评论独立成表，带 article_id 与 user_id，再按需做计数查询',
          feedback: '对。1:N 关系用外键表达，便于分页和统计。',
        },
        {
          id: 'opt-embed-all',
          label: '把全部评论数组嵌进文章 JSON，读文章时一次取出',
          feedback: '评论一多，文章行会膨胀，分页和按用户统计都会变难。',
        },
      ],
      answer: 'opt-comment-table',
    },
  ],
  review: {
    prompt: '复习数据建模：',
    checklist: ['先找实体和关系', 'M:N 用中间表'],
    questions: [
      {
        id: 'q-denorm',
        prompt: '什么时候才值得把作者名冗余进文章表？',
        options: [
          {
            id: 'a-measured-read',
            label: '读路径已被测量证明必须减少联结，并且有明确的改名同步策略',
            feedback: '正确。反范式是有条件的优化。',
          },
          {
            id: 'a-always',
            label: '任何项目一开始都应该冗余，查询更快',
            feedback: '过早冗余会制造不一致。',
          },
        ],
        answer: 'a-measured-read',
      },
    ],
  },
  evidence: {
    task: '完成建模审校，并写出文章-标签关系应如何落表。',
    checklist: ['驳回单文件主存储', '指出 M:N 中间表'],
  },
  sources: ['sqlite-docs', 'system-design-primer'],
  updatedAt: '2026-12-17',
};

export default lesson;
