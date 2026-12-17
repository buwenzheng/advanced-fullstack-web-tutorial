import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'rag-hybrid-rerank',
  scenario:
    '用户搜索错误码 `ERR_AUTH_403`。纯向量检索返回了语义相近但错误码不同的排障文。专有名词和编号被“意思差不多”的段落淹没。需要把关键词检索和向量召回融合，再对少量候选精排。',
  objectives: [
    {
      text: '用 BM25 抓住专有名词，用向量补语义，再用 RRF/重排把两路结果合成更准的 Top-K',
      evidence: '计算倒数排名融合分数，并在模拟器中打开混合检索',
    },
  ],
  activities: [
    {
      id: 'predict-error-code',
      kind: 'predict',
      title: '先猜一猜：纯向量为什么容易漏掉错误码？',
      prompt: '查询是精确编号，语料里有很多“登录失败”近义段落。',
      options: [
        {
          id: 'opt-hybrid',
          label: '向量偏向语义相近，精确标识符更依赖关键词/倒排，所以要混合',
          feedback: '对。BM25 对稀有词更敏感。',
        },
        {
          id: 'opt-vector-enough',
          label: '向量一定把完全相同的错误码排第一',
          feedback: '语义模型可能把不同错误码看成相近故障描述。',
        },
      ],
      answer: 'opt-hybrid',
    },
    {
      id: 'explain-hybrid',
      kind: 'explain',
      title: '机制拆解：两路召回、融合与精排',
      blocks: [
        {
          type: 'text',
          text: 'BM25 擅长专有名词和稀有词；向量擅长改写和同义。RRF 不直接比较两种不可比的分数，而是按各自排名做 `1 / (k + rank)` 相加。融合后再用交叉编码器对小集合精排，提高前几名质量。精排很贵，所以只打在候选集上，而不是全库。',
        },
        {
          type: 'compare',
          left: {
            title: '混合流水线',
            items: ['关键词召回', '向量召回', 'RRF 融合后重排 Top-K'],
          },
          right: {
            title: '单路碰运气',
            items: ['只靠向量', '只靠关键词', '对全库做昂贵精排'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：混合检索仍要先做权限过滤。把无权限高分文档送进重排，等于把泄密候选交给模型。',
        },
      ],
    },
    {
      id: 'sim-hybrid',
      kind: 'simulator',
      title: '推演：混合检索与单路向量',
      simulator: 'rag-pipeline',
      presetId: 'rag-pre-acl',
      failureMode: 'rag-poison-leak',
      prompt: '先看混合检索与检索前 ACL；再切到故障预设，观察单路向量和关闭过滤后的召回变化。',
      explorationGoal: '确认错误码类查询需要关键词信号，且融合前上下文必须已按权限收敛。',
    },
    {
      id: 'code-rrf',
      kind: 'code',
      title: '动手：倒数排名融合',
      prompt:
        '实现 `rrf_score(rank, k)` / `rrfScore`：返回 `1 / (k + rank)`，`rank` 从 1 开始。实现 `fuse(rank_a, rank_b, k)` / `fuse`：返回两路 RRF 分数之和；若某路没有该文档，对应 rank 视为不贡献（传入 0 或负数时该路记 0）。',
      hints: ['两路分数直接相加。', '缺失排名不要当成第 1 名。'],
      python: {
        starter: `def rrf_score(rank, k):
    return 0


def fuse(rank_a, rank_b, k):
    return 0
`,
        tests: `assert abs(rrf_score(1, 60) - 1 / 61) < 1e-9
assert abs(fuse(1, 3, 60) - (1 / 61 + 1 / 63)) < 1e-9
assert abs(fuse(2, 0, 60) - 1 / 62) < 1e-9
assert fuse(0, 0, 60) == 0
`,
        solution: `def rrf_score(rank, k):
    if rank <= 0:
        return 0
    return 1 / (k + rank)


def fuse(rank_a, rank_b, k):
    return rrf_score(rank_a, k) + rrf_score(rank_b, k)
`,
      },
      js: {
        starter: `function rrfScore(rank, k) {
  return 0;
}

function fuse(rankA, rankB, k) {
  return 0;
}
`,
        tests: `if (Math.abs(rrfScore(1, 60) - 1 / 61) > 1e-9) throw new Error('rrf');
if (Math.abs(fuse(1, 3, 60) - (1 / 61 + 1 / 63)) > 1e-9) throw new Error('fuse');
if (Math.abs(fuse(2, 0, 60) - 1 / 62) > 1e-9) throw new Error('missing');
if (fuse(0, 0, 60) !== 0) throw new Error('none');
`,
        solution: `function rrfScore(rank, k) {
  if (rank <= 0) return 0;
  return 1 / (k + rank);
}

function fuse(rankA, rankB, k) {
  return rrfScore(rankA, k) + rrfScore(rankB, k);
}
`,
      },
    },
    {
      id: 'recall-hybrid',
      kind: 'recall',
      title: '遮蔽回忆：为什么 RRF 不直接加原始分数？',
      prompt: '合上讲解后回答：',
      checklist: ['BM25 与向量分数为何不可直接比', '重排为什么只做候选集'],
    },
    {
      id: 'transfer-synonym',
      kind: 'transfer',
      title: '迁移：用户用口语问“登不上”',
      scenario: '文档标题是“认证失败排查”，没有“登不上”四个字。',
      prompt: '更合适的召回方式是？',
      options: [
        {
          id: 'opt-keep-vector',
          label: '保留向量召回，同时用关键词覆盖精确术语，再融合',
          feedback: '对。口语改写正是向量的长处。',
        },
        {
          id: 'opt-bm25-only',
          label: '关掉向量，只做字面匹配',
          feedback: '同义改写会被漏掉。',
        },
      ],
      answer: 'opt-keep-vector',
    },
  ],
  review: {
    prompt: '复习混合检索：',
    checklist: ['BM25', 'RRF', '重排'],
    questions: [
      {
        id: 'q-rerank-cost',
        prompt: '为什么不在全库上直接跑交叉编码器重排？',
        options: [
          {
            id: 'a-cost',
            label: '精排计算贵，应先用廉价召回缩小候选',
            feedback: '正确。',
          },
          {
            id: 'a-less-accurate',
            label: '因为重排一定会降低准确率',
            feedback: '重排通常提高前排质量，限制来自成本。',
          },
        ],
        answer: 'a-cost',
      },
    ],
  },
  evidence: {
    task: '打开混合检索模拟，并跑通 RRF 测试。',
    checklist: ['缺失排名不贡献分数', '融合分数为两路 RRF 之和'],
  },
  sources: ['sqlite-docs', 'anthropic-agents', 'owasp-llm-top-10'],
  updatedAt: '2026-12-17',
};

export default lesson;
