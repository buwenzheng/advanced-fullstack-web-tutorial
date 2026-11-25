import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'authz-idor',
  scenario:
    '小明给“修改笔记”接口加了登录校验，心想“必须登录才能调，肯定安全了”。结果测试同事登录了自己的普通账号，顺手把请求路径从 `/api/notes/101` 改成 `/api/notes/102`——竟然直接把老板的私密笔记给改掉了！',
  objectives: [
    {
      text: '用大白话分清“认证（你是谁）”和“授权（这东西是不是你的）”',
      evidence: '在 PR Diff 审查沙箱一眼揪出漏掉 ownerId 条件的越权修改',
    },
    {
      text: '养成“查询/修改必带 owner_id = currentUser.id”的编码肌肉记忆',
      evidence: '通过资源级授权校验函数与多角色测试',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '后端已经校验了用户登录（`user` 对象拿到了 `user.id = "u_xiaoming"`），但查笔记时只写了 `SELECT * FROM notes WHERE id = req.params.id`。小红传 `id = 88`（小明写的笔记）来修改，能成功吗？',
      options: [
        {
          id: 'idor-success',
          label: '能成功篡改！因为只问了“小红是谁”，根本没问“88 号笔记是不是小红的”',
          feedback:
            '完全正确！这个排行常年第一的 API 漏洞叫“水平越权（IDOR / BOLA）”，修起来其实就多写一个 `owner_id` 条件。',
        },
        {
          id: 'blocked',
          label: '不能，因为小红拿不到小明的登录 Token',
          feedback:
            '小红用的是**自己的合法 Token**，只是把 URL 里的数字改成了 88！登录中间件只管放行合法登录者，不管 88 号归谁。',
        },
      ],
      answer: 'idor-success',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '小区门禁 vs 自己家门钥匙',
      blocks: [
        { type: 'text', text: '把系统想成一栋公寓楼：' },
        {
          type: 'compare',
          left: {
            title: '认证（Authentication · 401）',
            items: [
              '小区大门刷卡：证明你是住户小张',
              '前端藏好按钮 ≠ 安全，黑客直接用 curl 也能过小区大门',
              '对应代码：requireLogin(req)',
            ],
          },
          right: {
            title: '授权（Authorization · 403）',
            items: [
              '进门后，你只能开 302 自己家的门，不能去撬 305 邻居的门',
              '对应 SQL：WHERE id = $1 AND owner_id = $2',
              '千万别在前端传 ownerId 让后端信任，要从登录态里拿 currentUser.id！',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'warning',
          text: '另一个常见错觉：“我用长长的随机 UUID 当文章 ID，别人猜不到不就安全了吗？”——只要链接出现在分享、日志或导出里就会泄露，资源归属校验一刻也不能少。',
        },
      ],
    },
    {
      id: 'diff',
      kind: 'diff',
      title: 'PR 审查：找出让全站笔记裸奔的 1 行改动',
      prTitle: 'refactor(notes): 统一抽离 findNote 查询方法',
      prompt: '下面两处 Diff 看起来都很干净，点击真正引入越权漏洞的那一块。',
      hunks: [
        {
          id: 'hunk-note-query',
          file: 'src/routes/notes.ts',
          header: '@@ -12,6 +12,7 @@ router.patch("/notes/:id")',
          lines: [
            { op: 'ctx', text: 'const currentUser = requireLogin(req);' },
            {
              op: 'del',
              text: 'const note = await db.findNoteOwnedBy(req.params.id, currentUser.id);',
            },
            { op: 'add', text: 'const note = await db.findNoteById(req.params.id);' },
            { op: 'ctx', text: 'if (!note) return res.status(404).end();' },
          ],
          feedback:
            '抓到元凶了！重构时把带 `currentUser.id` 所有权检查的查询换成了只按 `id` 查，任何登录用户都能随便改删别人的笔记！',
        },
        {
          id: 'hunk-title-trim',
          file: 'src/routes/notes.ts',
          header: '@@ -25,4 +25,4 @@ router.patch("/notes/:id")',
          lines: [
            { op: 'ctx', text: 'const title = String(req.body.title || "").trim();' },
            {
              op: 'add',
              text: 'if (!title) return res.status(400).json({ error: "标题不能为空" });',
            },
            { op: 'ctx', text: 'await db.updateTitle(note.id, title);' },
          ],
          feedback: '这段只是非空校验，逻辑完全正常，没有引入越权问题。',
        },
      ],
      buggyHunk: 'hunk-note-query',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '动手写：资源所有权与角色授权检查函数',
      prompt:
        '实现 `authorizeNoteAction(currentUser, note, action)`：1）未登录（`!currentUser`）返回 `{ ok: false, status: 401 }`；2）若 `note.ownerId === currentUser.id`（本人）放行 `{ ok: true, status: 200 }`；3）若为他人笔记，只有 `action === "read"` 且 `note.isPublic === true`、或者 `currentUser.role === "admin"` 时放行 `{ ok: true, status: 200 }`，其余一律返回 `{ ok: false, status: 403 }`。',
      starter:
        'function authorizeNoteAction(currentUser, note, action) {\n  // 返回 { ok: boolean, status: 200 | 401 | 403 }\n  return { ok: false, status: 403 };\n}',
      tests:
        "__run('未登录直接返回 401', () => {\n  assert.deepEqual(authorizeNoteAction(null, { ownerId: 'u1', isPublic: true }, 'read'), { ok: false, status: 401 });\n});\n__run('本人读写删除全部 200 放行', () => {\n  const u1 = { id: 'u1', role: 'member' };\n  assert.deepEqual(authorizeNoteAction(u1, { ownerId: 'u1', isPublic: false }, 'delete'), { ok: true, status: 200 });\n});\n__run('其他人可读公开笔记，但禁止修改或读取私有笔记（403）', () => {\n  const u2 = { id: 'u2', role: 'member' };\n  assert.deepEqual(authorizeNoteAction(u2, { ownerId: 'u1', isPublic: true }, 'read'), { ok: true, status: 200 });\n  assert.deepEqual(authorizeNoteAction(u2, { ownerId: 'u1', isPublic: true }, 'write'), { ok: false, status: 403 });\n  assert.deepEqual(authorizeNoteAction(u2, { ownerId: 'u1', isPublic: false }, 'read'), { ok: false, status: 403 });\n});\n__run('管理员跨用户操作放行', () => {\n  const admin = { id: 'root', role: 'admin' };\n  assert.deepEqual(authorizeNoteAction(admin, { ownerId: 'u1', isPublic: false }, 'delete'), { ok: true, status: 200 });\n});",
      hints: [
        '第一步：`if (!currentUser) return { ok: false, status: 401 };`',
        '第二步：`if (note.ownerId === currentUser.id || currentUser.role === "admin") return { ok: true, status: 200 };`',
        '第三步：`if (action === "read" && note.isPublic) return { ok: true, status: 200 };` 否则返回 403。',
      ],
      solution:
        "function authorizeNoteAction(currentUser, note, action) {\n  if (!currentUser) return { ok: false, status: 401 };\n  if (note.ownerId === currentUser.id || currentUser.role === 'admin') {\n    return { ok: true, status: 200 };\n  }\n  if (action === 'read' && note.isPublic) {\n    return { ok: true, status: 200 };\n  }\n  return { ok: false, status: 403 };\n}",
      python: {
        starter:
          'def authorize_note_action(current_user, note, action):\n    # 返回 {"ok": bool, "status": 200 | 401 | 403}\n    return {"ok": False, "status": 403}',
        tests:
          "__run('未登录直接返回 401', lambda: assert_eq(authorize_note_action(None, {'ownerId': 'u1', 'isPublic': True}, 'read'), {'ok': False, 'status': 401}))\n__run('本人读写删除全部 200 放行', lambda: assert_eq(authorize_note_action({'id': 'u1', 'role': 'member'}, {'ownerId': 'u1', 'isPublic': False}, 'delete'), {'ok': True, 'status': 200}))\n__run('其他人可读公开笔记，但禁止修改或读取私有笔记（403）', lambda: (\n    assert_eq(authorize_note_action({'id': 'u2', 'role': 'member'}, {'ownerId': 'u1', 'isPublic': True}, 'read'), {'ok': True, 'status': 200}),\n    assert_eq(authorize_note_action({'id': 'u2', 'role': 'member'}, {'ownerId': 'u1', 'isPublic': True}, 'write'), {'ok': False, 'status': 403}),\n    assert_eq(authorize_note_action({'id': 'u2', 'role': 'member'}, {'ownerId': 'u1', 'isPublic': False}, 'read'), {'ok': False, 'status': 403}),\n))\n__run('管理员跨用户操作放行', lambda: assert_eq(authorize_note_action({'id': 'root', 'role': 'admin'}, {'ownerId': 'u1', 'isPublic': False}, 'delete'), {'ok': True, 'status': 200}))",
        solution:
          "def authorize_note_action(current_user, note, action):\n    if not current_user:\n        return {'ok': False, 'status': 401}\n    if note.get('ownerId') == current_user.get('id') or current_user.get('role') == 'admin':\n        return {'ok': True, 'status': 200}\n    if action == 'read' and note.get('isPublic'):\n        return {'ok': True, 'status': 200}\n    return {'ok': False, 'status': 403}",
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看前文，用小区门禁比喻说出：1）认证和授权分别检查什么；2）为什么不能让前端在请求体里传 `userId` 来当作当前操作人。',
      checklist: [
        '认证确认你是谁（401）；授权确认你能不能碰这条特定资源（403）',
        '前端传来的 userId 可以被任意伪造，当前操作人身份必须由后端从校验过的 Cookie/Token 里解析',
        '数据库读写应显式加上 owner_id = currentUser.id 或独立所有权校验',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '你要写一个“查看订单详情”接口：`GET /api/orders/:id`。普通用户能看自己的订单，且有个“导出全部订单 CSV”的 `/api/admin/export` 接口只准管理员调。',
      prompt: '如果只测试了“用户 A 能看订单 #1，管理员能导出 CSV”，还缺哪两条必写的安全测试用例？',
      options: [
        {
          id: 'negative-authz-tests',
          label:
            '必须补反向越权测试：1）用户 A 查用户 B 的订单 #2 必须返回 403/404；2）普通用户调 /api/admin/export 必须返回 403',
          feedback:
            '非常标准！正向测试只证明功能能跑，反向越权测试（Negative Test）才能真正守住安全边界。',
        },
        {
          id: 'css-test',
          label: '测试一下普通用户界面上是不是隐藏了“导出”按钮就够了',
          feedback: '隐藏前端按钮挡不住任何人直接向 `/api/admin/export` 发请求。',
        },
      ],
      answer: 'negative-authz-tests',
    },
  ],
  review: {
    prompt: '总结防水平越权（IDOR）和垂直越权（普通用户调管理员接口）的编码习惯。',
    checklist: [
      '身份取自服务端解析的 Token/Session，不信任客户端传的 userId',
      '读写单条资源必查 ownerId',
      '每个写接口配反向越权测试',
    ],
    questions: [
      {
        id: 'q1',
        prompt: '下面哪个接口最容易出现水平越权漏洞？',
        options: [
          {
            id: 'by-id-only',
            label: 'DELETE /api/comments/:id 只校验了是否登录，SQL 只写了 WHERE id = $1',
            feedback: '正确。任何登录用户都能靠换数字删掉全站任何人的评论。',
          },
          {
            id: 'by-id-and-owner',
            label:
              'DELETE /api/comments/:id 执行 WHERE id = $1 AND author_id = $2（$2 取自登录态）',
            feedback: '把 author_id 一起放进 WHERE 条件是最稳固的防御方式。',
          },
        ],
        answer: 'by-id-only',
      },
    ],
  },
  evidence: {
    task: '为你自己设计的“修改/删除资源”接口写下它的所有权校验 SQL 条件和一条反向测试描述。',
    checklist: [
      '明确写出了 WHERE id = ? AND owner_id = ?',
      '写出了“A 改 B 的资源预期返回 403/404”的验证用例',
    ],
  },
  sources: ['owasp-top10'],
  updatedAt: '2026-11-25',
};

export default lesson;
