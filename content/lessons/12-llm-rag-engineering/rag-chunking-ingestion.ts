import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'rag-chunking-ingestion',
  scenario:
    'PDF 被整页切成超长块，表格和标题搅在一起。用户问“退款时限”，检索回来的是半截条款，模型只好补全。根因是入库没有清洗脏格式、没有保留标题元数据，切片窗口也没有重叠。',
  objectives: [
    {
      text: '按结构切分文档，保留来源元数据，并用重叠窗口避免把关键句子切断',
      evidence: '实现带重叠的切片，并拒绝无来源的裸文本入库',
    },
  ],
  activities: [
    {
      id: 'predict-giant-chunk',
      kind: 'predict',
      title: '先猜一猜：整篇文档当成一个切片会怎样？',
      prompt: '手册有 40 页，入库时每篇只生成 1 个向量。',
      options: [
        {
          id: 'opt-dilute',
          label: '主题被稀释，检索很难对准具体条款，上下文也会塞进大量无关段落',
          feedback: '对。切片粒度决定召回精度和 Token 成本。',
        },
        {
          id: 'opt-better',
          label: '越大越好，模型自己会从整本书里找到那一句',
          feedback: '窗口和排序都会被无关内容干扰。',
        },
      ],
      answer: 'opt-dilute',
    },
    {
      id: 'explain-chunk',
      kind: 'explain',
      title: '机制拆解：清洗、结构切片与重叠',
      blocks: [
        {
          type: 'text',
          text: '入库先去掉页眉页脚和乱码，再按标题、段落或列表切分。固定长度切片简单，但容易切断句子；结构切片更贴原文，却依赖解析质量。重叠窗口让跨边界的句子仍能完整出现在某一块里。每块都要带文档 ID、标题和权限标签，供后续检索与引用。',
        },
        {
          type: 'compare',
          left: {
            title: '可用入库',
            items: ['结构优先，过长再切', '相邻块保留重叠', '元数据含来源和权限'],
          },
          right: {
            title: '脏入库',
            items: ['扫描件原文不清洗', '无重叠硬切', '只有匿名纯文本'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：重叠过大等于重复索引，成本和噪声都会上升。切片阶段就要写入租户权限，不能等生成答案后再靠提示词隐藏。',
        },
      ],
    },
    {
      id: 'code-chunk',
      kind: 'code',
      title: '动手：带重叠的固定窗口切片',
      prompt:
        '实现 `chunk_text(text, size, overlap)` / `chunkText`：当 `size<=0` 或 `overlap<0` 或 `overlap>=size` 时返回空列表。否则从 0 开始，每次取长度为 `size` 的子串，步长为 `size-overlap`；最后一块可以短于 `size`。空文本返回空列表。',
      hints: ['步长必须为正。', '最后不足一块也要保留。'],
      python: {
        starter: `def chunk_text(text, size, overlap):
    return [text]
`,
        tests: `assert chunk_text("abcdef", 4, 2) == ["abcd", "cdef"]
assert chunk_text("abc", 4, 1) == ["abc"]
assert chunk_text("", 4, 1) == []
assert chunk_text("abcd", 2, 2) == []
`,
        solution: `def chunk_text(text, size, overlap):
    if not text or size <= 0 or overlap < 0 or overlap >= size:
        return []
    step = size - overlap
    chunks = []
    start = 0
    while start < len(text):
        chunks.append(text[start : start + size])
        if start + size >= len(text):
            break
        start += step
    return chunks
`,
      },
      js: {
        starter: `function chunkText(text, size, overlap) {
  return [text];
}
`,
        tests: `const a = chunkText('abcdef', 4, 2);
if (a.join('|') !== 'abcd|cdef') throw new Error('overlap');
const b = chunkText('abc', 4, 1);
if (b.length !== 1 || b[0] !== 'abc') throw new Error('short');
if (chunkText('', 4, 1).length !== 0) throw new Error('empty');
if (chunkText('abcd', 2, 2).length !== 0) throw new Error('bad overlap');
`,
        solution: `function chunkText(text, size, overlap) {
  if (!text || size <= 0 || overlap < 0 || overlap >= size) return [];
  const step = size - overlap;
  const chunks = [];
  for (let start = 0; start < text.length; start += step) {
    chunks.push(text.slice(start, start + size));
    if (start + size >= text.length) break;
  }
  return chunks;
}
`,
      },
    },
    {
      id: 'recall-chunk',
      kind: 'recall',
      title: '遮蔽回忆：重叠窗口解决什么问题？',
      prompt: '合上讲解后回答：',
      checklist: ['为什么要保留标题元数据', '切片过大的检索代价'],
    },
    {
      id: 'transfer-table',
      kind: 'transfer',
      title: '迁移：制度里的表格被拆散',
      scenario: '退款时限写在表格第二列，硬切后表头和单元格分到不同块。',
      prompt: '更合适的入库策略是？',
      options: [
        {
          id: 'opt-keep-structure',
          label: '按表格或条款结构切分，并把表头写入块元数据',
          feedback: '对。结构信息丢失后，模型和检索都难以对齐含义。',
        },
        {
          id: 'opt-ignore-table',
          label: '继续按固定字符数硬切，生成时让模型自己猜表头',
          feedback: '切断后的数字失去列含义。',
        },
      ],
      answer: 'opt-keep-structure',
    },
  ],
  review: {
    prompt: '复习切片工程：',
    checklist: ['结构', '重叠', '元数据'],
    questions: [
      {
        id: 'q-meta',
        prompt: '切片为什么必须带上来源标题？',
        options: [
          {
            id: 'a-cite',
            label: '后续引用、权限过滤和人工核验都需要知道它来自哪份文档',
            feedback: '正确。',
          },
          {
            id: 'a-pretty',
            label: '只是为了让向量维度更高',
            feedback: '元数据不改变 Embedding 维度的本质用途。',
          },
        ],
        answer: 'a-cite',
      },
    ],
  },
  evidence: {
    task: '跑通重叠切片测试。',
    checklist: ['重叠窗口产生相邻块', '非法 overlap 返回空列表'],
  },
  sources: ['python-docs', 'anthropic-agents', 'sqlite-docs'],
  updatedAt: '2026-12-17',
};

export default lesson;
