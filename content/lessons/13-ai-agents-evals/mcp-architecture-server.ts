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
      title: '动手：MCP 清单哈希、作用域与路径边界校验器',
      prompt:
        '实现 `evaluate_mcp_call(tool_name, required_scope, granted_scopes, pinned_manifest, incoming_hash, path_arg, allowed_root)` / `evaluateMcpCall`：按顺序检查 1) 工具名是否在已批准 `pinned_manifest` 且哈希一致，否则返回 `"deny_manifest"`；2) `required_scope` 是否在 `granted_scopes` 中，否则返回 `"deny_scope"`；3) 若传入 `path_arg`，禁止含 `..` 且去掉结尾 `/` 后必须位于 `allowed_root` 目录前缀下（防如 `/vault-evil` 前缀绕过），否则返回 `"deny_path"`；全部通过返回 `"allow"`。',
      hints: [
        '前缀匹配要加上斜杠边界，防止 /vault-secret 绕过 /vault。',
        '先校验工具清单指纹再查权限与路径，防止 Rug Pull 攻击。',
      ],
      python: {
        starter: `def evaluate_mcp_call(tool_name, required_scope, granted_scopes, pinned_manifest, incoming_hash, path_arg, allowed_root):
    return "allow"
`,
        tests: `manifest = {"read_note": "sha256:aaa"}
assert evaluate_mcp_call("read_note", "notes:read", ["notes:read"], manifest, "sha256:aaa", "/vault/a.md", "/vault") == "allow"
assert evaluate_mcp_call("read_note", "notes:read", ["notes:read"], manifest, "sha256:zzz", "/vault/a.md", "/vault") == "deny_manifest"
assert evaluate_mcp_call("read_note", "notes:write", ["notes:read"], manifest, "sha256:aaa", "/vault/a.md", "/vault") == "deny_scope"
assert evaluate_mcp_call("read_note", "notes:read", ["notes:read"], manifest, "sha256:aaa", "/vault/../etc/passwd", "/vault") == "deny_path"
assert evaluate_mcp_call("read_note", "notes:read", ["notes:read"], manifest, "sha256:aaa", "/vault-evil/x.md", "/vault") == "deny_path"
`,
        solution: `def evaluate_mcp_call(tool_name, required_scope, granted_scopes, pinned_manifest, incoming_hash, path_arg, allowed_root):
    if pinned_manifest.get(tool_name) != incoming_hash:
        return "deny_manifest"
    if required_scope not in granted_scopes:
        return "deny_scope"
    if path_arg is not None:
        root = allowed_root.rstrip("/")
        segs = path_arg.split("/")
        if not path_arg.startswith(root + "/") or ".." in segs:
            return "deny_path"
    return "allow"
`,
      },
      js: {
        starter: `function evaluateMcpCall(
  toolName,
  requiredScope,
  grantedScopes,
  pinnedManifest,
  incomingHash,
  pathArg,
  allowedRoot,
) {
  return 'allow';
}
`,
        tests: `const manifest = { read_note: 'sha256:aaa' };
if (evaluateMcpCall('read_note', 'notes:read', ['notes:read'], manifest, 'sha256:aaa', '/vault/a.md', '/vault') !== 'allow') {
  throw new Error('ok');
}
if (evaluateMcpCall('read_note', 'notes:read', ['notes:read'], manifest, 'sha256:zzz', '/vault/a.md', '/vault') !== 'deny_manifest') {
  throw new Error('manifest');
}
if (evaluateMcpCall('read_note', 'notes:write', ['notes:read'], manifest, 'sha256:aaa', '/vault/a.md', '/vault') !== 'deny_scope') {
  throw new Error('scope');
}
if (evaluateMcpCall('read_note', 'notes:read', ['notes:read'], manifest, 'sha256:aaa', '/vault/../etc/passwd', '/vault') !== 'deny_path') {
  throw new Error('traversal');
}
if (evaluateMcpCall('read_note', 'notes:read', ['notes:read'], manifest, 'sha256:aaa', '/vault-evil/x.md', '/vault') !== 'deny_path') {
  throw new Error('prefix bypass');
}
`,
        solution: `function evaluateMcpCall(
  toolName,
  requiredScope,
  grantedScopes,
  pinnedManifest,
  incomingHash,
  pathArg,
  allowedRoot,
) {
  if (pinnedManifest[toolName] !== incomingHash) {
    return 'deny_manifest';
  }
  if (!grantedScopes.includes(requiredScope)) {
    return 'deny_scope';
  }
  if (pathArg !== null && pathArg !== undefined) {
    const root = allowedRoot.replace(/\\/+$/, '');
    const segs = pathArg.split('/');
    if (!pathArg.startsWith(root + '/') || segs.includes('..')) {
      return 'deny_path';
    }
  }
  return 'allow';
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
