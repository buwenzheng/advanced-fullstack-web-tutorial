import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'ai-context-task-spec',
  scenario:
    '让模型“优化一下订单模块”。它顺手改了无关页面、删掉归属校验，还新增了仓库里不存在的工具函数。根因不是模型完全不会写代码，而是任务没有边界、上下文和验收标准。',
  objectives: [
    {
      text: '用最小变更范围、仓库约束和可验证验收写清任务规格，避免模型越权改动',
      evidence: '把含糊需求改写成带范围、禁止事项和完成标准的规格',
    },
  ],
  activities: [
    {
      id: 'predict-vague-prompt',
      kind: 'predict',
      title: '先猜一猜：只说“优化一下”会发生什么？',
      prompt: '任务只有一句话：优化订单模块，让它更好。',
      options: [
        {
          id: 'opt-scope-drift',
          label: '模型会自行补全目标，可能改到无关文件并放松安全检查',
          feedback: '对。含糊目标会把实现细节和范围都交给模型猜测。',
        },
        {
          id: 'opt-model-knows',
          label: '模型一定知道你的仓库边界和不能删的校验',
          feedback: '这些必须写进上下文和约束。',
        },
      ],
      answer: 'opt-scope-drift',
    },
    {
      id: 'explain-spec',
      kind: 'explain',
      title: '机制拆解：上下文、范围与验收',
      blocks: [
        {
          type: 'text',
          text: '给模型的上下文应包括相关文件、现有约定和不能碰的边界。任务规格要写清目标、允许修改的路径、禁止事项，以及怎样算完成。验收最好是测试或可观察行为，而不是“看起来更好”。',
        },
        {
          type: 'compare',
          left: {
            title: '可执行规格',
            items: ['只改列出的文件', '保留现有鉴权与测试', '用失败用例定义完成'],
          },
          right: {
            title: '许愿式提示',
            items: ['优化一下', '顺便把架构也升级', '没有禁止事项'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：不要把密钥、生产数据和无关隐私塞进上下文。规格越短越好，但范围和验收不能省。',
        },
      ],
    },
    {
      id: 'audit-spec',
      kind: 'audit',
      title: '审校：任务提示词',
      prompt: '按“只修订单归属检查”判定。',
      proposalTitle: '请把整个后端重写成微服务，并顺便修好越权',
      constraints: ['只修订单读取归属', '不得删除现有测试', '不得改前端路由'],
      items: [
        {
          id: 'item-scope',
          title: '明确只修改订单读取函数和对应测试',
          proposal: '列出允许路径。',
          verdict: 'keep',
          feedback: '范围清楚，模型不容易漂移。',
        },
        {
          id: 'item-reject-rewrite',
          title: '借这次修复重写整个后端',
          proposal: '一次做完架构升级。',
          verdict: 'reject',
          feedback: '超出任务，评审和回归都不可控。',
          recommendedFix: '把架构改造拆成单独任务。',
        },
        {
          id: 'item-simplify-style',
          title: '不必要求模型顺便统一全仓注释风格',
          proposal: '本次只修越权。',
          verdict: 'simplify',
          feedback: '风格清理不是这次验收标准。',
        },
      ],
    },
    {
      id: 'code-spec-check',
      kind: 'code',
      title: '动手：检查规格是否完整',
      prompt:
        '实现 `spec_ready(spec)` / `specReady(spec)`。`spec` 含 `goal`、`paths`、`forbidden`、`acceptance`。仅当 goal 非空、paths 与 forbidden 与 acceptance 都是非空列表时返回 True。',
      hints: ['空列表不算完整。', '四个字段都要检查。'],
      python: {
        starter: `def spec_ready(spec):
    return True
`,
        tests: `good = {"goal": "fix owner check", "paths": ["orders.py"], "forbidden": ["drop tests"], "acceptance": ["idor test passes"]}
assert spec_ready(good) is True
assert spec_ready({"goal": "", "paths": ["a"], "forbidden": ["b"], "acceptance": ["c"]}) is False
assert spec_ready({"goal": "x", "paths": [], "forbidden": ["b"], "acceptance": ["c"]}) is False
`,
        solution: `def spec_ready(spec):
    return bool(
        spec.get("goal")
        and spec.get("paths")
        and spec.get("forbidden")
        and spec.get("acceptance")
    )
`,
      },
      js: {
        starter: `function specReady(spec) {
  return true;
}
`,
        tests: `const good = { goal: 'fix owner check', paths: ['orders.py'], forbidden: ['drop tests'], acceptance: ['idor test passes'] };
if (specReady(good) !== true) throw new Error('good');
if (specReady({ goal: '', paths: ['a'], forbidden: ['b'], acceptance: ['c'] }) !== false) throw new Error('goal');
if (specReady({ goal: 'x', paths: [], forbidden: ['b'], acceptance: ['c'] }) !== false) throw new Error('paths');
`,
        solution: `function specReady(spec) {
  return Boolean(spec.goal && spec.paths?.length && spec.forbidden?.length && spec.acceptance?.length);
}
`,
      },
    },
    {
      id: 'recall-spec',
      kind: 'recall',
      title: '遮蔽回忆：规格最少要有哪四块？',
      prompt: '合上讲解后回答：',
      checklist: ['为什么要写禁止事项', '验收为什么不能只写“更好”'],
    },
    {
      id: 'transfer-bug',
      kind: 'transfer',
      title: '迁移：只修一个空指针',
      scenario: '线上只有一个接口在特定输入下 500。',
      prompt: '更合适的任务写法是？',
      options: [
        {
          id: 'opt-narrow',
          label: '给出复现输入、相关文件、禁止改动鉴权，并要求补一条回归测试',
          feedback: '对。小修复也要锁范围和验收。',
        },
        {
          id: 'opt-rewrite-api',
          label: '让模型重写整个 API 层，顺便修这个 500',
          feedback: '范围过大，容易引入新问题。',
        },
      ],
      answer: 'opt-narrow',
    },
  ],
  review: {
    prompt: '复习任务规格：',
    checklist: ['范围', '验收'],
    questions: [
      {
        id: 'q-context-secret',
        prompt: '为什么不要把生产密钥贴进模型上下文？',
        options: [
          {
            id: 'a-leak',
            label: '上下文可能被记录、转发或出现在输出里，造成泄露',
            feedback: '正确。',
          },
          {
            id: 'a-model-needs',
            label: '模型必须看到真实生产密钥才能改代码',
            feedback: '改代码通常不需要真实密钥。',
          },
        ],
        answer: 'a-leak',
      },
    ],
  },
  evidence: {
    task: '完成规格审校，并跑通规格完整性测试。',
    checklist: ['拒绝借机重写后端', '缺验收标准时规格不通过'],
  },
  sources: ['anthropic-agents', 'python-docs'],
  updatedAt: '2026-12-17',
};

export default lesson;
