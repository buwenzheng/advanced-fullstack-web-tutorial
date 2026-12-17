import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'agent-hitl-sandbox',
  scenario:
    'Agent 准备执行退款并给外部邮箱发送导出文件。界面只弹了一句“AI 正在处理”，没有人工确认。与此同时，代码执行器跑在能访问内网和生产目录的机器上。高危动作一旦自动落地，就很难撤回。',
  objectives: [
    {
      text: '对删改、转账、外发等高危动作强制人工确认，并把代码执行放进无网、只读的隔离环境',
      evidence: '实现高危动作审批门禁，并在实验室中确认未审批调用会被拦住',
    },
  ],
  activities: [
    {
      id: 'predict-auto-refund',
      kind: 'predict',
      title: '先猜一猜：模型很有把握时，退款还要人点确认吗？',
      prompt: '工具将把资金退回，且金额不小。',
      options: [
        {
          id: 'opt-hitl',
          label: '要。高危写操作必须挂起，等有权限的人确认后再执行',
          feedback: '对。置信度不是授权。',
        },
        {
          id: 'opt-auto',
          label: '不要。模型输出完整就可以自动退款，以减少等待',
          feedback: '不可逆动作需要人类责任人。',
        },
      ],
      answer: 'opt-hitl',
    },
    {
      id: 'explain-hitl',
      kind: 'explain',
      title: '机制拆解：审批队列与隔离执行',
      blocks: [
        {
          type: 'text',
          text: '把工具分成只读、低风险写、高危写。高危动作进入待审批状态，展示目标、金额、收件人和依据，批准后才真正调用。拒绝或超时都视为未执行。代码运行器应无出站网络、只读工作副本、限制 CPU/时间，并且拿不到生产密钥。审批解决“该不该做”，沙箱解决“做的时候能碰到什么”。',
        },
        {
          type: 'compare',
          left: {
            title: '受控执行',
            items: ['高危动作 HITL', '执行器无网只读', '超时视为拒绝'],
          },
          right: {
            title: '自动落地',
            items: ['模型直接退款', '代码跑在生产主机', '失败后扩大权限重试'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：本课只讲如何挂起、审批和隔离，不讨论如何逃逸沙箱或绕过确认。人工确认也不能代替服务端身份与归属校验。',
        },
      ],
    },
    {
      id: 'sim-hitl',
      kind: 'simulator',
      title: '推演：写操作审批与未拦截外发',
      simulator: 'mcp-sandbox',
      presetId: 'mcp-scoped-hitl',
      failureMode: 'mcp-rug-pull',
      prompt: '先在开启人工确认时尝试高风险调用，确认会被拦住；再关闭审批，观察未确认动作的风险。',
      explorationGoal: '确认高危动作必须停在审批点，而不是在后台静默执行。',
    },
    {
      id: 'code-hitl',
      kind: 'code',
      title: '动手：高危动作门禁',
      prompt:
        '实现 `may_execute(action, approved)` / `mayExecute`：若 action 属于 `refund`、`delete`、`send_external`，仅当 `approved` 为真时返回 True；其他动作返回 True。',
      hints: ['高危名单要写死在服务端。', '未批准不能执行。'],
      python: {
        starter: `def may_execute(action, approved):
    return True
`,
        tests: `assert may_execute("search", False) is True
assert may_execute("refund", False) is False
assert may_execute("refund", True) is True
assert may_execute("send_external", False) is False
assert may_execute("delete", True) is True
`,
        solution: `def may_execute(action, approved):
    if action in {"refund", "delete", "send_external"}:
        return bool(approved)
    return True
`,
      },
      js: {
        starter: `function mayExecute(action, approved) {
  return true;
}
`,
        tests: `if (mayExecute('search', false) !== true) throw new Error('read');
if (mayExecute('refund', false) !== false) throw new Error('pending');
if (mayExecute('refund', true) !== true) throw new Error('ok');
if (mayExecute('send_external', false) !== false) throw new Error('mail');
if (mayExecute('delete', true) !== true) throw new Error('delete');
`,
        solution: `function mayExecute(action, approved) {
  if (action === 'refund' || action === 'delete' || action === 'send_external') {
    return Boolean(approved);
  }
  return true;
}
`,
      },
    },
    {
      id: 'recall-hitl',
      kind: 'recall',
      title: '遮蔽回忆：审批和沙箱分别防什么？',
      prompt: '合上讲解后回答：',
      checklist: ['哪些动作必须 HITL', '代码执行器为什么不能带着生产密钥'],
    },
    {
      id: 'transfer-timeout',
      kind: 'transfer',
      title: '迁移：审批人一直没点',
      scenario: '退款请求挂起 30 分钟，值班人不在。',
      prompt: '正确默认是？',
      options: [
        {
          id: 'opt-expire-deny',
          label: '超时后保持未执行，并通知发起人，而不是自动批准',
          feedback: '对。超时不能变成默许。',
        },
        {
          id: 'opt-auto-approve',
          label: '超时后自动执行，以免耽误用户',
          feedback: '这会让审批形同虚设。',
        },
      ],
      answer: 'opt-expire-deny',
    },
  ],
  review: {
    prompt: '复习 HITL 与沙箱：',
    checklist: ['高危名单', '隔离执行'],
    questions: [
      {
        id: 'q-sandbox-net',
        prompt: '为什么代码沙箱默认关闭出站网络？',
        options: [
          {
            id: 'a-limit-exfil',
            label: '即使执行了不可信代码，也更难把数据送出或访问内网服务',
            feedback: '正确。',
          },
          {
            id: 'a-faster',
            label: '只是为了让代码跑得更快',
            feedback: '网络隔离首先是安全边界。',
          },
        ],
        answer: 'a-limit-exfil',
      },
    ],
  },
  evidence: {
    task: '在实验室确认审批拦截，并跑通高危门禁测试。',
    checklist: ['未批准退款被拒绝', '只读搜索可直接执行'],
  },
  sources: ['owasp-llm-top-10', 'anthropic-agents', 'mcp-spec'],
  updatedAt: '2026-12-17',
};

export default lesson;
