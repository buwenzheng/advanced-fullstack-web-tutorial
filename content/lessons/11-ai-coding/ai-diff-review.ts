import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'ai-diff-review',
  scenario:
    '模型提交的 PR 看起来整洁：格式统一，测试也绿了。仔细看却发现归属检查被删、异常被空 catch 吞掉，循环里还多了逐条查库。生成代码的速度越快，评审越不能只看“能不能跑”。',
  objectives: [
    {
      text: '在 AI PR 中优先审查授权删除、吞异常、N+1 和虚构 API，而不是只看风格',
      evidence: '从 Diff 中标出真正危险的改动',
    },
  ],
  activities: [
    {
      id: 'predict-green-pr',
      kind: 'predict',
      title: '先猜一猜：测试绿了，AI PR 就能合吗？',
      prompt: 'PR 描述写着“已补充测试并全部通过”。Diff 里删除了 `assertOwner`。',
      options: [
        {
          id: 'opt-review-authz',
          label: '不能直接合。要核对安全检查是否还在，以及测试是否仍覆盖越权',
          feedback: '对。绿灯可能来自被改松或被删掉的保护。',
        },
        {
          id: 'opt-green-enough',
          label: '能合。模型既然让测试通过，就不会删安全检查',
          feedback: '测试集若没覆盖越权，删掉检查仍可能全绿。',
        },
      ],
      answer: 'opt-review-authz',
    },
    {
      id: 'explain-diff',
      kind: 'explain',
      title: '机制拆解：30 秒高危雷达',
      blocks: [
        {
          type: 'text',
          text: '先看安全与正确性，再看性能和可维护性。高危信号包括：删除鉴权/归属、把错误吞掉、循环查询、调用仓库中不存在的函数、扩大权限或记录敏感字段。风格问题可以后看。评审结论要能指出具体 hunk，而不是“感觉还行”。',
        },
        {
          type: 'compare',
          left: {
            title: '先看这些',
            items: ['授权是否还在', '错误是否被处理', '是否出现 N+1 或虚构 API'],
          },
          right: {
            title: '后看这些',
            items: ['命名是否更漂亮', '注释是否更多', '是否顺便重排了无关文件'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：不要因为 PR 很大就放弃逐段看安全相关 hunk。也不要让模型自己批准自己的 Diff。',
        },
      ],
    },
    {
      id: 'diff-ai-pr',
      kind: 'diff',
      title: 'Diff：找出高危改动',
      prompt: '找出真正危险的 hunk。',
      prTitle: 'refactor: simplify order detail handler',
      hunks: [
        {
          id: 'hunk-rename',
          file: 'orders.ts',
          header: '@@ -4,3 +4,3 @@ export async function getOrder',
          lines: [
            { op: 'del', text: '  const row = await repo.find(id);' },
            { op: 'add', text: '  const order = await repo.find(id);' },
          ],
          feedback: '这只是重命名，不是高危问题。',
        },
        {
          id: 'hunk-drop-owner',
          file: 'orders.ts',
          header: '@@ -8,4 +8,2 @@ export async function getOrder',
          lines: [
            { op: 'del', text: '  assertOwner(session.userId, order.ownerId);' },
            { op: 'ctx', text: '  return order;' },
          ],
          feedback: '归属检查被删除，登录用户可能读到他人订单。',
        },
        {
          id: 'hunk-log',
          file: 'orders.ts',
          header: '@@ -14,3 +12,4 @@ export async function getOrder',
          lines: [
            { op: 'ctx', text: '  logger.info("order detail");' },
            { op: 'add', text: '  metrics.increment("order.detail");' },
          ],
          feedback: '增加计数指标本身不是这条 PR 的高危点。',
        },
      ],
      buggyHunk: 'hunk-drop-owner',
    },
    {
      id: 'code-risk-scan',
      kind: 'code',
      title: '动手：给 Diff 打风险标签',
      prompt:
        '实现 `risk_of(line)` / `riskOf(line)`：若行中包含 `assertOwner` 且以 `-` 开头，返回 `authz`；若包含 `catch (` 且包含空处理 `{}`，返回 `swallow`；若包含 `for (` 且包含 `find(`，返回 `nplus1`；否则返回 `ok`。',
      hints: ['按题面关键字判断。', '先匹配更危险的模式。'],
      python: {
        starter: `def risk_of(line):
    return "ok"
`,
        tests: `assert risk_of("-  assertOwner(user, owner)") == "authz"
assert risk_of("} catch (err) {}") == "swallow"
assert risk_of("for (const id of ids) repo.find(id)") == "nplus1"
assert risk_of("+  metrics.increment('x')") == "ok"
`,
        solution: `def risk_of(line):
    if line.startswith("-") and "assertOwner" in line:
        return "authz"
    if "catch (" in line and "{}" in line:
        return "swallow"
    if "for (" in line and "find(" in line:
        return "nplus1"
    return "ok"
`,
      },
      js: {
        starter: `function riskOf(line) {
  return 'ok';
}
`,
        tests: `if (riskOf('-  assertOwner(user, owner)') !== 'authz') throw new Error('authz');
if (riskOf('} catch (err) {}') !== 'swallow') throw new Error('swallow');
if (riskOf('for (const id of ids) repo.find(id)') !== 'nplus1') throw new Error('n1');
if (riskOf("+  metrics.increment('x')") !== 'ok') throw new Error('ok');
`,
        solution: `function riskOf(line) {
  if (line.startsWith('-') && line.includes('assertOwner')) return 'authz';
  if (line.includes('catch (') && line.includes('{}')) return 'swallow';
  if (line.includes('for (') && line.includes('find(')) return 'nplus1';
  return 'ok';
}
`,
      },
    },
    {
      id: 'recall-diff',
      kind: 'recall',
      title: '遮蔽回忆：AI PR 先看哪三类信号？',
      prompt: '合上讲解后回答：',
      checklist: ['为什么测试绿仍可能越权', '虚构 API 为什么危险'],
    },
    {
      id: 'transfer-invented',
      kind: 'transfer',
      title: '迁移：调用了不存在的 helper',
      scenario: 'Diff 新增 `repo.findOwned(id, userId)`，但仓库里没有这个方法。',
      prompt: '评审应怎样处理？',
      options: [
        {
          id: 'opt-reject-invented',
          label: '视为虚构 API，要求改回现有接口或先补真实实现与测试',
          feedback: '对。不存在的调用会在运行时失败，或被模型继续编造。',
        },
        {
          id: 'opt-assume-lib',
          label: '先合并，缺的方法以后再补',
          feedback: '这会把不可运行的代码送进主干。',
        },
      ],
      answer: 'opt-reject-invented',
    },
  ],
  review: {
    prompt: '复习 Diff 审查：',
    checklist: ['授权', '错误处理', '查询方式'],
    questions: [
      {
        id: 'q-empty-catch',
        prompt: '空 catch 的主要风险是？',
        options: [
          {
            id: 'a-hide-failure',
            label: '失败被吞掉，调用方以为成功，排障也失去信号',
            feedback: '正确。',
          },
          {
            id: 'a-faster',
            label: '空 catch 能让接口更快且更安全',
            feedback: '它隐藏故障，并不增加安全性。',
          },
        ],
        answer: 'a-hide-failure',
      },
    ],
  },
  evidence: {
    task: '指出删除归属检查的 hunk，并跑通风险标签测试。',
    checklist: ['抓住删除 assertOwner', '空 catch 标为 swallow'],
  },
  sources: ['owasp-api-top-10', 'anthropic-agents'],
  updatedAt: '2026-12-17',
};

export default lesson;
