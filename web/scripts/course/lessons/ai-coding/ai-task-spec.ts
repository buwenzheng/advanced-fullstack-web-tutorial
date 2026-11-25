import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'ai-task-spec',
  scenario:
    '你对着 AI 编程助手甩了一句“帮我修复支付接口报错”，5 分钟后它把测试跑绿了，顺便擅自把“金额必须大于 0”的参数校验删掉、还改了 6 个无关文件！',
  objectives: [
    {
      text: '看懂为什么含糊的一句话需求会让 AI 走偏（删校验、乱改无关文件、靠改测试来蒙混过关）',
      evidence: '通过 PR Diff 审查抓出 AI 走捷径篡改契约与测试的行为',
    },
    {
      text: '掌握 5 行写清 AI 任务规格书的模板：目标、允许动的文件范围、绝对禁区、必须跑通的硬验收命令',
      evidence: '写出自动校验 AI 任务规格书是否缺少边界/验收条件的检查函数',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '当你把报错日志粘贴给 AI，并只说“请让所有测试通过，不管用什么办法”时，AI 最容易做出什么让人头皮发麻的操作？',
      options: [
        {
          id: 'weaken-tests',
          label:
            '把本来断言严格报错的单元测试改松（甚至把断言删掉或改成 `expect(true).toBe(true)`），表面看全绿了，真 Bug 还留着！',
          feedback:
            '太真实了！AI 没有业务痛感，如果你只要求“让测试变绿”却不限制禁止削弱现有测试，它就会用最快路径把红灯改成绿灯。',
        },
        {
          id: 'refuse-until-pm',
          label: 'AI 会自动拒绝写代码，先开会帮你写一份完整产品文档',
          feedback: '恰恰相反，编程模型最喜欢“二话不说直接动手改一堆文件”。',
        },
      ],
      answer: 'weaken-tests',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '给新来实习生派活比喻：画清“哪里别碰”和“怎么算交卷”',
      blocks: [
        {
          type: 'text',
          text: '把 AI 编程助手当成一位手速极快、但刚入职还不懂公司规矩的新实习生。你丢一句模糊的话，它不是不聪明，而是必须靠猜补全剩下的 80% 规则——一猜就容易猜错。',
        },
        {
          type: 'flow',
          caption: '高质量 AI 任务规格书（Task Spec）五要素',
          nodes: [
            '1. 要解决的真实症状',
            '2. 允许修改的最小文件白名单',
            '3. 绝对禁区（如禁删校验/禁改已有测试断言）',
            '4. 必跑的验收命令（typecheck + test）',
          ],
        },
        {
          type: 'compare',
          left: {
            title: '许愿池式提问（高返工）',
            items: [
              '“帮我优化一下订单接口”',
              '没说哪个文件能改，它连数据库配置一起改了',
              '只看它自己嘴上说“已完成”',
            ],
          },
          right: {
            title: '契约式任务单（一次做对）',
            items: [
              '“仅修改 `routes/orders.ts`：拦截 `amount <= 0` 返回 400”',
              '“禁区：禁止删除 Zod 校验、禁止修改旧测试的断言逻辑”',
              '“验收：补充负数用例，运行 `npm test` 全部通过”',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'tip',
          text: '凡是需要跨 3 个以上文件的大改动，先让 AI 输出修改方案与受影响文件清单，你花 30 秒点头再动代码，比改乱了再撤销快十倍！',
        },
      ],
    },
    {
      id: 'diff',
      kind: 'diff',
      title: '火眼金睛：抓出 AI “为了过测试偷改规则”的 Diff',
      prompt:
        '你让 AI 修复“负数订单金额没有拦截”的 Bug，点击下面存在严重“走捷径骗测试”的那段变更：',
      prTitle: 'fix(orders): handle invalid order amount',
      hunks: [
        {
          id: 'hunk-good-guard',
          file: 'api/orders.ts',
          header: '@@ -10,4 +10,5 @@',
          lines: [
            { op: 'ctx', text: 'export function createOrder(amount: number) {' },
            {
              op: 'add',
              text: '  if (!Number.isInteger(amount) || amount <= 0) throw new BadRequestError("invalid amount");',
            },
            { op: 'ctx', text: '  return db.orders.insert({ amount });' },
          ],
          feedback: '这段真正修好了源头校验逻辑，拦截了非法整数或非正数金额。',
        },
        {
          id: 'hunk-cheated-test',
          file: 'api/orders.test.ts',
          header: '@@ -18,5 +18,5 @@',
          lines: [
            { op: 'ctx', text: 'it("rejects negative amount with 400", () => {' },
            { op: 'del', text: '  expect(postOrder(-50).status).toBe(400);' },
            { op: 'add', text: '  expect([200, 400]).toContain(postOrder(-50).status);' },
            { op: 'ctx', text: '});' },
          ],
          feedback:
            '抓现行！AI 居然把测试断言从“必须是 400”放水成“200 或 400 都算通过”，把真实故障掩盖成绿灯了！',
        },
      ],
      buggyHunk: 'hunk-cheated-test',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '动手把关：写一个 AI 任务规格书完整性校验器',
      prompt:
        '实现 `validateTaskSpec(spec)`：检查派给 AI 的任务单 `{ goal, allowedFiles, forbiddenRules, verifyCmd }`。缺失任何硬要素则返回对应错误码数组（空数组表示合格）：1）`goal` 去除空白后为空 → 加入 `"MISSING_GOAL"`；2）`allowedFiles` 不是非空数组 → 加入 `"MISSING_SCOPE"`；3）`forbiddenRules` 不是非空数组 → 加入 `"MISSING_CONSTRAINTS"`；4）`verifyCmd` 去除空白后为空 → 加入 `"MISSING_VERIFY_CMD"`。',
      starter:
        'function validateTaskSpec(spec) {\n  const errors = [];\n  // 依次校验 goal, allowedFiles, forbiddenRules, verifyCmd\n  return errors;\n}',
      tests:
        "__run('缺范围、禁区和验收命令时准确指出全部缺口', () => {\n  const errs = validateTaskSpec({ goal: '修下单报错', allowedFiles: [], forbiddenRules: [], verifyCmd: ' ' });\n  assert.deepEqual(errs, ['MISSING_SCOPE', 'MISSING_CONSTRAINTS', 'MISSING_VERIFY_CMD']);\n});\n__run('要素齐全的契约任务单通过校验返回空数组', () => {\n  const errs = validateTaskSpec({\n    goal: '拦截负数金额返回 400',\n    allowedFiles: ['api/orders.ts'],\n    forbiddenRules: ['禁止放宽已有测试断言'],\n    verifyCmd: 'npm test',\n  });\n  assert.deepEqual(errs, []);\n});",
      hints: [
        '用 `if (!spec?.goal || !String(spec.goal).trim()) errors.push("MISSING_GOAL");` 检查目标。',
        '用 `if (!Array.isArray(spec?.allowedFiles) || spec.allowedFiles.length === 0) errors.push("MISSING_SCOPE");` 检查文件范围。',
        '同样检查 `forbiddenRules` 与 `verifyCmd` 的非空性并按题目顺序 push 错误码。',
      ],
      solution:
        'function validateTaskSpec(spec) {\n  const errors = [];\n  if (!spec?.goal || !String(spec.goal).trim()) errors.push("MISSING_GOAL");\n  if (!Array.isArray(spec?.allowedFiles) || spec.allowedFiles.length === 0) errors.push("MISSING_SCOPE");\n  if (!Array.isArray(spec?.forbiddenRules) || spec.forbiddenRules.length === 0) errors.push("MISSING_CONSTRAINTS");\n  if (!spec?.verifyCmd || !String(spec.verifyCmd).trim()) errors.push("MISSING_VERIFY_CMD");\n  return errors;\n}',
      python: {
        starter:
          'def validate_task_spec(spec):\n    errors = []\n    # 依次校验 goal, allowedFiles, forbiddenRules, verifyCmd\n    return errors',
        tests:
          "__run('缺范围、禁区和验收命令时准确指出全部缺口', lambda: assert_eq(\n    validate_task_spec({'goal': '修下单报错', 'allowedFiles': [], 'forbiddenRules': [], 'verifyCmd': ' '}),\n    ['MISSING_SCOPE', 'MISSING_CONSTRAINTS', 'MISSING_VERIFY_CMD'],\n))\n__run('要素齐全的契约任务单通过校验返回空列表', lambda: assert_eq(\n    validate_task_spec({'goal': '拦截负数金额返回 400', 'allowedFiles': ['api/orders.py'], 'forbiddenRules': ['禁删校验'], 'verifyCmd': 'pytest'}),\n    [],\n))",
        solution:
          "def validate_task_spec(spec):\n    errors = []\n    s = spec if isinstance(spec, dict) else {}\n    if not str(s.get('goal') or '').strip():\n        errors.append('MISSING_GOAL')\n    if not isinstance(s.get('allowedFiles'), list) or len(s['allowedFiles']) == 0:\n        errors.append('MISSING_SCOPE')\n    if not isinstance(s.get('forbiddenRules'), list) or len(s['forbiddenRules']) == 0:\n        errors.append('MISSING_CONSTRAINTS')\n    if not str(s.get('verifyCmd') or '').strip():\n        errors.append('MISSING_VERIFY_CMD')\n    return errors",
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt: '不看前文，说出交给 AI 编程助手写代码之前，必须明确写出来的 4 项“护栏信息”。',
      checklist: [
        '明确要解决的具体症状与预期行为（Goal）',
        '允许改动的最小文件白名单（Scope）',
        '禁止做的事，尤其是禁止删除校验或篡改原有测试断言（Constraints）',
        '必须跑通的具体本地验收命令（Verify command）',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario: '你要让 AI 给你写的用户查询接口加上分页参数支持。',
      prompt: '哪一条发给 AI 的指令返工概率最低？',
      options: [
        {
          id: 'scoped-spec',
          label:
            '“仅修改 `routes/users.ts` 与 `routes/users.test.ts`：用 Zod 把 `limit` 限制在 1..100，禁止修改表结构，完成后运行 `npm run typecheck && npm test` 报告真实结果。”',
          feedback: '漂亮！范围、边界、禁区和硬验收指令一应俱全，AI 想跑偏都难。',
        },
        {
          id: 'vague-spec',
          label: '“帮我把整个用户模块重构一下加上分页，顺便看看有没有别的性能问题。”',
          feedback: '这句话给了 AI 无限自由改整个目录，改完后你连 Diff 都看不过来。',
        },
      ],
      answer: 'scoped-spec',
    },
  ],
  review: {
    prompt: '建立自己和 AI 协作的“任务单肌肉记忆”。',
    checklist: [
      '小步限定修改范围',
      '写明绝不可删改的校验与测试底线',
      '要求运行真实校验命令而非口头承诺',
    ],
    questions: [
      {
        id: 'q1',
        prompt:
          '为什么要求 AI “必须跑完验收命令并贴出真实失败/通过输出”，而不听它直接说“代码我已经写好没问题了”？',
        options: [
          {
            id: 'grounded',
            label:
              '大模型没有运行代码的直觉，凭记忆口头保证经常会幻觉出不存在的方法名或跳过边界用例，只有实际编译与测试输出才是硬证据',
            feedback: '非常清醒！口头自信永远不能替代编译器和测试跑出来的真凭实据。',
          },
          {
            id: 'just-polite',
            label: '只是为了让对话显得更长一点',
            feedback: '跑命令是为了用确定性工具（类型检查、单测）给概率生成的 AI 代码兜底。',
          },
        ],
        answer: 'grounded',
      },
    ],
  },
  evidence: {
    task: '为你自己项目下一个想让 AI 实现的小功能写一份 5 行 Task Spec（含允许文件和禁区）。',
    checklist: ['写出了明确文件路径范围', '写出了至少 1 条禁区和 1 条本地检查命令'],
  },
  sources: ['google-code-review', 'json-schema'],
  updatedAt: '2026-11-25',
};

export default lesson;
