import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'tool-calling-identity',
  scenario:
    '助手可以调用 `get_orders(user_id)`。模型在参数里填了别人的用户编号，接口照单全收，把他人订单返回给当前会话。模型会选工具，但不该决定“我是谁”。',
  objectives: [
    {
      text: '让服务端用会话身份覆盖工具参数中的 user_id，模型只能选择动作，不能自称任意用户',
      evidence: '实现强制绑定当前会话身份的工具入参清洗',
    },
  ],
  activities: [
    {
      id: 'predict-model-userid',
      kind: 'predict',
      title: '先猜一猜：模型填的 user_id 能直接信吗？',
      prompt: '工具参数来自模型 JSON。当前登录用户是 ann。',
      options: [
        {
          id: 'opt-overwrite',
          label: '不能。服务端必须用会话身份覆盖 user_id，再做归属校验',
          feedback: '对。身份来自认证会话，不来自模型输出。',
        },
        {
          id: 'opt-trust-model',
          label: '能。模型既然被系统提示约束，就不会填别人的编号',
          feedback: '模型输出仍是不可信输入。',
        },
      ],
      answer: 'opt-overwrite',
    },
    {
      id: 'explain-identity',
      kind: 'explain',
      title: '机制拆解：最小权限与身份绑定',
      blocks: [
        {
          type: 'text',
          text: 'Tool Calling 只说明模型想调用哪个已注册函数。真正执行前，服务端校验工具是否在允许名单、参数是否符合 Schema，并用当前会话覆盖身份字段。即使模型填了 admin 或其他 user_id，执行层也只看见登录用户。写操作还要再核对资源归属。',
        },
        {
          type: 'compare',
          left: {
            title: '服务端绑定',
            items: ['会话决定 user_id', '工具允许名单', '资源归属二次确认'],
          },
          right: {
            title: '把身份交给模型',
            items: ['信任参数里的 user_id', '任意工具名都执行', '只靠提示词禁止越权'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：前端隐藏按钮不能代替服务端身份绑定。本课只讲覆盖与拒绝，不提供伪造身份的调用方法。',
        },
      ],
    },
    {
      id: 'code-bind',
      kind: 'code',
      title: '动手：覆盖工具身份参数',
      prompt:
        '实现 `bind_identity(session_user, tool_args, allowed_tools, tool_name)` / `bindIdentity`：若 `tool_name` 不在允许名单，返回 `None`/`null`。否则返回新对象，复制 `tool_args` 的其他字段，并把 `user_id` 强制设为 `session_user`。',
      hints: ['未知工具直接拒绝。', '不要保留模型传入的 user_id。'],
      python: {
        starter: `def bind_identity(session_user, tool_args, allowed_tools, tool_name):
    return tool_args
`,
        tests: `args = {"user_id": "bob", "limit": 3}
bound = bind_identity("ann", args, ["get_orders"], "get_orders")
assert bound["user_id"] == "ann"
assert bound["limit"] == 3
assert bind_identity("ann", args, ["get_orders"], "drop_db") is None
assert args["user_id"] == "bob"
`,
        solution: `def bind_identity(session_user, tool_args, allowed_tools, tool_name):
    if tool_name not in allowed_tools:
        return None
    bound = dict(tool_args)
    bound["user_id"] = session_user
    return bound
`,
      },
      js: {
        starter: `function bindIdentity(sessionUser, toolArgs, allowedTools, toolName) {
  return toolArgs;
}
`,
        tests: `const args = { user_id: 'bob', limit: 3 };
const bound = bindIdentity('ann', args, ['get_orders'], 'get_orders');
if (!bound || bound.user_id !== 'ann' || bound.limit !== 3) throw new Error('bind');
if (bindIdentity('ann', args, ['get_orders'], 'drop_db') !== null) throw new Error('deny');
if (args.user_id !== 'bob') throw new Error('mutate');
`,
        solution: `function bindIdentity(sessionUser, toolArgs, allowedTools, toolName) {
  if (!allowedTools.includes(toolName)) return null;
  return { ...toolArgs, user_id: sessionUser };
}
`,
      },
    },
    {
      id: 'recall-identity',
      kind: 'recall',
      title: '遮蔽回忆：身份字段为什么不能来自模型？',
      prompt: '合上讲解后回答：',
      checklist: ['允许名单拦什么', '覆盖 user_id 之后还要做什么归属检查'],
    },
    {
      id: 'transfer-refund',
      kind: 'transfer',
      title: '迁移：退款工具',
      scenario: '模型调用 `refund(order_id, user_id)`，参数里的 user_id 是店主。',
      prompt: '正确执行路径是？',
      options: [
        {
          id: 'opt-session-owner',
          label: '用会话用户覆盖身份，并确认该订单属于当前用户后才退款',
          feedback: '对。退款是高风险写操作，身份和归属都要服务端确认。',
        },
        {
          id: 'opt-trust-owner',
          label: '只要模型说自己是店主，就按参数执行',
          feedback: '这会把退款权限交给模型输出。',
        },
      ],
      answer: 'opt-session-owner',
    },
  ],
  review: {
    prompt: '复习工具身份：',
    checklist: ['会话覆盖', '允许名单'],
    questions: [
      {
        id: 'q-schema-not-auth',
        prompt: '参数通过 JSON Schema 是否等于已经授权？',
        options: [
          {
            id: 'a-schema-shape',
            label: '不等于。Schema 只保证形状，身份和归属仍要服务端判断',
            feedback: '正确。',
          },
          {
            id: 'a-schema-enough',
            label: '等于。字段类型正确就可以执行任意用户的操作',
            feedback: '形状合法的越权参数仍然危险。',
          },
        ],
        answer: 'a-schema-shape',
      },
    ],
  },
  evidence: {
    task: '跑通身份覆盖测试。',
    checklist: ['user_id 被会话覆盖', '未知工具返回空'],
  },
  sources: ['owasp-llm-top-10', 'owasp-api-top-10', 'anthropic-agents'],
  updatedAt: '2026-12-17',
};

export default lesson;
