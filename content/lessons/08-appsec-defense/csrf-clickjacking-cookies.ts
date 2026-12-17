import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'csrf-clickjacking-cookies',
  scenario:
    '转账接口只靠浏览器自动带上的会话 Cookie 判断身份。用户登录网银后打开了恶意页面，页面自动提交跨站表单，钱被转走。管理后台还能被嵌进透明 iframe，诱导用户点击“确认”。',
  objectives: [
    {
      text: '用 SameSite、CSRF Token 和 Origin 校验阻断跨站伪造请求，并用 frame-ancestors 防止点击劫持',
      evidence: '实现状态改变请求的 Token/Origin 检查，并拒绝被嵌套的敏感页',
    },
  ],
  activities: [
    {
      id: 'predict-csrf',
      kind: 'predict',
      title: '先猜一猜：为什么恶意页面能带着你的 Cookie 转账？',
      prompt: '会话在 Cookie 里。恶意站点让浏览器向银行接口发 POST。',
      options: [
        {
          id: 'opt-cookie-auto',
          label: '浏览器可能自动附带目标站 Cookie，服务端若不再校验来源就会当成用户本人操作',
          feedback: '对。Cookie 认证必须配合 CSRF 防护。',
        },
        {
          id: 'opt-cors-stop',
          label: 'CORS 会阻止一切跨站 POST，所以不用管 CSRF',
          feedback: '简单表单 POST 不一定走 CORS 预检，响应读不到不等于请求发不出。',
        },
      ],
      answer: 'opt-cookie-auto',
    },
    {
      id: 'explain-csrf',
      kind: 'explain',
      title: '机制拆解：伪造请求与点击劫持',
      blocks: [
        {
          type: 'text',
          text: 'CSRF 利用的是“浏览器自动带 Cookie”。防护包括：SameSite Cookie、同步 CSRF Token、校验 Origin/Referer，以及对状态改变请求拒绝跨站来源。点击劫持则把页面透明嵌套，骗用户点到看不见的按钮。用 `Content-Security-Policy: frame-ancestors` 或等价策略禁止被陌生站点嵌套。',
        },
        {
          type: 'compare',
          left: {
            title: '需要 CSRF 防护',
            items: ['Cookie 会话的 POST/PUT/DELETE', '浏览器会自动带凭证', '操作会改服务器状态'],
          },
          right: {
            title: '不能只靠这些',
            items: ['CORS 已配置', '接口路径很难猜', '前端二次确认弹窗'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：GET 不应改变状态。SameSite 是重要减缓，但不是所有浏览器和跳转场景的唯一防线。本课只讲校验与响应头修复，不提供可复用的跨站攻击页面。',
        },
      ],
    },
    {
      id: 'code-csrf-guard',
      kind: 'code',
      title: '动手：Token、Origin 与嵌套检查',
      prompt:
        '实现 `accept_state_change(method, origin, allowed_origin, sent_token, session_token)` / `acceptStateChange`：GET 直接 True；其他方法必须 origin 等于 allowed_origin 且两个 token 相等且非空。实现 `allow_framing(frame_ancestors, parent_origin)` / `allowFraming`：仅当 parent_origin 为空（未被嵌套）或出现在 frame_ancestors 列表中时返回 True。',
      hints: ['空 token 不能通过。', '未被嵌套时 parent_origin 用空字符串。'],
      python: {
        starter: `def accept_state_change(method, origin, allowed_origin, sent_token, session_token):
    return True


def allow_framing(frame_ancestors, parent_origin):
    return True
`,
        tests: `assert accept_state_change("GET", "https://evil.example", "https://bank.example", "", "") is True
assert accept_state_change("POST", "https://bank.example", "https://bank.example", "t1", "t1") is True
assert accept_state_change("POST", "https://evil.example", "https://bank.example", "t1", "t1") is False
assert accept_state_change("POST", "https://bank.example", "https://bank.example", "t1", "t2") is False
assert allow_framing(["https://bank.example"], "") is True
assert allow_framing(["https://bank.example"], "https://evil.example") is False
`,
        solution: `def accept_state_change(method, origin, allowed_origin, sent_token, session_token):
    if method == "GET":
        return True
    if not sent_token or sent_token != session_token:
        return False
    return origin == allowed_origin


def allow_framing(frame_ancestors, parent_origin):
    if parent_origin == "":
        return True
    return parent_origin in frame_ancestors
`,
      },
      js: {
        starter: `function acceptStateChange(method, origin, allowedOrigin, sentToken, sessionToken) {
  return true;
}

function allowFraming(frameAncestors, parentOrigin) {
  return true;
}
`,
        tests: `if (acceptStateChange('GET', 'https://evil.example', 'https://bank.example', '', '') !== true) throw new Error('get');
if (acceptStateChange('POST', 'https://bank.example', 'https://bank.example', 't1', 't1') !== true) throw new Error('ok');
if (acceptStateChange('POST', 'https://evil.example', 'https://bank.example', 't1', 't1') !== false) throw new Error('origin');
if (acceptStateChange('POST', 'https://bank.example', 'https://bank.example', 't1', 't2') !== false) throw new Error('token');
if (allowFraming(['https://bank.example'], '') !== true) throw new Error('top');
if (allowFraming(['https://bank.example'], 'https://evil.example') !== false) throw new Error('frame');
`,
        solution: `function acceptStateChange(method, origin, allowedOrigin, sentToken, sessionToken) {
  if (method === 'GET') return true;
  if (!sentToken || sentToken !== sessionToken) return false;
  return origin === allowedOrigin;
}

function allowFraming(frameAncestors, parentOrigin) {
  if (parentOrigin === '') return true;
  return frameAncestors.includes(parentOrigin);
}
`,
      },
    },
    {
      id: 'recall-csrf',
      kind: 'recall',
      title: '遮蔽回忆：CORS 为什么挡不住 CSRF？',
      prompt: '合上讲解后回答：',
      checklist: ['Cookie 自动携带带来什么问题', 'frame-ancestors 防的是哪类攻击'],
    },
    {
      id: 'transfer-samesite',
      kind: 'transfer',
      title: '迁移：只改 SameSite 够不够？',
      scenario: '团队把会话 Cookie 改成 SameSite=Lax，但仍有旧浏览器和部分跨站顶层跳转场景。',
      prompt: '更稳妥的结论是？',
      options: [
        {
          id: 'opt-defense-depth',
          label: 'SameSite 作为减缓，状态改变请求仍校验 CSRF Token 与 Origin',
          feedback: '对。纵深防御比单点开关更可靠。',
        },
        {
          id: 'opt-lax-enough',
          label: '有了 Lax 就可以删掉全部 Token 校验',
          feedback: '兼容性和特殊跳转仍可能留下缺口。',
        },
      ],
      answer: 'opt-defense-depth',
    },
  ],
  review: {
    prompt: '复习 CSRF 与点击劫持：',
    checklist: ['Token + Origin', '禁止随意嵌套'],
    questions: [
      {
        id: 'q-get-transfer',
        prompt: '为什么转账不能做成 GET 链接？',
        options: [
          {
            id: 'a-get-side-effect',
            label: 'GET 更容易被预取、缓存或诱导访问，且不应产生状态改变',
            feedback: '正确。',
          },
          {
            id: 'a-get-hidden',
            label: 'GET 请求不会带 Cookie，所以更危险',
            feedback: 'GET 同样可能带 Cookie。',
          },
        ],
        answer: 'a-get-side-effect',
      },
    ],
  },
  evidence: {
    task: '跑通 CSRF 与嵌套检查测试。',
    checklist: ['跨站 Origin 被拒绝', '陌生父页面不能嵌套敏感页'],
  },
  sources: ['owasp-top-10', 'mdn-cors'],
  updatedAt: '2026-12-17',
};

export default lesson;
