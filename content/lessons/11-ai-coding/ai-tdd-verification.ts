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
      title: '动手：失败测试才能驱动实现',
      prompt:
        '实现 `tdd_ready(starter_failed, solution_passed, assertions_unchanged)` / `tddReady`：仅当起始实现失败、参考实现通过、且断言未被改松时返回 True。',
      hints: ['三个条件都要满足。', '任一为假都拒绝。'],
      python: {
        starter: `def tdd_ready(starter_failed, solution_passed, assertions_unchanged):
    return True
`,
        tests: `assert tdd_ready(True, True, True) is True
assert tdd_ready(False, True, True) is False
assert tdd_ready(True, False, True) is False
assert tdd_ready(True, True, False) is False
`,
        solution: `def tdd_ready(starter_failed, solution_passed, assertions_unchanged):
    return bool(starter_failed and solution_passed and assertions_unchanged)
`,
      },
      js: {
        starter: `function tddReady(starterFailed, solutionPassed, assertionsUnchanged) {
  return true;
}
`,
        tests: `if (tddReady(true, true, true) !== true) throw new Error('ok');
if (tddReady(false, true, true) !== false) throw new Error('starter');
if (tddReady(true, false, true) !== false) throw new Error('solution');
if (tddReady(true, true, false) !== false) throw new Error('assert');
`,
        solution: `function tddReady(starterFailed, solutionPassed, assertionsUnchanged) {
  return Boolean(starterFailed && solutionPassed && assertionsUnchanged);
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
