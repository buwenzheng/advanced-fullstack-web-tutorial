import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'llm-strategy-prompt-rag-ft',
  scenario:
    '产品经理要求“做个知识库就微调”。文档每周更新，团队没有标注集，延迟预算只有两秒。若一上来微调，模型会记住过期条款，成本和迭代都失控。多数场景其实该先问：能不能不用大模型，或只用 Prompt / RAG。',
  objectives: [
    {
      text: '按知识时效、确定性、延迟和私有化约束，在不用 LLM、Prompt、RAG 与微调之间做理性选型',
      evidence: '审校一份默认微调的提案，并给出可落地的替代路径',
    },
  ],
  activities: [
    {
      id: 'predict-finetune',
      kind: 'predict',
      title: '先猜一猜：知识库问答为什么常常不该先微调？',
      prompt: '公司制度每周修订，用户要能追到原文段落。',
      options: [
        {
          id: 'opt-rag-first',
          label: '知识常变且要可引用时，优先检索最新文档，而不是把旧知识写进权重',
          feedback: '对。微调更新慢，也难给出可核验出处。',
        },
        {
          id: 'opt-always-ft',
          label: '只要涉及公司文档，就必须先微调专属模型',
          feedback: '时效知识和引用需求更适合 RAG。',
        },
      ],
      answer: 'opt-rag-first',
    },
    {
      id: 'explain-strategy',
      kind: 'explain',
      title: '机制拆解：四条路径的代价',
      blocks: [
        {
          type: 'text',
          text: '规则、检索或表单能稳定完成的，就不必调用 LLM。格式转换和短任务可用 Prompt。知识会过期、需要出处时用 RAG。只有任务风格固定、有足够高质量样本、且 Prompt/RAG 仍达不到时，才评估微调。还要同时看延迟、费用、数据出境和私有化。',
        },
        {
          type: 'compare',
          left: {
            title: '先问这些',
            items: ['答案是否必须可引用', '知识多久更新一次', '失败时能否用确定性规则兜底'],
          },
          right: {
            title: '常见冲动',
            items: ['把微当成默认起点', '用 LLM 替代已有精确查询', '忽略标注成本和评测集'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：微调解决的是行为风格或领域分布，不是最新事实库。没有评测集就微调，无法证明比 Prompt/RAG 更好。',
        },
      ],
    },
    {
      id: 'audit-strategy',
      kind: 'audit',
      title: '审校：知识库默认微调方案',
      prompt: '按“制度每周更新、要引用原文、两人维护”判定。',
      proposalTitle: '先微调专属模型，再考虑检索',
      constraints: ['答案可追溯到文档', '两周内可上线', '没有大规模标注预算'],
      items: [
        {
          id: 'item-rag-cite',
          title: '用 RAG 检索最新制度并输出引用',
          proposal: '知识变更只更新索引。',
          verdict: 'keep',
          feedback: '符合时效和可引用约束。',
        },
        {
          id: 'item-reject-ft',
          title: '没有评测集就先做全量微调',
          proposal: '模型会自己记住全部制度。',
          verdict: 'reject',
          feedback: '更新慢、难引用，且当前没有标注与评测条件。',
          recommendedFix: '先 Prompt + RAG，用评测证明缺口后再评估微调。',
        },
        {
          id: 'item-simplify-rules',
          title: '对固定字段核对先走规则，而不是一律调用大模型',
          proposal: '例如工号格式校验。',
          verdict: 'simplify',
          feedback: '确定性检查不必消耗模型预算。',
        },
      ],
    },
    {
      id: 'code-choose',
      kind: 'code',
      title: '动手：按约束选择路径',
      prompt:
        '实现 `choose_strategy(needs_fresh_docs, needs_citation, has_ft_eval)` / `chooseStrategy`：若需要最新文档或引用，返回 `rag`；否则若 `has_ft_eval` 为真返回 `finetune`；否则返回 `prompt`。',
      hints: ['时效或引用优先 RAG。', '没有评测不要选微调。'],
      python: {
        starter: `def choose_strategy(needs_fresh_docs, needs_citation, has_ft_eval):
    return "finetune"
`,
        tests: `assert choose_strategy(True, False, True) == "rag"
assert choose_strategy(False, True, False) == "rag"
assert choose_strategy(False, False, True) == "finetune"
assert choose_strategy(False, False, False) == "prompt"
`,
        solution: `def choose_strategy(needs_fresh_docs, needs_citation, has_ft_eval):
    if needs_fresh_docs or needs_citation:
        return "rag"
    if has_ft_eval:
        return "finetune"
    return "prompt"
`,
      },
      js: {
        starter: `function chooseStrategy(needsFreshDocs, needsCitation, hasFtEval) {
  return 'finetune';
}
`,
        tests: `if (chooseStrategy(true, false, true) !== 'rag') throw new Error('fresh');
if (chooseStrategy(false, true, false) !== 'rag') throw new Error('cite');
if (chooseStrategy(false, false, true) !== 'finetune') throw new Error('ft');
if (chooseStrategy(false, false, false) !== 'prompt') throw new Error('prompt');
`,
        solution: `function chooseStrategy(needsFreshDocs, needsCitation, hasFtEval) {
  if (needsFreshDocs || needsCitation) return 'rag';
  if (hasFtEval) return 'finetune';
  return 'prompt';
}
`,
      },
    },
    {
      id: 'recall-strategy',
      kind: 'recall',
      title: '遮蔽回忆：什么时候不该上 LLM？',
      prompt: '合上讲解后回答：',
      checklist: ['RAG 相对微调的更新优势', '没有评测集为何不能宣称微调更好'],
    },
    {
      id: 'transfer-sql',
      kind: 'transfer',
      title: '迁移：查询订单金额',
      scenario: '用户问“订单 1009 的实付金额”。数据在关系库里，字段含义确定。',
      prompt: '更合适的第一选择是？',
      options: [
        {
          id: 'opt-query-db',
          label: '走带权限校验的数据库查询，必要时再用模型组织语言',
          feedback: '对。精确事实不必让模型猜。',
        },
        {
          id: 'opt-ft-orders',
          label: '先把全部订单微调进模型，再让它背出金额',
          feedback: '订单会变，而且模型不擅长当账本。',
        },
      ],
      answer: 'opt-query-db',
    },
  ],
  review: {
    prompt: '复习选型：',
    checklist: ['时效', '评测'],
    questions: [
      {
        id: 'q-ft-when',
        prompt: '微调更适合解决哪类问题？',
        options: [
          {
            id: 'a-style',
            label: '固定风格或领域分布，且已有样本与评测',
            feedback: '正确。',
          },
          {
            id: 'a-weekly-docs',
            label: '每周都会改的制度条文记忆',
            feedback: '这类知识更适合检索更新。',
          },
        ],
        answer: 'a-style',
      },
    ],
  },
  evidence: {
    task: '完成选型审校，并跑通策略选择测试。',
    checklist: ['驳回无评测的默认微调', '需要引用时返回 rag'],
  },
  sources: ['anthropic-agents', 'system-design-primer', 'owasp-llm-top-10'],
  updatedAt: '2026-12-17',
};

export default lesson;
