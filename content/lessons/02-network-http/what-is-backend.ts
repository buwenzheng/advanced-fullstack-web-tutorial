import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'what-is-backend',
  scenario:
    "你刚用 HTML + React 写完一个限时秒杀商品页，前端算好 `total = price * qty`，再调用 `fetch('/api/orders', { method: 'POST', body: JSON.stringify({ sku: 'kb-pro', qty: 1, total: 59900 }) })`。为了让代码“少查一次数据库”，后端直接拿 `req.body.total` 扣款。结果活动上线 3 分钟，有人打开浏览器 F12 网络面板或用一行 `curl` 把请求体里的 `total` 改成了 `1` 分钱，低价搬空了全店库存。",
  objectives: [
    {
      text: '分清“浏览器前厅（用户可控、天然不可信）”与“服务端后厨（受控进程、唯一信任边界）”的职责边界',
      evidence:
        '在 `http-anatomy` 模拟器复现绕过前端直发非法请求，并在双语编程中实现服务端重算防线',
    },
    {
      text: '识别 `fetch()` 载荷里不能轻信客户端传入的高危字段（价格、折扣、身份标志），改由服务端查源重算',
      evidence: '在 PR Diff 审查中一眼揪出盲信 `req.body` 折扣率或金额的逻辑漏洞',
    },
  ],
  activities: [
    {
      id: 'predict-frontend-trust',
      kind: 'predict',
      title: '先猜一猜：前端代码打包混淆并开了 HTTPS，后端就能相信 `fetch()` 传来的价格吗？',
      prompt:
        '团队把 React 前端代码做了 Vite 压缩混淆，表单里写了 `min="1"` 限制数量，还把计算好的 `total` 放在请求体里发给启用了 HTTPS 的服务端。此时后端直接信任 `req.body.total` 扣款，安全吗？',
      options: [
        {
          id: 'opt-obfuscate-safe',
          label: '安全，打包混淆后别人看不懂前端变量名，改不了发出的数据',
          feedback:
            '混淆只增加阅读源码的门槛，但浏览器发出的最终 HTTP 载荷明明白白躺在 F12 Network 面板里，任何人都能右键重放并改写任意字段。',
        },
        {
          id: 'opt-https-safe',
          label: '安全，因为 HTTPS 已经把传输过程加密了，黑客半路改不了请求体',
          feedback:
            'HTTPS 只防“第三方在半路窃听篡改”；但发起请求的终端本身就在用户手里，用户完全可以在进入加密隧道之前就自己构造 `total: 1`！',
        },
        {
          id: 'opt-never-trust-client',
          label: '不安全，任何运行在用户设备或跨网络传来的输入都可被 F12 或 curl 任意伪造',
          feedback:
            '完全正确！只要请求离开服务器进入用户机器，客户端里的一切代码、DOM 限制和隐藏字段都不再受你控制，服务端必须自己重新核价与鉴权。',
        },
      ],
      answer: 'opt-never-trust-client',
    },
    {
      id: 'explain-front-back-boundary',
      kind: 'explain',
      title: '机制拆解：餐厅前厅与后厨模型——为什么客户端天然不可信？',
      blocks: [
        {
          type: 'text',
          text: '把全栈应用想成一家餐厅：浏览器里跑的 HTML / CSS / JS 是**前厅**，菜单可以摆在桌上让客人勾菜；真正掌握菜价底账、食材库存、收银保险箱和后厨炉灶的是**后厨与收银台（后端进程）**。客人递来一张手写点菜单 `fetch()` 时，只能说明“我想点 2 份宫保鸡丁”，绝不能连单价“每份 1 分钱”也由客人自己填了算数。',
        },
        {
          type: 'flow',
          caption: '跨越信任边界的 `fetch()` 请求标准流转',
          nodes: [
            '浏览器 / curl / 恶意脚本（不可信输入端）',
            '携带 SKU 与数量发 HTTP POST 请求',
            '跨入服务端信任边界（校验结构、类型与身份）',
            '后厨查数据库真实单价并重算总额',
            '扣减库存写库落盘，仅返回脱敏订单摘要',
          ],
        },
        {
          type: 'code',
          lang: 'js',
          caption: '对比：盲信客户端金额 vs 服务端只收意图后自己重算',
          code: `// ❌ 危险反例：把客户端传来的单价当成事实
const { sku, qty, unitPrice } = req.body;
await createOrder(sku, qty * unitPrice);

// ✅ 安全正例：前端只传“买什么、买几件”，价格与会员等级由后厨查库
const { sku, qty } = validateOrderInput(req.body);
const realPrice = await db.findPriceBySku(sku);
await createOrder(sku, qty * realPrice);`,
        },
        {
          type: 'compare',
          left: {
            title: '前端（前厅）适合负责的事',
            items: [
              '即时表单格式提示、禁用连点防手滑（优化体验）',
              '页面动画、筛选排序交互与本地草稿缓存',
              '展示后端经过权限过滤后返回的数据',
            ],
          },
          right: {
            title: '后端（后厨）必须死守的底线',
            items: [
              '真实价格、优惠券规则、库存扣减与状态流转',
              '用户身份核验（谁在请求）与资源越权拦截',
              '数据库密码、第三方支付/大模型 API Key 托管',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '代价权衡与反模式边界：1）**前端表单校验只解决用户体验，永远不是安全防线**——千万别为了“省一次服务端查库或校验”就把算好的 `total`、`discount` 或 `isAdmin` 让前端带过来；2）反过来也不要把纯视觉体验（比如即时验证邮箱格式、表格本地排序）全部丢给后端往返接口，避免白白拉高延迟和服务器 CPU 负载。',
        },
      ],
    },
    {
      id: 'sim-http-boundary',
      kind: 'simulator',
      title: '动手解剖：绕过前端表单直接向后端发负数金额',
      simulator: 'http-anatomy',
      presetId: 'http-post-ok',
      failureMode: 'http-bad-payload',
      prompt:
        '在模拟器中先体验「故障：绕过前端发负数金额 (400)」，观察即便 HTML 输入框限制了正数，外部 curl 依然能直发 `amount: -50` 被后端契约拦下；再切回「常态合法 POST (201)」，尝试改用 `GET` 观察只读方法与写操作语义的区别。',
      explorationGoal:
        '对比合法 `POST 201` 与非法载荷 `POST 400` 响应差异，把“前端防呆不能替代服务端契约拦截”的快照记入随堂笔记。',
    },
    {
      id: 'diff-checkout-trust',
      kind: 'diff',
      title: '30 秒 PR Diff 排雷：找出把信任边界放错位置的结账代码',
      prompt:
        'AI 帮你起草了下单接口的三个代码片段，上线前做安全审查时，找出其中把敏感计算权误交给客户端的那一段：',
      prTitle: 'feat(orders): implement checkout endpoint and tier discount',
      hunks: [
        {
          id: 'hunk-session-check',
          file: 'src/routes/orders.ts',
          header: '@@ -8,6 +8,7 @@ export async function checkout(req, res) {',
          lines: [
            { op: 'ctx', text: '  const userId = req.session?.userId;' },
            {
              op: 'add',
              text: '  if (!userId) return res.status(401).json({ error: "unauthorized" });',
            },
          ],
          feedback: '这里从服务端会话读取当前登录 userId，未依赖前端传来的用户 ID，边界正确。',
        },
        {
          id: 'hunk-trust-client-discount',
          file: 'src/routes/orders.ts',
          header: '@@ -16,6 +17,7 @@ export async function checkout(req, res) {',
          lines: [
            { op: 'ctx', text: '  const { sku, qty, clientDiscountRate } = req.body;' },
            { op: 'add', text: '  const catalogItem = await catalogRepo.findBySku(sku);' },
            {
              op: 'add',
              text: '  const totalCents = Math.floor(catalogItem.priceCents * qty * clientDiscountRate);',
            },
          ],
          feedback:
            '抓到高危漏洞！虽然单价查了库，但代码直接拿了客户端 `req.body.clientDiscountRate` 去相乘——攻击者传个 `0.01` 或 `0` 就能一折甚至免费下单！会员折扣必须由服务端根据用户档案现查现算。',
        },
        {
          id: 'hunk-qty-guard',
          file: 'src/routes/orders.ts',
          header: '@@ -25,4 +27,5 @@ export async function checkout(req, res) {',
          lines: [
            { op: 'ctx', text: '  if (!Number.isInteger(qty) || qty < 1 || qty > 50) {' },
            { op: 'add', text: '    return res.status(400).json({ error: "invalid quantity" });' },
            { op: 'ctx', text: '  }' },
          ],
          feedback: '此处在服务端对数量做了正整数和上限钳位，属于合格的参数契约校验。',
        },
      ],
      buggyHunk: 'hunk-trust-client-discount',
    },
    {
      id: 'code-server-recalc',
      kind: 'code',
      title: '动手编写：服务端订单重算与不可信输入守门（Python / JS 双轨）',
      prompt:
        '请实现后端计价函数 `calculate_order_cents(catalog, items, user_tier)` / `calculateOrderCents(catalog, items, userTier)`。前端传来的每条 `item` 包含 `sku`、`qty`，可能还夹带伪造的 `claimed_price` / `claimedPrice`。规则：1）**彻底忽略**客户端传来的任何价格字段，单价必须从 `catalog` 字典（单位：分）读取；2）`items` 必须是非空列表，且每条的 `sku` 在 `catalog` 中存在、`qty` 为 `1 <= qty <= 99` 的正整数，否则抛出异常（Python 抛 `ValueError`，JS 抛 `Error`）；3）只有服务端查到的 `user_tier == "vip"` 才享受 9 折（最终总额按整数 `floor(subtotal * 90 / 100)` 向下取整）。',
      hints: [
        '第一步先检查 items 是否为非空数组/列表，空数组直接抛出 ValueError / Error。',
        '注意类型陷阱：Python 里 bool 是 int 的子类（True == 1），记得用 `isinstance(qty, int) and not isinstance(qty, bool)`；JS 里用 `Number.isInteger(qty)`，同时用 `Object.hasOwn(catalog, sku)` 防止查到原型链属性。',
        '完全不要读取 item 里的 claimed_price / claimedPrice；先累加 `catalog[sku] * qty` 得到总分值 subtotal，最后再判断是否为 "vip" 计算 `(subtotal * 90) // 100`（JS 用 `Math.floor((subtotal * 90) / 100)`）。',
      ],
      python: {
        starter: `def calculate_order_cents(
    catalog: dict[str, int],
    items: list[dict[str, object]],
    user_tier: str,
) -> int:
    # TODO: 当前错误实现盲信了前端传入的 claimed_price 且缺少数量与 SKU 校验
    total = 0
    for item in items:
        total += int(item.get("claimed_price", 0)) * int(item.get("qty", 0))
    return total
`,
        tests: `catalog = {"kb-pro": 59900, "mouse-lite": 19900}

# 1. 忽略恶意伪造的 claimed_price，必须按服务端 catalog 单价重算
assert calculate_order_cents(
    catalog,
    [{"sku": "kb-pro", "qty": 1, "claimed_price": 1}],
    "standard",
) == 59900, "must ignore client claimed_price"

# 2. VIP 九折只能由服务端 user_tier 决定并精确整数取整
assert calculate_order_cents(
    catalog,
    [
        {"sku": "kb-pro", "qty": 1, "claimed_price": 1},
        {"sku": "mouse-lite", "qty": 2, "claimed_price": 0},
    ],
    "vip",
) == 89730, "vip discount mismatch"

# 3. 非法输入（空列表、未知 SKU、负数/浮点/布尔/超限数量）必须抛 ValueError
bad_cases = [
    [],
    [{"sku": "unknown-item", "qty": 1}],
    [{"sku": "kb-pro", "qty": 0}],
    [{"sku": "kb-pro", "qty": -3}],
    [{"sku": "kb-pro", "qty": 1.5}],
    [{"sku": "kb-pro", "qty": True}],
    [{"sku": "kb-pro", "qty": 100}],
]
for bad in bad_cases:
    raised = False
    try:
        calculate_order_cents(catalog, bad, "standard")
    except ValueError:
        raised = True
    assert raised, f"Expected ValueError for {bad}"
`,
        solution: `def calculate_order_cents(
    catalog: dict[str, int],
    items: list[dict[str, object]],
    user_tier: str,
) -> int:
    if not isinstance(items, list) or len(items) == 0:
        raise ValueError("items must be a non-empty list")

    subtotal = 0
    for item in items:
        if not isinstance(item, dict):
            raise ValueError("invalid item payload")
        sku = item.get("sku")
        qty = item.get("qty")
        if not isinstance(sku, str) or sku not in catalog:
            raise ValueError(f"unknown sku: {sku}")
        if not isinstance(qty, int) or isinstance(qty, bool) or qty < 1 or qty > 99:
            raise ValueError(f"invalid qty: {qty}")
        subtotal += catalog[sku] * qty

    if user_tier == "vip":
        return (subtotal * 90) // 100
    return subtotal
`,
      },
      js: {
        starter: `function calculateOrderCents(catalog, items, userTier) {
  // TODO: 当前错误实现盲信了前端传入的 claimedPrice 且缺少数量与 SKU 校验
  let total = 0;
  for (const item of items) {
    total += (item.claimedPrice ?? 0) * (item.qty ?? 0);
  }
  return total;
}
`,
        tests: `const catalog = { 'kb-pro': 59900, 'mouse-lite': 19900 };

if (
  calculateOrderCents(catalog, [{ sku: 'kb-pro', qty: 1, claimedPrice: 1 }], 'standard') !== 59900
) {
  throw new Error('must ignore client claimedPrice');
}

if (
  calculateOrderCents(
    catalog,
    [
      { sku: 'kb-pro', qty: 1, claimedPrice: 1 },
      { sku: 'mouse-lite', qty: 2, claimedPrice: 0 },
    ],
    'vip',
  ) !== 89730
) {
  throw new Error('vip discount mismatch');
}

const badCases = [
  [],
  [{ sku: 'unknown-item', qty: 1 }],
  [{ sku: 'toString', qty: 1 }],
  [{ sku: 'kb-pro', qty: 0 }],
  [{ sku: 'kb-pro', qty: -3 }],
  [{ sku: 'kb-pro', qty: 1.5 }],
  [{ sku: 'kb-pro', qty: 100 }],
];
for (const bad of badCases) {
  let caught = false;
  try {
    calculateOrderCents(catalog, bad, 'standard');
  } catch {
    caught = true;
  }
  if (!caught) throw new Error('Expected Error for invalid input: ' + JSON.stringify(bad));
}
`,
        solution: `function calculateOrderCents(catalog, items, userTier) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('items must be a non-empty array');
  }

  let subtotal = 0;
  for (const item of items) {
    if (!item || typeof item !== 'object') {
      throw new Error('invalid item payload');
    }
    const { sku, qty } = item;
    if (typeof sku !== 'string' || !Object.hasOwn(catalog, sku)) {
      throw new Error('unknown sku');
    }
    if (!Number.isInteger(qty) || qty < 1 || qty > 99) {
      throw new Error('invalid qty');
    }
    subtotal += catalog[sku] * qty;
  }

  if (userTier === 'vip') {
    return Math.floor((subtotal * 90) / 100);
  }
  return subtotal;
}
`,
      },
    },
    {
      id: 'recall-backend-boundary',
      kind: 'recall',
      title: '遮蔽回忆：不用看讲解讲清楚前后端边界',
      prompt: '开启遮蔽开关，对照下面三个问题自我口述检验：',
      checklist: [
        '为什么哪怕前端开启了 HTTPS 和代码压缩混淆，后端依然绝对不能信任 req.body 里的单价或会员标志？',
        '用“前厅与后厨”比喻说说，一次下单请求中哪些数据可以收自前厅，哪些必须由后厨自己查？',
        '前端表单校验与后端数据校验各自解决什么核心问题？',
      ],
    },
    {
      id: 'transfer-llm-api-key',
      kind: 'transfer',
      title: '跨情境迁移：React 博客接入大模型总结，API Key 该放哪里？',
      scenario:
        '你在做一个个人博客，想加一个「AI 总结本文」按钮。图省事的做法是把 `VITE_OPENAI_API_KEY=sk-proj-...` 放进前端 `.env`，然后在 React 组件里直接 `fetch("https://api.openai.com/v1/chat/completions", { headers: { Authorization: "Bearer ..." } })`。',
      prompt: '为什么这样上线不到一小时账单就会被盗刷爆表？',
      options: [
        {
          id: 'opt-client-key-public',
          label:
            '打包到前端 JS 或发在浏览器 fetch 头里的密钥对用户完全透明，任何人按 F12 就能直接抄走 Key 盗刷；必须经由自己的后端代发并做鉴权与限流',
          feedback:
            '一针见血！只要这段代码在用户浏览器里运行，就不存在“秘密”二字；大模型 Key、支付私钥等敏感凭据必须由后端代为托管并加上限流防刷。',
        },
        {
          id: 'opt-rename-env',
          label: '只是因为环境变量写成了 VITE_ 开头，只要去掉 VITE_ 前缀前端直接调用就安全了',
          feedback:
            '只要浏览器要亲自带着这把 Key 去请求 OpenAI，构建产物或网络请求里就一定包含这把 Key 明文，改名字解决不了架构位置错误。',
        },
        {
          id: 'opt-post-hides-header',
          label: '把请求方法从 GET 改成 POST 就不会在浏览器里看到 Authorization 请求头了',
          feedback:
            '浏览器 DevTools 的 Network 面板能完整看见所有 POST 请求的 Header 和 Body，跟 HTTP 方法无关。',
        },
      ],
      answer: 'opt-client-key-public',
    },
  ],
  review: {
    prompt: '离开本课前最后锁定两条前后端边界直觉：',
    checklist: [
      '所有来自网络的客户端参数一律视作不可信输入，价格、权限与状态必须在服务端核验重算',
      '数据库凭证、支付密钥与大模型 API Key 只留在后端运行环境，绝不进前端包',
    ],
    questions: [
      {
        id: 'q-order-payload',
        prompt: '客户端提交创建订单请求时，下面哪组字段设计符合“只收意图、后厨核价”边界？',
        options: [
          {
            id: 'a-sku-qty',
            label: '客户端只传 { sku, qty }，服务端从当前登录态取 userId 并查库取得单价与库存',
            feedback: '完全正确！不把单价、用户 ID 或折扣权交给不可信客户端。',
          },
          {
            id: 'a-client-price',
            label: '客户端传 { sku, qty, unitPrice, totalCents }，省去后端再查一次商品表',
            feedback: '一次 `curl` 篡改就会造成零元购灾难，节省查库不能以放弃信任边界为代价。',
          },
        ],
        answer: 'a-sku-qty',
      },
      {
        id: 'q-frontend-validation-role',
        prompt: '既然后端已经对全部参数做了严格校验，为什么前端还要保留表单输入校验？',
        options: [
          {
            id: 'a-ux-feedback',
            label: '为了毫秒级提示用户少填或写错格式，减少无效网络请求，但它不是安全防线',
            feedback: '理解非常到位：前端校验管体验防手滑，后端校验守安全和契约底线。',
          },
          {
            id: 'a-double-security',
            label: '因为后端校验在浏览器里运行太慢，只能靠前端做主要防御',
            feedback: '后端校验运行在你的受控服务器上，绝不能依靠用户侧代码做安全防御。',
          },
        ],
        answer: 'a-ux-feedback',
      },
    ],
  },
  evidence: {
    task: '在 `http-anatomy` 演练负数金额绕过拦截，找出结账 Diff 信任漏洞，并跑通双语服务端计价边界测试。',
    checklist: [
      '服务端计价函数完全忽略 claimed_price 且拦截非法数量与未知 SKU',
      '能讲清为何 API Key 与价格计算绝不能留在浏览器端',
    ],
  },
  sources: ['mdn-http', 'owasp-api-top-10'],
  updatedAt: '2026-12-17',
};

export default lesson;
