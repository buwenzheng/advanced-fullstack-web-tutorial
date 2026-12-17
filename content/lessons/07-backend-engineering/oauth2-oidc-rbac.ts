import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'oauth2-oidc-rbac',
  scenario:
    '第三方登录把 access token 放进 URL fragment 给前端。回调没有校验 state，登录被换成攻击者的授权结果。业务接口只判断“有没有 token”，编辑角色的账号也能调用删除用户接口。',
  objectives: [
    {
      text: '走授权码 + PKCE + state 的登录流，并在服务端用角色/属性做功能级鉴权',
      evidence: '校验回调 state 与 redirect 允许名单，并按角色拒绝越权动作',
    },
  ],
  activities: [
    {
      id: 'predict-state',
      kind: 'predict',
      title: '先猜一猜：回调不校验 state 会怎样？',
      prompt: '登录开始时没有把随机 state 存在会话里，回调直接用 code 换令牌。风险是？',
      options: [
        {
          id: 'opt-login-csrf',
          label: '用户可能被绑到别人的授权结果上，登录态被劫持或串号',
          feedback: '对。state 用来把回调绑回最初发起登录的浏览器会话。',
        },
        {
          id: 'opt-state-optional',
          label: 'state 只是日志字段，不影响安全',
          feedback: '缺少 state 会打开登录 CSRF / 会话固定类风险。',
        },
      ],
      answer: 'opt-login-csrf',
    },
    {
      id: 'explain-oauth',
      kind: 'explain',
      title: '机制拆解：授权码、PKCE 与服务端 RBAC',
      blocks: [
        {
          type: 'text',
          text: '现代浏览器应用应使用授权码模式，并带 PKCE：前端只拿到一次性 code，后端用 code_verifier 换令牌。state 防止回调被掉包。OIDC 在授权之上提供身份声明，仍要校验发行方、受众和过期。拿到身份后，功能级权限由服务端 RBAC/ABAC 判定，不能靠前端隐藏按钮。',
        },
        {
          type: 'compare',
          left: {
            title: '推荐',
            items: ['Authorization Code + PKCE', 'redirect_uri 精确允许名单', '服务端按角色鉴权'],
          },
          right: {
            title: '高风险',
            items: ['隐式流把令牌放进 URL', '任意 redirect_uri', '只认证不授权'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：不要把 client secret 放进前端。不要用 access token 当长期会话却不校验受众。本课只讲防御配置，不提供劫持授权码的步骤。',
        },
      ],
    },
    {
      id: 'code-oauth-rbac',
      kind: 'code',
      title: '动手：回调校验与角色鉴权',
      prompt:
        '实现 `finish_login(saved_state, callback_state, redirect_uri, allowlist)` / `finishLogin`：state 不一致或 redirect 不在允许名单时返回 False。再实现 `can_perform(role, action)` / `canPerform`：`admin` 可做 `read/edit/delete`；`editor` 可做 `read/edit`；`viewer` 只能 `read`；其他组合返回 False。',
      hints: ['允许名单用精确匹配。', '未知角色一律拒绝。'],
      python: {
        starter: `def finish_login(saved_state, callback_state, redirect_uri, allowlist):
    return True


def can_perform(role, action):
    return True
`,
        tests: `allow = ["https://app.example/callback"]
assert finish_login("abc", "abc", "https://app.example/callback", allow) is True
assert finish_login("abc", "zzz", "https://app.example/callback", allow) is False
assert finish_login("abc", "abc", "https://evil.example/callback", allow) is False
assert can_perform("editor", "edit") is True
assert can_perform("editor", "delete") is False
assert can_perform("viewer", "read") is True
assert can_perform("guest", "read") is False
`,
        solution: `def finish_login(saved_state, callback_state, redirect_uri, allowlist):
    return saved_state == callback_state and redirect_uri in allowlist


def can_perform(role, action):
    grants = {
        "admin": {"read", "edit", "delete"},
        "editor": {"read", "edit"},
        "viewer": {"read"},
    }
    return action in grants.get(role, set())
`,
      },
      js: {
        starter: `function finishLogin(savedState, callbackState, redirectUri, allowlist) {
  return true;
}

function canPerform(role, action) {
  return true;
}
`,
        tests: `const allow = ['https://app.example/callback'];
if (finishLogin('abc', 'abc', 'https://app.example/callback', allow) !== true) throw new Error('ok');
if (finishLogin('abc', 'zzz', 'https://app.example/callback', allow) !== false) throw new Error('state');
if (finishLogin('abc', 'abc', 'https://evil.example/callback', allow) !== false) throw new Error('redirect');
if (canPerform('editor', 'edit') !== true) throw new Error('edit');
if (canPerform('editor', 'delete') !== false) throw new Error('delete');
if (canPerform('viewer', 'read') !== true) throw new Error('read');
if (canPerform('guest', 'read') !== false) throw new Error('guest');
`,
        solution: `function finishLogin(savedState, callbackState, redirectUri, allowlist) {
  return savedState === callbackState && allowlist.includes(redirectUri);
}

function canPerform(role, action) {
  const grants = {
    admin: ['read', 'edit', 'delete'],
    editor: ['read', 'edit'],
    viewer: ['read'],
  };
  return (grants[role] || []).includes(action);
}
`,
      },
    },
    {
      id: 'recall-oauth',
      kind: 'recall',
      title: '遮蔽回忆：PKCE 和 RBAC 分别解决什么？',
      prompt: '合上讲解后回答：',
      checklist: ['为什么公开客户端也要 PKCE', '认证成功后为什么还要角色检查'],
    },
    {
      id: 'transfer-mobile',
      kind: 'transfer',
      title: '迁移：移动 App 第三方登录',
      scenario: '移动 App 无法安全保存 client secret。',
      prompt: '更合适的授权方式是？',
      options: [
        {
          id: 'opt-pkce',
          label: 'Authorization Code + PKCE，redirect 使用已登记的应用回调',
          feedback: '对。公开客户端靠 PKCE 保护授权码。',
        },
        {
          id: 'opt-secret-in-app',
          label: '把 client secret 写进 App 安装包',
          feedback: '安装包可被拆出，secret 不再是秘密。',
        },
      ],
      answer: 'opt-pkce',
    },
  ],
  review: {
    prompt: '复习授权体系：',
    checklist: ['state + PKCE', '服务端角色鉴权'],
    questions: [
      {
        id: 'q-hidden-button',
        prompt: '前端不渲染删除按钮，能否代替服务端鉴权？',
        options: [
          {
            id: 'a-server-authz',
            label: '不能。任何人都可以直接调用删除接口',
            feedback: '正确。UI 隐藏不是安全边界。',
          },
          {
            id: 'a-ui-enough',
            label: '能。普通用户看不到按钮就不会调用',
            feedback: '接口暴露后不依赖按钮是否可见。',
          },
        ],
        answer: 'a-server-authz',
      },
    ],
  },
  evidence: {
    task: '跑通登录回调与角色鉴权测试。',
    checklist: ['错误 state 被拒绝', 'editor 不能 delete'],
  },
  sources: ['rfc-9700-oauth', 'owasp-api-top-10'],
  updatedAt: '2026-12-17',
};

export default lesson;
