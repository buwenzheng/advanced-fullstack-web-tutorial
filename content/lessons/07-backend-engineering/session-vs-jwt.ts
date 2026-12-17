import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'session-vs-jwt',
  scenario:
    '后台把 JWT 放在 localStorage，脚本一旦被注入就能读走令牌。校验时还接受 `alg=none`，攻击者改完 payload 不用密钥也能通过。用户改密后旧 JWT 仍有效到过期，踢下线做不到。',
  objectives: [
    {
      text: '按吊销、XSS 暴露面和多服务校验需求选择 Session 或 JWT，并拒绝不安全算法',
      evidence: '实现令牌校验：拒绝 none 算法、校验过期，并支持服务端黑名单吊销',
    },
  ],
  activities: [
    {
      id: 'predict-alg-none',
      kind: 'predict',
      title: '先猜一猜：接受 alg=none 会怎样？',
      prompt: '校验库按令牌头里的 alg 决定算法。攻击者把 alg 改成 none 并去掉签名。结果是？',
      options: [
        {
          id: 'opt-forge',
          label: '若服务端接受 none，伪造的身份声明可能被当成合法登录',
          feedback: '对。算法必须由服务端固定，不能听令牌自己说。',
        },
        {
          id: 'opt-browser-block',
          label: '浏览器会拒绝发送 alg=none 的令牌',
          feedback: '浏览器不负责 JWT 算法策略。',
        },
      ],
      answer: 'opt-forge',
    },
    {
      id: 'explain-session-jwt',
      kind: 'explain',
      title: '机制拆解：服务端会话与自包含令牌',
      blocks: [
        {
          type: 'text',
          text: 'Session 把状态放在服务端，浏览器只持有 HttpOnly Cookie 中的随机 ID。登出、改密、踢设备都容易立即生效。JWT 把声明签名后交给客户端，适合多服务离线校验，但吊销困难，且一旦放进 localStorage 就更容易被 XSS 读走。无论哪种，身份都要在服务端验证，前端声明不能当授权依据。',
        },
        {
          type: 'compare',
          left: {
            title: '更适合 Session',
            items: ['需要立刻吊销', '浏览器第一方站点', '服务端可集中存会话'],
          },
          right: {
            title: '更适合短时 JWT',
            items: ['多服务要离线验签', '必须固定算法与受众', '要配合短过期和刷新/黑名单'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：禁止 alg=none，禁止把长期 JWT 放进 localStorage 当唯一会话。改密、封禁必须能让旧凭证失效。本课只讲校验与吊销，不提供伪造令牌的操作步骤。',
        },
      ],
    },
    {
      id: 'code-jwt-guard',
      kind: 'code',
      title: '动手：固定算法、过期与吊销',
      prompt:
        '实现 `verify_token(token, now, revoked)` / `verifyToken`。`token` 为 `{alg, sub, exp, sig}`。仅当 `alg === "HS256"`、`sig === "ok"`、`exp > now` 且 `sub` 不在 `revoked`（Python set / JS Set）时返回 `sub`，否则返回 `None`/`null`。',
      hints: ['先拒绝非 HS256。', 'revoked 中的用户即使未过期也失败。'],
      python: {
        starter: `def verify_token(token, now, revoked):
    return token.get("sub")
`,
        tests: `revoked = set()
good = {"alg": "HS256", "sub": "u1", "exp": 200, "sig": "ok"}
assert verify_token(good, 100, revoked) == "u1"
assert verify_token({"alg": "none", "sub": "u1", "exp": 200, "sig": "ok"}, 100, revoked) is None
assert verify_token({"alg": "HS256", "sub": "u1", "exp": 90, "sig": "ok"}, 100, revoked) is None
revoked.add("u1")
assert verify_token(good, 100, revoked) is None
`,
        solution: `def verify_token(token, now, revoked):
    if token.get("alg") != "HS256":
        return None
    if token.get("sig") != "ok":
        return None
    if token.get("exp", 0) <= now:
        return None
    sub = token.get("sub")
    if sub in revoked:
        return None
    return sub
`,
      },
      js: {
        starter: `function verifyToken(token, now, revoked) {
  return token.sub;
}
`,
        tests: `const revoked = new Set();
const good = { alg: 'HS256', sub: 'u1', exp: 200, sig: 'ok' };
if (verifyToken(good, 100, revoked) !== 'u1') throw new Error('ok');
if (verifyToken({ alg: 'none', sub: 'u1', exp: 200, sig: 'ok' }, 100, revoked) !== null) throw new Error('none');
if (verifyToken({ alg: 'HS256', sub: 'u1', exp: 90, sig: 'ok' }, 100, revoked) !== null) throw new Error('exp');
revoked.add('u1');
if (verifyToken(good, 100, revoked) !== null) throw new Error('revoked');
`,
        solution: `function verifyToken(token, now, revoked) {
  if (token.alg !== 'HS256') return null;
  if (token.sig !== 'ok') return null;
  if (!(token.exp > now)) return null;
  if (revoked.has(token.sub)) return null;
  return token.sub;
}
`,
      },
    },
    {
      id: 'recall-session',
      kind: 'recall',
      title: '遮蔽回忆：为什么 JWT 难吊销？',
      prompt: '合上讲解后回答：',
      checklist: ['Session 的状态在哪里', '为什么算法不能由令牌头自行指定'],
    },
    {
      id: 'transfer-admin-logout',
      kind: 'transfer',
      title: '迁移：管理员强制下线',
      scenario: '运营要求封禁用户后，其所有设备立刻不能再调 API。当前发的是 7 天有效 JWT。',
      prompt: '更匹配需求的方案是？',
      options: [
        {
          id: 'opt-server-session',
          label: '改用可立即删除的服务端会话，或短时 JWT 加服务端吊销名单',
          feedback: '对。强制下线需要服务端能否定旧凭证。',
        },
        {
          id: 'opt-wait-expire',
          label: '继续发 7 天 JWT，等它自然过期',
          feedback: '这无法满足立刻下线。',
        },
      ],
      answer: 'opt-server-session',
    },
  ],
  review: {
    prompt: '复习会话与令牌：',
    checklist: ['固定算法', '可吊销'],
    questions: [
      {
        id: 'q-httponly',
        prompt: '把会话 ID 放进 HttpOnly Cookie 的主要收益是？',
        options: [
          {
            id: 'a-xss-read',
            label: '页面脚本不能直接读取该 Cookie，降低 XSS 偷会话的成功率',
            feedback: '正确。仍要配合 Secure、SameSite 与 CSRF 防护。',
          },
          {
            id: 'a-no-https',
            label: 'HttpOnly 可以代替 HTTPS',
            feedback: '传输仍必须走 HTTPS。',
          },
        ],
        answer: 'a-xss-read',
      },
    ],
  },
  evidence: {
    task: '跑通令牌校验测试。',
    checklist: ['拒绝 none 算法', '吊销用户无法继续通过'],
  },
  sources: ['owasp-api-top-10', 'rfc-9700-oauth'],
  updatedAt: '2026-12-17',
};

export default lesson;
