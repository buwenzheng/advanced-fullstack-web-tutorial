import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'llm-api-tokens-sampling',
  scenario:
    '对话越聊越长，接口突然返回截断错误。同一问题有时稳定，有时天马行空。产品还把整段回答攒齐才显示，用户盯着空白页以为卡死。根因是 Token 预算、采样参数和流式体验没有被当成工程约束。',
  objectives: [
    {
      text: '把上下文窗口、采样温度和 SSE 首字延迟当成可计算的工程预算，而不是玄学参数',
      evidence: '算出剩余 Token 并决定截断策略，解释 Temperature 升高为何更不稳定',
    },
  ],
  activities: [
    {
      id: 'predict-window',
      kind: 'predict',
      title: '先猜一猜：上下文超长时模型会“自动记住全部历史”吗？',
      prompt: '系统提示、检索片段和 40 轮对话一起塞进请求，总长度超过窗口。',
      options: [
        {
          id: 'opt-budget',
          label: '不会。超出窗口的内容会被截断或直接报错，必须自己做预算',
          feedback: '对。窗口是硬上限，不能靠模型“尽量记住”。',
        },
        {
          id: 'opt-infinite',
          label: '会。大模型内部会无限保存完整聊天记录',
          feedback: '每次请求都有 Token 上限，旧内容可能被挤掉。',
        },
      ],
      answer: 'opt-budget',
    },
    {
      id: 'explain-tokens',
      kind: 'explain',
      title: '机制拆解：预算、采样与流式首字',
      blocks: [
        {
          type: 'text',
          text: 'Token 是模型计费和窗口计量的基本单位，不等于字符数。请求要给系统提示、工具结果、检索上下文和回答预留额度。Temperature / Top-P 控制采样分散程度：越高越多样，也越难复现。SSE 流式输出先返回第一个 Token，能明显降低等待感，即使总生成时间差不多。',
        },
        {
          type: 'compare',
          left: {
            title: '可控调用',
            items: ['先算窗口剩余额度', '低温用于抽取和分类', '流式推送降低 TTFT'],
          },
          right: {
            title: '失控调用',
            items: ['把整库历史原样塞入', '创意参数用在对账任务', '等完整回答才渲染'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：截断策略要保留系统约束和最新用户问题，优先丢掉过旧闲聊。不要为了塞满窗口牺牲可复现性和费用上限。',
        },
      ],
    },
    {
      id: 'code-budget',
      kind: 'code',
      title: '动手：计算剩余 Token 预算',
      prompt:
        '实现 `remaining_tokens(window, used, reserve)` / `remainingTokens`：返回 `max(0, window - used - reserve)`。再实现 `should_stream(ttft_budget_ms, estimated_ttft_ms)` / `shouldStream`：仅当预估首字延迟大于预算时返回 True。',
      hints: ['预算不能为负。', '流式是为了首字体验，不是为了省总 Token。'],
      python: {
        starter: `def remaining_tokens(window, used, reserve):
    return window


def should_stream(ttft_budget_ms, estimated_ttft_ms):
    return False
`,
        tests: `assert remaining_tokens(8000, 3000, 1000) == 4000
assert remaining_tokens(1000, 900, 200) == 0
assert should_stream(400, 900) is True
assert should_stream(400, 200) is False
`,
        solution: `def remaining_tokens(window, used, reserve):
    return max(0, window - used - reserve)


def should_stream(ttft_budget_ms, estimated_ttft_ms):
    return estimated_ttft_ms > ttft_budget_ms
`,
      },
      js: {
        starter: `function remainingTokens(windowSize, used, reserve) {
  return windowSize;
}

function shouldStream(ttftBudgetMs, estimatedTtftMs) {
  return false;
}
`,
        tests: `if (remainingTokens(8000, 3000, 1000) !== 4000) throw new Error('remain');
if (remainingTokens(1000, 900, 200) !== 0) throw new Error('floor');
if (shouldStream(400, 900) !== true) throw new Error('stream');
if (shouldStream(400, 200) !== false) throw new Error('wait');
`,
        solution: `function remainingTokens(windowSize, used, reserve) {
  return Math.max(0, windowSize - used - reserve);
}

function shouldStream(ttftBudgetMs, estimatedTtftMs) {
  return estimatedTtftMs > ttftBudgetMs;
}
`,
      },
    },
    {
      id: 'recall-tokens',
      kind: 'recall',
      title: '遮蔽回忆：窗口满了会发生什么？',
      prompt: '合上讲解后回答：',
      checklist: ['Token 预算要给回答留额度', 'Temperature 升高为何更难复现'],
    },
    {
      id: 'transfer-invoice',
      kind: 'transfer',
      title: '迁移：财务对账助手',
      scenario: '任务是从账单抽取金额并与订单核对，必须稳定复现。',
      prompt: '更合适的采样策略是？',
      options: [
        {
          id: 'opt-low-temp',
          label: '降低 Temperature，并限制最大输出 Token',
          feedback: '对。抽取任务要稳定，不需要发散改写。',
        },
        {
          id: 'opt-high-temp',
          label: '把 Temperature 调到最高，让回答更有创意',
          feedback: '对账场景里创意会变成不稳定输出。',
        },
      ],
      answer: 'opt-low-temp',
    },
  ],
  review: {
    prompt: '复习 Token 与采样：',
    checklist: ['窗口预算', '流式首字'],
    questions: [
      {
        id: 'q-ttft',
        prompt: 'SSE 流式输出主要改善哪一类体验？',
        options: [
          {
            id: 'a-first-token',
            label: '用户更早看到第一个字，降低等待焦虑',
            feedback: '正确。总生成时间未必变短。',
          },
          {
            id: 'a-window',
            label: '自动把上下文窗口扩大一倍',
            feedback: '流式不改变窗口上限。',
          },
        ],
        answer: 'a-first-token',
      },
    ],
  },
  evidence: {
    task: '跑通 Token 预算与流式判断测试。',
    checklist: ['剩余额度不为负', '首字过慢时选择流式'],
  },
  sources: ['mdn-sse-ws', 'anthropic-agents', 'python-docs'],
  updatedAt: '2026-12-17',
};

export default lesson;
