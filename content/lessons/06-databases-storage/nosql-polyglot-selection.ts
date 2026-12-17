import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'nosql-polyglot-selection',
  scenario:
    '知识库还在用 SQLite/Postgres 就能支撑的阶段，方案评审却一次性引入文档库、KV、时序库和向量库。“以后好扩展”成了唯一理由。结果备份、权限、事务和排障面同时翻倍，搜索仍然慢，因为根本问题是查询模型和索引，而不是数据库品牌。',
  objectives: [
    {
      text: '按访问模式选择存储，而不是按流行度堆多模数据库',
      evidence: '审校一份过度多模方案，保留单库能完成的设计并驳回无证据拆分',
    },
  ],
  activities: [
    {
      id: 'predict-polyglot',
      kind: 'predict',
      title: '先猜一猜：多引入三种数据库，一定更扩展吗？',
      prompt: '当前痛点是文章列表慢查询。直接加文档库+向量库，最先增加的是什么？',
      options: [
        {
          id: 'opt-ops-surface',
          label: '运维、一致性和权限面扩大，慢查询本身未必消失',
          feedback: '对。先对准访问模式，再决定要不要新存储。',
        },
        {
          id: 'opt-auto-fast',
          label: '多一种数据库就会自动更快',
          feedback: '存储类型不替代索引和查询设计。',
        },
      ],
      answer: 'opt-ops-surface',
    },
    {
      id: 'explain-polyglot',
      kind: 'explain',
      title: '机制拆解：按访问模式选型',
      blocks: [
        {
          type: 'text',
          text: '关系库擅长事务、约束和多条件查询。KV 适合按确定 key 读写的会话/缓存。文档库适合边界清晰、少联结的聚合文档。时序库适合按时间追加的指标。向量检索适合相似度召回，但权限和原文仍要有权威存储。多模不是目标，减少不匹配的访问模式才是。',
        },
        {
          type: 'compare',
          left: {
            title: '先留在关系库',
            items: ['需要事务和完整性', '查询条件多变', '团队还没有独立运维新存储的能力'],
          },
          right: {
            title: '值得引入专用存储',
            items: [
              '缓存命中能显著降低主库压力',
              '指标写入量远超业务库舒适区',
              '相似度检索成为主路径且已有 ACL 方案',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：禁止因为“简历需要”引入新数据库。每多一种存储，都要回答备份、权限、监控、故障切换和数据权威来源。回答不了就先别拆。',
        },
      ],
    },
    {
      id: 'audit-storage-plan',
      kind: 'audit',
      title: '审校：知识库存储扩容提案',
      prompt: '按当前约束判定保留、精简或驳回。',
      proposalTitle: '同时上文档库、Redis、时序库、向量库',
      constraints: ['单机可部署', '团队 2 人', '核心需求是文章事务写入和关键词搜索'],
      items: [
        {
          id: 'item-keep-relational',
          title: '文章与作者继续放关系库',
          proposal: '用约束和事务保证作者改名、发布状态一致。',
          verdict: 'keep',
          feedback: '这是当前权威数据的合适位置。',
        },
        {
          id: 'item-reject-all-stores',
          title: '一次性引入四种新存储',
          proposal: '为未来扩展提前铺齐所有数据库。',
          verdict: 'reject',
          feedback: '没有对应的访问模式证据，只扩大故障面。',
          recommendedFix: '先优化关系库查询与 FTS，再按测量结果单点引入。',
        },
        {
          id: 'item-simplify-vector',
          title: '立刻上独立向量库做站内搜索',
          proposal: '关键词搜索全部改成向量召回。',
          verdict: 'simplify',
          feedback: '当前关键词检索可用 FTS；向量检索以后按需加，且必须先做权限过滤。',
        },
      ],
    },
    {
      id: 'recall-polyglot',
      kind: 'recall',
      title: '遮蔽回忆：选型先问哪三句？',
      prompt: '合上讲解后回答：',
      checklist: ['访问模式是什么', '新增存储要额外运维什么'],
    },
    {
      id: 'transfer-session',
      kind: 'transfer',
      title: '迁移：会话要不要进主库？',
      scenario: '登录会话每秒读写很高，但丢了可以重新登录。',
      prompt: '更合适的存放是？',
      options: [
        {
          id: 'opt-kv-session',
          label: '放到带 TTL 的 KV/缓存，主库继续保存账号权威数据',
          feedback: '对。会话是典型 key 访问且可重建。',
        },
        {
          id: 'opt-new-doc-db',
          label: '再引入一套文档库专门存会话',
          feedback: '会话不需要文档模型，KV 更匹配。',
        },
      ],
      answer: 'opt-kv-session',
    },
  ],
  review: {
    prompt: '复习多模选型：',
    checklist: ['先匹配访问模式', '新增存储必须有运维答案'],
    questions: [
      {
        id: 'q-vector-auth',
        prompt: '向量库能否单独承担“谁能看这篇文章”？',
        options: [
          {
            id: 'a-acl-source',
            label: '不能。权限权威仍在业务库，检索前必须按 ACL 过滤',
            feedback: '正确。',
          },
          {
            id: 'a-vector-enough',
            label: '能。相似度结果天然只返回有权文档',
            feedback: '向量近邻不会自动理解权限。',
          },
        ],
        answer: 'a-acl-source',
      },
    ],
  },
  evidence: {
    task: '完成存储选型审校，并写出当前阶段可延后的组件。',
    checklist: ['保留关系库权威数据', '驳回无证据的多库堆叠'],
  },
  sources: ['system-design-primer', 'sqlite-docs'],
  updatedAt: '2026-12-17',
};

export default lesson;
