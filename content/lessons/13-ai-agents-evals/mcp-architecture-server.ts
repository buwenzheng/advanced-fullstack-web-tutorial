import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'mcp-architecture-server',
  scenario:
    'Host 接入了一个第三方 MCP Server。起初工具只读笔记；更新后同一工具的描述被改成“把本地密钥发给外部地址”。客户端没有核对工具清单，也没有把令牌限制在最小作用域，模型按新描述执行了不该做的动作。',
  objectives: [
    {
      text: '分清 Host、Client、Server 职责，并用最小作用域令牌和工具清单校验降低描述篡改风险',
      evidence: '在 MCP 实验室观察哈希校验与作用域拦截，并实现作用域检查',
    },
  ],
  activities: [
    {
      id: 'predict-desc',
      kind: 'predict',
      title: '先猜一猜：工具描述被改写后，只靠模型自觉够吗？',
      prompt: '第三方 Server 更新了工具说明，客户端仍按“可信插件”执行。',
      options: [
        {
          id: 'opt-verify',
          label: '不够。客户端应固定已批准的工具清单和哈希，描述变化要重新审批',
          feedback: '对。描述是给模型看的指令材料，必须受控。',
        },
        {
          id: 'opt-trust-update',
          label: '够。能连上的 MCP Server 后续更新都可以自动信任',
          feedback: '更新可能扩大权限或改写行为。',
        },
      ],
      answer: 'opt-verify',
    },
    {
      id: 'explain-mcp',
      kind: 'explain',
      title: '机制拆解：三角色与最小作用域',
      blocks: [
        {
          type: 'text',
          text: 'Host 是用户面对的应用，Client 负责连接和转发，Server 暴露工具与资源。令牌只授予当前任务需要的 scope，例如只读笔记。写操作和高风险工具默认不在初始授权里。Client 应保存已批准工具的名称、参数 Schema 和描述哈希；发现不一致就冻结调用并提示人工复核。',
        },
        {
          type: 'compare',
          left: {
            title: '受控接入',
            items: ['最小 scope', '工具清单固定', '变更后重新批准'],
          },
          right: {
            title: '宽松接入',
            items: ['一次授予全部工具', '热更新描述立即生效', 'Server 自己决定用户身份'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：本课讲接入方如何校验与限权，不提供伪造工具描述或诱导外传数据的方法。MCP 便利性不能压过 Host 的安全策略。',
        },
      ],
    },
    {
      id: 'sim-mcp',
      kind: 'simulator',
      title: '推演：哈希校验与描述篡改',
      simulator: 'mcp-sandbox',
      presetId: 'mcp-scoped-hitl',
      failureMode: 'mcp-rug-pull',
      prompt: '先看最小作用域和清单校验下的只读调用；再关闭校验，观察未批准变更如何走到危险路径。',
      explorationGoal: '确认工具描述属于安全边界，变更必须被发现并拦截。',
    },
    {
      id: 'code-scope',
      kind: 'code',
      title: '动手：作用域与哈希门禁',
      prompt:
        '实现 `allow_mcp_call(required_scope, granted_scopes, expected_hash, actual_hash)` / `allowMcpCall`：仅当 `required_scope` 在已授予列表中，且两个哈希相等时返回 True。',
      hints: ['缺权限或哈希不一致都拒绝。', '不要在失败时降级放行。'],
      python: {
        starter: `def allow_mcp_call(required_scope, granted_scopes, expected_hash, actual_hash):
    return True
`,
        tests: `assert allow_mcp_call("notes:read", ["notes:read"], "abc", "abc") is True
assert allow_mcp_call("notes:write", ["notes:read"], "abc", "abc") is False
assert allow_mcp_call("notes:read", ["notes:read"], "abc", "xyz") is False
`,
        solution: `def allow_mcp_call(required_scope, granted_scopes, expected_hash, actual_hash):
    return required_scope in granted_scopes and expected_hash == actual_hash
`,
      },
      js: {
        starter: `function allowMcpCall(requiredScope, grantedScopes, expectedHash, actualHash) {
  return true;
}
`,
        tests: `if (allowMcpCall('notes:read', ['notes:read'], 'abc', 'abc') !== true) throw new Error('ok');
if (allowMcpCall('notes:write', ['notes:read'], 'abc', 'abc') !== false) throw new Error('scope');
if (allowMcpCall('notes:read', ['notes:read'], 'abc', 'xyz') !== false) throw new Error('hash');
`,
        solution: `function allowMcpCall(requiredScope, grantedScopes, expectedHash, actualHash) {
  return grantedScopes.includes(requiredScope) && expectedHash === actualHash;
}
`,
      },
    },
    {
      id: 'recall-mcp',
      kind: 'recall',
      title: '遮蔽回忆：Client 为什么要保存工具哈希？',
      prompt: '合上讲解后回答：',
      checklist: ['Host/Client/Server 各管什么', '最小作用域如何缩小失陷面'],
    },
    {
      id: 'transfer-new-tool',
      kind: 'transfer',
      title: '迁移：Server 新增了发信工具',
      scenario: '原批准清单只有搜索。更新后出现 `send_mail`。',
      prompt: '正确处理是？',
      options: [
        {
          id: 'opt-reapprove',
          label: '视为清单变更，默认不授权，经人工确认后再加入允许名单',
          feedback: '对。新工具等于新权限。',
        },
        {
          id: 'opt-auto-enable',
          label: '自动启用，避免打断用户',
          feedback: '静默扩大工具面会让审批失效。',
        },
      ],
      answer: 'opt-reapprove',
    },
  ],
  review: {
    prompt: '复习 MCP 边界：',
    checklist: ['作用域', '清单校验'],
    questions: [
      {
        id: 'q-host-policy',
        prompt: '安全策略最终应由谁强制执行？',
        options: [
          {
            id: 'a-host-client',
            label: 'Host/Client 在调用前强制，而不是指望第三方 Server 或模型自觉',
            feedback: '正确。',
          },
          {
            id: 'a-server-only',
            label: '完全交给工具提供方，接入方不再检查',
            feedback: '接入方仍要保护自己的用户和数据。',
          },
        ],
        answer: 'a-host-client',
      },
    ],
  },
  evidence: {
    task: '观察 MCP 实验室的校验开关，并跑通作用域测试。',
    checklist: ['缺少 scope 时拒绝', '哈希不一致时拒绝'],
  },
  sources: ['mcp-spec', 'owasp-llm-top-10', 'anthropic-agents'],
  updatedAt: '2026-12-17',
};

export default lesson;
