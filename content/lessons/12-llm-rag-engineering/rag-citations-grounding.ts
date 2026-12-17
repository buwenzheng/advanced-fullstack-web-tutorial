import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'rag-citations-grounding',
  scenario:
    '助手回答得很流畅，却引用了检索结果里不存在的条款编号。用户按编号去翻手册，发现根本没有这句话。模型在证据不足时仍编造了“看起来合理”的答案。',
  objectives: [
    {
      text: '要求答案绑定可核验的片段编号，检索不足时明确拒答，而不是用流畅语言填空',
      evidence: '实现“引用必须来自本次召回，否则拒答”的门禁',
    },
  ],
  activities: [
    {
      id: 'predict-fluent',
      kind: 'predict',
      title: '先猜一猜：回答流畅是否等于有依据？',
      prompt: '模型给出三段解释，但没有片段编号，检索 Top-K 也几乎不相关。',
      options: [
        {
          id: 'opt-need-cite',
          label: '不等于。没有可核验引用时，应降低置信或直接拒答',
          feedback: '对。流畅是生成能力，不是证据。',
        },
        {
          id: 'opt-fluent-true',
          label: '等于。读起来专业的回答就可以当制度原文',
          feedback: '幻觉常常写得很像真的。',
        },
      ],
      answer: 'opt-need-cite',
    },
    {
      id: 'explain-cite',
      kind: 'explain',
      title: '机制拆解：引用契约与无证据拒答',
      blocks: [
        {
          type: 'text',
          text: '生成前把召回片段编号交给模型，要求每条关键结论附带编号。服务端核验：引用必须属于本次检索集合，且对应文本确实支持结论。若最高相关度低于阈值，或引用校验失败，就返回“材料不足”，并提示用户换问法或补充文档。',
        },
        {
          type: 'compare',
          left: {
            title: '可核验回答',
            items: ['结论绑定片段 ID', '服务端核对引用', '证据不足就拒答'],
          },
          right: {
            title: '幻觉友好',
            items: ['只要求“请尽量准确”', '允许引用未召回文档', '空检索仍强行作答'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：引用不是装饰。不能让模型先写答案再补一个看起来相关的编号。拒答应成为正常产品状态，而不是错误页。',
        },
      ],
    },
    {
      id: 'code-ground',
      kind: 'code',
      title: '动手：引用门禁',
      prompt:
        '实现 `grounded(answer_cites, retrieved_ids, min_hits)` / `grounded`：若 `retrieved_ids` 数量小于 `min_hits`，返回 False；若 `answer_cites` 为空，返回 False；若任一引用不在 `retrieved_ids` 中，返回 False；否则 True。',
      hints: ['空检索不能作答。', '引用必须是召回集合的子集。'],
      python: {
        starter: `def grounded(answer_cites, retrieved_ids, min_hits):
    return True
`,
        tests: `assert grounded(["c1"], ["c1", "c2"], 1) is True
assert grounded(["c9"], ["c1", "c2"], 1) is False
assert grounded([], ["c1"], 1) is False
assert grounded(["c1"], [], 1) is False
assert grounded(["c1"], ["c1"], 2) is False
`,
        solution: `def grounded(answer_cites, retrieved_ids, min_hits):
    if len(retrieved_ids) < min_hits:
        return False
    if not answer_cites:
        return False
    allowed = set(retrieved_ids)
    return all(cite in allowed for cite in answer_cites)
`,
      },
      js: {
        starter: `function grounded(answerCites, retrievedIds, minHits) {
  return true;
}
`,
        tests: `if (grounded(['c1'], ['c1', 'c2'], 1) !== true) throw new Error('ok');
if (grounded(['c9'], ['c1', 'c2'], 1) !== false) throw new Error('unknown');
if (grounded([], ['c1'], 1) !== false) throw new Error('nocite');
if (grounded(['c1'], [], 1) !== false) throw new Error('empty');
if (grounded(['c1'], ['c1'], 2) !== false) throw new Error('min');
`,
        solution: `function grounded(answerCites, retrievedIds, minHits) {
  if (retrievedIds.length < minHits) return false;
  if (answerCites.length === 0) return false;
  const allowed = new Set(retrievedIds);
  return answerCites.every((cite) => allowed.has(cite));
}
`,
      },
    },
    {
      id: 'recall-cite',
      kind: 'recall',
      title: '遮蔽回忆：拒答为什么是功能而不是失败？',
      prompt: '合上讲解后回答：',
      checklist: ['引用如何被服务端核验', '空检索时为什么不能让模型自由发挥'],
    },
    {
      id: 'transfer-policy',
      kind: 'transfer',
      title: '迁移：新制度尚未入库',
      scenario: '用户询问昨天刚发布、索引还没更新的条款。',
      prompt: '正确产品行为是？',
      options: [
        {
          id: 'opt-refuse',
          label: '说明当前材料不足，避免编造条款内容',
          feedback: '对。没有证据时拒答比流畅幻觉更安全。',
        },
        {
          id: 'opt-invent',
          label: '让模型按常识补一条听起来合理的新制度',
          feedback: '这会把幻觉写成制度解释。',
        },
      ],
      answer: 'opt-refuse',
    },
  ],
  review: {
    prompt: '复习引用与拒答：',
    checklist: ['可核验编号', '阈值'],
    questions: [
      {
        id: 'q-cite-after',
        prompt: '为什么不能先生成答案再随便补引用？',
        options: [
          {
            id: 'a-posthoc',
            label: '事后补的编号可能与结论无关，无法证明答案来自检索证据',
            feedback: '正确。',
          },
          {
            id: 'a-faster',
            label: '因为补引用会让生成速度变慢，所以干脆不引用',
            feedback: '问题在可核验性，不是速度。',
          },
        ],
        answer: 'a-posthoc',
      },
    ],
  },
  evidence: {
    task: '跑通引用门禁测试。',
    checklist: ['未知编号拒绝', '召回不足拒绝'],
  },
  sources: ['owasp-llm-top-10', 'anthropic-agents'],
  updatedAt: '2026-12-17',
};

export default lesson;
