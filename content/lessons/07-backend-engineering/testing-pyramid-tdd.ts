import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'testing-pyramid-tdd',
  scenario:
    '团队几乎只靠手工点页面。改了订单归属检查后，回归时漏测“换订单号看别人数据”，越权缺陷再次上线。另一边把所有逻辑都写成依赖真实支付网关的端到端测试，一套要跑 40 分钟，失败原因也分不清。',
  objectives: [
    {
      text: '按金字塔分配单元、集成和契约测试，并把越权等安全用例做成可重复回归',
      evidence: '写出先失败后通过的归属检查测试，并区分 fake 与真实依赖边界',
    },
  ],
  activities: [
    {
      id: 'predict-only-e2e',
      kind: 'predict',
      title: '先猜一猜：只保留端到端测试会怎样？',
      prompt: '所有规则都靠浏览器点完整购买流程来验证。',
      options: [
        {
          id: 'opt-slow-flake',
          label: '反馈慢、易受环境影响，失败时很难定位是权限、库存还是支付的问题',
          feedback: '对。底层规则应用更快、更稳的测试覆盖。',
        },
        {
          id: 'opt-e2e-enough',
          label: '端到端最接近真实用户，所以可以替代全部单元测试',
          feedback: '端到端必要，但不能独自承担全部回归。',
        },
      ],
      answer: 'opt-slow-flake',
    },
    {
      id: 'explain-pyramid',
      kind: 'explain',
      title: '机制拆解：金字塔、测试替身与安全回归',
      blocks: [
        {
          type: 'text',
          text: '单元测试验证纯函数和领域规则，快且稳。集成测试接真实数据库，确认 SQL、事务和迁移。契约测试固定 API 的请求响应形状。少量端到端覆盖关键用户路径。Fake/Mock 用来隔离支付、邮件等外部依赖，但不能把“假数据库永远成功”当成集成测试。越权、幂等、注入修复都要留下自动化用例。',
        },
        {
          type: 'compare',
          left: {
            title: '金字塔底座',
            items: ['大量单元测试', '关键仓储集成测试', '安全与契约回归'],
          },
          right: {
            title: '倒金字塔',
            items: ['几乎全是手工或端到端', '外部依赖导致随机失败', '修过的漏洞没有回归用例'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：不要为了绿灯删除断言或跳过安全用例。Mock 掉授权检查的测试不能证明接口安全。TDD 的价值是先写清失败条件，再实现到刚好通过。',
        },
      ],
    },
    {
      id: 'code-tdd-owner',
      kind: 'code',
      title: '动手：先让归属测试失败，再实现',
      prompt:
        '实现 `can_read_order(session_user, order)` / `canReadOrder`：`order` 为 `{ownerId}`。仅当 session_user 等于 ownerId 时返回 True。测试已经写好，起始实现必须失败。',
      hints: ['不要无条件返回 True。', '比较的是会话用户和订单所有者。'],
      python: {
        starter: `def can_read_order(session_user, order):
    return True
`,
        tests: `assert can_read_order("ann", {"ownerId": "ann"}) is True
assert can_read_order("ann", {"ownerId": "bob"}) is False
assert can_read_order("", {"ownerId": "ann"}) is False
`,
        solution: `def can_read_order(session_user, order):
    return bool(session_user) and session_user == order.get("ownerId")
`,
      },
      js: {
        starter: `function canReadOrder(sessionUser, order) {
  return true;
}
`,
        tests: `if (canReadOrder('ann', { ownerId: 'ann' }) !== true) throw new Error('own');
if (canReadOrder('ann', { ownerId: 'bob' }) !== false) throw new Error('idor');
if (canReadOrder('', { ownerId: 'ann' }) !== false) throw new Error('empty');
`,
        solution: `function canReadOrder(sessionUser, order) {
  return Boolean(sessionUser) && sessionUser === order.ownerId;
}
`,
      },
    },
    {
      id: 'audit-test-plan',
      kind: 'audit',
      title: '审校：测试计划',
      prompt: '按“小团队、订单 API 刚修过越权”判定。',
      proposalTitle: '测试只保留手工点页面，支付网关每次都打真实沙箱',
      constraints: ['回归时间要短', '越权修复不能再丢', '外部支付沙箱不稳定'],
      items: [
        {
          id: 'item-unit-authz',
          title: '保留订单归属单元测试',
          proposal: '每次改查询条件都跑归属用例。',
          verdict: 'keep',
          feedback: '这是防止越权回归的底座。',
        },
        {
          id: 'item-reject-manual',
          title: '删除自动化，只靠上线前手点',
          proposal: '节省写测试时间。',
          verdict: 'reject',
          feedback: '手工很难稳定覆盖换 ID 越权。',
          recommendedFix: '把越权用例留在 CI。',
        },
        {
          id: 'item-simplify-pay',
          title: '支付网关在单元测试中用 Fake',
          proposal: '真实沙箱只留给少量契约/集成。',
          verdict: 'simplify',
          feedback: '隔离不稳定外部依赖，但不要 Fake 掉本站授权。',
        },
      ],
    },
    {
      id: 'recall-pyramid',
      kind: 'recall',
      title: '遮蔽回忆：哪一层测授权规则？',
      prompt: '合上讲解后回答：',
      checklist: ['单元测试和端到端各自擅长什么', '为什么安全修复要留下回归用例'],
    },
    {
      id: 'transfer-ci',
      kind: 'transfer',
      title: '迁移：CI 变红',
      scenario: '归属测试失败。有人提议先把断言改成永远通过，好让发布继续。',
      prompt: '正确做法是？',
      options: [
        {
          id: 'opt-fix-code',
          label: '修实现或修正错误测试，保持越权断言，不放宽门禁',
          feedback: '对。失败测试是在保护回归。',
        },
        {
          id: 'opt-skip-assert',
          label: '注释掉失败断言，先发布再说',
          feedback: '这会让已修漏洞重新失去保护。',
        },
      ],
      answer: 'opt-fix-code',
    },
  ],
  review: {
    prompt: '复习测试金字塔：',
    checklist: ['分层', '安全回归'],
    questions: [
      {
        id: 'q-mock-authz',
        prompt: '集成测试里把授权中间件 Mock 成永远放行，主要问题是？',
        options: [
          {
            id: 'a-false-green',
            label: '测试可能全绿，但真实接口仍可能越权',
            feedback: '正确。安全边界必须被测到。',
          },
          {
            id: 'a-mock-required',
            label: '授权逻辑本来就不应该出现在任何自动化测试里',
            feedback: '恰恰相反，授权是高优先级回归对象。',
          },
        ],
        answer: 'a-false-green',
      },
    ],
  },
  evidence: {
    task: '跑通归属检查测试，并完成测试计划审校。',
    checklist: ['他人订单返回 false', '驳回删除自动化的提案'],
  },
  sources: ['owasp-api-top-10', 'python-docs'],
  updatedAt: '2026-12-17',
};

export default lesson;
