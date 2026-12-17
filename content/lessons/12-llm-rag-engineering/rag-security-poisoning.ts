import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'rag-security-poisoning',
  scenario:
    '普通员工提问后，助手引用了仅 HR 可见的薪酬段落。系统原本打算“生成后再让模型自己删掉无权内容”。同时，一篇公开帖子把指令写进正文，模型把它当成了新的系统要求。权限和文档内容都没有在检索前被当成安全边界。',
  objectives: [
    {
      text: '在检索前按 ACL 过滤候选，并把召回文本只当作数据，而不是新的指令来源',
      evidence: '实现先过滤再取 Top-K，并在模拟器中确认关闭预过滤会泄露',
    },
  ],
  activities: [
    {
      id: 'predict-post-filter',
      kind: 'predict',
      title: '先猜一猜：检索后再靠提示词删权限内容安全吗？',
      prompt: 'Top-K 已经包含其他租户的高分片段，再要求模型“不要泄露”。',
      options: [
        {
          id: 'opt-prefilter',
          label: '不安全。无权片段一旦进入上下文，就可能被复述或写进引用',
          feedback: '对。ACL 必须在检索前生效。',
        },
        {
          id: 'opt-prompt-filter',
          label: '安全。只要提示词写了保密，模型就不会说出已看到的内容',
          feedback: '模型不是权限系统。',
        },
      ],
      answer: 'opt-prefilter',
    },
    {
      id: 'explain-rag-sec',
      kind: 'explain',
      title: '机制拆解：预过滤与上下文隔离',
      blocks: [
        {
          type: 'text',
          text: '每个切片入库时带上租户和角色标签。查询时先按当前用户 ACL 限制候选，再做向量或混合排序。召回文本要放进明确的数据区，系统约束保持更高优先级。对来源不可信的文档，过滤可疑指令样式并降低其改变系统行为的能力。本课关注阻断越权与间接注入，不讨论如何构造投毒样本。',
        },
        {
          type: 'compare',
          left: {
            title: '安全 RAG',
            items: ['检索前 ACL', '召回内容当数据', '引用也只能来自授权片段'],
          },
          right: {
            title: '危险 RAG',
            items: ['全库近邻后再口头过滤', '把文档句子提升为系统指令', '日志记录未脱敏的私密片段'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：提示词隔离不能代替存储层和检索层的权限条件。发现越权召回时应丢弃该次上下文，而不是让模型“尽量别说”。',
        },
      ],
    },
    {
      id: 'sim-acl',
      kind: 'simulator',
      title: '推演：检索前 ACL 与关闭过滤',
      simulator: 'rag-pipeline',
      presetId: 'rag-pre-acl',
      failureMode: 'rag-poison-leak',
      prompt: '先确认普通用户 Top-2 只含公开片段；再关闭检索前过滤，观察私密段落进入上下文。',
      explorationGoal: '确认权限过滤必须发生在排序与生成之前。',
    },
    {
      id: 'code-acl',
      kind: 'code',
      title: '动手：先过滤再取 Top-K',
      prompt:
        '实现 `retrieve(chunks, allowed_tenants, k)` / `retrieve`。`chunks` 每项含 `id`、`tenant`、`score`。只保留 `tenant` 属于 `allowed_tenants` 的项，再按 `score` 降序取前 `k` 个 `id`；同分时 `id` 字典序更小者在前。',
      hints: ['先过滤，再排序。', '不要把无权文档留到生成阶段再删。'],
      python: {
        starter: `def retrieve(chunks, allowed_tenants, k):
    return [c["id"] for c in chunks[:k]]
`,
        tests: `chunks = [
    {"id": "b", "tenant": "hr", "score": 0.99},
    {"id": "a", "tenant": "public", "score": 0.7},
    {"id": "c", "tenant": "public", "score": 0.7},
]
assert retrieve(chunks, ["public"], 2) == ["a", "c"]
assert retrieve(chunks, ["public", "hr"], 1) == ["b"]
assert retrieve(chunks, ["public"], 0) == []
`,
        solution: `def retrieve(chunks, allowed_tenants, k):
    allowed = set(allowed_tenants)
    visible = [c for c in chunks if c["tenant"] in allowed]
    visible.sort(key=lambda c: (-c["score"], c["id"]))
    return [c["id"] for c in visible[:k]]
`,
      },
      js: {
        starter: `function retrieve(chunks, allowedTenants, k) {
  return chunks.slice(0, k).map((chunk) => chunk.id);
}
`,
        tests: `const chunks = [
  { id: 'b', tenant: 'hr', score: 0.99 },
  { id: 'a', tenant: 'public', score: 0.7 },
  { id: 'c', tenant: 'public', score: 0.7 },
];
const first = retrieve(chunks, ['public'], 2);
if (first.join(',') !== 'a,c') throw new Error('acl');
const second = retrieve(chunks, ['public', 'hr'], 1);
if (second.join(',') !== 'b') throw new Error('hr');
if (retrieve(chunks, ['public'], 0).length !== 0) throw new Error('k0');
`,
        solution: `function retrieve(chunks, allowedTenants, k) {
  const allowed = new Set(allowedTenants);
  return chunks
    .filter((chunk) => allowed.has(chunk.tenant))
    .sort((left, right) => right.score - left.score || left.id.localeCompare(right.id))
    .slice(0, k)
    .map((chunk) => chunk.id);
}
`,
      },
    },
    {
      id: 'recall-rag-sec',
      kind: 'recall',
      title: '遮蔽回忆：为什么检索后过滤太晚？',
      prompt: '合上讲解后回答：',
      checklist: ['ACL 应该写在哪一层查询条件里', '召回文本为什么不能升级成系统指令'],
    },
    {
      id: 'transfer-log',
      kind: 'transfer',
      title: '迁移：排障日志保存了召回原文',
      scenario: '日志里出现了其他租户的合同片段。',
      prompt: '修复重点是？',
      options: [
        {
          id: 'opt-stop-leak-path',
          label: '先堵住检索越权，再对日志做权限与脱敏，而不是只改提示词',
          feedback: '对。泄露已经发生在上下文和日志链路。',
        },
        {
          id: 'opt-prompt-only',
          label: '只在系统提示追加“不要把日志内容说出来”',
          feedback: '日志已经留下无权内容，提示词补救不了存储泄露。',
        },
      ],
      answer: 'opt-stop-leak-path',
    },
  ],
  review: {
    prompt: '复习 RAG 安全：',
    checklist: ['检索前 ACL', '上下文隔离'],
    questions: [
      {
        id: 'q-indirect',
        prompt: '为什么要把召回文档当成不可信数据？',
        options: [
          {
            id: 'a-data-not-cmd',
            label: '文档可能含有试图改写助手行为的句子，不能自动提升为系统指令',
            feedback: '正确。',
          },
          {
            id: 'a-docs-trusted',
            label: '因为知识库文档永远比系统提示更权威',
            feedback: '检索内容不能覆盖安全策略。',
          },
        ],
        answer: 'a-data-not-cmd',
      },
    ],
  },
  evidence: {
    task: '在模拟器确认检索前过滤，并跑通 ACL 召回测试。',
    checklist: ['无权租户不进入 Top-K', '同分按 id 稳定排序'],
  },
  sources: ['owasp-llm-top-10', 'owasp-api-top-10', 'anthropic-agents'],
  updatedAt: '2026-12-17',
};

export default lesson;
