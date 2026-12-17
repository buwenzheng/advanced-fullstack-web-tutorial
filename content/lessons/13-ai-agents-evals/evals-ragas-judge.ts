import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'evals-ragas-judge',
  scenario:
    '团队凭感觉改了提示词，演示时看起来更流畅，上线后引用错误率上升。没有固定评测集，也没有 Recall@K 和忠实度门槛。裁判模型还没校准，分数涨了也不知道是否真的更好。',
  objectives: [
    {
      text: '用固定评测集、检索召回、忠实度和规则断言评估改动，并把未校准的裁判分数只当辅助信号',
      evidence: '计算 Recall@K，并在指标低于门槛时拒绝发布',
    },
  ],
  activities: [
    {
      id: 'predict-vibe',
      kind: 'predict',
      title: '先猜一猜：演示对话变顺，能否说明检索更好了？',
      prompt: '只看了 3 条人工感觉不错的回答。',
      options: [
        {
          id: 'opt-evalset',
          label: '不能。要用固定问题和金标证据，计算召回与忠实度后再比较',
          feedback: '对。手感不能替代可重复评测。',
        },
        {
          id: 'opt-demo-enough',
          label: '能。产品经理觉得更好就可以全量发布',
          feedback: '演示样本太少，也容易挑到顺利案例。',
        },
      ],
      answer: 'opt-evalset',
    },
    {
      id: 'explain-evals',
      kind: 'explain',
      title: '机制拆解：确定性断言与裁判模型',
      blocks: [
        {
          type: 'text',
          text: '评测集覆盖常见问法、边界和拒答场景。检索侧看 Recall@K：金标片段有没有进入前 K。生成侧看是否忠实于召回证据，引用是否可核验。能写成规则的，例如“必须含订单号”或“不得出现其他租户 ID”，优先用确定性断言。LLM-as-a-Judge 适合开放题，但要用人工样本校准，并记录模型和提示版本。',
        },
        {
          type: 'compare',
          left: {
            title: '可比较评测',
            items: ['固定题集', 'Recall@K 与忠实度', '规则断言优先'],
          },
          right: {
            title: '不可比较改动',
            items: ['临时抽几条看看', '只看流畅度', '裁判分数未经校准就当发布门禁'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：不要为了让分数变绿而删掉困难题。裁判模型本身也会幻觉，不能单独决定安全相关发布。',
        },
      ],
    },
    {
      id: 'code-eval',
      kind: 'code',
      title: '动手：Recall@K 与发布门禁',
      prompt:
        '实现 `recall_at_k(retrieved, gold, k)` / `recallAtK`：取 retrieved 前 k 个，计算其中命中 gold 的数量除以 gold 长度；gold 为空时返回 0。实现 `may_release(recall, min_recall)` / `mayRelease`：仅当 recall >= min_recall 时返回 True。',
      hints: ['只看前 K 名。', '门槛比较用大于等于。'],
      python: {
        starter: `def recall_at_k(retrieved, gold, k):
    return 1


def may_release(recall, min_recall):
    return True
`,
        tests: `assert recall_at_k(["a", "b", "c"], ["b", "d"], 2) == 0.5
assert recall_at_k(["a", "b"], ["a"], 1) == 1
assert recall_at_k(["a"], [], 1) == 0
assert may_release(0.8, 0.8) is True
assert may_release(0.7, 0.8) is False
`,
        solution: `def recall_at_k(retrieved, gold, k):
    if not gold:
        return 0
    top = set(retrieved[:k])
    hits = sum(1 for item in gold if item in top)
    return hits / len(gold)


def may_release(recall, min_recall):
    return recall >= min_recall
`,
      },
      js: {
        starter: `function recallAtK(retrieved, gold, k) {
  return 1;
}

function mayRelease(recall, minRecall) {
  return true;
}
`,
        tests: `if (recallAtK(['a', 'b', 'c'], ['b', 'd'], 2) !== 0.5) throw new Error('half');
if (recallAtK(['a', 'b'], ['a'], 1) !== 1) throw new Error('hit');
if (recallAtK(['a'], [], 1) !== 0) throw new Error('empty');
if (mayRelease(0.8, 0.8) !== true) throw new Error('pass');
if (mayRelease(0.7, 0.8) !== false) throw new Error('fail');
`,
        solution: `function recallAtK(retrieved, gold, k) {
  if (gold.length === 0) return 0;
  const top = new Set(retrieved.slice(0, k));
  const hits = gold.filter((item) => top.has(item)).length;
  return hits / gold.length;
}

function mayRelease(recall, minRecall) {
  return recall >= minRecall;
}
`,
      },
    },
    {
      id: 'recall-evals',
      kind: 'recall',
      title: '遮蔽回忆：Recall@K 量的是什么？',
      prompt: '合上讲解后回答：',
      checklist: ['忠实度在防止什么', '裁判模型为什么要校准'],
    },
    {
      id: 'transfer-prompt',
      kind: 'transfer',
      title: '迁移：新提示词让答案更长',
      scenario: '人工觉得更完整，但金标片段更常掉出 Top-5。',
      prompt: '发布决策应怎样？',
      options: [
        {
          id: 'opt-hold',
          label: '召回下降就先不发布，回看切片、检索和提示是否伤了证据命中',
          feedback: '对。流畅不能补偿找不回证据。',
        },
        {
          id: 'opt-ship',
          label: '只要字数更多就发布',
          feedback: '更长不等于更有依据。',
        },
      ],
      answer: 'opt-hold',
    },
  ],
  review: {
    prompt: '复习 Evals：',
    checklist: ['固定题集', '门槛'],
    questions: [
      {
        id: 'q-rule-first',
        prompt: '什么情况下应优先用规则断言，而不是裁判模型？',
        options: [
          {
            id: 'a-deterministic',
            label: '对错可以明确判断时，例如字段存在、引用合法、无跨租户 ID',
            feedback: '正确。',
          },
          {
            id: 'a-always-judge',
            label: '所有检查都交给裁判模型，规则会限制创意',
            feedback: '安全与契约检查需要确定性。',
          },
        ],
        answer: 'a-deterministic',
      },
    ],
  },
  evidence: {
    task: '跑通 Recall@K 与发布门禁测试。',
    checklist: ['前 K 未命中会拉低召回', '低于门槛拒绝发布'],
  },
  sources: ['anthropic-agents', 'owasp-llm-top-10', 'python-docs'],
  updatedAt: '2026-12-17',
};

export default lesson;
