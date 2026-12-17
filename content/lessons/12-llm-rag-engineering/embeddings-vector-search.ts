import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'embeddings-vector-search',
  scenario:
    '知识库从 200 篇涨到 80 万篇。每次提问都把查询向量和全部文档算一遍相似度，P99 升到数秒。有人以为向量检索就是“关键词包含”，于是把 Embedding 当哈希表用。',
  objectives: [
    {
      text: '用向量空间和余弦相似度理解语义检索，并说明 HNSW 如何用近似最近邻避免全量扫描',
      evidence: '实现余弦相似度与 Top-K 选择，并解释近似索引的召回代价',
    },
  ],
  activities: [
    {
      id: 'predict-bruteforce',
      kind: 'predict',
      title: '先猜一猜：百万文档为什么不能每次全量比对？',
      prompt: '每条文档一个向量，查询也是向量。',
      options: [
        {
          id: 'opt-ann',
          label: '全量比对随文档数线性变慢，需要近似索引在可接受召回下缩小候选',
          feedback: '对。HNSW 用图导航找近邻，而不是扫完整个集合。',
        },
        {
          id: 'opt-hash',
          label: '向量检索本质是精确哈希，复杂度恒为 O(1) 且零误差',
          feedback: '语义近邻不是精确键查找。',
        },
      ],
      answer: 'opt-ann',
    },
    {
      id: 'explain-embed',
      kind: 'explain',
      title: '机制拆解：坐标系、余弦与近似图',
      blocks: [
        {
          type: 'text',
          text: 'Embedding 把文本映射成向量，方向接近表示语义接近。余弦相似度看夹角，而不是只看字面重合。HNSW 把向量连成多层近邻图，查询从上层跳到下层，只访问一小部分节点。代价是近似：可能漏掉真正最近的文档，所以业务上还要评估 Recall@K，而不是假设永远精确。',
        },
        {
          type: 'compare',
          left: {
            title: '向量检索适合',
            items: ['近义改写', '语义相关段落', '大规模近似召回'],
          },
          right: {
            title: '单靠向量不够',
            items: ['精确错误码', '罕见专有名词', '必须百分之百命中的主键查询'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：向量索引要和权限过滤一起设计。先全库近邻再在应用层丢掉无权限文档，既慢又容易把越权片段送进后续排序。',
        },
      ],
    },
    {
      id: 'code-cosine',
      kind: 'code',
      title: '动手：余弦相似度与 Top-K',
      prompt:
        '实现 `cosine(a, b)` / `cosine`：返回点积除以两向量 L2 范数乘积；任一范数为 0 时返回 0。实现 `top_k(scores, k)` / `topK`：按分数从高到低返回前 k 个下标；同分时更小下标在前。',
      hints: ['先算点积和范数。', '排序时同时保留下标。'],
      python: {
        starter: `def cosine(a, b):
    return 0


def top_k(scores, k):
    return []
`,
        tests: `assert abs(cosine([1, 0], [1, 0]) - 1) < 1e-9
assert abs(cosine([1, 0], [0, 1])) < 1e-9
assert cosine([0, 0], [1, 2]) == 0
assert top_k([0.2, 0.9, 0.9, 0.1], 2) == [1, 2]
`,
        solution: `def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    na = sum(x * x for x in a) ** 0.5
    nb = sum(y * y for y in b) ** 0.5
    if na == 0 or nb == 0:
        return 0
    return dot / (na * nb)


def top_k(scores, k):
    indexed = list(enumerate(scores))
    indexed.sort(key=lambda item: (-item[1], item[0]))
    return [idx for idx, _ in indexed[:k]]
`,
      },
      js: {
        starter: `function cosine(a, b) {
  return 0;
}

function topK(scores, k) {
  return [];
}
`,
        tests: `if (Math.abs(cosine([1, 0], [1, 0]) - 1) > 1e-9) throw new Error('same');
if (Math.abs(cosine([1, 0], [0, 1])) > 1e-9) throw new Error('ortho');
if (cosine([0, 0], [1, 2]) !== 0) throw new Error('zero');
const got = topK([0.2, 0.9, 0.9, 0.1], 2);
if (got[0] !== 1 || got[1] !== 2) throw new Error('topk');
`,
        solution: `function cosine(a, b) {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

function topK(scores, k) {
  return scores
    .map((score, index) => ({ score, index }))
    .sort((left, right) => right.score - left.score || left.index - right.index)
    .slice(0, k)
    .map((item) => item.index);
}
`,
      },
    },
    {
      id: 'recall-embed',
      kind: 'recall',
      title: '遮蔽回忆：HNSW 换来了什么、付出了什么？',
      prompt: '合上讲解后回答：',
      checklist: ['余弦相似度看的是方向', '近似检索为什么要看召回率'],
    },
    {
      id: 'transfer-sku',
      kind: 'transfer',
      title: '迁移：用户搜索商品货号',
      scenario: '货号是 `SKU-19A`，必须精确命中。',
      prompt: '更稳妥的检索组合是？',
      options: [
        {
          id: 'opt-exact-plus-vector',
          label: '先做精确/关键词匹配，再用向量补语义近邻',
          feedback: '对。专有标识符不该只靠向量碰运气。',
        },
        {
          id: 'opt-vector-only',
          label: '只做向量检索，因为语义一定包含货号',
          feedback: '向量可能把相近商品排到精确货号前面。',
        },
      ],
      answer: 'opt-exact-plus-vector',
    },
  ],
  review: {
    prompt: '复习向量检索：',
    checklist: ['余弦', '近似索引'],
    questions: [
      {
        id: 'q-hnsw-tradeoff',
        prompt: 'HNSW 相对全量扫描的主要取舍是？',
        options: [
          {
            id: 'a-speed-recall',
            label: '用可接受的召回损失换查询速度',
            feedback: '正确。',
          },
          {
            id: 'a-perfect',
            label: '永远返回数学上精确的最近邻且零额外内存',
            feedback: '近似索引既不是绝对精确，也需要图结构内存。',
          },
        ],
        answer: 'a-speed-recall',
      },
    ],
  },
  evidence: {
    task: '跑通余弦相似度和 Top-K 测试。',
    checklist: ['正交向量相似度为 0', '同分时较小下标优先'],
  },
  sources: ['python-docs', 'sqlite-docs', 'anthropic-agents'],
  updatedAt: '2026-12-17',
};

export default lesson;
