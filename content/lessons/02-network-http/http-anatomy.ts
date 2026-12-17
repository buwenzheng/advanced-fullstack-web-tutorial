import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'http-anatomy',
  scenario:
    "你在前端结账页用 `fetch('/api/orders', { method: 'POST', body: JSON.stringify({ amount: 120 }) })` 下单，页面先报错 `415`；凌晨监控又告警：有人绕过网页表单用 `curl` 直发 `{ \"amount\": -50 }`，直接把后端数据库约束打崩并返回了 `500`，还有用户在弱网下连点两次按钮生成了重复订单。",
  objectives: [
    {
      text: '拆解 HTTP 请求行、大小写不敏感的 Header 与 Body 分工，并分清 GET/POST/PUT/DELETE 的幂等边界',
      evidence: '在 http-anatomy 模拟器切换方法与载荷类型，并实现标准 HTTP 请求契约校验器',
    },
    {
      text: '精准判断 200/201/400/401/403/404/415/500 责任归属，并避开 fetch() 异常处理误区',
      evidence: '在 PR Diff 审阅中抓出用 GET 变更状态的危险路由，并完成跨情境状态码判别',
    },
  ],
  activities: [
    {
      id: 'predict-fetch-status',
      kind: 'predict',
      title: '先猜一猜：后端返回 404 时，fetch() 会自动跳进 catch 吗？',
      prompt:
        '你在浏览器执行下面这段 `fetch` 代码查询一个不存在的订单，服务端老老实实返回了 `HTTP/1.1 404 Not Found`。代码实际会走哪一条路径？',
      code: `try {
  const res = await fetch('/api/orders/9999');
  const data = await res.json();
  showSuccess(data.id);
} catch (err) {
  showNetworkError('请求失败，请检查网络');
}`,
      options: [
        {
          id: 'opt-catch-404',
          label: '因为状态码是 404，await fetch(...) 会直接抛异常并进入 catch 分支',
          feedback:
            '这是前端最常踩的误区！只要服务器把 HTTP 响应发回来了，哪怕是 404 或 500，fetch 的 Promise 依然算“通信成功”而正常 resolve，只是 res.ok 为 false。',
        },
        {
          id: 'opt-resolve-404',
          label: '不会因为 404 进入 catch！res.ok 为 false，代码会继续往下执行 res.json()',
          feedback:
            '完全正确！fetch() 只有在断网、DNS 失败或被 CORS 拦截等网络层异常时才会 reject。面对 4xx/5xx，必须主动判断 if (!res.ok) 手动抛出或处理业务错误。',
        },
        {
          id: 'opt-auto-post',
          label: '浏览器看到 404 后会自动把 GET 改成 POST 重新请求一遍',
          feedback: '浏览器绝不会自作主张把只读的 GET 改写为有副作用的 POST。',
        },
      ],
      answer: 'opt-resolve-404',
    },
    {
      id: 'explain-http-anatomy',
      kind: 'explain',
      title: '机制拆解：把一次 HTTP 报文拆成“动作指令 + 信封标签 + 包裹正文”',
      blocks: [
        {
          type: 'text',
          text: '把每次 `fetch()` 当成寄一封标准化挂号信。**请求行（Start Line）**写在最上方，交代动作（`GET` / `POST` / `PUT` / `DELETE`）、目标路径（`/api/orders`）和协议版本；紧接着是一行行 **Header（信封标签）**，比如 `Content-Type` 告诉后厨盒子里装的是 JSON 还是纯文本，`Authorization` 出示身份证，`Idempotency-Key` 给下单请求贴上防重复编号；空一行之后才是 **Body（包裹正文）**（`GET` 通常没有 Body）。注意 HTTP 规范规定 **Header 字段名大小写不敏感**（`Content-Type` 与 `content-type` 等价）。',
        },
        {
          type: 'flow',
          caption: '服务端解析一次 HTTP 请求与分发状态码的顺序',
          nodes: [
            '解析请求行（方法 + 路径）',
            '检查 Header：Content-Type 与格式是否受支持 (415)',
            '检查认证凭证：未登录/无效回 401，权限不足回 403',
            '校验请求 Body 业务契约：非法字段直接回 400',
            '执行业务并回传 200/201（未捕获崩溃才回 500）',
          ],
        },
        {
          type: 'code',
          lang: 'http',
          caption: '标准 JSON 下单请求与 201 Created 响应报文示例',
          code: `POST /api/orders HTTP/1.1
Host: api.example.com
Content-Type: application/json
Authorization: Bearer user_token_92f
Idempotency-Key: req-abc-001

{
  "amount": 120
}

--- 服务端响应 ---
HTTP/1.1 201 Created
Content-Type: application/json

{ "orderId": "ord_1001", "status": "created" }`,
        },
        {
          type: 'list',
          ordered: false,
          items: [
            '**200 OK / 201 Created**：`200` 表示读取或幂等更新成功；`201` 专用于 `POST` 成功创建了新资源。',
            '**400 Bad Request / 415 Unsupported Media Type**：调用方锅！`400` 是参数缺漏、类型不对或负数金额；`415` 是发了 JSON 字符串却忘了配 `Content-Type: application/json`。',
            '**401 Unauthorized vs 403 Forbidden**：`401` 是“还不知道你是谁”（没带或 Token 过期，请先登录）；`403` 是“已认出你是谁，但你无权碰别人的资源或管理员接口”。',
            '**404 Not Found**：目标资源 ID 或路由路径不存在。',
            '**500 Internal Server Error**：服务端锅！代码空指针、未捕获异常或数据库炸了，绝不能拿 `500` 来打发普通的用户参数校验失败。',
          ],
        },
        {
          type: 'compare',
          left: {
            title: '幂等方法：GET / PUT / DELETE',
            items: [
              'GET 只读且安全：重复刷新 100 次都不应改数据库',
              'PUT 全量替换、DELETE 按 ID 删除：重放多次终态一致',
              '网络超时后客户端与网关可安全评估自动重试',
            ],
          },
          right: {
            title: '非幂等方法：POST',
            items: [
              '每次成功都会新建一笔订单或触发一次扣款',
              '弱网连点或网关重发会导致“付一次款生成两单”',
              '关键写接口必须配套 Idempotency-Key 做服务端去重',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：1）**绝不要用 GET 接口执行删库、退款、发券等状态变更**——浏览器链接预加载（Prefetch）、微信/Slack 链接预览爬虫会自动静默访问 GET URL 酿成灾难；2）**绝不要所有错误都回 `200 OK { code: -1 }` 或让非法输入崩成 `500`**——这会破坏 HTTP 缓存语义、监控错误率告警与前端 `res.ok` 判断；3）前端必须写 `if (!res.ok)` 检查非 2xx 状态。',
        },
      ],
    },
    {
      id: 'sim-http-anatomy',
      kind: 'simulator',
      title: '动手解剖：切换方法、Header 与非法金额观察状态码边界',
      simulator: 'http-anatomy',
      presetId: 'http-post-ok',
      failureMode: 'http-bad-payload',
      prompt:
        '先在「常态合法 POST (201)」下把 `Content-Type` 改为 `text/plain` 观察 `415` 拒绝；再点击「故障：绕过前端发负数金额 (400)」，体验 `curl` 绕过前端输入校验时后端如何用 `400` 守门，最后切换 `GET`/`PUT`/`DELETE` 比较幂等提示与 `Idempotency-Key` 报文变化。',
      explorationGoal:
        '在推演器中亲手触发 `201`、`415` 与 `400` 三种响应状态码，并保存一份分析快照到笔记。',
    },
    {
      id: 'diff-http-semantics',
      kind: 'diff',
      title: '30 秒 PR Diff 排雷：找出违背 HTTP 方法语义的隐患路由',
      prompt:
        '后端同学借助 AI 快速补齐了一组订单路由接口。请逐块检查鉴权状态码、方法语义与参数校验，找出藏有严重生产隐患的 Diff 片段：',
      prTitle: 'feat(orders): add refund, auth guard and order creation endpoints',
      hunks: [
        {
          id: 'hunk-auth-401-403',
          file: 'routes/orders.ts',
          header: '@@ -12,6 +12,10 @@ router.get("/api/orders/:id", async (req, res) => {',
          lines: [
            { op: 'ctx', text: '  const order = await findOrder(req.params.id);' },
            {
              op: 'add',
              text: '  if (!req.user) return res.status(401).json({ error: "login required" });',
            },
            {
              op: 'add',
              text: '  if (order.ownerId !== req.user.id) return res.status(403).json({ error: "forbidden" });',
            },
          ],
          feedback: '这里准确区分了 401（未登录）与 403（已登录但越权访问他人订单），没有问题。',
        },
        {
          id: 'hunk-get-refund',
          file: 'routes/orders.ts',
          header: '@@ -25,4 +25,7 @@',
          lines: [
            { op: 'ctx', text: '// 方便前端直接用 <a href> 跳转触发退款' },
            {
              op: 'add',
              text: 'router.get("/api/orders/:id/refund", requireAuth, async (req, res) => {',
            },
            {
              op: 'add',
              text: '  const result = await refundOrderAndCreditWallet(req.params.id);',
            },
            { op: 'add', text: '  return res.status(200).json(result);' },
          ],
          feedback:
            '抓到高危漏洞！用 GET 执行“退款并退回钱包余额”严重违背安全与幂等原则：邮件扫描器、浏览器预加载、历史记录重访都会静默触发 GET 导致意外资金退款。写操作必须改用 POST + CSRF/鉴权校验。',
        },
        {
          id: 'hunk-post-201',
          file: 'routes/orders.ts',
          header:
            '@@ -38,6 +38,10 @@ router.post("/api/orders", requireAuth, async (req, res) => {',
          lines: [
            { op: 'ctx', text: '  const amount = Number(req.body?.amount);' },
            { op: 'add', text: '  if (!Number.isFinite(amount) || amount <= 0) {' },
            {
              op: 'add',
              text: '    return res.status(400).json({ error: "amount must be positive" });',
            },
            { op: 'add', text: '  }' },
            {
              op: 'add',
              text: '  return res.status(201).json(await createOrder(req.user.id, amount));',
            },
          ],
          feedback: '校验合法正数金额并返回 400 / 201 符合契约规范。',
        },
      ],
      buggyHunk: 'hunk-get-refund',
    },
    {
      id: 'code-http-contract',
      kind: 'code',
      title: '动手实现：HTTP 请求契约与状态码分发器（Python / JS 双轨）',
      prompt:
        '实现 `evaluate_http_request(method, headers, body)` / `evaluateHttpRequest(method, headers, body)`，按真实后端网关顺序返回状态码：1）方法只允许 GET/POST/PUT/DELETE（忽略大小写），其余返回 405；2）Header 键名不区分大小写，缺少非空 `authorization` 返回 401；3）若 `authorization` 为 `"Bearer guest"` 且方法不是 GET，返回 403；4）若方法为 POST 或 PUT，要求 `content-type` 去掉 `; charset=...` 参数并小写后等于 `"application/json"`（否则返回 415），且 `body` 为对象并含大于 0 的有限数值 `amount`（否则返回 400）；5）合法 POST 返回 201，合法 GET/PUT/DELETE 返回 200。',
      hints: [
        '先把 headers 转成全小写键名的新字典/对象，再读取 authorization 与 content-type。',
        '处理 Content-Type 时可用 `.split(";")[0].strip().lower()`（JS 用 `.split(";")[0].trim().toLowerCase()`）兼容 `"application/json; charset=utf-8"`。',
        'Python 里注意 `isinstance(True, int)` 为 True，判定金额是否为数字时要排除布尔类型 `not isinstance(amount, bool)`！',
      ],
      python: {
        starter: `def evaluate_http_request(method: str, headers: dict[str, str], body: object) -> int:
    # TODO: 按方法白名单(405) -> 认证(401) -> 权限(403) -> Content-Type(415) -> 参数(400) -> 201/200 返回状态码
    return 500
`,
        tests: `assert evaluate_http_request("post", {"Content-Type": "application/json; charset=utf-8", "Authorization": "Bearer u1"}, {"amount": 120}) == 201
assert evaluate_http_request("GET", {"authorization": "Bearer guest"}, None) == 200
assert evaluate_http_request("PUT", {"content-type": "application/json", "authorization": "Bearer u1"}, {"amount": 50}) == 200
assert evaluate_http_request("DELETE", {"Authorization": "Bearer u1"}, None) == 200

assert evaluate_http_request("PATCH", {"Authorization": "Bearer u1"}, None) == 405
assert evaluate_http_request("GET", {}, None) == 401
assert evaluate_http_request("POST", {"Authorization": "Bearer guest", "Content-Type": "application/json"}, {"amount": 10}) == 403
assert evaluate_http_request("POST", {"Authorization": "Bearer u1", "Content-Type": "text/plain"}, {"amount": 10}) == 415
assert evaluate_http_request("POST", {"Authorization": "Bearer u1", "Content-Type": "application/json"}, {"amount": -50}) == 400
assert evaluate_http_request("POST", {"Authorization": "Bearer u1", "Content-Type": "application/json"}, {"amount": True}) == 400
`,
        solution: `def evaluate_http_request(method: str, headers: dict[str, str], body: object) -> int:
    verb = method.strip().upper()
    if verb not in ("GET", "POST", "PUT", "DELETE"):
        return 405

    norm_headers = {k.lower(): v for k, v in headers.items()}
    auth = norm_headers.get("authorization", "").strip()
    if not auth:
        return 401

    if auth == "Bearer guest" and verb != "GET":
        return 403

    if verb in ("POST", "PUT"):
        raw_ctype = norm_headers.get("content-type", "")
        media_type = raw_ctype.split(";", 1)[0].strip().lower()
        if media_type != "application/json":
            return 415

        if not isinstance(body, dict):
            return 400
        amount = body.get("amount")
        if (
            isinstance(amount, bool)
            or not isinstance(amount, (int, float))
            or amount != amount
            or amount <= 0
            or amount == float("inf")
        ):
            return 400

    return 201 if verb == "POST" else 200
`,
      },
      js: {
        starter: `function evaluateHttpRequest(method, headers, body) {
  // TODO: 按方法白名单(405) -> 认证(401) -> 权限(403) -> Content-Type(415) -> 参数(400) -> 201/200 返回状态码
  return 500;
}
`,
        tests: `if (evaluateHttpRequest('post', { 'Content-Type': 'application/json; charset=utf-8', Authorization: 'Bearer u1' }, { amount: 120 }) !== 201) {
  throw new Error('expected 201 for valid POST');
}
if (evaluateHttpRequest('GET', { authorization: 'Bearer guest' }, null) !== 200) {
  throw new Error('expected 200 for guest GET');
}
if (evaluateHttpRequest('PUT', { 'content-type': 'application/json', authorization: 'Bearer u1' }, { amount: 50 }) !== 200) {
  throw new Error('expected 200 for valid PUT');
}
if (evaluateHttpRequest('DELETE', { Authorization: 'Bearer u1' }, null) !== 200) {
  throw new Error('expected 200 for valid DELETE');
}
if (evaluateHttpRequest('PATCH', { Authorization: 'Bearer u1' }, null) !== 405) {
  throw new Error('expected 405 for unsupported method');
}
if (evaluateHttpRequest('GET', {}, null) !== 401) {
  throw new Error('expected 401 for missing auth');
}
if (evaluateHttpRequest('POST', { Authorization: 'Bearer guest', 'Content-Type': 'application/json' }, { amount: 10 }) !== 403) {
  throw new Error('expected 403 for guest write');
}
if (evaluateHttpRequest('POST', { Authorization: 'Bearer u1', 'Content-Type': 'text/plain' }, { amount: 10 }) !== 415) {
  throw new Error('expected 415 for text/plain');
}
if (evaluateHttpRequest('POST', { Authorization: 'Bearer u1', 'Content-Type': 'application/json' }, { amount: -50 }) !== 400) {
  throw new Error('expected 400 for negative amount');
}
`,
        solution: `function evaluateHttpRequest(method, headers, body) {
  const verb = String(method || '').trim().toUpperCase();
  if (!['GET', 'POST', 'PUT', 'DELETE'].includes(verb)) {
    return 405;
  }

  const normHeaders = {};
  for (const [key, val] of Object.entries(headers || {})) {
    normHeaders[key.toLowerCase()] = String(val);
  }

  const auth = (normHeaders['authorization'] || '').trim();
  if (!auth) {
    return 401;
  }

  if (auth === 'Bearer guest' && verb !== 'GET') {
    return 403;
  }

  if (verb === 'POST' || verb === 'PUT') {
    const rawType = normHeaders['content-type'] || '';
    const mediaType = rawType.split(';')[0].trim().toLowerCase();
    if (mediaType !== 'application/json') {
      return 415;
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return 400;
    }
    const amount = body.amount;
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
      return 400;
    }
  }

  return verb === 'POST' ? 201 : 200;
}
`,
      },
    },
    {
      id: 'recall-http',
      kind: 'recall',
      title: '遮蔽回忆：离开讲解不看提示说出 3 组关键边界',
      prompt: '关闭或遮蔽上方讲解区，自测能否准确复述以下问题：',
      checklist: [
        '请求行、Header 与 Body 各自传递什么？为什么 GET 不该用来改数据？',
        '401 与 403 的语义分水岭在哪里？4xx 与 5xx 出现时先找谁排查？',
        '为什么前端用 fetch() 收到 400/404/500 不会自动进 catch？',
      ],
    },
    {
      id: 'transfer-http-status',
      kind: 'transfer',
      title: '跨情境迁移：两个真实线上工单的状态码判责',
      scenario:
        '你接手了两个接口工单：场景 A 是已登录普通会员调用管理后台导出接口 `/api/admin/export`；场景 B 是调用方给支付创建接口传了 JSON `{ "amount": -10 }`，后端没校验直接插库触发数据库 `CHECK` 约束报错并返回了 `500`。',
      prompt: '按规范 HTTP 语义，这两个接口分别应该返回什么状态码？',
      options: [
        {
          id: 'opt-403-400',
          label:
            '场景 A 返回 403 Forbidden（已识身份但越权）；场景 B 应在后端入口校验并改回 400 Bad Request',
          feedback:
            '完全正确！403 表示身份合法但缺权限；客户端传非法金额是调用方契约错误，应由服务端主动拦截回 400，而不是把异常丢成 500 误导监控告警。',
        },
        {
          id: 'opt-401-500',
          label: '场景 A 返回 401 让用户重登；场景 B 保持 500，因为数据库确实抛异常了',
          feedback:
            '普通会员哪怕重新登录一百次依然没有管理员权限，应明确给 403；数据库抛异常正是缺少服务端参数校验导致的，不能拿 500 掩盖。',
        },
        {
          id: 'opt-404-200',
          label: '两个接口统一返回 200 OK，在 JSON 里写 success: false 省事',
          feedback: '全包在 200 OK 里会让 CDN、监控系统与 fetch 的 res.ok 判断全部失效。',
        },
      ],
      answer: 'opt-403-400',
    },
  ],
  review: {
    prompt: '离开本课前快速核对两点 HTTP 协议直觉：',
    checklist: [
      '分得清 200/201、400/401/403/404/415 与 500 的责任边界',
      '记住 fetch() 需手动检查 res.ok，且写操作禁止放在 GET 路由',
    ],
    questions: [
      {
        id: 'q-401-vs-403',
        prompt:
          '客户端未携带 Authorization 请求头（或 Token 已过期）访问受保护的订单接口，后端应返回哪个状态码？',
        options: [
          {
            id: 'a-401',
            label: '401 Unauthorized（未认证，需要先提供有效身份凭据）',
            feedback: '精准！身份未知或凭据失效对应 401，已确认身份但无对应权限才返回 403。',
          },
          {
            id: 'a-403',
            label: '403 Forbidden',
            feedback: '403 用于“已通过身份认证但权限不够”，尚未识别身份时应先返回 401。',
          },
          {
            id: 'a-404',
            label: '404 Not Found',
            feedback: '除非刻意隐匿敏感管理后台路由存在性，否则常规未登录应明确返回 401。',
          },
        ],
        answer: 'a-401',
      },
      {
        id: 'q-post-idempotency',
        prompt:
          '弱网环境用户连点两次“提交订单”按钮导致收到两条相同请求，为何 POST 比 PUT 更容易扣两份钱？',
        options: [
          {
            id: 'a-non-idempotent',
            label:
              'POST 语义是非幂等的，每次请求都会新建资源；必须依赖服务端校验 Idempotency-Key 防重放',
            feedback:
              '回答到位！PUT 按同一资源标识做幂等覆盖，而 POST 没有天然幂等键，必须靠业务侧 Idempotency-Key 锁死唯一请求。',
          },
          {
            id: 'a-post-faster',
            label: '因为 POST 不加密所以比 PUT 更容易在网络里复制数据包',
            feedback: '是否加密取决于 HTTPS/TLS，与方法是否是 POST 或 PUT 无关。',
          },
        ],
        answer: 'a-non-idempotent',
      },
    ],
  },
  evidence: {
    task: '在 `http-anatomy` 模拟器中复现 201、415、400 三种状态并保存快照，同时通过 Python 3 与 JS 双语 HTTP 契约校验测试。',
    checklist: [
      'Python / JS 契约校验器全部断言通过',
      '能准确区分 401 vs 403、400 vs 500 及 GET 幂等禁忌',
    ],
  },
  sources: ['mdn-http', 'rfc-9110-http'],
  updatedAt: '2026-12-17',
};

export default lesson;
