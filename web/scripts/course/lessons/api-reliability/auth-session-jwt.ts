import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'auth-session-jwt',
  scenario:
    '小明刚把登录接口写通：用户登录后，后端下发了一个令牌给前端，但很快同事指出两个大问题：1）数据库里的用户密码竟然直接存着明文 `"123456"`；2）把 Token 存在 `localStorage` 里后，一个普通弹窗 XSS 脚本就能把全站用户的登录态偷光。',
  objectives: [
    {
      text: '看懂为什么密码必须加盐慢哈希保存（绝不明文、不用普通 MD5/SHA256）',
      evidence: '完成登录存储事故分析与安全令牌校验练习',
    },
    {
      text: '分清 Session（前台存根）与 JWT（带防伪章的手环），以及 HttpOnly Cookie 为什么比 localStorage 更防偷',
      evidence: '完成迁移场景的登录态方案判断',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '如果把用户的 JWT 令牌直接贴进浏览器里的普通 JWT，别人没有你的服务端密钥，能**看到**里面写了 `userId: 101, role: "member"` 吗？',
      options: [
        {
          id: 'visible-not-secret',
          label:
            '能看到！JWT 默认只是 Base64 编码，防篡改不防偷看，所以绝不能往 JWT 里塞密码或身份证号',
          feedback:
            '猜得非常准！很多人误以为 JWT 是加密的黑盒，其实它只像透明塑封的门票：谁都能看清上面的字，但没有印章的人改不了上面的字。',
        },
        {
          id: 'encrypted',
          label: '看不到，JWT 全程是不可逆加密的',
          feedback:
            '标准 JWT（JWS）的 Payload 只是 Base64Url 编码，拿去解码网站 1 秒就还原成明文 JSON 了。',
        },
      ],
      answer: 'visible-not-secret',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '游乐园手环（JWT）vs 前台存根（Session）',
      blocks: [
        {
          type: 'text',
          text: 'HTTP 默认是“脸盲”的——发完第一条请求，下一条服务器就不认识你了。所以登录后需要一张**门票**让每次请求带着走：',
        },
        {
          type: 'compare',
          left: {
            title: 'Session + Cookie（前台存根）',
            items: [
              '服务器/Redis 记下 sid_9x82 → 张三，浏览器只拿随机编号',
              '优点：想踢某人下线，后端删掉那条记录立刻作废',
              'Cookie 勾选 HttpOnly 后，前端 JS 根本读不到，防 XSS 偷令牌',
            ],
          },
          right: {
            title: 'JWT（防伪手环）',
            items: [
              '用户信息 + 过期时间 + 服务端密钥签名，全印在令牌里',
              '优点：不用每次都查 Redis 就能认出 userId',
              '缺点：签发后在到期前很难单独作废（踢人下线需配合黑名单）',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'warning',
          text: '密码存储只有一条铁律：**加随机盐（Salt）+ 慢哈希（bcrypt / argon2 / scrypt）**，连管理员自己都不能反查出用户的原密码！',
        },
      ],
    },
    {
      id: 'incident',
      kind: 'incident',
      title: '安全排障：为什么用户点“修改密码/全端下线”后旧 Token 还能继续用？',
      prompt:
        '某团队用了纯无状态 JWT 且有效期设为 30 天，结果用户手机被盗点击“退出所有设备”后，坏人拿着旧 JWT 依然畅通无阻。看日志定位原因：',
      service: 'auth-service',
      metrics: [
        { label: 'JWT 有效期', value: '30 天（无法撤回）', tone: 'error' },
        { label: '修改密码后旧号拦截', value: '0%', tone: 'error' },
      ],
      logs: [
        {
          time: '19:10:00',
          level: 'INFO',
          message: 'user #42 changed password and clicked logout-all',
        },
        {
          time: '19:12:30',
          level: 'WARN',
          message: 'old JWT presented; signature valid and exp not reached -> allowed',
        },
        {
          time: '19:13:05',
          level: 'ERROR',
          message:
            'revoked device still reading /api/orders because server does not check tokenVersion',
        },
      ],
      options: [
        {
          id: 'stateless-no-revoke',
          label:
            '纯无状态 JWT 只要签名对且没过期就一直有效；必须缩短有效期 + 刷新令牌存库，或改用可随时删除的 Session',
          feedback: '一针见血！长有效期无状态 JWT 最大的痛点就是“发出去收不回来”。',
        },
        {
          id: 'cookie-too-big',
          label: '因为 Cookie 体积太小存不下新密码。',
          feedback: '不是存储大小问题，是服务端验证 JWT 时没有查黑名单/版本号，直接放行了旧令牌。',
        },
      ],
      answer: 'stateless-no-revoke',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '动手实现：带版本号校验与防明文泄露的用户安全检查',
      prompt:
        '实现两个登录基础辅助函数：1）`toSafeUserView(userRow)`：过滤掉 `passwordHash` 和 `salt`，只安全返回 `{ id, email, role }`；2）`isTokenValid(tokenPayload, userRecord, nowSec)`：校验 token 未过期（`tokenPayload.exp > nowSec`）且令牌签发版本匹配用户当前版本（`tokenPayload.tokenVersion === userRecord.tokenVersion`，实现“改密码后一键踢掉全部旧令牌”）。',
      starter:
        'function toSafeUserView(userRow) {\n  // 剔除密码哈希等敏感字段\n  return {};\n}\n\nfunction isTokenValid(tokenPayload, userRecord, nowSec) {\n  // 校验过期时间与 tokenVersion\n  return false;\n}',
      tests:
        "__run('绝不把 passwordHash 和 salt 返回给前端', () => {\n  const view = toSafeUserView({ id: 'u1', email: 'a@b.com', role: 'member', passwordHash: 'xxx', salt: 'yyy' });\n  assert.deepEqual(view, { id: 'u1', email: 'a@b.com', role: 'member' });\n  assert.equal('passwordHash' in view, false);\n});\n__run('过期或 tokenVersion 落后（改密码后）均判定无效', () => {\n  const user = { id: 'u1', tokenVersion: 2 };\n  assert.equal(isTokenValid({ sub: 'u1', exp: 200, tokenVersion: 2 }, user, 100), true);\n  assert.equal(isTokenValid({ sub: 'u1', exp: 100, tokenVersion: 2 }, user, 100), false);\n  assert.equal(isTokenValid({ sub: 'u1', exp: 200, tokenVersion: 1 }, user, 100), false);\n});",
      hints: [
        '用解构提取白名单字段：`const { id, email, role } = userRow; return { id, email, role };`',
        'isTokenValid 检查 `tokenPayload.exp > nowSec && tokenPayload.tokenVersion === userRecord.tokenVersion`。',
      ],
      solution:
        'function toSafeUserView(userRow) {\n  return { id: userRow.id, email: userRow.email, role: userRow.role };\n}\n\nfunction isTokenValid(tokenPayload, userRecord, nowSec) {\n  if (!tokenPayload || !userRecord) return false;\n  return tokenPayload.exp > nowSec && tokenPayload.tokenVersion === userRecord.tokenVersion;\n}',
      python: {
        starter:
          'def to_safe_user_view(user_row):\n    # 剔除 passwordHash 和 salt，仅返回 id/email/role\n    return {}\n\ndef is_token_valid(token_payload, user_record, now_sec):\n    # 校验过期时间 exp > now_sec 与 tokenVersion\n    return False',
        tests:
          "__run('绝不把 passwordHash 和 salt 返回给前端', lambda: (\n    assert_eq(to_safe_user_view({'id': 'u1', 'email': 'a@b.com', 'role': 'member', 'passwordHash': 'xxx', 'salt': 'yyy'}), {'id': 'u1', 'email': 'a@b.com', 'role': 'member'}),\n    assert_eq('passwordHash' in to_safe_user_view({'id': 'u1', 'email': 'a@b.com', 'role': 'member', 'passwordHash': 'xxx'}), False),\n))\n__run('过期或 tokenVersion 落后（改密码后）均判定无效', lambda: (\n    assert_eq(is_token_valid({'sub': 'u1', 'exp': 200, 'tokenVersion': 2}, {'id': 'u1', 'tokenVersion': 2}, 100), True),\n    assert_eq(is_token_valid({'sub': 'u1', 'exp': 100, 'tokenVersion': 2}, {'id': 'u1', 'tokenVersion': 2}, 100), False),\n    assert_eq(is_token_valid({'sub': 'u1', 'exp': 200, 'tokenVersion': 1}, {'id': 'u1', 'tokenVersion': 2}, 100), False),\n))",
        solution:
          "def to_safe_user_view(user_row):\n    return {'id': user_row.get('id'), 'email': user_row.get('email'), 'role': user_row.get('role')}\n\ndef is_token_valid(token_payload, user_record, now_sec):\n    if not token_payload or not user_record:\n        return False\n    return token_payload.get('exp', 0) > now_sec and token_payload.get('tokenVersion') == user_record.get('tokenVersion')",
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看前文，用大白话回答：1）为什么不能用 `localStorage` 存高权限令牌；2）为什么 JWT 里不能放敏感隐私数据。',
      checklist: [
        'localStorage 可以被同源任何 JS 脚本读取，一旦遭遇 XSS 攻击令牌直接被盗；HttpOnly Cookie JS 读不到',
        'JWT 默认只做 Base64 编码，任何人都能解码看清内容，防改不防看',
        '密码必须加随机盐 + 慢哈希存储，并用 tokenVersion 或 Session 表支持踢下线',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '你的后端接口返回登录用户信息时，直接偷懒写了 `res.json(userRow)`（把数据库查出来整行直接丢回前端）。',
      prompt: '这样做会有什么风险？',
      options: [
        {
          id: 'leaks-hash',
          label:
            '会把数据库里的 passwordHash、salt、内部风控标记全暴露在网络响应里，必须显式白名单挑选返回字段',
          feedback:
            '完全正确！永远不要把数据库实体行直接吐给前端，单独映射成公开的 View/DTO 对象。',
        },
        {
          id: 'no-risk',
          label: '只要数据库存的是哈希值，返回给前端也没关系',
          feedback:
            '离线拿到盐值和哈希值后可以进行字典暴力破解，况且内部标记、手机号等也不该随接口全暴露。',
        },
      ],
      answer: 'leaks-hash',
    },
  ],
  review: {
    prompt: '总结 Session+HttpOnly Cookie 与 JWT 各自的优缺点，以及密码存库规范。',
    checklist: [
      '密码加盐慢哈希，绝不明文',
      'HttpOnly Cookie 防 JS 窃取',
      'JWT 透明可见，需配合短有效期或版本号撤回',
    ],
    questions: [
      {
        id: 'q1',
        prompt:
          '在浏览器端，哪个属性可以阻止前端 JavaScript（包括恶意 XSS 脚本）通过 `document.cookie` 读到登录态 Cookie？',
        options: [
          {
            id: 'httponly',
            label: 'HttpOnly',
            feedback:
              '正确！加上 HttpOnly 后，Cookie 只会在 HTTP 请求时由浏览器自动带上，JS 完全摸不到。',
          },
          {
            id: 'max-age',
            label: 'Max-Age',
            feedback: 'Max-Age 只控制 Cookie 多久过期，不能阻止 JS 读取。',
          },
        ],
        answer: 'httponly',
      },
    ],
  },
  evidence: {
    task: '写下你项目里准备选用的登录态方案（Session+Cookie 或短 JWT+Refresh），并标出如何实现“修改密码后全端下线”。',
    checklist: ['确认敏感凭证不放 localStorage', '明确用户表密码使用加盐慢哈希'],
  },
  sources: ['mdn-cookies', 'owasp-top10'],
  updatedAt: '2026-11-25',
};

export default lesson;
