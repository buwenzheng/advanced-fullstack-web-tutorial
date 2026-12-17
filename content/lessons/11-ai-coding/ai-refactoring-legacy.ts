import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'ai-refactoring-legacy',
  scenario:
    '一段十年老代码没有测试。让模型“重构得更干净”后，函数拆得很漂亮，但优惠计算悄悄变了。因为没有特征测试锁住外部行为，团队无法判断重构是否安全。',
  objectives: [
    {
      text: '先用特征测试固定存量行为，再让 AI 小步重构，并保证每一步都能回滚',
      evidence: '判断重构是否保持外部行为，并拒绝一次性大爆炸改写',
    },
  ],
  activities: [
    {
      id: 'predict-no-tests',
      kind: 'predict',
      title: '先猜一猜：没有测试就让模型重构，最大风险是什么？',
      prompt: '老函数输出被线上依赖，但没有任何自动化测试。',
      options: [
        {
          id: 'opt-behavior-drift',
          label: '结构变好看的同时，外部行为可能悄悄改变',
          feedback: '对。重构的定义是行为不变，必须先锁住现状。',
        },
        {
          id: 'opt-clean-safe',
          label: '只要代码更短，行为就一定没变',
          feedback: '更短不等于等价。',
        },
      ],
      answer: 'opt-behavior-drift',
    },
    {
      id: 'explain-legacy',
      kind: 'explain',
      title: '机制拆解：特征测试与小步替换',
      blocks: [
        {
          type: 'text',
          text: '特征测试记录当前真实行为，包括边界输入。先让这些测试通过，再让模型做小范围提取函数或重命名。每一步都跑同一组测试，失败就回退。不要把“重写整个模块”和“保持行为”混在一次提交里。',
        },
        {
          type: 'compare',
          left: {
            title: '安全重构',
            items: ['先补特征测试', '小步修改', '行为不变才继续'],
          },
          right: {
            title: '危险重构',
            items: ['无测试直接重写', '顺便改业务规则', '一次提交改几十个文件'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：如果现有行为本身有缺陷，应先单独修缺陷并补测试，再重构。不要在重构提交里偷偷改规则。',
        },
      ],
    },
    {
      id: 'diff-legacy',
      kind: 'diff',
      title: 'Diff：找出偷偷改掉业务规则的重构',
      prompt: '找出真正改变行为的 hunk。',
      prTitle: 'refactor: extract discount helper',
      hunks: [
        {
          id: 'hunk-extract',
          file: 'price.ts',
          header: '@@ -10,4 +10,6 @@ export function total',
          lines: [
            { op: 'add', text: 'function discount(amount: number) {' },
            { op: 'add', text: '  return amount >= 100 ? 10 : 0;' },
          ],
          feedback: '提取函数且规则仍是满 100 减 10，属于结构变化。',
        },
        {
          id: 'hunk-rule-change',
          file: 'price.ts',
          header: '@@ -20,3 +22,3 @@ export function total',
          lines: [
            { op: 'del', text: '  return amount - discount(amount);' },
            { op: 'add', text: '  return amount - discount(amount) - 5;' },
          ],
          feedback: '额外减 5 改变了外部价格行为，不是纯重构。',
        },
        {
          id: 'hunk-rename',
          file: 'price.ts',
          header: '@@ -2,3 +2,3 @@',
          lines: [
            { op: 'del', text: 'export function calc(amount: number) {' },
            { op: 'add', text: 'export function total(amount: number) {' },
          ],
          feedback: '若调用方已同步更新，重命名本身可以是重构。',
        },
      ],
      buggyHunk: 'hunk-rule-change',
    },
    {
      id: 'code-behavior',
      kind: 'code',
      title: '动手：比较重构前后行为',
      prompt:
        '实现 `same_behavior(before, after, cases)` / `sameBehavior`：对 cases 中每个输入，若 before(input) 与 after(input) 不相等则返回 False；全部相等返回 True。',
      hints: ['逐个用例比较。', '不要比较函数源码，只比较输出。'],
      python: {
        starter: `def same_behavior(before, after, cases):
    return True
`,
        tests: `def old(x):
    return x * 2

def new_ok(x):
    return x + x

def new_bad(x):
    return x * 3

assert same_behavior(old, new_ok, [0, 2, 5]) is True
assert same_behavior(old, new_bad, [0, 2, 5]) is False
`,
        solution: `def same_behavior(before, after, cases):
    for case in cases:
        if before(case) != after(case):
            return False
    return True
`,
      },
      js: {
        starter: `function sameBehavior(before, after, cases) {
  return true;
}
`,
        tests: `const oldFn = (x) => x * 2;
const newOk = (x) => x + x;
const newBad = (x) => x * 3;
if (sameBehavior(oldFn, newOk, [0, 2, 5]) !== true) throw new Error('same');
if (sameBehavior(oldFn, newBad, [0, 2, 5]) !== false) throw new Error('diff');
`,
        solution: `function sameBehavior(before, after, cases) {
  return cases.every((item) => before(item) === after(item));
}
`,
      },
    },
    {
      id: 'recall-legacy',
      kind: 'recall',
      title: '遮蔽回忆：特征测试锁的是什么？',
      prompt: '合上讲解后回答：',
      checklist: ['为什么先记录现状再改结构', '发现行为变化时为什么要回退'],
    },
    {
      id: 'transfer-bugfix',
      kind: 'transfer',
      title: '迁移：重构时发现原逻辑算错税',
      scenario: '特征测试记录了当前错误税额。产品确认这是缺陷。',
      prompt: '更稳妥的顺序是？',
      options: [
        {
          id: 'opt-fix-then-refactor',
          label: '先单独修正缺陷并更新测试，再做结构重构',
          feedback: '对。修缺陷和重构应分开，便于回滚和评审。',
        },
        {
          id: 'opt-mix',
          label: '在同一次大重构里顺便改税，减少提交次数',
          feedback: '行为和结构同时变，失败时很难判断原因。',
        },
      ],
      answer: 'opt-fix-then-refactor',
    },
  ],
  review: {
    prompt: '复习存量重构：',
    checklist: ['特征测试', '小步回滚'],
    questions: [
      {
        id: 'q-characterization',
        prompt: '特征测试和普通新功能测试的差别是？',
        options: [
          {
            id: 'a-lock-current',
            label: '特征测试先锁住当前真实行为，作为重构安全网',
            feedback: '正确。',
          },
          {
            id: 'a-new-feature',
            label: '特征测试只用来描述尚未实现的新需求',
            feedback: '那是新功能验收，不是存量锁行为。',
          },
        ],
        answer: 'a-lock-current',
      },
    ],
  },
  evidence: {
    task: '指出改变价格规则的 hunk，并跑通行为对比测试。',
    checklist: ['抓住额外减 5', '行为不一致时返回 false'],
  },
  sources: ['anthropic-agents', 'python-docs'],
  updatedAt: '2026-12-17',
};

export default lesson;
