import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'cors-and-proxy',
  scenario:
    '前端在 `localhost:5173` 调自己刚写的后端 `localhost:3000`，浏览器控制台突然一片红字：`blocked by CORS policy`。很多前端同学疑惑：“我用 Postman / curl 调明明好好的，怎么到浏览器里就报错了？”',
  objectives: [
    {
      text: '看懂 CORS 不是后端报错，而是浏览器自带的“防盗门保安”拦截了跨源读取',
      evidence: '在 CORS 模拟器观察预检、通配符 * 与 Cookie 冲突',
    },
    {
      text: '学会正确配置白名单 Allow-Origin 与 Vary: Origin，以及开发期 Vite 代理的原理',
      evidence: '写出合乎规范的 CORS 响应头生成函数并通过测试',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '为了省事，后端同学把响应头设成了 `Access-Control-Allow-Origin: *` 和 `Access-Control-Allow-Credentials: true`，想让所有网站都能带 Cookie 来访问。浏览器会放行吗？',
      options: [
        {
          id: 'browser-blocks',
          label: '直接拦截！带 Cookie（凭据）时浏览器禁止 Allow-Origin 写 *，必须写死具体域名',
          feedback:
            '猜对了！如果 * 也能带 Cookie，那任意钓鱼网站都能悄悄借你的浏览器 Cookie 偷读你在银行网站的数据。',
        },
        {
          id: 'allows',
          label: '会放行，* 就是全部允许的意思',
          feedback:
            '规范专门禁止 `*` 与 `Allow-Credentials: true` 共存，防止全网任何网页都能窃取登录态响应。',
        },
      ],
      answer: 'browser-blocks',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '同源保安、OPTIONS 探路与开发代理',
      blocks: [
        {
          type: 'text',
          text: '**只要协议、域名、端口有任何一个不一样，就算“跨源（Cross-Origin）”**（`5173` 调 `3000` 也算跨源）。浏览器保安默认不让跨源网页读取返回数据，除非后端在响应头里明确点头说“我认识 `5173`”。',
        },
        {
          type: 'compare',
          left: {
            title: '什么时候会先发 OPTIONS 探路（预检）？',
            items: [
              '发 PUT / DELETE 等修改删除方法时',
              '发 POST 且 Content-Type 是 application/json 时',
              '预检请求不带业务 Cookie/Token，后端别把 OPTIONS 拦成 401！',
            ],
          },
          right: {
            title: '为什么 Vite proxy 能解决本地 CORS？',
            items: [
              '浏览器把请求发给同源的 5173 开发服务器',
              '5173 在服务端偷偷转发给 3000',
              '服务器之间通信根本不走浏览器，自然没有 CORS 限制',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '记住：CORS 只管得住浏览器里的网页，管不住 curl 或脚本！防黑客刷接口靠的是登录校验和权限判断，不是 CORS。',
        },
      ],
    },
    {
      id: 'sim',
      kind: 'simulator',
      simulator: 'http-cors',
      title: '交互模拟器：调参看浏览器什么时候放行、什么时候拦',
      prompt:
        '切换来源、HTTP 方法、是否带 Cookie 和服务器返回的 Allow-Origin，看看浏览器保安的真实决定。',
      explorationGoal: '先复现一次“带凭据 + * 被拦截”，再切换为“精确回显 Origin”让它放行。',
    },
    {
      id: 'incident',
      kind: 'incident',
      title: '联调排障：GET 都能通，一调 DELETE 就 CORS 失败',
      prompt:
        '前端做“删除笔记”功能时，用 `GET` 查列表好好的，一发带 `Authorization` 头的 `DELETE` 就报 CORS 错误。看后端日志定位问题：',
      service: 'api-gateway',
      metrics: [
        { label: 'GET /notes', value: '200 OK', tone: 'ok' },
        { label: 'OPTIONS /notes/5', value: '401 Unauthorized', tone: 'error' },
      ],
      logs: [
        {
          time: '10:12:00',
          level: 'INFO',
          message: 'browser sent preflight: OPTIONS /api/notes/5 origin=http://localhost:5173',
        },
        {
          time: '10:12:01',
          level: 'WARN',
          message: 'authMiddleware: missing Authorization header on OPTIONS -> 401',
        },
        {
          time: '10:12:01',
          level: 'ERROR',
          message: 'browser blocked actual DELETE request because preflight failed',
        },
      ],
      options: [
        {
          id: 'preflight-blocked',
          label:
            '浏览器先发了不带 Authorization 的 OPTIONS 探路请求，却被后端登录中间件拦成了 401！',
          feedback:
            '抓得太准了！预检 OPTIONS 本来就不带登录头，后端必须先把 OPTIONS 放行（返回 204 + Allow-* 头）。',
        },
        {
          id: 'delete-broken',
          label: 'fetch 不允许发 DELETE 方法。',
          feedback: 'fetch 支持 DELETE，只是非简单请求需要先过 OPTIONS 预检这一关。',
        },
      ],
      answer: 'preflight-blocked',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '动手写一个安全的 CORS 响应头生成函数',
      prompt:
        '实现 `resolveCorsHeaders(req, allowedOrigins)`：如果 `req.origin` 在 `allowedOrigins` 白名单里，返回 `{ allowed: true, headers }`，其中 `Access-Control-Allow-Origin` 为精确的 `req.origin` 并带 `Vary: "Origin"`；当 `req.withCredentials` 为 true 时加上 `Access-Control-Allow-Credentials: "true"`。不在白名单返回 `{ allowed: false, headers: {} }`。',
      starter:
        'function resolveCorsHeaders(req, allowedOrigins) {\n  // 返回 { allowed, headers }\n  return { allowed: false, headers: {} };\n}',
      tests:
        "__run('白名单带 Cookie 请求回显精确 Origin', () => {\n  const res = resolveCorsHeaders(\n    { origin: 'http://localhost:5173', withCredentials: true },\n    ['http://localhost:5173'],\n  );\n  assert.equal(res.allowed, true);\n  assert.equal(res.headers['Access-Control-Allow-Origin'], 'http://localhost:5173');\n  assert.equal(res.headers['Access-Control-Allow-Credentials'], 'true');\n  assert.equal(res.headers['Vary'], 'Origin');\n});\n__run('非白名单来源被拒绝', () => {\n  const res = resolveCorsHeaders(\n    { origin: 'https://evil.test', withCredentials: true },\n    ['http://localhost:5173'],\n  );\n  assert.equal(res.allowed, false);\n  assert.deepEqual(res.headers, {});\n});",
      hints: [
        '使用 allowedOrigins.includes(req.origin) 判断来源合法性，绝不要写 "*"。',
        '只要动态返回了特定 Origin，就要带上 `Vary: "Origin"` 避免代理缓存搞混。',
      ],
      solution:
        "function resolveCorsHeaders(req, allowedOrigins) {\n  if (!req.origin) return { allowed: true, headers: {} };\n  if (!allowedOrigins.includes(req.origin)) return { allowed: false, headers: {} };\n  const headers = {\n    'Access-Control-Allow-Origin': req.origin,\n    Vary: 'Origin',\n  };\n  if (req.withCredentials) {\n    headers['Access-Control-Allow-Credentials'] = 'true';\n  }\n  return { allowed: true, headers };\n}",
      python: {
        starter:
          'def resolve_cors_headers(req, allowed_origins):\n    # 返回 {"allowed": bool, "headers": dict}\n    return {"allowed": False, "headers": {}}',
        tests:
          "__run('白名单带 Cookie 请求回显精确 Origin', lambda: assert_eq(\n    resolve_cors_headers({'origin': 'http://localhost:5173', 'withCredentials': True}, ['http://localhost:5173']),\n    {'allowed': True, 'headers': {'Access-Control-Allow-Origin': 'http://localhost:5173', 'Access-Control-Allow-Credentials': 'true', 'Vary': 'Origin'}},\n))\n__run('非白名单来源被拒绝', lambda: assert_eq(\n    resolve_cors_headers({'origin': 'https://evil.test', 'withCredentials': True}, ['http://localhost:5173']),\n    {'allowed': False, 'headers': {}},\n))",
        solution:
          "def resolve_cors_headers(req, allowed_origins):\n    origin = req.get('origin')\n    if not origin:\n        return {'allowed': True, 'headers': {}}\n    if origin not in allowed_origins:\n        return {'allowed': False, 'headers': {}}\n    headers = {'Access-Control-Allow-Origin': origin, 'Vary': 'Origin'}\n    if req.get('withCredentials'):\n        headers['Access-Control-Allow-Credentials'] = 'true'\n    return {'allowed': True, 'headers': headers}",
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看前文，用大白话回答：1）为什么后端开了 CORS 白名单依然不能代替登录鉴权；2）本地开发连端口不同时为何会先看到一条 OPTIONS 请求。',
      checklist: [
        'CORS 只是浏览器的同源保护规则，黑客直接用 curl/Node 脚本请求完全不受 CORS 限制',
        '发 JSON POST、DELETE 或带 Authorization 头的跨源请求时，浏览器先发不带凭据的 OPTIONS 询问后端是否允许',
        '带 Cookie 时 Allow-Origin 必须回显白名单里的精确来源，不能用 *',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '你的前端网站静态部署在 `https://app.my-site.com`，后端 API 部署在同域子路径 `https://app.my-site.com/api`（通过 Nginx 转发）。',
      prompt: '线上用户访问时还会遇到 CORS 预检报错吗？',
      options: [
        {
          id: 'same-origin-no-cors',
          label: '不会！协议、域名、端口完全一致，属于同源请求，浏览器直接放行也不用发跨源预检。',
          feedback:
            '举一反三满分！很多全栈项目上线时故意用同一个域名挂 /api，就是为了省掉跨源预检延迟和 Cookie 跨域麻烦。',
        },
        {
          id: 'still-cors',
          label: '只要前端调 /api 路径就会触发 CORS。',
          feedback: '同域下不同路径（/ 和 /api）完全是同源的，不会触发 CORS。',
        },
      ],
      answer: 'same-origin-no-cors',
    },
  ],
  review: {
    prompt: '总结 CORS 预检何时触发、为何不能带 * 与 Credentials 共用。',
    checklist: [
      '协议/域名/端口任一不同即跨源',
      'OPTIONS 预检不带凭据',
      '带 Cookie 必须回显精确白名单 Origin + Vary: Origin',
    ],
    questions: [
      {
        id: 'q1',
        prompt: '为什么开发时在 `vite.config.ts` 配了 `/api` proxy 就不再报 CORS 错误？',
        options: [
          {
            id: 'server-to-server',
            label:
              '浏览器只向同源的 Vite 开发服务器发请求，由 Vite 服务端转发给后端，绕开了浏览器的跨源限制',
            feedback: '正确。服务端与服务端通信不存在浏览器同源拦截。',
          },
          {
            id: 'vite-hacks-backend',
            label: 'Vite 自动修改了你的后端源码加上了 Allow-Origin',
            feedback: 'Vite proxy 并不会碰你的后端代码，它是在本地起了一层同源转发。',
          },
        ],
        answer: 'server-to-server',
      },
    ],
  },
  evidence: {
    task: '记录你在自己项目中是如何处理前后端跨域的（Vite proxy、同域名转发或精确白名单 CORS）。',
    checklist: [
      '明确写出了允许的 Origin 列表或同源代理路径',
      '确认生产环境没有配置 * + credentials',
    ],
  },
  sources: ['mdn-cors', 'rfc9110'],
  updatedAt: '2026-11-25',
};

export default lesson;
