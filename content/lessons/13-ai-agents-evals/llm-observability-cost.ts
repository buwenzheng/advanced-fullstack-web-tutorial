import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'llm-observability-cost',
  scenario:
    '客服高峰时账单突然翻倍，但日志只有一句“模型调用失败”。没人知道是检索变慢、重试风暴，还是大模型被用在了本可用小模型完成的分类上。没有 Span 和成本字段，优化只能靠猜。',
  objectives: [
    {
      text: '给多步 Agent 调用打上追踪、Token 和费用，并用缓存与大小模型路由守住延迟和预算',
      evidence: '计算一次请求成本，并按任务类型选择模型档位',
    },
  ],
  activities: [
    {
      id: 'predict-bill',
      kind: 'predict',
      title: '先猜一猜：只有总错误率，能否解释账单暴涨？',
      prompt: '错误率几乎没变，但平均每次会话的模型调用次数从 2 次变成 9 次。',
      options: [
        {
          id: 'opt-trace-cost',
          label: '不能。需要按 Span 看步骤、重试、Token 和模型档位',
          feedback: '对。费用问题常常藏在成功但低效的路径里。',
        },
        {
          id: 'opt-error-enough',
          label: '能。只要错误率稳定，成本和延迟就一定正常',
          feedback: '成功的无效循环同样烧钱。',
        },
      ],
      answer: 'opt-trace-cost',
    },
    {
      id: 'explain-cost',
      kind: 'explain',
      title: '机制拆解：追踪、缓存与路由',
      blocks: [
        {
          type: 'text',
          text: '一次用户请求应有同一个 Trace ID，下面挂检索、模型、工具等 Span，并记录 Token、延迟和费用。语义缓存适合重复的只读问答，但必须带上租户和权限，避免把别人的答案缓存给当前用户。分类、抽取等稳定任务可走小模型；复杂推理再升级大模型，失败时按预算降级，而不是无限重试。',
        },
        {
          type: 'compare',
          left: {
            title: '可运营',
            items: ['Trace + 成本字段', '按租户隔离的缓存', '大小模型路由'],
          },
          right: {
            title: '不可运营',
            items: ['只有最终成功/失败', '全局共享缓存', '所有请求都打最大模型'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：缓存命中不能绕过 ACL。日志里的提示词和工具参数仍要脱敏，可观测性不能复制一份敏感对话库。',
        },
      ],
    },
    {
      id: 'code-cost',
      kind: 'code',
      title: '动手：成本与模型路由',
      prompt:
        '实现 `request_cost(spans)` / `requestCost`：把每个 span 的 `cost` 相加。实现 `route_model(task, budget_left)` / `routeModel`：若 `budget_left <= 0` 返回 `reject`；若 task 是 `classify` 或 `extract` 返回 `small`；否则返回 `large`。',
      hints: ['预算耗尽直接拒绝。', '简单任务不要默认走大模型。'],
      python: {
        starter: `def request_cost(spans):
    return 0


def route_model(task, budget_left):
    return "large"
`,
        tests: `assert request_cost([{"cost": 0.2}, {"cost": 0.5}]) == 0.7
assert route_model("classify", 10) == "small"
assert route_model("reason", 10) == "large"
assert route_model("reason", 0) == "reject"
`,
        solution: `def request_cost(spans):
    return sum(span["cost"] for span in spans)


def route_model(task, budget_left):
    if budget_left <= 0:
        return "reject"
    if task in {"classify", "extract"}:
        return "small"
    return "large"
`,
      },
      js: {
        starter: `function requestCost(spans) {
  return 0;
}

function routeModel(task, budgetLeft) {
  return 'large';
}
`,
        tests: `if (requestCost([{ cost: 0.2 }, { cost: 0.5 }]) !== 0.7) throw new Error('cost');
if (routeModel('classify', 10) !== 'small') throw new Error('small');
if (routeModel('reason', 10) !== 'large') throw new Error('large');
if (routeModel('reason', 0) !== 'reject') throw new Error('budget');
`,
        solution: `function requestCost(spans) {
  return spans.reduce((sum, span) => sum + span.cost, 0);
}

function routeModel(task, budgetLeft) {
  if (budgetLeft <= 0) return 'reject';
  if (task === 'classify' || task === 'extract') return 'small';
  return 'large';
}
`,
      },
    },
    {
      id: 'recall-cost',
      kind: 'recall',
      title: '遮蔽回忆：为什么成功请求也要看成本？',
      prompt: '合上讲解后回答：',
      checklist: ['Span 至少记录哪些字段', '语义缓存为什么要带租户键'],
    },
    {
      id: 'transfer-cache',
      kind: 'transfer',
      title: '迁移：两个租户问了同一句话',
      scenario: '缓存键只有问题文本。',
      prompt: '主要风险是？',
      options: [
        {
          id: 'opt-cross-tenant',
          label: '可能把租户 A 的答案或上下文返回给租户 B',
          feedback: '对。缓存键必须包含权限范围。',
        },
        {
          id: 'opt-only-speed',
          label: '没有风险，缓存只影响速度',
          feedback: '共享缓存是常见的越权通道。',
        },
      ],
      answer: 'opt-cross-tenant',
    },
  ],
  review: {
    prompt: '复习可观测与成本：',
    checklist: ['Trace', '路由', '缓存隔离'],
    questions: [
      {
        id: 'q-fallback',
        prompt: '大模型超时后，更稳妥的降级是？',
        options: [
          {
            id: 'a-budget-fallback',
            label: '在预算内改走小模型或返回可理解失败，而不是无限重试大模型',
            feedback: '正确。',
          },
          {
            id: 'a-retry-forever',
            label: '一直重试同一个大模型，直到成功',
            feedback: '这会放大延迟和费用。',
          },
        ],
        answer: 'a-budget-fallback',
      },
    ],
  },
  evidence: {
    task: '跑通成本汇总与路由测试。',
    checklist: ['费用按 Span 求和', '预算为 0 时拒绝'],
  },
  sources: ['otel-docs', 'anthropic-agents', 'system-design-primer'],
  updatedAt: '2026-12-17',
};

export default lesson;
