import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'what-is-backend',
  scenario:
    '小明写了一个精美的商城前端页面，把商品价格和“余额扣款”逻辑全写在了浏览器 JS 里。上线第一天，有人按 F12 打开控制台改了一行变量，1 元钱买走了 9999 元的电脑。小明懵了：为什么前端不能自己管所有事情？',
  objectives: [
    {
      text: '用大白话分清浏览器（前端）和服务器（后端）各自能管什么、不能管什么',
      evidence: '在故障诊断和代码练习中把敏感校验放到服务端处理',
    },
    {
      text: '看懂你平时写的 fetch() 另一头到底在和谁对话',
      evidence: '写出一个极简后端路由分发函数并通过测试',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '如果你把“调用大模型或数据库的密钥（API_KEY）”直接写在 React 前端代码里打包上线，别人能拿到吗？',
      options: [
        {
          id: 'anyone-can-steal',
          label: '能！前端代码会被下载到每个用户的浏览器里，按 F12 看网络和源码就能直接抄走',
          feedback:
            '完全正确！浏览器里的东西对用户来说是完全透明的，所以密码、密钥、扣款逻辑绝不能放在前端。',
        },
        {
          id: 'vite-hides-it',
          label: '不能，Vite 打包混淆后别人就看不懂了',
          feedback:
            '混淆只是把变量名改短，密钥字符串依然原封不动躺在浏览器下载的 JS 文件里，搜一下就能找到。',
        },
      ],
      answer: 'anyone-can-steal',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '餐厅比喻：前端是菜单与大厅，后端是后厨与账房',
      blocks: [
        {
          type: 'text',
          text: '你已经很熟悉前端了：HTML/CSS/JS 全部下载到**用户自己的电脑或手机浏览器**里跑。既然代码跑在别人电脑上，别人就能随便改它、关掉弹窗、甚至直接跳过按钮发请求。',
        },
        {
          type: 'flow',
          caption: '一次 fetch() 背后的真实分工',
          nodes: [
            '前端大厅（点菜按钮）',
            'fetch() 递送菜单',
            '后端厨房（查库存/算账）',
            '数据库冷库（真正存货）',
          ],
        },
        {
          type: 'compare',
          left: {
            title: '前端负责（跑在别人手机/电脑）',
            items: [
              '画界面、响应点击、表单提示',
              '用 localStorage 存一点个人偏好',
              '发 fetch() 向后端要数据或交任务',
            ],
          },
          right: {
            title: '后端负责（跑在你自己的服务器）',
            items: [
              '保管密钥、核对身份、决定谁能改什么',
              '算钱、减库存、写进多人共享数据库',
              '永远把前端发来的数据当成“待核实的口头申请”',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'tip',
          text: '别被“后端”这个词吓到：说白了，后端就是一个**24 小时开着机、跑在你可控电脑上的 JavaScript/Python 程序**，专门接 `fetch()` 并决定怎么回话。',
        },
      ],
    },
    {
      id: 'incident',
      kind: 'incident',
      title: '菜鸟翻车现场：1 元买走旗舰手机',
      prompt:
        '某新上线商城直接信任前端传过来的 `price` 字段去扣款。看下面监控和日志，问题根源在哪？',
      service: 'checkout-api',
      metrics: [
        { label: '订单实付金额', value: '¥1.00', tone: 'error' },
        { label: '商品原价', value: '¥9999.00', tone: 'warn' },
      ],
      logs: [
        {
          time: '11:02:10',
          level: 'INFO',
          message: 'POST /api/pay body={ itemId: "phone-1", price: 1 }',
        },
        {
          time: '11:02:10',
          level: 'WARN',
          message: 'trusting req.body.price directly without DB lookup',
        },
        { time: '11:02:11', level: 'ERROR', message: 'order #8821 paid ¥1 for item phone-1' },
      ],
      options: [
        {
          id: 'trusted-client-price',
          label: '后端直接信了前端发来的 price=1，应该只收 itemId，自己去后端数据库查原价！',
          feedback:
            '太准了！客户端发来的“价格、总价、当前用户是否是VIP”全都可以伪造，后端只收 ID，钱要自己算。',
        },
        {
          id: 'https-missing',
          label: '因为没有开 HTTPS，导致数字在网线里变成了 1。',
          feedback:
            'HTTPS 防的是半路偷听和篡改，但发起请求的人自己就可以在浏览器 DevTools 或 curl 里直接发 price=1。',
        },
      ],
      answer: 'trusted-client-price',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '写你的第一个极简后端路由器',
      prompt:
        '想象你写了一个接 `fetch()` 的后端函数 `handleRequest(method, path)`：1）`GET /health` 返回 `{ status: 200, body: "ok" }`；2）`GET /products` 返回 `{ status: 200, body: ["键盘", "鼠标"] }`；3）其它任何路径都返回 `{ status: 404, body: "not-found" }`。',
      starter:
        'function handleRequest(method, path) {\n  // 根据 method 和 path 返回 { status, body }\n  return { status: 404, body: "not-found" };\n}',
      tests:
        "__run('GET /health 返回 200 ok', () => {\n  assert.deepEqual(handleRequest('GET', '/health'), { status: 200, body: 'ok' });\n});\n__run('GET /products 返回商品列表', () => {\n  assert.deepEqual(handleRequest('GET', '/products'), { status: 200, body: ['键盘', '鼠标'] });\n});\n__run('未知路径或错误方法返回 404', () => {\n  assert.deepEqual(handleRequest('POST', '/health'), { status: 404, body: 'not-found' });\n  assert.deepEqual(handleRequest('GET', '/nope'), { status: 404, body: 'not-found' });\n});",
      hints: [
        '其实就是一个普通的 if / else 判断：`if (method === "GET" && path === "/health") return ...`',
        '记住 method 也要匹配！POST /health 不应该命中 GET /health。',
      ],
      solution:
        "function handleRequest(method, path) {\n  if (method === 'GET' && path === '/health') return { status: 200, body: 'ok' };\n  if (method === 'GET' && path === '/products') return { status: 200, body: ['键盘', '鼠标'] };\n  return { status: 404, body: 'not-found' };\n}",
      python: {
        starter:
          'def handle_request(method, path):\n    # 根据 method 和 path 返回 {"status": ..., "body": ...}\n    return {"status": 404, "body": "not-found"}',
        tests:
          "__run('GET /health 返回 200 ok', lambda: assert_eq(handle_request('GET', '/health'), {'status': 200, 'body': 'ok'}))\n__run('GET /products 返回商品列表', lambda: assert_eq(handle_request('GET', '/products'), {'status': 200, 'body': ['键盘', '鼠标']}))\n__run('未知路径或错误方法返回 404', lambda: (\n    assert_eq(handle_request('POST', '/health'), {'status': 404, 'body': 'not-found'}),\n    assert_eq(handle_request('GET', '/nope'), {'status': 404, 'body': 'not-found'}),\n))",
        solution:
          "def handle_request(method, path):\n    if method == 'GET' and path == '/health':\n        return {'status': 200, 'body': 'ok'}\n    if method == 'GET' and path == '/products':\n        return {'status': 200, 'body': ['键盘', '鼠标']}\n    return {'status': 404, 'body': 'not-found'}",
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '用大白话讲给新手听',
      prompt:
        '合上页面，假装你要给一个只会写 HTML/CSS 的朋友解释：为什么前端不能自己连数据库、不能自己算优惠后价格？',
      checklist: [
        '前端代码全部下载在用户自己的浏览器里，用户随时能看源码和改数据',
        '密钥、密码放前端等于直接送给所有人',
        '金额、权限、多人共享数据必须由运行在你自己服务器上的后端来查库和裁决',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario: '你要在自己的网站接入一个收费的 AI 聊天接口，按每次请求向你的账户扣钱。',
      prompt: '正确的请求链路应该怎么搭？',
      options: [
        {
          id: 'via-backend',
          label:
            '前端把问题发给你的后端接口 → 你的后端带上藏在服务器里的 API_KEY 去调大模型 → 再把结果转回前端',
          feedback: '完全掌握！你的后端充当“保安兼代购”，既藏住了钥匙，又能限流和记账。',
        },
        {
          id: 'direct-fetch',
          label:
            '在 React 的 onClick 里直接 fetch("https://api.openai.com/...", { headers: { Authorization: KEY } })',
          feedback: '这样不到 5 分钟你的 KEY 就会被人从 Network 面板抄走刷爆账单。',
        },
      ],
      answer: 'via-backend',
    },
  ],
  review: {
    prompt: '用一句话说明前端和后端最核心的分界线是什么。',
    checklist: ['前端跑在用户设备，透明且不可信', '后端跑在可控服务器，掌管密钥、真相数据和裁决权'],
    questions: [
      {
        id: 'q1',
        prompt: '下面哪样东西**绝对不能**直接写进前端打包代码里？',
        options: [
          {
            id: 'secret-key',
            label: '数据库连接密码和第三方付费 API_KEY',
            feedback: '正确！所有秘密凭证都必须留在后端服务器环境变量中。',
          },
          {
            id: 'button-color',
            label: '按钮颜色和表单格式提示语',
            feedback: '界面样式和友好提示当然是前端的本职工作。',
          },
        ],
        answer: 'secret-key',
      },
    ],
  },
  evidence: {
    task: '打开你之前写过的一个前端项目，找出里面最不该信任前端计算（或最需要移到后端）的 1 个字段并记录原因。',
    checklist: ['指明哪个数据如果由前端传会有什么风险', '写出后端应该自己查什么或算什么'],
  },
  sources: ['mdn-http'],
  updatedAt: '2026-11-25',
};

export default lesson;
