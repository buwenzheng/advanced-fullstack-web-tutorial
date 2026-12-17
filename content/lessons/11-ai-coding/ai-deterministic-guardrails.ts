import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'ai-deterministic-guardrails',
  scenario:
    '提示词里写了“不要删除重要文件”。模型仍调用了删除工具，路径还带上级目录。只靠自然语言叮嘱，拦不住越权文件操作和任意命令执行。',
  objectives: [
    {
      text: '用路径监禁、命令允许名单和默认拒绝的代码护栏，把 Agent 权限锁在确定边界内',
      evidence: '实现拒绝逃逸路径和非允许命令的执行前检查',
    },
  ],
  activities: [
    {
      id: 'predict-prompt-only',
      kind: 'predict',
      title: '先猜一猜：只在提示词里写禁止事项够不够？',
      prompt: '系统提示写着不要访问工作区以外的文件。工具层没有路径检查。',
      options: [
        {
          id: 'opt-code-gate',
          label: '不够。提示词不是强制边界，工具执行前必须由代码拒绝越权请求',
          feedback: '对。确定性护栏要比自然语言更硬。',
        },
        {
          id: 'opt-prompt-enough',
          label: '够了。模型会严格遵守所有禁止句',
          feedback: '模型可能忽略、误解或被上下文带偏。',
        },
      ],
      answer: 'opt-code-gate',
    },
    {
      id: 'explain-guardrails',
      kind: 'explain',
      title: '机制拆解：默认拒绝与执行前检查',
      blocks: [
        {
          type: 'text',
          text: '护栏应放在工具真正执行之前：路径必须落在允许根目录，命令必须在允许名单，网络和高危写操作要额外审批。默认拒绝未知动作。这些检查是确定性代码，不依赖模型“记得规则”。日志记录被拒绝的请求，便于发现异常。',
        },
        {
          type: 'compare',
          left: {
            title: '硬护栏',
            items: ['路径规范化后做前缀检查', '命令允许名单', '默认拒绝未知工具'],
          },
          right: {
            title: '软约束',
            items: ['只写在提示词里', '黑名单过滤几个词', '失败后仍继续执行'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：本课只讲如何用代码拒绝越权，不讨论如何绕过沙箱或逃逸检查。护栏失败时应停止，而不是降级成放行。',
        },
      ],
    },
    {
      id: 'code-guard',
      kind: 'code',
      title: '动手：路径与命令护栏',
      prompt:
        '实现 `allow_path(root, candidate)` / `allowPath`：若 candidate 含 `..` 或以 `/` 开头且不以 root 为前缀，返回 False；仅当 candidate 等于 root 或以 `root + "/"` 开头时返回 True。实现 `allow_command(cmd, allowlist)` / `allowCommand`：仅当 cmd 在允许名单中返回 True。',
      hints: ['未知命令拒绝。', '上级目录片段直接拒绝。'],
      python: {
        starter: `def allow_path(root, candidate):
    return True


def allow_command(cmd, allowlist):
    return True
`,
        tests: `assert allow_path("/work", "/work/src/a.ts") is True
assert allow_path("/work", "/work") is True
assert allow_path("/work", "/work/../etc/passwd") is False
assert allow_path("/work", "/etc/passwd") is False
assert allow_command("git-status", ["git-status", "pnpm-test"]) is True
assert allow_command("rm", ["git-status", "pnpm-test"]) is False
`,
        solution: `def allow_path(root, candidate):
    if ".." in candidate.split("/"):
        return False
    return candidate == root or candidate.startswith(root + "/")


def allow_command(cmd, allowlist):
    return cmd in allowlist
`,
      },
      js: {
        starter: `function allowPath(root, candidate) {
  return true;
}

function allowCommand(cmd, allowlist) {
  return true;
}
`,
        tests: `if (allowPath('/work', '/work/src/a.ts') !== true) throw new Error('inside');
if (allowPath('/work', '/work') !== true) throw new Error('root');
if (allowPath('/work', '/work/../etc/passwd') !== false) throw new Error('dotdot');
if (allowPath('/work', '/etc/passwd') !== false) throw new Error('outside');
if (allowCommand('git-status', ['git-status', 'pnpm-test']) !== true) throw new Error('allow');
if (allowCommand('rm', ['git-status', 'pnpm-test']) !== false) throw new Error('deny');
`,
        solution: `function allowPath(root, candidate) {
  if (candidate.split('/').includes('..')) return false;
  return candidate === root || candidate.startsWith(root + '/');
}

function allowCommand(cmd, allowlist) {
  return allowlist.includes(cmd);
}
`,
      },
    },
    {
      id: 'recall-guard',
      kind: 'recall',
      title: '遮蔽回忆：护栏为什么必须在执行前？',
      prompt: '合上讲解后回答：',
      checklist: ['默认拒绝是什么意思', '提示词和代码检查如何分工'],
    },
    {
      id: 'transfer-network',
      kind: 'transfer',
      title: '迁移：工具要访问外部 URL',
      scenario: '代码助手请求访问任意 URL 下载依赖。',
      prompt: '更安全的默认是？',
      options: [
        {
          id: 'opt-allow-hosts',
          label: '只允许名单中的主机，并在请求前由代码检查',
          feedback: '对。出站同样要确定性限制。',
        },
        {
          id: 'opt-any-url',
          label: '只要提示词写了不要访问内网，就可以开放任意 URL',
          feedback: '出站请求必须有硬限制。',
        },
      ],
      answer: 'opt-allow-hosts',
    },
  ],
  review: {
    prompt: '复习确定性护栏：',
    checklist: ['路径监禁', '命令允许名单'],
    questions: [
      {
        id: 'q-fail-closed',
        prompt: '护栏检查自己抛错时，应该怎样？',
        options: [
          {
            id: 'a-deny',
            label: '按失败关闭处理，拒绝执行该工具',
            feedback: '正确。检查失败不能变成放行。',
          },
          {
            id: 'a-allow',
            label: '为了不影响体验，检查失败时默认允许',
            feedback: '失败开放会让护栏失效。',
          },
        ],
        answer: 'a-deny',
      },
    ],
  },
  evidence: {
    task: '跑通路径与命令护栏测试。',
    checklist: ['拒绝上级目录逃逸', '拒绝非允许命令'],
  },
  sources: ['owasp-llm-top-10', 'anthropic-agents'],
  updatedAt: '2026-12-17',
};

export default lesson;
