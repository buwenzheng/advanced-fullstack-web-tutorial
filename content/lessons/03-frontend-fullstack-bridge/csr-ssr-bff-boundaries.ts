import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'csr-ssr-bff-boundaries',
  scenario:
    '团队上线了一个 AI 笔记与会员付费应用：为了让前端页面“零配置直接调接口”，有同学把 `OPENAI_API_KEY` 改名成 `VITE_OPENAI_API_KEY` 写进了前端环境变量；同时在 SSR 详情页里顺手把数据库查出的完整 `user` 对象塞进了页面 `props` 做首屏渲染。上线不到两小时，有人按 F12 翻看源码与打包 JS，直接拿走了密钥刷爆账单，还顺手从 HTML 的 `__NEXT_DATA__` 脚本里看到了用户的内部风控标记与密码哈希。',
  objectives: [
    {
      text: '分清 CSR（客户端渲染）、SSR（服务端渲染 + 水合）与 BFF（服务于前端的后端）在首屏性能、SEO 与架构成本上的真实取舍',
      evidence:
        '在架构审校 Audit 中为公开 SEO 页、登录后台与第三方 AI 接口匹配正确的渲染与代理边界',
    },
    {
      text: '守住前端与服务端信任边界：识别打包变量内联泄密（VITE_/NEXT_PUBLIC_）与 SSR 水合载荷（__NEXT_DATA__/props）字段透传风险',
      evidence:
        '在 PR Diff 中抓出 SSR 水合泄密片段，并用 Python 3 与 JS 实现公共环境变量扫描与水合白名单裁剪器',
    },
  ],
  activities: [
    {
      id: 'predict-bundle-secret',
      kind: 'predict',
      title: '先猜一猜：把密钥改成 VITE_ 前缀但不在页面打印，黑客拿得到吗？',
      prompt:
        '前端构建报错读不到 `.env` 里的密钥，于是开发者把变量改名为 `VITE_OPENAI_API_KEY`（或 `NEXT_PUBLIC_API_SECRET`），并在前端 `fetch()` 请求头里使用它。只要代码里**从不** `console.log()` 这个变量，且整站开启了 HTTPS，外部攻击者能看到它吗？',
      options: [
        {
          id: 'opt-safe-https',
          label: '安全，HTTPS 会全程加密传输，且变量名只留在编译环境里',
          feedback:
            'HTTPS 只加密网络传输管道防旁路窃听；文件一旦送到用户浏览器，用户本人就是这台电脑的主人，DevTools 里所有代码和请求头都是透明的！',
        },
        {
          id: 'opt-bundle-inline',
          label:
            '直接泄密！打包工具会在构建期把 `VITE_` / `NEXT_PUBLIC_` 变量原封不动内联成明文字符串塞进浏览器 JS 文件，任何人打开 DevTools 就能搜到',
          feedback:
            '完全正确！所有加了浏览器暴露前缀的环境变量，本质上都是打包后的公开静态文本。凡是会下载到浏览器里的代码，永远不能放任何私密凭据。',
        },
        {
          id: 'opt-obfuscate-ok',
          label: '只要开启生产模式代码压缩（Minify）和变量名混淆就拿不到了',
          feedback:
            '压缩混淆只会改局部变量名，字符串字面量（如 `"sk-proj-..."`）和实际发出的 HTTP Authorization 头依然会原样出现在 Network 面板里。',
        },
      ],
      answer: 'opt-bundle-inline',
    },
    {
      id: 'explain-csr-ssr-bff',
      kind: 'explain',
      title: '机制拆解：两家餐厅的出餐方式，以及“水合餐盒”里的隐形泄密门',
      blocks: [
        {
          type: 'text',
          text: '把网页渲染想象成两种餐厅出餐方式：**CSR（客户端渲染）** 就像寄去一箱半成品食材和一整本厚菜谱——服务器只发一个近乎空白的 `<div id="root"></div>` 和庞大的 JS 包，浏览器下载并执行完 JS 后才在用户屏幕上“现炒”出内容；**SSR（服务端渲染）** 则是后厨先把首屏 HTML 成品菜做好端上桌（用户秒看正文、搜索引擎爬虫也直接读到内容），随后浏览器再把轻量 JS 接管到这份现成 DOM 上绑定点击事件，这个“把静态 HTML 接通交互生命”的过程叫**水合（Hydration）**。',
        },
        {
          type: 'flow',
          caption: 'SSR + BFF 全栈请求与信任边界流转',
          nodes: [
            '用户请求 /posts/42 -> 抵达可信后端（SSR / BFF）',
            '服务端用进程内私密 Env 密钥查 DB / 调大模型 API',
            'DTO 白名单裁剪：只挑公开显示字段，剔除哈希与内部状态',
            '服务端吐出首屏 HTML + 精简水合 JSON（跨越信任边界！）',
            '浏览器渲染与水合接管交互（此后环境彻底不可信）',
          ],
        },
        {
          type: 'text',
          text: '很多初学者容易在**“同一个文件里混写前后端代码”**的现代全栈框架里迷路：SSR 函数（如 `getServerSideProps` / Server Loader）虽然跑在安全的服务器上，但为了让浏览器完成水合，框架必须把你 `return { props }` 里的对象**序列化成明文 JSON 写进 HTML 源码**（例如 `<script id="__NEXT_DATA__">` 或 RSC 载荷）。如果你偷懒直接把数据库整行 `user` 塞进去，等于把整张表顺着 HTML 广播给了全网用户！而引入 **BFF（Backend-for-Frontend）** 代理层，正是为了在可信服务端收口私钥调用、鉴权与字段裁剪。',
        },
        {
          type: 'compare',
          left: {
            title: 'CSR + 静态托管（如本教程站）',
            items: [
              '打包后是纯静态 HTML/JS/CSS，可免费丢上 CDN / GitHub Pages 扛高并发',
              '页面切换如丝般顺滑，适合登录后后台、重交互编辑器与离线工具',
              '代价：首次白屏需等 JS 下载执行，未做预渲染时 SEO 较弱',
            ],
          },
          right: {
            title: 'SSR + BFF 服务端聚合',
            items: [
              '首屏 HTML 直接带正文，首字节出字快、搜索引擎收录友好',
              '可在同源服务端安全持有第三方密钥、聚合多接口与做 DTO 裁剪',
              '代价：需要常驻 Node/边缘计算实例；若不小心透传整库对象会立刻泄密',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式红线：1）**凡是经过打包进浏览器或写入 SSR 水合 props 的数据，一律视为全世界可见的公开明文**——绝不能用 `VITE_` / `NEXT_PUBLIC_` 前缀存放 API Key、签名私钥或绕过校验的暗号；2）**前端条件渲染（`if (user.role === "admin")`）只是 UI 显隐，绝非安全鉴权**，管理接口必须在 BFF/后端重新核验权限；3）**不要盲目追热点把所有应用都改成 SSR**：纯登录后使用的内部系统或静态交互文档，用 CSR + 轻量 BFF API 往往更简单、更便宜也更耐抗。',
        },
      ],
    },
    {
      id: 'diff-ssr-leak',
      kind: 'diff',
      title: '30 秒 PR Diff 排雷：揪出跨过前后端信任边界的泄密片段',
      prompt:
        '一位工程师提交了个人主页 SSR 渲染与 AI 摘要 PR，自称“接口密钥都在 .env 里很安全”。找出真正会把私密数据与密钥暴露给浏览器的缺陷 Diff：',
      prTitle: 'feat(profile): SSR user dashboard and BFF summarize proxy',
      hunks: [
        {
          id: 'hunk-bff-summarize',
          file: 'src/app/api/summarize/route.ts',
          header: '@@ -8,7 +8,10 @@ export async function POST(req: Request) {',
          lines: [
            { op: 'ctx', text: '  const session = await requireAuthSession(req);' },
            { op: 'add', text: '  const apiKey = process.env.OPENAI_API_KEY;' },
            {
              op: 'add',
              text: '  return forwardSummaryRequest(apiKey, session.userId, await req.json());',
            },
          ],
          feedback:
            '这段 BFF 服务端路由写得规范：先校验会话，再从不带浏览器前缀的服务端环境变量读取 `OPENAI_API_KEY` 发起上游调用。',
        },
        {
          id: 'hunk-ssr-hydration-leak',
          file: 'src/pages/profile.tsx',
          header: '@@ -22,6 +22,10 @@ export async function getServerSideProps(ctx) {',
          lines: [
            { op: 'ctx', text: '  const session = await getSession(ctx.req);' },
            {
              op: 'add',
              text: '  const user = await db.users.findUnique({ where: { id: session.userId } });',
            },
            {
              op: 'add',
              text: '  return { props: { user, debugKey: process.env.NEXT_PUBLIC_INTERNAL_TOKEN } };',
            },
          ],
          feedback:
            '抓到双料泄密现场！1）把未裁剪的数据库整行 `user` 放进 `props`，框架会把 `passwordHash`、`mfaSecret` 等敏感列序列化进页面 HTML 的水合脚本里；2）`NEXT_PUBLIC_INTERNAL_TOKEN` 会在打包时被内联进客户端 JS 公开暴露！必须改为显式字段白名单投影并删除公开前缀秘钥。',
        },
        {
          id: 'hunk-client-view',
          file: 'src/components/ProfileHeader.tsx',
          header: '@@ -4,5 +4,6 @@ export function ProfileHeader({ displayName }: Props) {',
          lines: [
            { op: 'ctx', text: '  return (' },
            { op: 'add', text: '    <h1 className="text-xl font-semibold">{displayName}</h1>' },
            { op: 'ctx', text: '  );' },
          ],
          feedback: '客户端组件只接收并安全渲染 `displayName` 文本，没有任何泄密或 XSS 风险。',
        },
      ],
      buggyHunk: 'hunk-ssr-hydration-leak',
    },
    {
      id: 'audit-rendering-arch',
      kind: 'audit',
      title: '架构判断 Audit：审查博客 + AI 助手 + 管理后台渲染边界方案',
      prompt: '对照以下业务与运维约束，对每项架构提议做出判定（保留 / 精简 / 驳回）：',
      proposalTitle: '全栈知识库 V2 渲染与接口聚合边界评审',
      constraints: [
        '公开文章页需要良好搜索引擎收录（SEO）与快速首屏可见',
        '作者后台仅本人登录后编辑使用，期望前端交互流畅',
        '调用付费大模型 API 严禁密钥泄露，2 人小团队希望运维尽量极简',
      ],
      items: [
        {
          id: 'item-keep-hybrid-bff',
          title:
            '分区策略：公开文章页用 SSR/SSG 保 SEO 与首屏，作者后台保持 CSR，LLM 请求全部收口 BFF 转发',
          proposal:
            '同一套全栈应用中按路由区分渲染模式，私密 API 密钥仅存于 BFF 服务端进程环境变量。',
          verdict: 'keep',
          feedback:
            '克制且精准！SEO 重页面吃上 SSR 红利，重交互后台享受 CSR 流畅度，付费密钥稳妥锁在服务端 BFF 内。',
        },
        {
          id: 'item-reject-vite-key',
          title:
            '降本提速：给浏览器端配 `VITE_LLM_SECRET_KEY`，直接由客户端 `fetch` 调大模型省一跳 BFF 流量',
          proposal: '配合 Terser 混淆 JS 代码并开启 HTTPS，省掉服务端代理成本。',
          verdict: 'reject',
          feedback:
            '坚决驳回！`VITE_` 前缀变量会明文打包进前端静态资源，任何访客打开浏览器 Network 或源码都能一秒提取密钥并盗刷你的大模型额度。',
        },
        {
          id: 'item-simplify-k8s-split',
          title: '提前拆分：把 SSR 页面、BFF 网关、后台管理拆成 4 个独立微服务并用 K8s 编排隔离',
          proposal: '即使目前日活不到 500，也先建立独立网关与四套服务部署流水线。',
          verdict: 'simplify',
          feedback:
            '典型过度设计，应精简！2 人团队完全可以先用单一全栈服务（或静态 CDN + 单体 BFF）按模块划分目录，等到真实流量瓶颈再拆。',
          recommendedFix:
            '保持模块化单体全栈结构，把信任边界落在路由和 DTO 裁剪上，而不是急着拆机器。',
        },
      ],
    },
    {
      id: 'code-boundary-sanitizer',
      kind: 'code',
      title: '动手编写：浏览器暴露 Env 扫描器与 SSR 水合白名单裁剪器（Python / JS 双轨）',
      prompt:
        '请实现两道前后端边界守卫函数：1）`find_leaked_public_env(env_names)` / `findLeakedPublicEnv(envNames)`：找出以客户端暴露前缀（`VITE_`、`NEXT_PUBLIC_`、`REACT_APP_`、`PUBLIC_`）开头，且名称中包含敏感词（`SECRET`、`TOKEN`、`PASSWORD`、`PRIVATE`、`API_KEY`、`CREDENTIAL`，不区分大小写）的变量名并按原顺序返回；2）`build_safe_hydration_props(record, allowed_fields)` / `buildSafeHydrationProps(record, allowedFields)`：严格按 `allowed_fields` 白名单从服务端数据库对象 `record` 拷贝存在的字段生成新对象（不修改原对象），同时兜底拦截名称含 `password`/`secret`/`token`/`hash`/`private`/`credential` 的敏感字段以防误入白名单。',
      hints: [
        '提示 1：前缀与敏感词判断统一转大写（upper）后再用 startsWith 和包含判断，例如 VITE_STRIPE_PUBLISHABLE_KEY 不包含 API_KEY/SECRET 等敏感词因此不算误报，而 OPENAI_API_KEY 没有客户端前缀也只停留在服务端。',
        '提示 2：白名单投影要先检查 key 是否真实存在于 record（JS 用 Object.prototype.hasOwnProperty.call，Python 用 k in record），不能给不存在的字段填 undefined。',
        '提示 3：即便调用方失误把 "passwordHash" 或 "apiToken" 写进了 allowed_fields，兜底敏感字段名检查也应将其过滤掉。',
      ],
      python: {
        starter: `PUBLIC_PREFIXES = ("VITE_", "NEXT_PUBLIC_", "REACT_APP_", "PUBLIC_")
SENSITIVE_ENV_MARKERS = ("SECRET", "TOKEN", "PASSWORD", "PRIVATE", "API_KEY", "CREDENTIAL")
SENSITIVE_PROP_MARKERS = ("password", "secret", "token", "hash", "private", "credential")


def find_leaked_public_env(env_names: list[str]) -> list[str]:
    # TODO: 返回同时满足“客户端公开前缀”和“包含敏感词”的环境变量名列表
    return []


def build_safe_hydration_props(
    record: dict[str, object],
    allowed_fields: list[str],
) -> dict[str, object]:
    # TODO: 按 allowed_fields 白名单安全裁剪返回新字典，绝不泄露敏感列
    return dict(record)
`,
        tests: `envs = [
    "OPENAI_API_KEY",
    "VITE_APP_TITLE",
    "VITE_OPENAI_API_KEY",
    "NEXT_PUBLIC_JWT_SECRET",
    "REACT_APP_ADMIN_PASSWORD",
    "VITE_STRIPE_PUBLISHABLE_KEY",
    "PUBLIC_SIGNING_PRIVATE_KEY",
]
assert find_leaked_public_env(envs) == [
    "VITE_OPENAI_API_KEY",
    "NEXT_PUBLIC_JWT_SECRET",
    "REACT_APP_ADMIN_PASSWORD",
    "PUBLIC_SIGNING_PRIVATE_KEY",
], "Must catch only client-prefixed secret env names"

row = {
    "id": "u_42",
    "displayName": "Ada",
    "role": "member",
    "passwordHash": "$2b$12$abc",
    "mfaSecret": "JBSWY3DPEHPK3PXP",
    "apiToken": "tok_live_999",
}
props = build_safe_hydration_props(row, ["id", "displayName", "avatarUrl", "passwordHash"])
assert props == {"id": "u_42", "displayName": "Ada"}, f"Unexpected hydration props: {props}"
assert "passwordHash" not in props
assert "mfaSecret" not in props
assert "avatarUrl" not in props

props["id"] = "changed"
assert row["id"] == "u_42", "Must not mutate original record"
`,
        solution: `PUBLIC_PREFIXES = ("VITE_", "NEXT_PUBLIC_", "REACT_APP_", "PUBLIC_")
SENSITIVE_ENV_MARKERS = ("SECRET", "TOKEN", "PASSWORD", "PRIVATE", "API_KEY", "CREDENTIAL")
SENSITIVE_PROP_MARKERS = ("password", "secret", "token", "hash", "private", "credential")


def find_leaked_public_env(env_names: list[str]) -> list[str]:
    leaked: list[str] = []
    for name in env_names:
        upper = name.upper()
        if any(upper.startswith(prefix) for prefix in PUBLIC_PREFIXES) and any(
            marker in upper for marker in SENSITIVE_ENV_MARKERS
        ):
            leaked.append(name)
    return leaked


def build_safe_hydration_props(
    record: dict[str, object],
    allowed_fields: list[str],
) -> dict[str, object]:
    safe: dict[str, object] = {}
    for field in allowed_fields:
        if field not in record:
            continue
        lower = field.lower()
        if any(marker in lower for marker in SENSITIVE_PROP_MARKERS):
            continue
        safe[field] = record[field]
    return safe
`,
      },
      js: {
        starter: `const PUBLIC_PREFIXES = ['VITE_', 'NEXT_PUBLIC_', 'REACT_APP_', 'PUBLIC_'];
const SENSITIVE_ENV_MARKERS = ['SECRET', 'TOKEN', 'PASSWORD', 'PRIVATE', 'API_KEY', 'CREDENTIAL'];
const SENSITIVE_PROP_MARKERS = ['password', 'secret', 'token', 'hash', 'private', 'credential'];

function findLeakedPublicEnv(envNames) {
  // TODO: 返回同时满足“客户端公开前缀”和“包含敏感词”的环境变量名数组
  return [];
}

function buildSafeHydrationProps(record, allowedFields) {
  // TODO: 按 allowedFields 白名单安全裁剪返回新对象，绝不泄露敏感列
  return { ...record };
}
`,
        tests: `const envs = [
  'OPENAI_API_KEY',
  'VITE_APP_TITLE',
  'VITE_OPENAI_API_KEY',
  'NEXT_PUBLIC_JWT_SECRET',
  'REACT_APP_ADMIN_PASSWORD',
  'VITE_STRIPE_PUBLISHABLE_KEY',
  'PUBLIC_SIGNING_PRIVATE_KEY',
];
const leaked = findLeakedPublicEnv(envs);
const expectedLeaked = [
  'VITE_OPENAI_API_KEY',
  'NEXT_PUBLIC_JWT_SECRET',
  'REACT_APP_ADMIN_PASSWORD',
  'PUBLIC_SIGNING_PRIVATE_KEY',
];
if (JSON.stringify(leaked) !== JSON.stringify(expectedLeaked)) {
  throw new Error('Unexpected leaked env result: ' + JSON.stringify(leaked));
}

const row = {
  id: 'u_42',
  displayName: 'Ada',
  role: 'member',
  passwordHash: '$2b$12$abc',
  mfaSecret: 'JBSWY3DPEHPK3PXP',
  apiToken: 'tok_live_999',
};
const props = buildSafeHydrationProps(row, ['id', 'displayName', 'avatarUrl', 'passwordHash']);
if (props.id !== 'u_42' || props.displayName !== 'Ada' || Object.keys(props).length !== 2) {
  throw new Error('Hydration props mismatch: ' + JSON.stringify(props));
}
if ('passwordHash' in props || 'mfaSecret' in props || 'avatarUrl' in props) {
  throw new Error('Sensitive or missing field leaked into props');
}
props.id = 'changed';
if (row.id !== 'u_42') throw new Error('Must not mutate original record');
`,
        solution: `const PUBLIC_PREFIXES = ['VITE_', 'NEXT_PUBLIC_', 'REACT_APP_', 'PUBLIC_'];
const SENSITIVE_ENV_MARKERS = ['SECRET', 'TOKEN', 'PASSWORD', 'PRIVATE', 'API_KEY', 'CREDENTIAL'];
const SENSITIVE_PROP_MARKERS = ['password', 'secret', 'token', 'hash', 'private', 'credential'];

function findLeakedPublicEnv(envNames) {
  const leaked = [];
  for (const name of envNames) {
    const upper = String(name).toUpperCase();
    const hasPublicPrefix = PUBLIC_PREFIXES.some((prefix) => upper.startsWith(prefix));
    const hasSecretWord = SENSITIVE_ENV_MARKERS.some((marker) => upper.includes(marker));
    if (hasPublicPrefix && hasSecretWord) {
      leaked.push(name);
    }
  }
  return leaked;
}

function buildSafeHydrationProps(record, allowedFields) {
  const safe = {};
  for (const field of allowedFields) {
    if (!Object.prototype.hasOwnProperty.call(record, field)) continue;
    const lower = String(field).toLowerCase();
    if (SENSITIVE_PROP_MARKERS.some((marker) => lower.includes(marker))) continue;
    safe[field] = record[field];
  }
  return safe;
}
`,
      },
    },
    {
      id: 'recall-boundary',
      kind: 'recall',
      title: '遮蔽回忆：不看讲解讲透渲染模式与信任边界',
      prompt: '开启顶部「遮蔽讲解」开关，逐条口头复述以下三个核心机制：',
      checklist: [
        'CSR 与 SSR（含 Hydration）在首屏加载体验、SEO 与服务端运维成本上各自拿什么换什么？',
        '为什么在 `.env` 里写 `VITE_SECRET_KEY` 但不在界面上渲染，依然属于 100% 明文泄密？',
        'SSR 函数跑在服务器上，为什么返回给组件的 `props` 却必须当作“已公开数据”用白名单 DTO 严格裁剪？',
      ],
    },
    {
      id: 'transfer-ssr-auth-bypass',
      kind: 'transfer',
      title: '跨情境迁移：SSR 页面已经鉴权了，后端 API 还要再查一次吗？',
      scenario:
        '某全栈管理后台在 SSR 页面 `getServerSideProps` 里严格校验了 `session.role === "admin"`，非管理员直接跳转 403。页面渲染出的「删除账号」按钮会发起 `POST /api/admin/delete-user`。开发者为了省事，在 `/api/admin/delete-user` 里没有再检查用户角色。',
      prompt: '这个设计为什么会在上线当天被直接击穿？',
      options: [
        {
          id: 'opt-api-direct-call',
          label:
            '攻击者根本不会乖乖通过你的 SSR 页面点按钮！他可以直接用 curl 或脚本向 `/api/admin/delete-user` 发 POST 请求，任何独立的 BFF/API 接口都必须自己完成鉴权闭环',
          feedback:
            '一针见血！SSR 页面门卫只拦住了“看那个页面的浏览器”，拦不住直连 API 地址的 HTTP 客户端。每个后端接口都是独立信任边界！',
        },
        {
          id: 'opt-hydration-mismatch',
          label: '这样会导致 React 水合时前后 DOM 结构不一致报错',
          feedback:
            '水合只关心首屏 HTML 结构匹配与否；真正致命的是后端 API 路由暴露了无鉴权的高危越权漏洞（BOLA/BFLA）。',
        },
      ],
      answer: 'opt-api-direct-call',
    },
  ],
  review: {
    prompt: '离开本课前锁定全栈前端边界的三条铁律：',
    checklist: [
      '浏览器 JS 包和 SSR 水合 JSON 都是公开产物，密钥与私密逻辑必须留在 BFF/后端',
      'SSR 传递 props 必须做显式字段白名单裁剪（DTO），拒绝直接透传整行 DB 对象',
    ],
    questions: [
      {
        id: 'q-hydration-meaning',
        prompt:
          '在 SSR（服务端渲染）架构中，浏览器拿到首屏 HTML 后还要执行的“水合（Hydration）”指的是什么？',
        options: [
          {
            id: 'a-attach-events',
            label:
              '浏览器加载 JS 后复用服务端已生成的 DOM 节点，挂载事件监听与前端状态使其恢复交互能力',
            feedback:
              '精准！因为服务端返回的只是纯静态 HTML 文本，必须靠水合把状态和 `onClick` 等事件接上去。',
          },
          {
            id: 'a-compress-img',
            label: '把服务端下载的图片在本地重新转码成 WebP',
            feedback: '水合专指前端框架将交互逻辑与状态绑定到 SSR 输出的既有 HTML 骨架上。',
          },
        ],
        answer: 'a-attach-events',
      },
      {
        id: 'q-when-csr',
        prompt: '下列哪类产品最适合优先采用 CSR（纯客户端渲染）配合静态 CDN 托管，而不必强上 SSR？',
        options: [
          {
            id: 'a-logged-in-tool',
            label: '需要登录后使用的企业内部数据分析工作台或本地交互式学习沙箱',
            feedback:
              '判断正确！登录后页面不需要公开搜索引擎 SEO，纯静态托管抗并发极强且运维接近零成本。',
          },
          {
            id: 'a-public-blog',
            label: '极度依赖 Google/百度搜录自然流量的公开商品详情与技术博客门户',
            feedback: '高度依赖公开 SEO 和极速首屏可见的站点才是 SSR/SSG 的主战场。',
          },
        ],
        answer: 'a-logged-in-tool',
      },
    ],
  },
  evidence: {
    task: '跑通 Python 3 与 JS 双轨边界检查测试、完成 SSR 泄密 Diff 排雷与架构 Audit 判断。',
    checklist: [
      '识别 VITE_ / NEXT_PUBLIC_ 等客户端前缀打包泄密机制',
      '用白名单投影函数代替整行 DB 对象传入 SSR props',
      '能清晰说明为何不把所有项目盲目做成 SSR',
    ],
  },
  sources: ['mdn-http', 'owasp-top-10', 'web-dev-vitals'],
  updatedAt: '2026-12-17',
};

export default lesson;
