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
      title: '动手：循环停机条件',
      prompt:
        '实现 `should_stop(step, max_steps, tokens, token_cap, repeated_errors, max_repeats)` / `shouldStop`：任一步数达到上限、Token 达到上限、或重复错误达到上限时返回 True，否则 False。',
      hints: ['三个条件是或关系。', '达到上限就要停，不要再多跑一步。'],
      python: {
        starter: `def should_stop(step, max_steps, tokens, token_cap, repeated_errors, max_repeats):
    return False
`,
        tests: `assert should_stop(4, 4, 100, 4000, 0, 2) is True
assert should_stop(2, 4, 4000, 4000, 0, 2) is True
assert should_stop(2, 4, 100, 4000, 2, 2) is True
assert should_stop(2, 4, 100, 4000, 1, 2) is False
`,
        solution: `def should_stop(step, max_steps, tokens, token_cap, repeated_errors, max_repeats):
    return step >= max_steps or tokens >= token_cap or repeated_errors >= max_repeats
`,
      },
      js: {
        starter: `function shouldStop(step, maxSteps, tokens, tokenCap, repeatedErrors, maxRepeats) {
  return false;
}
`,
        tests: `if (shouldStop(4, 4, 100, 4000, 0, 2) !== true) throw new Error('steps');
if (shouldStop(2, 4, 4000, 4000, 0, 2) !== true) throw new Error('tokens');
if (shouldStop(2, 4, 100, 4000, 2, 2) !== true) throw new Error('repeat');
if (shouldStop(2, 4, 100, 4000, 1, 2) !== false) throw new Error('continue');
`,
        solution: `function shouldStop(step, maxSteps, tokens, tokenCap, repeatedErrors, maxRepeats) {
  return step >= maxSteps || tokens >= tokenCap || repeatedErrors >= maxRepeats;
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
