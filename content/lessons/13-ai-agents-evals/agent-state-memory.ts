import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'agent-state-memory',
  scenario:
    '长任务做到第 6 步时进程重启，Agent 从空白上下文重来，把已经扣过的库存又扣了一次。短期聊天记录和可恢复状态被混成一锅，既容易丢，也会把过期草稿当成事实。',
  objectives: [
    {
      text: '用可持久化状态机保存任务进度，区分滑动窗口短期上下文与可检索的长期记忆',
      evidence: '实现检查点保存与恢复，并拒绝用过期草稿覆盖已提交状态',
    },
  ],
  activities: [
    {
      id: 'predict-restart',
      kind: 'predict',
      title: '先猜一猜：只把聊天记录当记忆够不够？',
      prompt: '任务跨越多轮工具调用，中途服务重启。',
      options: [
        {
          id: 'opt-checkpoint',
          label: '不够。关键进度要写成可恢复检查点，重启后从已提交状态继续',
          feedback: '对。对话文本不等于事务状态。',
        },
        {
          id: 'opt-chat-enough',
          label: '够。只要提示词里还有历史，副作用就不会重复',
          feedback: '重启后历史可能截断，也无法表达“已扣库存”。',
        },
      ],
      answer: 'opt-checkpoint',
    },
    {
      id: 'explain-memory',
      kind: 'explain',
      title: '机制拆解：状态图、短期窗口与长期记忆',
      blocks: [
        {
          type: 'text',
          text: '把长任务拆成明确状态：待检索、待确认、已提交。每完成一步就持久化检查点。短期记忆用滑动窗口保留最近对话，避免窗口爆炸。长期记忆把稳定事实写入外部存储，需要时再检索，而不是把全部历史永久塞进提示词。恢复时只重放未完成步骤，已提交副作用要靠幂等键保护。',
        },
        {
          type: 'compare',
          left: {
            title: '可恢复编排',
            items: ['显式状态', '检查点', '幂等副作用'],
          },
          right: {
            title: '把记忆当聊天',
            items: ['只靠完整对话', '重启后重做写操作', '把草稿当已提交事实'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：长期记忆不是把用户隐私无限期保存。写入前要有目的、权限和保留期限，读取时仍要做身份过滤。',
        },
      ],
    },
    {
      id: 'code-checkpoint',
      kind: 'code',
      title: '动手：检查点恢复',
      prompt:
        '实现 `resume(checkpoint, incoming_version)` / `resume`。`checkpoint` 含 `version` 与 `status`。若 `incoming_version` 小于已保存 version，返回原 checkpoint（拒绝过期写入）。否则返回新对象：version 取二者较大值，status 保持已有 `committed` 不被改回 `draft`；其他情况采用 checkpoint 原 status。',
      hints: ['过期版本不能回滚已提交状态。', 'committed 是终态。'],
      python: {
        starter: `def resume(checkpoint, incoming_version):
    return {"version": incoming_version, "status": "draft"}
`,
        tests: `saved = {"version": 3, "status": "committed"}
assert resume(saved, 2) == saved
assert resume(saved, 4)["status"] == "committed"
assert resume({"version": 1, "status": "draft"}, 2) == {"version": 2, "status": "draft"}
`,
        solution: `def resume(checkpoint, incoming_version):
    if incoming_version < checkpoint["version"]:
        return checkpoint
    status = checkpoint["status"]
    return {"version": max(checkpoint["version"], incoming_version), "status": status}
`,
      },
      js: {
        starter: `function resume(checkpoint, incomingVersion) {
  return { version: incomingVersion, status: 'draft' };
}
`,
        tests: `const saved = { version: 3, status: 'committed' };
const stale = resume(saved, 2);
if (stale.version !== 3 || stale.status !== 'committed') throw new Error('stale');
const kept = resume(saved, 4);
if (kept.status !== 'committed') throw new Error('committed');
const draft = resume({ version: 1, status: 'draft' }, 2);
if (draft.version !== 2 || draft.status !== 'draft') throw new Error('draft');
`,
        solution: `function resume(checkpoint, incomingVersion) {
  if (incomingVersion < checkpoint.version) return checkpoint;
  return {
    version: Math.max(checkpoint.version, incomingVersion),
    status: checkpoint.status,
  };
}
`,
      },
    },
    {
      id: 'recall-memory',
      kind: 'recall',
      title: '遮蔽回忆：短期记忆和长期记忆差在哪？',
      prompt: '合上讲解后回答：',
      checklist: ['检查点保存什么', '为什么已提交步骤不能靠重放对话恢复'],
    },
    {
      id: 'transfer-privacy',
      kind: 'transfer',
      title: '迁移：把用户住址写入长期记忆',
      scenario: '助手想“记住用户家在哪”，方便以后闲聊。',
      prompt: '更合适的默认是？',
      options: [
        {
          id: 'opt-purpose-limit',
          label: '没有明确业务目的就不写入；若必须保存，要授权、隔离并设保留期',
          feedback: '对。长期记忆是数据存储，不是无限笔记本。',
        },
        {
          id: 'opt-save-all',
          label: '凡是模型觉得有用的个人信息都永久保存',
          feedback: '这会扩大隐私暴露面。',
        },
      ],
      answer: 'opt-purpose-limit',
    },
  ],
  review: {
    prompt: '复习状态与记忆：',
    checklist: ['检查点', '幂等'],
    questions: [
      {
        id: 'q-sliding',
        prompt: '滑动窗口短期记忆主要解决什么？',
        options: [
          {
            id: 'a-window',
            label: '限制进入模型的最近上下文长度，避免窗口和费用失控',
            feedback: '正确。',
          },
          {
            id: 'a-replace-db',
            label: '替代数据库，成为唯一可信状态源',
            feedback: '窗口文本不能承担事务状态。',
          },
        ],
        answer: 'a-window',
      },
    ],
  },
  evidence: {
    task: '跑通检查点恢复测试。',
    checklist: ['过期版本被拒绝', 'committed 不会退回 draft'],
  },
  sources: ['anthropic-agents', 'system-design-primer', 'python-docs'],
  updatedAt: '2026-12-17',
};

export default lesson;
