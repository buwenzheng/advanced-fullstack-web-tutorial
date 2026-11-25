import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'ai-diff-review',
  scenario:
    'AI 帮你写完了一个“用户购物车结算接口”，还附带 3 个全部绿灯的单元测试！你刚想直接合并，上线前随手看了一眼代码变更（Diff）：它居然在文件顶部写了个 `let currentOrderTotal = 0;` 全局变量——单人测试全绿，两人同时结账当场串账！',
  objectives: [
    {
      text: '打破“测试全绿就等于没问题”的错觉，看懂 AI 最常埋的 3 种隐蔽雷：模块级共享状态串户、`catch` 静默吞错、Mock 掉真正逻辑',
      evidence: '在 PR Diff 中 30 秒抓出模块级共享状态导致并发串户的 Bug',
    },
    {
      text: '养成用“双租户并发视角”和“失败注入视角”审 AI 代码的习惯，补上能抓出真 Bug 的测试',
      evidence: '把模块共享状态改造成每次请求独立的局部变量并通过并发测试',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        'AI 写的函数顶部声明了模块变量 `let tempItems = [];`，然后请求 A 往里 push 了“手机”，请求 B 紧接着也调这个函数往里 push 了“耳机”，然后各自返回 `tempItems`。为什么本地单元测试却显示全绿？',
      options: [
        {
          id: 'single-test-blind',
          label:
            '因为 AI 写的测试通常只按顺序测 1 个用户（用完刚好清掉或只跑一次），从没测过两个不同请求交叉执行！',
          feedback:
            '答中要害！AI 极擅长写“单个好用户按顺序跑通”的测试，但线上永远是 A 和 B 并发交错进来。',
        },
        {
          id: 'js-auto-isolates',
          label: 'Node.js 会自动给每个 HTTP 请求复制一份独立的模块全局变量，不会串户',
          feedback: '大错特错！模块顶层变量在同一个 Node 进程里是被所有在线用户共用的！',
        },
      ],
      answer: 'single-test-blind',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '公用黑板 vs 个人小本本比喻：30 秒看穿 AI Diff 的三颗雷',
      blocks: [
        {
          type: 'text',
          text: '把模块顶部 `let cache = ...` 想象成墙上的一块公用大黑板，谁都可以擦了写、写了擦。服务员如果把客人的菜单写在公用黑板上，两个客人同时点单，菜名全混在一起！',
        },
        {
          type: 'flow',
          caption: '收到 AI 生成的 PR Diff 后，按这 4 眼快扫',
          nodes: [
            '1. 看文件顶层：有没有可变的 let / 数组 / Map 混存当前请求？',
            '2. 看 catch 块：是不是偷偷 return [] 或吞掉了异常？',
            '3. 看权限点：是不是还保留 userId 归属校验？',
            '4. 看新加的测试：有没有把真实数据库全 Mock 掉自己哄自己？',
          ],
        },
        {
          type: 'compare',
          left: {
            title: 'AI 常见“伪绿灯”暗雷',
            items: [
              '请求状态写进模块顶层变量，并发必串户',
              '`try { ... } catch { return null; }` 静默掩盖数据库报错',
              '测试把核心校验函数 `vi.fn()` 掉了只测假数据',
            ],
          },
          right: {
            title: '人工审查把关标准',
            items: [
              '所有单次请求数据全部留在函数内部局部作用域',
              '非预期异常必须记录 requestId 并抛出/明确返回 500',
              '必须包含 1 个跨用户隔离或双请求交叉用例',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'warning',
          text: '越是长相整洁、注释满篇的 AI 代码越容易麻痹人！记住只看 Diff 新增和删减的行，用“两个不同用户同时调用它”在脑子里过一遍。',
        },
      ],
    },
    {
      id: 'diff',
      kind: 'diff',
      title: 'PR Diff 实战：抓出那段会串户的隐蔽状态代码',
      prompt:
        '下面是 AI 提交的一个优惠券计算模块重构 Diff，测试已经全绿。找出隐藏并发串户 Bug 的那个 Hunk：',
      prTitle: 'refactor(checkout): extract discount calculator helper',
      hunks: [
        {
          id: 'hunk-shared-module-state',
          file: 'api/checkout.ts',
          header: '@@ -1,6 +1,8 @@',
          lines: [
            { op: 'add', text: 'let lastAppliedCoupon = 0;' },
            {
              op: 'ctx',
              text: 'export async function calcFinalPrice(userId: string, price: number) {',
            },
            { op: 'add', text: '  lastAppliedCoupon = await fetchUserCoupon(userId);' },
            { op: 'add', text: '  await auditLog(userId);' },
            { op: 'add', text: '  return Math.max(0, price - lastAppliedCoupon);' },
            { op: 'ctx', text: '}' },
          ],
          feedback:
            '一眼抓到！`lastAppliedCoupon` 放到了模块顶层，在 `await auditLog()` 让出控制权期间，另一个请求就会把它覆盖成别人的优惠券额度！',
        },
        {
          id: 'hunk-local-test',
          file: 'api/checkout.test.ts',
          header: '@@ -10,4 +10,5 @@',
          lines: [
            { op: 'ctx', text: 'it("computes final price for vip user", async () => {' },
            { op: 'add', text: '  const res = await calcFinalPrice("vip-1", 100);' },
            { op: 'add', text: '  expect(res).toBe(80);' },
            { op: 'ctx', text: '});' },
          ],
          feedback:
            '这只是一条正常的单用户测试用例，之所以测不出来问题，正是因为它只测了一个人按顺序调用。',
        },
      ],
      buggyHunk: 'hunk-shared-module-state',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '动手排雷：消除模块级共享变量造成的异步并发串户',
      prompt:
        '修复下面这段会串户的代码：`starter` 里用模块顶层变量 `let sharedDiscount = 0;` 保存当前用户的折扣，导致两个异步 `Promise.all` 并发请求互相覆盖。请去掉顶层共享变量，改用请求内部的局部 `const discount`，让用户 A（折扣 20，原价 100）和用户 B（折扣 0，原价 100）并发结算时各自拿到正确的 `80` 和 `100`！',
      starter:
        'let sharedDiscount = 0;\n\nasync function calcCheckout(userPrice, fetchDiscount) {\n  sharedDiscount = await fetchDiscount();\n  await Promise.resolve();\n  return Math.max(0, userPrice - sharedDiscount);\n}',
      tests:
        "__run('两个用户并发结算互不串账', async () => {\n  const alice = calcCheckout(100, async () => 20);\n  const bob = calcCheckout(100, async () => 0);\n  const [aliceTotal, bobTotal] = await Promise.all([alice, bob]);\n  assert.equal(aliceTotal, 80);\n  assert.equal(bobTotal, 100);\n});",
      hints: [
        '直接删掉最上面的 `let sharedDiscount = 0;`。',
        '在 `calcCheckout` 函数体内部用 `const discount = await fetchDiscount();` 保存这次调用自己的结果。',
        '最后返回 `Math.max(0, userPrice - discount);`。',
      ],
      solution:
        'async function calcCheckout(userPrice, fetchDiscount) {\n  const discount = await fetchDiscount();\n  await Promise.resolve();\n  return Math.max(0, userPrice - discount);\n}',
      python: {
        starter:
          'import asyncio\n\n_shared_discount = 0\n\nasync def calc_checkout(user_price, fetch_discount):\n    global _shared_discount\n    _shared_discount = await fetch_discount()\n    await asyncio.sleep(0)\n    return max(0, user_price - _shared_discount)',
        tests:
          "import asyncio\n\nasync def _t():\n    async def disc_alice(): return 20\n    async def disc_bob(): return 0\n    a, b = await asyncio.gather(calc_checkout(100, disc_alice), calc_checkout(100, disc_bob))\n    assert_eq(a, 80)\n    assert_eq(b, 100)\n\n__run('两个用户并发结算互不串账', _t)",
        solution:
          'import asyncio\n\nasync def calc_checkout(user_price, fetch_discount):\n    discount = await fetch_discount()\n    await asyncio.sleep(0)\n    return max(0, user_price - discount)',
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看前文说出：拿到 AI 写的后端 PR（即使单元测试全绿），最应该先盯紧哪 3 处地方审查？',
      checklist: [
        '模块顶层有没有被多个并发请求共用的可变 `let` 状态导致串户',
        '有没有用空 `catch` 块静默吞错、返回假正常值掩盖线上事故',
        '测试用例有没有过度 Mock 或只测了单用户 Happy Path，缺失跨用户/并发/异常断言',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        'AI 写了一个日志脱敏中间件，里面加了一句 `try { sanitize(req.body); } catch { /* ignore */ }` 保证中间件绝不报错中断流程。',
      prompt: '这行 `catch { /* ignore */ }` 有什么潜在危害？',
      options: [
        {
          id: 'silent-failure',
          label:
            '一旦 `sanitize` 因为意外格式抛错，它会静默放行未脱敏的敏感请求体还毫无报错记录，属于危险的“静默失败”',
          feedback:
            '非常敏锐！吞掉异常不仅藏住 Bug，在安全/资金链路里还会让防御形同虚设，至少要记录明确错误或拒绝通过。',
        },
        {
          id: 'makes-app-faster',
          label: '吞掉报错能让网站更稳定，是最推荐的优雅降级做法',
          feedback:
            '把异常静默丢进黑洞是排障和安全的头号大敌，优雅降级也必须记录可观测错误或明确返回受控响应。',
        },
      ],
      answer: 'silent-failure',
    },
  ],
  review: {
    prompt: '总结审查 AI 代码与 AI 生成测试的关键检查项。',
    checklist: [
      '杜绝请求状态放入模块全局作用域',
      '拒绝无记录无告警的空 catch',
      '补充双用户并发与权限越界断言',
    ],
    questions: [
      {
        id: 'q1',
        prompt: '为什么单用户顺序测试测不出 `let sharedUser = ...` 这种异步覆盖 Bug？',
        options: [
          {
            id: 'needs-parallel',
            label:
              '因为单个请求从头到尾跑完没人跟他抢全局变量，只有用 `Promise.all` 让两个异步调用穿插执行才会撞车',
            feedback:
              '抓得太准了！用 `Promise.all([reqA, reqB])` 测并发交错是揭露共享状态串户的照妖镜。',
          },
          {
            id: 'needs-more-logs',
            label: '因为没有在代码里多打印几个 `console.log`',
            feedback:
              '跟打印日志无关，问题出在“单个顺序执行无法复现两个请求交错等待 `await` 时的变量覆盖”。',
          },
        ],
        answer: 'needs-parallel',
      },
    ],
  },
  evidence: {
    task: '写下你下一次用 AI 写后端接口时，合代码前必查的 3 条 Diff 自检清单。',
    checklist: ['包含并发共享变量检查', '包含异常吞错和权限丢失检查'],
  },
  sources: ['google-code-review', 'owasp-top10'],
  updatedAt: '2026-11-25',
};

export default lesson;
