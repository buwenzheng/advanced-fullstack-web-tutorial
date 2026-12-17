import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'cors-browser-security',
  scenario:
    '你在前端页面 `https://shop.example.com` 调用 `fetch("https://api.example.com/orders/42/cancel", { method: "POST", body: "confirm=true" })`。控制台直接爆红 `blocked by CORS policy`，你以为请求没发出去；结果打开后台数据库傻眼了——订单 42 竟然真的被取消了！更糟的是，同事为了消除红字，顺手配了 `Allow-Origin: *` 外加 `Allow-Credentials: true`。',
  objectives: [
    {
      text: '分清同源策略（SOP）、简单请求已到达后端的真相、OPTIONS 预检触发条件与代理同源绕行原理',
      evidence:
        '在 http-cors 调参器复现白名单放行与 * + Credentials 崩溃，并实现精确 Origin 策略校验器',
    },
    {
      text: '杜绝通配符配凭证、endsWith 后缀匹配与“把 CORS 当鉴权”三类致命安全误区，掌握基础安全响应头',
      evidence: '在 PR Diff 中找出可被恶意域名绕过的 CORS 漏洞，并正确处理反代与鉴权边界',
    },
  ],
  activities: [
    {
      id: 'predict-cors-executed',
      kind: 'predict',
      title: '先猜一猜：控制台报 CORS 错误后，后端到底收到请求了吗？',
      prompt:
        '前端 `https://shop.example.com` 发起如下跨源简单请求，浏览器控制台报 `blocked by CORS policy`。检查后端数据库却发现订单 42 已被修改。最准确的解释是什么？',
      code: `fetch('https://api.example.com/orders/42/cancel', {
  method: 'POST',
  credentials: 'include',
  body: 'confirm=true',
});`,
      options: [
        {
          id: 'opt-simple-reached-server',
          label: '简单请求其实已经发到后端并执行了，CORS 只是阻止前端 JS 读取后端返回的响应内容',
          feedback:
            '完全正确！没有触发 OPTIONS 预检的简单请求会直接发出网卡到达服务端。同源策略是浏览器用来防止恶意网页“偷看”你的接口返回，绝不是阻止攻击者“写入”后端的防火墙！',
        },
        {
          id: 'opt-blocked-before-send',
          label: '浏览器在发包前就拦截了所有跨源请求，一定是有人同时从后端手动取消了订单',
          feedback:
            '只有带上 JSON Content-Type 或自定义 Header 等非简单请求时，浏览器才会先发 OPTIONS 预检拦在门外；传统表单式简单 POST 会直接发给后端。',
        },
        {
          id: 'opt-auto-rollback',
          label: '浏览器看到没返回 Allow-Origin 后，会自动向服务端发回滚指令',
          feedback: 'HTTP 协议无状态，浏览器既没有能力也不会自动回滚服务端数据库事务。',
        },
      ],
      answer: 'opt-simple-reached-server',
    },
    {
      id: 'explain-cors-security',
      kind: 'explain',
      title: '机制拆解：浏览器门卫、OPTIONS 预检通行证与同源代理绕行',
      blocks: [
        {
          type: 'text',
          text: '先把规则记住：浏览器判定两个地址是否**同源（Same-Origin）**，只看三样东西是否完全一致——**协议（Scheme）+ 主机名（Host）+ 端口（Port）**。哪怕前端在 `http://localhost:5173`、后端在 `http://localhost:3000`，端口不同依然算跨源！**同源策略（SOP）**就像浏览器在每个标签页门口配的保安：防止你逛钓鱼网站 `evil.test` 时，它的脚本偷偷用你的 Cookie 调取你在另一个标签页登录好的网银或笔记接口数据。',
        },
        {
          type: 'text',
          text: '**CORS（跨源资源共享）**就是目标后端签发的“访客白名单通行证”。针对带有 `Content-Type: application/json`、`Authorization` 头或 `PUT/DELETE` 等**非简单请求**，浏览器会先发一次 **`OPTIONS` 预检请求**询问后端是否允许该 `Origin` 接入；确认允许后再发真实请求。另外记住：同源策略**只存在于浏览器环境**！本地开发的 Vite `server.proxy` 或线上 Nginx `/api` 反向代理，就是让浏览器只访问同源路径 `/api`，再由服务端代理转发给后端，从而彻底绕开跨源预检与第三方 Cookie 拦截。',
        },
        {
          type: 'flow',
          caption: '携带 JSON 与凭据的非简单跨源请求全链路',
          nodes: [
            '前端发起 JSON + Authorization 跨源 fetch()',
            '浏览器先发 OPTIONS 预检请求（含 Origin 与方法声明）',
            '后端按精确白名单核验 Origin，返回 Allow-Origin + Allow-Credentials + Vary: Origin',
            '浏览器拒绝 * + Credentials 组合；核验通过才发出真正 POST/DELETE 请求',
            '响应附带 X-Content-Type-Options: nosniff 等安全基线头交还前端 JS',
          ],
        },
        {
          type: 'code',
          lang: 'http',
          caption: '合规的 OPTIONS 预检响应与浏览器安全基线响应头示例',
          code: `HTTP/1.1 204 No Content
Access-Control-Allow-Origin: https://app.github.io
Access-Control-Allow-Credentials: true
Access-Control-Allow-Methods: GET, POST, PUT, DELETE
Access-Control-Allow-Headers: Content-Type, Authorization
Vary: Origin
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin`,
        },
        {
          type: 'compare',
          left: {
            title: '精准白名单 CORS + Vary: Origin',
            items: [
              '适用前后端分离部署在不同域名（如 GitHub Pages 调独立 API 域名）',
              'Origin 必须精确全等比对，携带凭证时禁止写 *',
              '务必附加 Vary: Origin，防止 CDN 把 A 站点的头缓存错发给 B 站点',
            ],
          },
          right: {
            title: 'Nginx / Vite 同源反向代理（/api）',
            items: [
              '浏览器始终只请求同源 /api，完全省掉 OPTIONS 预检耗时',
              '避开 Safari 等浏览器对跨站第三方 Cookie 的严格拦截',
              '仅适用于能把前端静态资源和网关路由挂在同一域名下的架构',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式红线：1）**CORS 绝不能替代服务端鉴权与 CSRF 防护**——`curl`、Python 脚本从不理会 CORS 响应头，且简单 POST 请求本身就能直达后端；2）**严禁 `Access-Control-Allow-Origin: *` 配合 `Allow-Credentials: true`**，规范直接硬拦截，同样**严禁盲目原样反射 `req.headers.origin` 或用 `.endsWith("example.com")` 匹配**（`evil-example.com` 可轻松绕过）；3）动态返回 `Allow-Origin` 必须配 **`Vary: Origin`** 防缓存投毒。',
        },
      ],
    },
    {
      id: 'sim-http-cors',
      kind: 'simulator',
      title: '动手调参：验证 Origin 白名单、* 与凭证冲突及 Vary: Origin',
      simulator: 'http-cors',
      presetId: 'cors-allowlist',
      failureMode: 'cors-wildcard-cred',
      prompt:
        '先点击「故障：* 与 Credentials 冲突」，观察为何浏览器宁可报错也拒绝带 Cookie 的通配符响应；再切回「常态：精准白名单 + Vary: Origin」，尝试把「浏览器请求 Origin」改成 `https://evil.phishing.test` 观察拒绝逻辑，并切换 `Vary: Origin` 查看响应头差异。',
      explorationGoal:
        '分别确认合法白名单放行、恶意源拦截以及 `* + Credentials` 冲突的诊断信息，并保存一份快照到笔记。',
    },
    {
      id: 'diff-cors-middleware',
      kind: 'diff',
      title: '30 秒 PR Diff 排雷：抓出可被恶意域名绕过的 CORS 配置',
      prompt:
        '团队为了支持多个子域名访问带 Cookie 的 API，让 AI 修改了 CORS 中间件。请审阅以下三个 Diff 片段，找出存在严重跨站窃取隐患的代码：',
      prTitle: 'fix(cors): allow multi-subdomain origins with credentials',
      hunks: [
        {
          id: 'hunk-preflight-204',
          file: 'middleware/cors.ts',
          header: '@@ -8,5 +8,9 @@ export function corsMiddleware(req, res, next) {',
          lines: [
            { op: 'ctx', text: '  if (req.method === "OPTIONS") {' },
            {
              op: 'add',
              text: '    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE");',
            },
            {
              op: 'add',
              text: '    res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");',
            },
            { op: 'add', text: '    return res.status(204).end();' },
          ],
          feedback: '对 OPTIONS 预检请求显式声明允许的方法和头并返回 204 是标准做法。',
        },
        {
          id: 'hunk-endswith-bypass',
          file: 'middleware/cors.ts',
          header: '@@ -15,6 +15,9 @@ export function corsMiddleware(req, res, next) {',
          lines: [
            { op: 'ctx', text: '  const origin = req.headers.origin;' },
            { op: 'add', text: '  if (origin && origin.endsWith("myapp.com")) {' },
            { op: 'add', text: '    res.setHeader("Access-Control-Allow-Origin", origin);' },
            { op: 'add', text: '    res.setHeader("Access-Control-Allow-Credentials", "true");' },
          ],
          feedback:
            '抓到高危漏洞！origin.endsWith("myapp.com") 会把 https://steal-myapp.com 等任意钓鱼域名全部放进白名单，再配合 Allow-Credentials: true，攻击者页面可直接带着受害者 Cookie 读走私有接口数据！多子域必须用精确白名单 Set 或严格正则校验 `^https://([a-z0-9-]+\\.)?myapp\\.com$`。',
        },
        {
          id: 'hunk-security-headers',
          file: 'middleware/cors.ts',
          header: '@@ -24,4 +24,7 @@ export function corsMiddleware(req, res, next) {',
          lines: [
            { op: 'ctx', text: '  // 基础响应安全基线' },
            { op: 'add', text: '  res.setHeader("Vary", "Origin");' },
            { op: 'add', text: '  res.setHeader("X-Content-Type-Options", "nosniff");' },
          ],
          feedback: '补上 Vary: Origin 与 nosniff MIME 嗅探防护头是规范的安全加固。',
        },
      ],
      buggyHunk: 'hunk-endswith-bypass',
    },
    {
      id: 'code-cors-policy',
      kind: 'code',
      title: '动手实现：精准 Origin 白名单与安全 CORS 策略解析器（Python / JS）',
      prompt:
        '请实现 `resolve_cors_policy(request_origin, allowlist, with_credentials)` / `resolveCorsPolicy(requestOrigin, allowlist, withCredentials)`：返回字典/对象（Python 键名 `allowed`, `allow_origin`, `allow_credentials`, `vary_origin`；JS 键名 `allowed`, `allowOrigin`, `allowCredentials`, `varyOrigin`）。规则：1）若去除首尾空格后的请求源不以 `"http://"` 或 `"https://"` 开头，拒绝并返回 `allowed=False/false, allow_origin=None/null, allow_credentials=False/false, vary_origin=False/false`；2）若 `allowlist` 中包含 `"*"`：当 `with_credentials` 为真时属于致命配置冲突，必须拒绝（全部为 false / null）；当 `with_credentials` 为假时放行公共无凭证访问（`allowed=true, allow_origin="*", allow_credentials=false, vary_origin=false`）；3）其余情况仅在 `request_origin` **精确全等匹配** `allowlist` 中某一项时才放行，并返回 `allow_origin=clean_origin, allow_credentials=bool(with_credentials), vary_origin=true`（绝不能用结尾模糊匹配！）；未命中则 `allowed=false, allow_origin=null, allow_credentials=false, vary_origin=true`。',
      hints: [
        '务必先把 request_origin trim 去空格并校验以 "http://" 或 "https://" 开头，避免空字符串或伪协议进入匹配。',
        '精确匹配直接把清洗后的 allowlist 放进 Set 后用成员判定（in / .has()），天然免疫端后缀绕过且严格区分端口和协议。',
        '只要走了白名单动态判断逻辑（哪怕最终未命中），vary_origin 都应该设为 True/true，提醒 CDN 按 Origin 分开缓存。',
      ],
      python: {
        starter: `def resolve_cors_policy(
    request_origin: str,
    allowlist: list[str],
    with_credentials: bool,
) -> dict[str, object]:
    # TODO: 返回 {"allowed": bool, "allow_origin": str | None, "allow_credentials": bool, "vary_origin": bool}
    return {
        "allowed": False,
        "allow_origin": None,
        "allow_credentials": False,
        "vary_origin": False,
    }
`,
        tests: `allowed_exact = resolve_cors_policy("https://app.example.com", ["https://app.example.com"], True)
assert allowed_exact == {
    "allowed": True,
    "allow_origin": "https://app.example.com",
    "allow_credentials": True,
    "vary_origin": True,
}

# Suffix / subdomain spoof must be blocked
spoof = resolve_cors_policy("https://evil-app.example.com", ["https://app.example.com"], True)
assert spoof["allowed"] is False and spoof["allow_origin"] is None and spoof["vary_origin"] is True

# Different port is cross-origin
diff_port = resolve_cors_policy("http://localhost:3000", ["http://localhost:5173"], False)
assert diff_port["allowed"] is False and diff_port["allow_origin"] is None

# Wildcard + credentials MUST be blocked
bad_combo = resolve_cors_policy("https://app.example.com", ["*"], True)
assert bad_combo == {
    "allowed": False,
    "allow_origin": None,
    "allow_credentials": False,
    "vary_origin": False,
}

# Wildcard without credentials is allowed for public APIs
public_api = resolve_cors_policy("https://any.site.test", ["*"], False)
assert public_api == {
    "allowed": True,
    "allow_origin": "*",
    "allow_credentials": False,
    "vary_origin": False,
}

# Invalid origin scheme
invalid = resolve_cors_policy("file://local", ["*"], False)
assert invalid["allowed"] is False and invalid["allow_origin"] is None
`,
        solution: `def resolve_cors_policy(
    request_origin: str,
    allowlist: list[str],
    with_credentials: bool,
) -> dict[str, object]:
    origin = request_origin.strip()
    if not (origin.startswith("http://") or origin.startswith("https://")):
        return {
            "allowed": False,
            "allow_origin": None,
            "allow_credentials": False,
            "vary_origin": False,
        }

    cleaned_list = {item.strip() for item in allowlist if item.strip()}
    if "*" in cleaned_list:
        if with_credentials:
            return {
                "allowed": False,
                "allow_origin": None,
                "allow_credentials": False,
                "vary_origin": False,
            }
        return {
            "allowed": True,
            "allow_origin": "*",
            "allow_credentials": False,
            "vary_origin": False,
        }

    if origin in cleaned_list:
        return {
            "allowed": True,
            "allow_origin": origin,
            "allow_credentials": bool(with_credentials),
            "vary_origin": True,
        }

    return {
        "allowed": False,
        "allow_origin": None,
        "allow_credentials": False,
        "vary_origin": True,
    }
`,
      },
      js: {
        starter: `function resolveCorsPolicy(requestOrigin, allowlist, withCredentials) {
  // TODO: 返回 { allowed, allowOrigin, allowCredentials, varyOrigin }
  return {
    allowed: false,
    allowOrigin: null,
    allowCredentials: false,
    varyOrigin: false,
  };
}
`,
        tests: `const exact = resolveCorsPolicy('https://app.example.com', ['https://app.example.com'], true);
if (!exact.allowed || exact.allowOrigin !== 'https://app.example.com' || !exact.allowCredentials || !exact.varyOrigin) {
  throw new Error('exact match with credentials failed');
}

const spoof = resolveCorsPolicy('https://evil-app.example.com', ['https://app.example.com'], true);
if (spoof.allowed || spoof.allowOrigin !== null || !spoof.varyOrigin) {
  throw new Error('suffix spoof must be blocked with Vary: Origin');
}

const diffPort = resolveCorsPolicy('http://localhost:3000', ['http://localhost:5173'], false);
if (diffPort.allowed || diffPort.allowOrigin !== null) {
  throw new Error('different port must be blocked');
}

const badCombo = resolveCorsPolicy('https://app.example.com', ['*'], true);
if (badCombo.allowed || badCombo.allowOrigin !== null || badCombo.allowCredentials) {
  throw new Error('wildcard + credentials must be blocked');
}

const publicApi = resolveCorsPolicy('https://any.site.test', ['*'], false);
if (!publicApi.allowed || publicApi.allowOrigin !== '*' || publicApi.allowCredentials) {
  throw new Error('wildcard without credentials should be allowed');
}

const invalid = resolveCorsPolicy('file://local', ['*'], false);
if (invalid.allowed || invalid.allowOrigin !== null) {
  throw new Error('invalid scheme must fail');
}
`,
        solution: `function resolveCorsPolicy(requestOrigin, allowlist, withCredentials) {
  const origin = typeof requestOrigin === 'string' ? requestOrigin.trim() : '';
  if (!origin.startsWith('http://') && !origin.startsWith('https://')) {
    return {
      allowed: false,
      allowOrigin: null,
      allowCredentials: false,
      varyOrigin: false,
    };
  }

  const cleanedList = new Set(
    (Array.isArray(allowlist) ? allowlist : [])
      .map((item) => String(item).trim())
      .filter(Boolean),
  );

  if (cleanedList.has('*')) {
    if (withCredentials) {
      return {
        allowed: false,
        allowOrigin: null,
        allowCredentials: false,
        varyOrigin: false,
      };
    }
    return {
      allowed: true,
      allowOrigin: '*',
      allowCredentials: false,
      varyOrigin: false,
    };
  }

  if (cleanedList.has(origin)) {
    return {
      allowed: true,
      allowOrigin: origin,
      allowCredentials: Boolean(withCredentials),
      varyOrigin: true,
    };
  }

  return {
    allowed: false,
    allowOrigin: null,
    allowCredentials: false,
    varyOrigin: true,
  };
}
`,
      },
    },
    {
      id: 'recall-cors',
      kind: 'recall',
      title: '遮蔽回忆：不用参考材料答出 3 道 CORS 核心防线题',
      prompt: '开启上方讲解遮蔽，测试自己能否准确口述以下机制：',
      checklist: [
        '浏览器如何判定两个网址是否同源？端口或协议不同算同源吗？',
        '为什么简单跨源 POST 报了 CORS 错误后后端仍然执行了？CORS 和 OPTIONS 预检各自防什么？',
        '为什么不能写 Allow-Origin: * 配凭证、不能用 endsWith 匹配白名单，且必须配 Vary: Origin？',
      ],
    },
    {
      id: 'transfer-cors-proxy',
      kind: 'transfer',
      title: '跨情境迁移：消除跨源预检与第三方 Cookie 拦截，同时守住鉴权边界',
      scenario:
        '你的前端在 `https://notes.example.com`，后端在 `https://api.example.com`。改用 Cookie 鉴权后，不仅每次 JSON 修改前都要先等一轮 `OPTIONS` 预检，Safari 移动端还开始拦截跨站 Cookie。同时有同事建议：“反正后端 CORS 已经只放行 `https://notes.example.com` 了，管理接口 `/api/admin/stats` 干脆省掉 Token 登录验证吧。”',
      prompt: '下面哪组工程整改决定最准确？',
      options: [
        {
          id: 'opt-proxy-and-auth',
          label:
            '通过 Nginx 把 /api/* 同源反向代理到 https://notes.example.com/api（消除 OPTIONS 预检与第三方 Cookie 限制），同时严格保留所有管理接口的服务端 Token/Session 鉴权',
          feedback:
            '完全准确！同源反代彻底解决跨源预检与第三方 Cookie 限制，而保留服务端鉴权则防止攻击者用 curl 或脚本直接绕开浏览器 CORS 洗劫管理接口。',
        },
        {
          id: 'opt-drop-auth',
          label: 'CORS 白名单已经锁死了前端域名，管理接口可以安全删掉服务端鉴权校验',
          feedback:
            '极其危险！curl、Python requests 等非浏览器客户端根本不遵守 CORS，不鉴权的接口等于向全互联网公开。',
        },
        {
          id: 'opt-wildcard-fix',
          label:
            '将后端改回 Allow-Origin: * 加 Allow-Credentials: true 就能让 Safari 自动放行跨站 Cookie',
          feedback: '* 加 Credentials 会直接被所有现代浏览器规范硬拦截，导致接口全面不可用。',
        },
      ],
      answer: 'opt-proxy-and-auth',
    },
  ],
  review: {
    prompt: '离开本课前快速核对两点同源与 CORS 安全边界：',
    checklist: [
      '牢记 Origin = scheme + host + port，以及简单请求已达后端、CORS 非鉴权的真相',
      '坚持精确白名单 + Vary: Origin，绝不把 * 与 Credentials 混用',
    ],
    questions: [
      {
        id: 'q-same-origin-check',
        prompt:
          '当前网页地址为 `https://app.example.com:443/dashboard`，浏览器向以下哪个 URL 发起 `fetch()` 仍属于“同源请求”？',
        options: [
          {
            id: 'a-same',
            label: 'https://app.example.com/api/orders',
            feedback: '正确！HTTPS 默认端口正是 443，协议、主机名与端口三要素全部一致，属于同源。',
          },
          {
            id: 'a-http',
            label: 'http://app.example.com/api/orders',
            feedback: '协议从 https 变成 http（且默认端口变 80），属于跨源！',
          },
          {
            id: 'a-sub',
            label: 'https://api.example.com/api/orders',
            feedback: '主机名不同，属于跨源！',
          },
          {
            id: 'a-port',
            label: 'https://app.example.com:8443/api/orders',
            feedback: '端口号不同，属于跨源！',
          },
        ],
        answer: 'a-same',
      },
      {
        id: 'q-curl-vs-cors',
        prompt:
          '后端为导出接口配了最严格的 `Access-Control-Allow-Origin: https://admin.example.com`，但开发人员忘记在该接口里检查用户登录态。恶意脚本用 `curl` 直接请求该导出地址能拿到数据吗？',
        options: [
          {
            id: 'a-curl-succeeds',
            label: '能直接拿到数据！CORS 是浏览器执行的跨源防护，curl 等工具会忽略 CORS 响应头',
            feedback:
              '答对了！CORS 只约束浏览器 JS，服务端每个私有接口仍必须自行做完整的身份与权限校验。',
          },
          {
            id: 'a-curl-blocked',
            label: '拿不到，后端看到请求没有 Origin 头就会在 TCP 层断开连接',
            feedback:
              'HTTP 服务端默认不会因为缺少 Origin 头就拒收 curl 请求，更不会代替业务层做身份鉴权。',
          },
        ],
        answer: 'a-curl-succeeds',
      },
    ],
  },
  evidence: {
    task: '在 `http-cors` 调参器对比白名单放行与 `* + Credentials` 冲突并导出快照，完成 CORS 中间件漏洞 Diff 识别及双语精确白名单校验编码。',
    checklist: [
      'Python / JS 精确 CORS 策略测试全部通过',
      '能讲清简单请求直达后端、OPTIONS 预检及同源反代绕行原理',
    ],
  },
  sources: ['mdn-cors', 'mdn-http', 'owasp-top-10'],
  updatedAt: '2026-12-17',
};

export default lesson;
