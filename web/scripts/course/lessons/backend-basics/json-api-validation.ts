import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'json-api-validation',
  scenario:
    '你在前端写了 `<input type="number" min="1" required />` 限制购买数量必须是正整数。结果有人绕过界面直接发 JSON `{ "quantity": -100 }`，后端不仅扣了负钱（变成给用户充钱！），还把整条记录存进了数据库。',
  objectives: [
    {
      text: '理解为什么“前端验证只是用户体验，后端验证才是安全大门”',
      evidence: '通过输入边界校验练习拦截负数、小数、超长文本和缺失字段',
    },
    {
      text: '掌握前后端“边界校验一次，内部放心使用”的数据契约思维',
      evidence: '在代码练习中写出规范的 JSON 校验函数并返回 400 错误详情',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '后端收到 JSON 请求后，如果直接用 `Number(req.body.qty)` 而不校验，前端传 `{ "qty": "abc" }` 或 `{ "qty": -5 }` 会怎样？',
      options: [
        {
          id: 'nan-or-negative',
          label: '会悄悄变成 NaN 或 -5 继续往下算账，把数据库写脏甚至算错钱',
          feedback:
            '太对了！JS 不会因为类型不对自动报 400，它会把 NaN 放进金额计算，后果非常隐蔽。',
        },
        {
          id: 'json-rejects',
          label: 'JSON.parse 会自动帮你检查负数和 NaN 并拒绝请求',
          feedback:
            'JSON.parse 只检查语法是不是合法 JSON（双引号、括号对齐），它不管业务上数量能不能是 -5。',
        },
      ],
      answer: 'nan-or-negative',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '在门口查身份证，进屋后就不用反复疑神疑鬼',
      blocks: [
        {
          type: 'text',
          text: '写后端接口最稳的套路叫**边界校验（Parse, don’t validate）**：请求一进大门，立刻把 `req.body` 拆开检查类型、长度和范围；不合法直接回 `400` 轰出去，合法后再交给后面的业务函数。',
        },
        {
          type: 'flow',
          caption: '一个健康 POST 接口的 4 步流水线',
          nodes: ['收原始 JSON', '类型与范围校验', '不合规范回 400', '安全数据进业务/存库'],
        },
        {
          type: 'callout',
          tone: 'tip',
          text: '实际项目里（比如本网站自己）常用 **Zod** 这类校验库来写契约规则，思路和你手写 `if` 校验一模一样，只是更省代码。',
        },
      ],
    },
    {
      id: 'incident',
      kind: 'incident',
      title: '线上排障：为什么用户昵称栏塞进了 5MB 小说？',
      prompt: '个人资料更新接口上线后，数据库磁盘突然暴涨，前端列表也加载超时。看接口日志找原因：',
      service: 'profile-service',
      metrics: [
        { label: '单条 profile 行大小', value: '5.2 MB', tone: 'error' },
        { label: '接口平均耗时', value: '4.1s', tone: 'warn' },
      ],
      logs: [
        { time: '14:10:00', level: 'INFO', message: 'PATCH /api/profile user=u81' },
        {
          time: '14:10:01',
          level: 'WARN',
          message: 'req.body.bio length=5242880 (no max-length check)',
        },
        { time: '14:10:04', level: 'INFO', message: 'saved 5.2MB bio string to database' },
      ],
      options: [
        {
          id: 'no-max-length',
          label: '后端只检查了 bio 是不是字符串，忘了限制最大长度（maxLength）和剔除多余字段！',
          feedback:
            '精准！所有字符串输入都必须设长度上限（例如昵称 <= 40 字，简介 <= 500 字），否则立刻成存储炸弹。',
        },
        {
          id: 'browser-bug',
          label: '因为浏览器 textarea 忘了加 maxlength 属性。',
          feedback:
            '就算加了 maxlength 属性，别人用 curl 一样能发 5MB 字符串过来；关键在于后端没设上限。',
        },
      ],
      answer: 'no-max-length',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '动手写一个商品下单入参校验器',
      prompt:
        '实现 `validateOrderInput(body)`：要求 `body` 是普通对象且包含：1）`itemId`：去空格后非空字符串；2）`quantity`：必须是 `1` 到 `99` 之间的整数；3）`note`：可选，若传入则必须是长度 `<= 100` 的字符串。全部合法返回 `{ ok: true, data: { itemId, quantity, note } }`；否则返回 `{ ok: false, error: "原因" }`。',
      starter:
        'function validateOrderInput(body) {\n  // 校验 itemId、quantity、note 并返回 { ok: true, data } 或 { ok: false, error }\n  return { ok: false, error: "未实现" };\n}',
      tests:
        "__run('合法订单入参自动 trim 并返回干净数据', () => {\n  const r = validateOrderInput({ itemId: ' book-1 ', quantity: 3 });\n  assert.deepEqual(r, { ok: true, data: { itemId: 'book-1', quantity: 3, note: '' } });\n});\n__run('拒绝负数、小数、NaN 或超大数量', () => {\n  assert.equal(validateOrderInput({ itemId: 'b', quantity: 0 }).ok, false);\n  assert.equal(validateOrderInput({ itemId: 'b', quantity: -2 }).ok, false);\n  assert.equal(validateOrderInput({ itemId: 'b', quantity: 1.5 }).ok, false);\n  assert.equal(validateOrderInput({ itemId: 'b', quantity: 100 }).ok, false);\n  assert.equal(validateOrderInput({ itemId: 'b', quantity: '2' }).ok, false);\n});\n__run('拒绝空 itemId 和超长 note', () => {\n  assert.equal(validateOrderInput({ itemId: '   ', quantity: 1 }).ok, false);\n  assert.equal(validateOrderInput({ itemId: 'b', quantity: 1, note: 'x'.repeat(101) }).ok, false);\n});",
      hints: [
        '先判 `!body || typeof body !== "object" || Array.isArray(body)`。',
        '检查 `typeof body.itemId === "string"` 后再 `.trim()`，为空就返回 `{ ok: false, error: "..." }`。',
        '用 `Number.isInteger(body.quantity) && body.quantity >= 1 && body.quantity <= 99` 同时拦住字符串 "2"、小数 1.5 和负数。',
      ],
      solution:
        "function validateOrderInput(body) {\n  if (!body || typeof body !== 'object' || Array.isArray(body)) {\n    return { ok: false, error: '请求体必须是对象' };\n  }\n  if (typeof body.itemId !== 'string' || !body.itemId.trim()) {\n    return { ok: false, error: 'itemId 必须是非空字符串' };\n  }\n  if (!Number.isInteger(body.quantity) || body.quantity < 1 || body.quantity > 99) {\n    return { ok: false, error: 'quantity 必须是 1 到 99 的整数' };\n  }\n  if (body.note !== undefined && typeof body.note !== 'string') {\n    return { ok: false, error: 'note 必须是字符串' };\n  }\n  const note = body.note ? body.note.trim() : '';\n  if (note.length > 100) return { ok: false, error: 'note 不能超过 100 字' };\n  return {\n    ok: true,\n    data: { itemId: body.itemId.trim(), quantity: body.quantity, note },\n  };\n}",
      python: {
        starter:
          'def validate_order_input(body):\n    # 校验 itemId、quantity、note 并返回 {"ok": True, "data": ...} 或 {"ok": False, "error": ...}\n    return {"ok": False, "error": "未实现"}',
        tests:
          "__run('合法订单入参自动 strip 并返回干净数据', lambda: assert_eq(validate_order_input({'itemId': ' book-1 ', 'quantity': 3}), {'ok': True, 'data': {'itemId': 'book-1', 'quantity': 3, 'note': ''}}))\n__run('拒绝布尔值、字符串数量、负数或超限数量', lambda: (\n    assert_eq(validate_order_input({'itemId': 'b', 'quantity': 0})['ok'], False),\n    assert_eq(validate_order_input({'itemId': 'b', 'quantity': -2})['ok'], False),\n    assert_eq(validate_order_input({'itemId': 'b', 'quantity': True})['ok'], False),\n    assert_eq(validate_order_input({'itemId': 'b', 'quantity': '2'})['ok'], False),\n    assert_eq(validate_order_input({'itemId': 'b', 'quantity': 100})['ok'], False),\n))\n__run('拒绝空 itemId 和超长 note', lambda: (\n    assert_eq(validate_order_input({'itemId': '   ', 'quantity': 1})['ok'], False),\n    assert_eq(validate_order_input({'itemId': 'b', 'quantity': 1, 'note': 'x' * 101})['ok'], False),\n))",
        solution:
          "def validate_order_input(body):\n    if not isinstance(body, dict):\n        return {'ok': False, 'error': '请求体必须是字典对象'}\n    item_id = body.get('itemId')\n    if not isinstance(item_id, str) or not item_id.strip():\n        return {'ok': False, 'error': 'itemId 必须是非空字符串'}\n    qty = body.get('quantity')\n    if isinstance(qty, bool) or not isinstance(qty, int) or qty < 1 or qty > 99:\n        return {'ok': False, 'error': 'quantity 必须是 1 到 99 的整数'}\n    raw_note = body.get('note')\n    if raw_note is not None and not isinstance(raw_note, str):\n        return {'ok': False, 'error': 'note 必须是字符串'}\n    note = raw_note.strip() if isinstance(raw_note, str) else ''\n    if len(note) > 100:\n        return {'ok': False, 'error': 'note 不能超过 100 字'}\n    return {'ok': True, 'data': {'itemId': item_id.strip(), 'quantity': qty, 'note': note}}",
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt: '不看前文，列出后端接收外部 JSON 时最容易漏掉的 3 个校验项。',
      checklist: [
        '类型检查（如不要把字符串 "2" 或 NaN 当成合法整数）',
        '数值范围检查（如数量 > 0、有上限，防负数刷钱）',
        '字符串非空与最大长度限制（防 5MB 大文本撑爆存储）',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '你的“修改个人昵称”接口没有限制允许修改的字段，直接写了 `Object.assign(user, req.body)` 存回数据库。',
      prompt:
        '攻击者发来 `{ "nickname": "老王", "role": "admin", "balance": 99999 }`，会发生什么？',
      options: [
        {
          id: 'mass-assignment',
          label:
            '对方直接把自己改成了管理员还加了余额！所以必须只挑白名单字段（比如只取 nickname），不能整包赋值。',
          feedback:
            '反应太快了！这个经典漏洞叫“批量赋值（Mass Assignment）”，只取你白名单允许的字段才能根治。',
        },
        {
          id: 'ignored',
          label: '前端表单没有 role 和 balance 输入框，所以安全。',
          feedback: '黑客根本不用你的表单，直接用脚本发 JSON 就能把额外字段塞进 req.body。',
        },
      ],
      answer: 'mass-assignment',
    },
  ],
  review: {
    prompt: '解释为什么前端写了表单验证，后端依然必须做全套校验。',
    checklist: [
      '前端验证只改善用户体验，防不住 curl/脚本直接调接口',
      '检查类型、范围、长度和白名单字段',
    ],
    questions: [
      {
        id: 'q1',
        prompt: '下面哪种写法最容易触发“批量赋值（Mass Assignment）”越权漏洞？',
        options: [
          {
            id: 'spread-body',
            label: '直接把未筛选的 req.body 整包展开写进数据库更新字段',
            feedback: '正确。攻击者可以额外塞入 isAdmin、role、balance 等敏感字段。',
          },
          {
            id: 'pick-fields',
            label: '校验后只显式提取 { nickname } 两个允许字段写入',
            feedback: '显式白名单提取正是防御批量赋值的标准做法。',
          },
        ],
        answer: 'spread-body',
      },
    ],
  },
  evidence: {
    task: '写下你平时常用的一个表单接口的入参清单，标出每个字段的类型、范围和最大长度限制。',
    checklist: ['每个字符串标了最大长度', '每个数字标了最小/最大值或整数约束'],
  },
  sources: ['owasp-top10'],
  updatedAt: '2026-11-25',
};

export default lesson;
