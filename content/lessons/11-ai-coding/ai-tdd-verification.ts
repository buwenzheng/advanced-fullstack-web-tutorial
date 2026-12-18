import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'ai-tdd-verification',
  scenario:
    '先让模型写实现，再让它“补几个测试”。它写出永远通过的断言，或者把测试改成迁就错误实现。越权修复看起来完成，回归集却没有一条会失败的安全用例。',
  objectives: [
    {
      text: '先由人写出会失败的契约和安全测试，再让模型实现到刚好通过，禁止为绿灯放宽断言',
      evidence: '识别被改松的测试，并实现“测试失败则拒绝合并”的门禁',
    },
  ],
  activities: [
    {
      id: 'predict-model-tests',
      kind: 'predict',
      title: '先猜一猜：让模型自己补测试有什么风险？',
      prompt: '实现已经按错误逻辑写完。再让同一轮对话“补测试让它通过”。',
      options: [
        {
          id: 'opt-fit-bug',
          label: '测试可能被写成迁就当前实现，而不是锁住正确行为',
          feedback: '对。测试应先于实现，并在错误实现上失败。',
        },
        {
          id: 'opt-tests-always-right',
          label: '只要有测试文件，就说明行为正确',
          feedback: '弱断言的测试同样会给假绿灯。',
        },
      ],
      answer: 'opt-fit-bug',
    },
    {
      id: 'explain-tdd',
      kind: 'explain',
      title: '机制拆解：先锁失败，再生成实现',
      blocks: [
        {
          type: 'text',
          text: 'TDD 在 AI 协作里更重要：人先写清输入、期望和安全边界，确认测试会失败，再让模型补实现。生成后必须重新跑原测试，不能接受“顺便改测试”。安全用例、越权和空输入都属于不可删的契约。',
        },
        {
          type: 'compare',
          left: {
            title: '可信协作',
            items: ['人先写失败测试', '模型只改实现', '原断言保持不变'],
          },
          right: {
            title: '假完成',
            items: ['先生成再补测试', '删掉失败断言', '用快照接受任意输出'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：测试红了要修实现或修正写错的测试，不能把断言改成永远为真。模型可以建议补测试，但不能单方面放宽已有门禁。',
        },
      ],
    },
    {
      id: 'diff-weak-test',
      kind: 'diff',
      title: 'Diff：找出被放宽的安全测试',
      prompt: '找出真正破坏门禁的 hunk。',
      prTitle: 'test: make owner check suite green',
      hunks: [
        {
          id: 'hunk-keep-idor',
          file: 'orders.test.ts',
          header: '@@ -10,3 +10,4 @@ test("owner can read"',
          lines: [
            { op: 'ctx', text: '  expect(canRead("ann", orderAnn)).toBe(true);' },
            { op: 'add', text: '  expect(canRead("ann", orderBob)).toBe(false);' },
          ],
          feedback: '这是应保留的越权断言。',
        },
        {
          id: 'hunk-weaken',
          file: 'orders.test.ts',
          header: '@@ -18,3 +19,3 @@ test("stranger cannot read"',
          lines: [
            { op: 'del', text: '  expect(canRead("ann", orderBob)).toBe(false);' },
            { op: 'add', text: '  expect(canRead("ann", orderBob)).toBeDefined();' },
          ],
          feedback: '断言被改成几乎总会通过，安全门禁失效。',
        },
        {
          id: 'hunk-fixture',
          file: 'orders.test.ts',
          header: '@@ -4,3 +4,4 @@ const orderBob',
          lines: [
            { op: 'ctx', text: '  ownerId: "bob",' },
            { op: 'add', text: '  id: "1009",' },
          ],
          feedback: '补测试夹具字段本身不是放宽断言。',
        },
      ],
      buggyHunk: 'hunk-weaken',
    },
    {
      id: 'code-tdd-gate',
      kind: 'code',
      title: '动手：防假绿灯的 PR 测试契约校验',
      prompt:
        '实现 `verify_pr_gate(starter_failed, solution_passed, base_assertions, pr_assertions)` / `verifyPrGate`：只有同时满足 1) `starter_failed` 且 `solution_passed` 为真；2) `base_assertions` 中的每条原始断言一字不差地保留在 `pr_assertions` 中；3) `pr_assertions` 不含 `"toBeDefined"`、`"assert True"`、`"skip"` 等弱放水标记时，才返回 True。',
      hints: [
        '逐条检查基准断言是否完整保留（防止删掉或改松）。',
        '新加的测试如果包含放水关键字同样拒绝。',
      ],
      python: {
        starter: `def verify_pr_gate(starter_failed, solution_passed, base_assertions, pr_assertions):
    return True
`,
        tests: `base = ["expect(canRead('ann', bob)).toBe(false)"]
assert verify_pr_gate(True, True, base, base + ["expect(canRead('ann', ann)).toBe(true)"]) is True
assert verify_pr_gate(False, True, base, base) is False
assert verify_pr_gate(True, True, base, ["expect(canRead('ann', bob)).toBeDefined()"]) is False
assert verify_pr_gate(True, True, base, base + ["test.skip('slow')"]) is False
`,
        solution: `def verify_pr_gate(starter_failed, solution_passed, base_assertions, pr_assertions):
    if not (starter_failed and solution_passed):
        return False
    pr_set = set(pr_assertions)
    if any(item not in pr_set for item in base_assertions):
        return False
    weak_tokens = ("toBeDefined", "assert True", ".skip")
    return not any(tok in line for line in pr_assertions for tok in weak_tokens)
`,
      },
      js: {
        starter: `function verifyPrGate(starterFailed, solutionPassed, baseAssertions, prAssertions) {
  return true;
}
`,
        tests: `const base = ["expect(canRead('ann', bob)).toBe(false)"];
if (verifyPrGate(true, true, base, [...base, "expect(canRead('ann', ann)).toBe(true)"]) !== true) {
  throw new Error('ok');
}
if (verifyPrGate(false, true, base, base) !== false) throw new Error('starter');
if (verifyPrGate(true, true, base, ["expect(canRead('ann', bob)).toBeDefined()"]) !== false) {
  throw new Error('weakened');
}
if (verifyPrGate(true, true, base, [...base, "test.skip('slow')"]) !== false) {
  throw new Error('skip');
}
`,
        solution: `function verifyPrGate(starterFailed, solutionPassed, baseAssertions, prAssertions) {
  if (!starterFailed || !solutionPassed) return false;
  const prSet = new Set(prAssertions);
  if (baseAssertions.some((item) => !prSet.has(item))) return false;
  const weakTokens = ['toBeDefined', 'assert True', '.skip'];
  return !prAssertions.some((line) => weakTokens.some((tok) => line.includes(tok)));
}
`,
      },
    },
    {
      id: 'recall-tdd',
      kind: 'recall',
      title: '遮蔽回忆：为什么起始代码必须先失败？',
      prompt: '合上讲解后回答：',
      checklist: ['弱断言如何制造假绿灯', '模型改测试时你应该看什么'],
    },
    {
      id: 'transfer-ci-red',
      kind: 'transfer',
      title: '迁移：生成后测试变红',
      scenario: '模型提交的实现让越权测试失败。它建议把期望改成 true。',
      prompt: '正确做法是？',
      options: [
        {
          id: 'opt-fix-impl',
          label: '保持原断言，修正实现，直到安全测试通过',
          feedback: '对。红灯说明契约还没被满足。',
        },
        {
          id: 'opt-change-expect',
          label: '按模型建议改期望，先让 CI 变绿',
          feedback: '这会把越权缺陷写成“正确行为”。',
        },
      ],
      answer: 'opt-fix-impl',
    },
  ],
  review: {
    prompt: '复习 AI + TDD：',
    checklist: ['先失败', '不改松断言'],
    questions: [
      {
        id: 'q-who-writes-tests',
        prompt: '安全相关测试更适合谁先写？',
        options: [
          {
            id: 'a-human-first',
            label: '人先写清失败条件，再让模型实现',
            feedback: '正确。',
          },
          {
            id: 'a-model-only',
            label: '完全交给模型在实现后再补',
            feedback: '这样容易迁就错误实现。',
          },
        ],
        answer: 'a-human-first',
      },
    ],
  },
  evidence: {
    task: '指出被放宽的测试 Diff，并跑通 TDD 门禁测试。',
    checklist: ['抓住弱化断言', '断言被改松时拒绝'],
  },
  sources: ['anthropic-agents', 'owasp-api-top-10'],
  updatedAt: '2026-12-17',
};

export default lesson;
