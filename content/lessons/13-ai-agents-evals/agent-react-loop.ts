import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'agent-react-loop',
  scenario:
    '检索工具连续返回同样的语法错误。Agent 不停“再试一次”，步数没有上限，Token 账单在十分钟内打满。循环引擎缺的不是更会思考，而是熔断。',
  objectives: [
    {
      text: '实现 Reason-Act-Observe 循环，并用最大步数、超时和 Token 预算在失控前停机',
      evidence: '在追踪器中对比受控循环与死循环，并写出停机条件',
    },
  ],
  activities: [
    {
      id: 'predict-retry',
      kind: 'predict',
      title: '先猜一猜：工具失败后无限重试会怎样？',
      prompt: '同一错误参数被反复调用，没有步数和预算上限。',
      options: [
        {
          id: 'opt-fuse',
          label: '循环会空转烧钱，必须在步数、超时或预算触顶时停止并返回可理解失败',
          feedback: '对。熔断是 Agent 的安全阀。',
        },
        {
          id: 'opt-eventually',
          label: '多试几次模型总会自己修好，所以不必设上限',
          feedback: '重复同一错误通常不会突然成功。',
        },
      ],
      answer: 'opt-fuse',
    },
    {
      id: 'explain-react',
      kind: 'explain',
      title: '机制拆解：三步循环与三重熔断',
      blocks: [
        {
          type: 'text',
          text: 'ReAct 每轮先根据观察决定下一步，再调用工具，再把结果写回状态。工程上要记录每步 Token、耗时和工具错误。停机条件至少包括：达到最大步数、单工具超时、累计 Token 超预算、同一错误重复超过阈值。停机后应返回已完成部分和失败原因，而不是静默空转。',
        },
        {
          type: 'compare',
          left: {
            title: '受控循环',
            items: ['步数上限', '错误去重', '预算熔断'],
          },
          right: {
            title: '失控循环',
            items: ['失败就原样重试', '无 Token 上限', '超时后继续挂起'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：提高上限不能代替修复工具错误。熔断后不要自动换成权限更大的工具“再试一次”。',
        },
      ],
    },
    {
      id: 'sim-react',
      kind: 'simulator',
      title: '推演：受控循环与死循环账单',
      simulator: 'agent-trace',
      presetId: 'agent-bounded',
      failureMode: 'agent-infinite-loop',
      prompt: '先看 4 步内收敛的常态；再打开故障预设，观察无上限重试如何烧光预算。',
      explorationGoal: '确认熔断是为了停止无效循环，而不是让 Agent 永远跑下去。',
    },
    {
      id: 'code-fuse',
      kind: 'code',
      title: '动手：带预算与连续错误计数的 ReAct 熔断循环',
      prompt:
        '实现 `run_react_guard(events, max_steps, token_cap, max_repeats)` / `runReactGuard`：`events` 是步骤列表 `{tokens, ok, error}`。按顺序消费每一步（计入 `steps` 和累计 `tokens`）：若 `!ok` 且 `error` 与上一步相同则连续错误计数 +1，否则新错误记为 1、成功则归 0。每消费一步后检查：是否触及 `repeated_errors >= max_repeats`、`tokens >= token_cap` 或 `steps >= max_steps`；一旦触发即立刻停机，返回 `{stopped, reason, steps, tokens}`（`reason` 依次取 `"repeated_error"` / `"token_cap"` / `"max_steps"`，全部顺利跑完则 `stopped=False, reason="completed"`）。',
      hints: [
        '连续错误计数要在成功执行后清零，换成新错误从 1 重新算。',
        '触发熔断后必须立即 break，不再消耗后续步骤的 Token。',
      ],
      python: {
        starter: `def run_react_guard(events, max_steps, token_cap, max_repeats):
    return {"stopped": False, "reason": "completed", "steps": 0, "tokens": 0}
`,
        tests: `r1 = run_react_guard(
    [
        {"tokens": 300, "ok": False, "error": "syntax"},
        {"tokens": 300, "ok": False, "error": "syntax"},
        {"tokens": 900, "ok": True, "error": ""},
    ],
    max_steps=5,
    token_cap=4000,
    max_repeats=2,
)
assert r1 == {"stopped": True, "reason": "repeated_error", "steps": 2, "tokens": 600}

r2 = run_react_guard(
    [
        {"tokens": 500, "ok": False, "error": "e1"},
        {"tokens": 500, "ok": True, "error": ""},
        {"tokens": 500, "ok": False, "error": "e1"},
    ],
    max_steps=5,
    token_cap=1200,
    max_repeats=2,
)
assert r2 == {"stopped": True, "reason": "token_cap", "steps": 3, "tokens": 1500}

r3 = run_react_guard(
    [{"tokens": 100, "ok": True, "error": ""}, {"tokens": 100, "ok": True, "error": ""}],
    max_steps=5,
    token_cap=4000,
    max_repeats=2,
)
assert r3 == {"stopped": False, "reason": "completed", "steps": 2, "tokens": 200}
`,
        solution: `def run_react_guard(events, max_steps, token_cap, max_repeats):
    steps = 0
    tokens = 0
    repeats = 0
    last_error = ""
    for ev in events:
        steps += 1
        tokens += ev["tokens"]
        if ev["ok"]:
            repeats = 0
            last_error = ""
        else:
            repeats = repeats + 1 if ev["error"] == last_error else 1
            last_error = ev["error"]
        if repeats >= max_repeats:
            return {"stopped": True, "reason": "repeated_error", "steps": steps, "tokens": tokens}
        if tokens >= token_cap:
            return {"stopped": True, "reason": "token_cap", "steps": steps, "tokens": tokens}
        if steps >= max_steps:
            return {"stopped": True, "reason": "max_steps", "steps": steps, "tokens": tokens}
    return {"stopped": False, "reason": "completed", "steps": steps, "tokens": tokens}
`,
      },
      js: {
        starter: `function runReactGuard(events, maxSteps, tokenCap, maxRepeats) {
  return { stopped: false, reason: 'completed', steps: 0, tokens: 0 };
}
`,
        tests: `const r1 = runReactGuard(
  [
    { tokens: 300, ok: false, error: 'syntax' },
    { tokens: 300, ok: false, error: 'syntax' },
    { tokens: 900, ok: true, error: '' },
  ],
  5,
  4000,
  2,
);
if (!r1.stopped || r1.reason !== 'repeated_error' || r1.steps !== 2 || r1.tokens !== 600) {
  throw new Error('repeat');
}

const r2 = runReactGuard(
  [
    { tokens: 500, ok: false, error: 'e1' },
    { tokens: 500, ok: true, error: '' },
    { tokens: 500, ok: false, error: 'e1' },
  ],
  5,
  1200,
  2,
);
if (!r2.stopped || r2.reason !== 'token_cap' || r2.steps !== 3 || r2.tokens !== 1500) {
  throw new Error('token');
}

const r3 = runReactGuard(
  [
    { tokens: 100, ok: true, error: '' },
    { tokens: 100, ok: true, error: '' },
  ],
  5,
  4000,
  2,
);
if (r3.stopped || r3.reason !== 'completed' || r3.steps !== 2 || r3.tokens !== 200) {
  throw new Error('completed');
}
`,
        solution: `function runReactGuard(events, maxSteps, tokenCap, maxRepeats) {
  let steps = 0;
  let tokens = 0;
  let repeats = 0;
  let lastError = '';
  for (const ev of events) {
    steps += 1;
    tokens += ev.tokens;
    if (ev.ok) {
      repeats = 0;
      lastError = '';
    } else {
      repeats = ev.error === lastError ? repeats + 1 : 1;
      lastError = ev.error;
    }
    if (repeats >= maxRepeats) {
      return { stopped: true, reason: 'repeated_error', steps, tokens };
    }
    if (tokens >= tokenCap) {
      return { stopped: true, reason: 'token_cap', steps, tokens };
    }
    if (steps >= maxSteps) {
      return { stopped: true, reason: 'max_steps', steps, tokens };
    }
  }
  return { stopped: false, reason: 'completed', steps, tokens };
}
`,
      },
    },
    {
      id: 'recall-react',
      kind: 'recall',
      title: '遮蔽回忆：熔断后应该返回什么？',
      prompt: '合上讲解后回答：',
      checklist: ['ReAct 三步分别做什么', '为什么重复同一错误要提前停'],
    },
    {
      id: 'transfer-timeout',
      kind: 'transfer',
      title: '迁移：下游检索超时',
      scenario: '工具 8 秒无响应，循环还在等待。',
      prompt: '更稳妥的处理是？',
      options: [
        {
          id: 'opt-timeout-stop',
          label: '按工具超时失败，记录观察，并决定降级或停止',
          feedback: '对。超时是明确的失败观察，不应无限挂起。',
        },
        {
          id: 'opt-wait-forever',
          label: '取消超时，让模型一直等到工具恢复',
          feedback: '这会拖垮请求和费用。',
        },
      ],
      answer: 'opt-timeout-stop',
    },
  ],
  review: {
    prompt: '复习 ReAct 熔断：',
    checklist: ['步数', '预算', '重复错误'],
    questions: [
      {
        id: 'q-observe',
        prompt: 'Observe 阶段最重要的工程产物是？',
        options: [
          {
            id: 'a-record',
            label: '把工具结果、错误和消耗写回状态，供下一步决策和停机判断',
            feedback: '正确。',
          },
          {
            id: 'a-ignore-error',
            label: '忽略错误文本，只保留模型上一次的想法',
            feedback: '没有观察，循环无法纠正。',
          },
        ],
        answer: 'a-record',
      },
    ],
  },
  evidence: {
    task: '对比受控与失控循环，并跑通停机测试。',
    checklist: ['步数触顶停止', '重复错误触顶停止'],
  },
  sources: ['anthropic-agents', 'owasp-llm-top-10', 'otel-docs'],
  updatedAt: '2026-12-17',
};

export default lesson;
