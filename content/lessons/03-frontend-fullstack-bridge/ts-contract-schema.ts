import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'ts-contract-schema',
  scenario:
    '你把前端项目迁到了 TypeScript，还工整地写了 `interface OrderResp { totalCents: number; items: { sku: string }[] }`，编译一路 0 报错。上线一周后后端顺手把字段改成蛇形 `total_cents`，结果用户一打开订单页就白屏报错 `Cannot read properties of undefined (reading "map")`；更糟的是，有人绕过前端表单直接用 `curl` 传了 `qty: -5`，居然也被后端照单全收了。',
  objectives: [
    {
      text: '讲清 TypeScript 静态类型在编译为 JS 后会被彻底擦除，为什么无法兜底线上运行时 JSON',
      evidence: '在 PR Diff 中一眼揪出滥用 `as` 类型断言和缺失运行时边界校验的高危片段',
    },
    {
      text: '用“信任边界一次解析（Parse, don’t validate）”模式同时守住客户端回包与服务端入参契约',
      evidence: '在 Python 3 与 JS 双轨独立实现严格订单契约校验器并审核全栈校验架构提案',
    },
  ],
  activities: [
    {
      id: 'predict-ts-erasure',
      kind: 'predict',
      title: '先猜一猜：加了 TypeScript 接口后，脏 JSON 还会溜进来吗？',
      prompt:
        '前端代码写了 `interface UserMeta { age: number; isAdmin: boolean }` 并使用 `const meta = (await res.json()) as UserMeta;`。如果接口意外返回 `{"age": "25", "isAdmin": "false"}`，浏览器运行时会发生什么？',
      options: [
        {
          id: 'opt-runtime-error',
          label: '浏览器执行 res.json() 时会立即抛出 TypeScript 类型不匹配异常',
          feedback:
            '并没有！TypeScript 类型信息在打包成 JS 的那一刻就全部被删光了，浏览器里压根不存在 UserMeta 这张校验表。',
        },
        {
          id: 'opt-silent-bug',
          label:
            'as UserMeta 被擦除后彻底隐形，字符串 "25" 与非空字符串 "false" 静默混入逻辑（if (meta.isAdmin) 竟判断为 true！）',
          feedback:
            '完全正确！静态类型只检查你源码里的“内部逻辑自洽”，却管不到跨网络飞过来的真实字节；"false" 作为非空字符串在 JS 里还是真值！',
        },
        {
          id: 'opt-auto-coerce',
          label: 'TypeScript 编译器会自动在产物里注入类型转换代码把 "25" 转成 25',
          feedback: 'TS 的设计原则是“零运行时语义改写”，绝不会擅自注入运行期强转或校验代码。',
        },
      ],
      answer: 'opt-silent-bug',
    },
    {
      id: 'explain-runtime-contract',
      kind: 'explain',
      title: '机制拆解：编译期图纸 vs 门口安检门（Schema 校验）',
      blocks: [
        {
          type: 'text',
          text: '可以把 **TypeScript 静态类型** 想象成写字楼的**施工图纸**：盖楼前它能帮你抓出“楼梯没对齐”的笔误，但大楼一旦建成营业（编译成 JS 上线），图纸早被收进档案室了。外来访客（`fetch()` 响应、`POST` 请求体、`localStorage` 旧缓存）从大门进来时，必须有一名站在**信任边界入口的安检员**逐字段核对类型、范围和枚举——这就是 **运行时 Schema 校验（如 TS 的 Zod、Python 的 Pydantic）**。',
        },
        {
          type: 'flow',
          caption: '跨边界数据流动的正确打开方式：Parse, don’t validate',
          nodes: [
            '收到不可信 unknown JSON（网络/请求体/缓存）',
            '入口 Schema.safeParse(raw) 严格校验结构与上下界',
            '不合法 -> 立刻拒绝（返回 400 或安全降级 UI）',
            '合法 -> 输出干净定型对象（并自动推导出 TS 类型供内部复用）',
          ],
        },
        {
          type: 'code',
          lang: 'ts',
          caption:
            '别写掩耳盗铃的 `as OrderResp`：用 Schema 既做运行时守门，又推导编译期静态类型（单一事实来源）',
          code: `// 危险反例：编译完就消失，脏 JSON 直接炸穿组件
const unsafe = (await res.json()) as { totalCents: number };

// 工程正解（以 Zod 思路为例）：一份契约同时服务运行时与编译期
const OrderSchema = z.object({
  userId: z.string().trim().min(1),
  currency: z.enum(['CNY', 'USD', 'EUR']),
  totalCents: z.number().int().positive(),
}).strict();

type Order = z.infer<typeof OrderSchema>; // 自动推导出静态类型`,
        },
        {
          type: 'compare',
          left: {
            title: 'TypeScript 静态类型',
            items: [
              '零运行时性能损耗，适合内部函数协同',
              '重构字段名时编辑器全仓即时标红',
              '跨过网络、JSON.parse、F12 篡改即彻底失效',
            ],
          },
          right: {
            title: '运行时 Schema（Zod / Pydantic）',
            items: [
              '专守网络出入口、用户输入与本地持久化边界',
              '精确拦截缺字段、类型伪装、负数与额外脏字段',
              '有 CPU 解析开销，只需在信任边界入口做一次',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：1）**只做前端校验 = 零防御**——任何用户都能打开终端用 `curl` 绕过浏览器直接向后端接口发负数价格或 `"role": "admin"`，服务端必须独立执行同等严苛的 Schema 校验；2）**不要在每帧渲染或万级内部循环里重复跑 Schema 解析**——坚持“边界解析一次，内部信任使用”；3）Schema 默认若不关闭额外字段（如不用 `.strict()` 或显式裁剪），可能悄然放行 `isAdmin` 等意外属性导致批量赋值漏洞。',
        },
      ],
    },
    {
      id: 'diff-unsafe-contract',
      kind: 'diff',
      title: '30 秒 PR Diff 排雷：找出形同虚设的“假校验”',
      prompt:
        '团队刚给创建订单的 BFF 接口加上了“TypeScript 契约校验”，但测试同学依然能靠一条特制 JSON 传进浮点数数量 `qty: 1.5` 和额外字段 `discountRate: 0.01` 击穿后续账单计算。找出存在漏洞的 Diff 片段：',
      prTitle: 'feat(api): add typescript contract check for checkout payload',
      hunks: [
        {
          id: 'hunk-parse-json',
          file: 'src/routes/checkout.ts',
          header: '@@ -8,6 +8,10 @@ export async function handleCheckout(req: Request) {',
          lines: [
            { op: 'ctx', text: '  let raw: unknown;' },
            { op: 'add', text: '  try { raw = await req.json(); }' },
            { op: 'add', text: '  catch { return jsonResponse(400, { error: "invalid json" }); }' },
          ],
          feedback: '此处正确用 unknown 承接 JSON 并捕获了语法损坏的报文，安全可靠。',
        },
        {
          id: 'hunk-unsafe-cast',
          file: 'src/routes/checkout.ts',
          header: '@@ -15,7 +19,10 @@ export async function handleCheckout(req: Request) {',
          lines: [
            { op: 'ctx', text: '  // 校验订单请求结构' },
            { op: 'add', text: '  const payload = raw as CheckoutPayload;' },
            {
              op: 'add',
              text: '  if (!payload?.userId || !Array.isArray(payload.items)) return jsonResponse(400, { error: "bad payload" });',
            },
            {
              op: 'add',
              text: '  return await createOrder(payload);',
            },
          ],
          feedback:
            '抓到真凶了！`raw as CheckoutPayload` 只是在哄编译器闭嘴，运行期没有任何作用；后面的 `if` 又完全漏掉了对每个 item 的 `qty` 是否为正整数、`unitCents` 合法性以及未知多余字段的逐项检查，直接把脏对象透传给了 createOrder！',
        },
        {
          id: 'hunk-response-shape',
          file: 'src/routes/checkout.ts',
          header: '@@ -26,4 +33,6 @@ export async function handleCheckout(req: Request) {',
          lines: [
            { op: 'ctx', text: '  // 仅返回白名单安全字段给前端' },
            {
              op: 'add',
              text: '  return jsonResponse(201, { orderId: created.id, totalCents: created.totalCents });',
            },
          ],
          feedback: '响应输出显式挑选白名单字段返回，避免泄露内部字段，做法合理。',
        },
      ],
      buggyHunk: 'hunk-unsafe-cast',
    },
    {
      id: 'code-schema-validator',
      kind: 'code',
      title: '动手编写：严格运行时订单契约解析器（Python / JS 双轨）',
      prompt:
        '请实现 `parse_order_payload(raw)`（Python）/ `parseOrderPayload(raw)`（JS），对未知 JSON 做严格契约解析，返回 `{ ok: True, data: ... }` 或 `{ ok: False, errors: [...] }`（JS 为布尔 `true`/`false`）。要求：1）`raw` 必须是普通对象/字典（非数组、非 null），且绝不允许出现 `userId`、`currency`、`items` 之外的未知键；2）`userId` 必须为非空字符串（返回去除首尾空白后的字符串）；3）`currency` 仅允许 `"CNY"`、`"USD"`、`"EUR"`；4）`items` 为长度 `1..50` 的列表，每项仅允许 `sku`（非空字符串，去除首尾空白）、`qty`（严格整数 `1..99`，注意排除字符串和布尔值 `True`/`true`）、`unitCents`（严格正整数 `>= 1`，注意排除浮点、字符串与布尔值）。',
      hints: [
        'Python 里有个经典坑：`isinstance(True, int)` 居然返回 `True`！判断严格整数务必写成 `isinstance(val, int) and not isinstance(val, bool)`。',
        'JS 里不仅要 `typeof val === "number"`，还要用 `Number.isInteger(val)` 排除 `1.5`、`NaN` 和 `Infinity`；并且判断普通对象时要同时排除 `null` 和 `Array.isArray(raw)`。',
        '建议新建干净的规范化输出对象（只拷贝并 trim 校验通过的字段），同时在发现未知多余键时往 `errors` 里追加错误记录。',
      ],
      python: {
        starter: `ALLOWED_CURRENCIES = {"CNY", "USD", "EUR"}
TOP_KEYS = {"userId", "currency", "items"}
ITEM_KEYS = {"sku", "qty", "unitCents"}


def parse_order_payload(raw: object) -> dict[str, object]:
    # TODO: 替换下面“只做类型幻觉透传”的错误写法，实现严格运行时契约校验
    return {"ok": True, "data": raw}
`,
        tests: `valid = parse_order_payload({
    "userId": "  u_101 ",
    "currency": "CNY",
    "items": [{"sku": " book-ts ", "qty": 2, "unitCents": 4900}],
})
assert valid["ok"] is True, "valid payload should pass"
assert valid["data"] == {
    "userId": "u_101",
    "currency": "CNY",
    "items": [{"sku": "book-ts", "qty": 2, "unitCents": 4900}],
}

bad_cases = [
    None,
    [],
    "raw-string",
    {"userId": "   ", "currency": "CNY", "items": [{"sku": "a", "qty": 1, "unitCents": 100}]},
    {"userId": "u1", "currency": "BTC", "items": [{"sku": "a", "qty": 1, "unitCents": 100}]},
    {"userId": "u1", "currency": "USD", "items": []},
    {"userId": "u1", "currency": "USD", "items": [{"sku": "a", "qty": "2", "unitCents": 100}]},
    {"userId": "u1", "currency": "USD", "items": [{"sku": "a", "qty": True, "unitCents": 100}]},
    {"userId": "u1", "currency": "USD", "items": [{"sku": "a", "qty": 1.5, "unitCents": 100}]},
    {"userId": "u1", "currency": "USD", "items": [{"sku": "a", "qty": 1, "unitCents": -50}]},
    {
        "userId": "u1",
        "currency": "EUR",
        "items": [{"sku": "a", "qty": 1, "unitCents": 100}],
        "isAdmin": True,
    },
    {
        "userId": "u1",
        "currency": "EUR",
        "items": [{"sku": "a", "qty": 1, "unitCents": 100, "discount": 99}],
    },
]
for idx, case in enumerate(bad_cases):
    res = parse_order_payload(case)
    assert res.get("ok") is False, f"bad case #{idx} must be rejected: {case}"
    assert isinstance(res.get("errors"), list) and len(res["errors"]) >= 1
`,
        solution: `ALLOWED_CURRENCIES = {"CNY", "USD", "EUR"}
TOP_KEYS = {"userId", "currency", "items"}
ITEM_KEYS = {"sku", "qty", "unitCents"}


def _is_strict_int(val: object) -> bool:
    return isinstance(val, int) and not isinstance(val, bool)


def parse_order_payload(raw: object) -> dict[str, object]:
    if not isinstance(raw, dict):
        return {"ok": False, "errors": ["payload must be a JSON object"]}

    errors: list[str] = []
    extra_top = set(raw.keys()) - TOP_KEYS
    if extra_top:
        errors.append(f"unexpected fields: {sorted(extra_top)}")

    raw_uid = raw.get("userId")
    clean_uid = ""
    if not isinstance(raw_uid, str) or not raw_uid.strip():
        errors.append("userId must be a non-empty string")
    else:
        clean_uid = raw_uid.strip()

    currency = raw.get("currency")
    if not isinstance(currency, str) or currency not in ALLOWED_CURRENCIES:
        errors.append("currency must be CNY, USD, or EUR")

    raw_items = raw.get("items")
    clean_items: list[dict[str, object]] = []
    if not isinstance(raw_items, list) or not (1 <= len(raw_items) <= 50):
        errors.append("items must be a non-empty array of at most 50 entries")
    else:
        for idx, item in enumerate(raw_items):
            if not isinstance(item, dict):
                errors.append(f"items[{idx}] must be an object")
                continue
            extra_item = set(item.keys()) - ITEM_KEYS
            if extra_item:
                errors.append(f"items[{idx}] unexpected fields: {sorted(extra_item)}")
            sku = item.get("sku")
            if not isinstance(sku, str) or not sku.strip():
                errors.append(f"items[{idx}].sku must be a non-empty string")
                clean_sku = ""
            else:
                clean_sku = sku.strip()
            qty = item.get("qty")
            if not _is_strict_int(qty) or not (1 <= qty <= 99):
                errors.append(f"items[{idx}].qty must be integer 1..99")
            unit_cents = item.get("unitCents")
            if not _is_strict_int(unit_cents) or unit_cents < 1:
                errors.append(f"items[{idx}].unitCents must be positive integer")
            if not errors:
                clean_items.append({"sku": clean_sku, "qty": qty, "unitCents": unit_cents})

    if errors:
        return {"ok": False, "errors": errors}
    return {
        "ok": True,
        "data": {"userId": clean_uid, "currency": currency, "items": clean_items},
    }
`,
      },
      js: {
        starter: `const ALLOWED_CURRENCIES = new Set(['CNY', 'USD', 'EUR']);

function parseOrderPayload(raw) {
  // TODO: 替换下面直接透传的错误写法，实现严格运行时契约校验
  return { ok: true, data: raw };
}
`,
        tests: `const valid = parseOrderPayload({
  userId: '  u_101 ',
  currency: 'CNY',
  items: [{ sku: ' book-ts ', qty: 2, unitCents: 4900 }],
});
if (valid.ok !== true) throw new Error('valid payload should pass');
if (
  valid.data.userId !== 'u_101' ||
  valid.data.currency !== 'CNY' ||
  valid.data.items.length !== 1 ||
  valid.data.items[0].sku !== 'book-ts' ||
  valid.data.items[0].qty !== 2 ||
  valid.data.items[0].unitCents !== 4900
) {
  throw new Error('normalized data mismatch');
}

const badCases = [
  null,
  [],
  'raw-string',
  { userId: '   ', currency: 'CNY', items: [{ sku: 'a', qty: 1, unitCents: 100 }] },
  { userId: 'u1', currency: 'BTC', items: [{ sku: 'a', qty: 1, unitCents: 100 }] },
  { userId: 'u1', currency: 'USD', items: [] },
  { userId: 'u1', currency: 'USD', items: [{ sku: 'a', qty: '2', unitCents: 100 }] },
  { userId: 'u1', currency: 'USD', items: [{ sku: 'a', qty: true, unitCents: 100 }] },
  { userId: 'u1', currency: 'USD', items: [{ sku: 'a', qty: 1.5, unitCents: 100 }] },
  { userId: 'u1', currency: 'USD', items: [{ sku: 'a', qty: 1, unitCents: -50 }] },
  {
    userId: 'u1',
    currency: 'EUR',
    items: [{ sku: 'a', qty: 1, unitCents: 100 }],
    isAdmin: true,
  },
  {
    userId: 'u1',
    currency: 'EUR',
    items: [{ sku: 'a', qty: 1, unitCents: 100, discount: 99 }],
  },
];

for (let i = 0; i < badCases.length; i += 1) {
  const res = parseOrderPayload(badCases[i]);
  if (res.ok !== false || !Array.isArray(res.errors) || res.errors.length < 1) {
    throw new Error('bad case #' + i + ' must fail with errors');
  }
}
`,
        solution: `const ALLOWED_CURRENCIES = new Set(['CNY', 'USD', 'EUR']);
const TOP_KEYS = new Set(['userId', 'currency', 'items']);
const ITEM_KEYS = new Set(['sku', 'qty', 'unitCents']);

function isPlainObject(val) {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

function parseOrderPayload(raw) {
  if (!isPlainObject(raw)) {
    return { ok: false, errors: ['payload must be a JSON object'] };
  }

  const errors = [];
  for (const key of Object.keys(raw)) {
    if (!TOP_KEYS.has(key)) {
      errors.push('unexpected field: ' + key);
    }
  }

  const cleanUid = typeof raw.userId === 'string' ? raw.userId.trim() : '';
  if (!cleanUid) {
    errors.push('userId must be a non-empty string');
  }

  if (typeof raw.currency !== 'string' || !ALLOWED_CURRENCIES.has(raw.currency)) {
    errors.push('currency must be CNY, USD, or EUR');
  }

  const cleanItems = [];
  if (!Array.isArray(raw.items) || raw.items.length < 1 || raw.items.length > 50) {
    errors.push('items must be a non-empty array of at most 50 entries');
  } else {
    for (let i = 0; i < raw.items.length; i += 1) {
      const item = raw.items[i];
      if (!isPlainObject(item)) {
        errors.push('items[' + i + '] must be an object');
        continue;
      }
      for (const k of Object.keys(item)) {
        if (!ITEM_KEYS.has(k)) {
          errors.push('items[' + i + '] unexpected field: ' + k);
        }
      }
      const cleanSku = typeof item.sku === 'string' ? item.sku.trim() : '';
      if (!cleanSku) {
        errors.push('items[' + i + '].sku must be a non-empty string');
      }
      if (typeof item.qty !== 'number' || !Number.isInteger(item.qty) || item.qty < 1 || item.qty > 99) {
        errors.push('items[' + i + '].qty must be integer 1..99');
      }
      if (typeof item.unitCents !== 'number' || !Number.isInteger(item.unitCents) || item.unitCents < 1) {
        errors.push('items[' + i + '].unitCents must be positive integer');
      }
      if (errors.length === 0) {
        cleanItems.push({
          sku: cleanSku,
          qty: item.qty,
          unitCents: item.unitCents,
        });
      }
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    data: {
      userId: cleanUid,
      currency: raw.currency,
      items: cleanItems,
    },
  };
}
`,
      },
    },
    {
      id: 'audit-contract-strategy',
      kind: 'audit',
      title: '架构判断 Audit：审查前后端契约与校验方案',
      prompt: '对照以下全栈工程约束，逐条裁决这份团队提案（保留 / 精简 / 驳回）：',
      proposalTitle: '全栈电商下单系统 V2 校验设计提案',
      constraints: [
        '前端使用 React + TypeScript，后端使用 Python FastAPI',
        '防止恶意脚本直连 API 篡改金额与多余特权字段',
        '避免在高频 UI 渲染路径造成不必要 CPU 浪费',
      ],
      items: [
        {
          id: 'item-keep-boundary-parse',
          title:
            '双端信任边界解析：前端收 fetch 回包跑 Zod safeParse，后端接 POST 跑严格 Pydantic 校验',
          proposal:
            '双方各自守好外部入口并禁止未知多余字段，内部业务函数直接吃解析完的强类型对象。',
          verdict: 'keep',
          feedback:
            '标准全栈防线！两端互不轻信：后端防外部攻击者绕过浏览器，前端防后端契约漂移或错误页返回非 JSON 引发白屏。',
        },
        {
          id: 'item-reject-frontend-only',
          title:
            '减负提议：前端已经用了 TypeScript 且加了表单校验，后端直接 request.json() 拿来入库',
          proposal: '反正接口文档定死了字段，省掉后端 Pydantic 模型可以少写一倍代码。',
          verdict: 'reject',
          feedback:
            '立即驳回！任何用户按 F12 或用 curl 都能跳过前端 TS 与表单，直接发送负金额或额外权限字段打穿数据库。',
        },
        {
          id: 'item-simplify-loop-parse',
          title: '极致防御：在表格虚拟滚动每一帧渲染单行 Cell 时都重新调用 OrderSchema.parse(row)',
          proposal: '每帧都校验一遍才算绝对安全。',
          verdict: 'simplify',
          feedback:
            '过度校验浪费 CPU，应精简！数据跨进前端那一刻已经过一次 Schema 解析并拿到定型数组，内部 60fps 渲染热路径无需反复拆包校验。',
          recommendedFix:
            '只在 fetch 响应边界做一次 safeParse，后续列表渲染直接读取已校验的强类型数组。',
        },
      ],
    },
    {
      id: 'recall-ts-contract',
      kind: 'recall',
      title: '遮蔽回忆：不用看讲解说清三道防线',
      prompt: '开启顶部遮蔽开关，确认你能口头答出以下三个问题：',
      checklist: [
        '为什么 `res.json() as MyType` 无法在生产环境阻止非法字段或类型错误？',
        '什么是“Parse, don’t validate”？为什么要把校验放在信任边界而不是高频内循环？',
        '为什么前端用 Zod 校验过提交表单，后端依然必须用 Schema 校验一次且限制未知额外字段？',
      ],
    },
    {
      id: 'transfer-localstorage-contract',
      kind: 'transfer',
      title: '跨情境迁移：localStorage 旧版本数据引发的白屏崩溃',
      scenario:
        '你的 Web 应用一直用 `JSON.parse(localStorage.getItem("prefs")) as WorkspacePrefs` 读取本地设置。半年后你升级了应用，把 `prefs.shortcuts` 从布尔值改成了对象 `{ enabled: boolean; keys: string[] }`。老用户刷新页面后，直接读 `prefs.shortcuts.enabled` 导致整个应用白屏。',
      prompt: '为什么 TypeScript 编译时完全没报警，上线后却大批老用户白屏？最稳的解法是什么？',
      options: [
        {
          id: 'opt-schema-fallback',
          label:
            'localStorage 里存的是半年前的运行时旧数据，TS 管不到外部存储；读取时必须过 Runtime Schema 解析，校验不通过时迁移或安全回退默认值',
          feedback:
            '切中要害！浏览器本地存储（localStorage / IndexedDB / URL query）和后端接口一样属于不可信外部边界，必须做运行时 Schema 校验与版本兜底。',
        },
        {
          id: 'opt-stricter-tsconfig',
          label: '只要在 tsconfig.json 开启 strictNullChecks 就能自动拦住旧版 localStorage 数据',
          feedback:
            'strictNullChecks 依然只在编译期有效，挡不住用户浏览器硬盘里去年存下的真实旧 JSON 字符串。',
        },
      ],
      answer: 'opt-schema-fallback',
    },
  ],
  review: {
    prompt: '离开本课前锁定类型与运行时边界的两条铁律：',
    checklist: [
      '编译期 TS 类型防内部笔误，运行时 Schema（Zod/Pydantic）守外部边界',
      '防未知多余字段（strict 模式）与双端独立校验缺一不可',
    ],
    questions: [
      {
        id: 'q-ts-erasure',
        prompt: '下面哪句话准确描述了 TypeScript 类型在浏览器中的角色？',
        options: [
          {
            id: 'a-erased',
            label: '构建为 JS 后静态类型注解全部擦除，无法在运行时验证接口返回 JSON 结构',
            feedback: '精准！所有运行时数据边界都必须依赖真实执行代码（Schema 库或手动守卫函数）。',
          },
          {
            id: 'a-runtime',
            label: 'interface 会在浏览器内存自动生成校验器并拦截字段类型错误',
            feedback: 'TS 的 interface/type 不生成任何 JS 运行时代码。',
          },
        ],
        answer: 'a-erased',
      },
      {
        id: 'q-js-int-guard',
        prompt: '在 JS 中手写边界数字校验时，为什么不能只写 `typeof qty === "number"`？',
        options: [
          {
            id: 'a-nan-float',
            label:
              '因为 NaN、Infinity 以及小数 1.5 的 typeof 全都是 "number"，必须用 Number.isInteger 并限制上下界',
            feedback:
              '完全正确！`typeof NaN === "number"` 是 JS 著名陷阱，Schema 边界必须封堵非整数与特殊浮点值。',
          },
          {
            id: 'a-string-num',
            label: '因为数字字符串 "123" 的 typeof 也是 "number"',
            feedback:
              '字符串 "123" 的 typeof 是 "string"，真正会绕过 typeof === "number" 的是 NaN、Infinity 和小数。',
          },
        ],
        answer: 'a-nan-float',
      },
    ],
  },
  evidence: {
    task: '跑通 Python 3 与 JS 双轨订单契约解析器测试，并完成 PR Diff 排雷与架构 Audit 审校。',
    checklist: [
      '正确拒绝字符串数字、布尔混入、浮点数、负金额及多余未知字段',
      '能脱口讲出为何前端校验不能代替后端 Schema 防线',
    ],
  },
  sources: ['mdn-http', 'owasp-api-top-10', 'python-docs'],
  updatedAt: '2026-12-17',
};

export default lesson;
