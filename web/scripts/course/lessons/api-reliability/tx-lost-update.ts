import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'tx-lost-update',
  scenario:
    '小明写了一个抢购扣库存接口：`1) 先 SELECT stock 查出还剩 1 件`；`2) 判断 >= 1 后，再 UPDATE stock = stock - 1`。平时测试百发百中，结果活动一开始 50 个人同时点抢购，1 件库存竟然被卖出了 12 单，库存直接扣成了 `-11`！',
  objectives: [
    {
      text: '亲眼看到“先读到内存计算、再写回数据库（Read-Modify-Write）”在并发下为什么会丢更新和超卖',
      evidence: '在并发事务模拟器对比无锁覆盖与原子条件更新',
    },
    {
      text: '掌握原子条件 UPDATE 和数据库事务（Transaction）的适用场景',
      evidence: '写出并发安全扣库存与余额转账函数并通过并发测试',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '账户余额 100 元。两个人同时通过两个请求往外扣 30 元，代码都是先 `SELECT` 读到 100，在 JS 里算出 `100 - 30 = 70`，再执行 `UPDATE SET balance = 70`。两次都成功后，余额最终会变成多少？',
      options: [
        {
          id: '70-lost',
          label: '变成 70 元！后写的人直接用旧算式覆写了先写的人，凭空丢了 30 元扣款',
          feedback:
            '猜得太准了！这就叫“丢失更新（Lost Update）”——两个人看着同一张旧账单各自算了一遍。',
        },
        {
          id: '40-ok',
          label: '变成 40 元，数据库会自动帮你把 JS 算出来的两个 70 合并成 40',
          feedback:
            '数据库收到的只是两句一模一样的 `SET balance = 70`，它完全不知道你在 Node/JS 里是怎么减的！',
        },
      ],
      answer: '70-lost',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '抢座位比喻：别先把数字抄出来算，让数据库当场原子加减',
      blocks: [
        {
          type: 'text',
          text: '只要把“读出来”和“写回去”拆成两步中间留了空隙，高并发下就会有人插队读到同一个旧数字。修法非常简单：',
        },
        {
          type: 'compare',
          left: {
            title: '单表加减：用原子条件 UPDATE',
            items: [
              'UPDATE products SET stock = stock - 1 WHERE id = $1 AND stock >= 1',
              '数据库会在行锁保护下“一口气完成检查与扣减”',
              '如果影响行数为 0（affectedRows === 0），说明抢光了，直接回“库存不足”',
            ],
          },
          right: {
            title: '多表联动：用事务（BEGIN ... COMMIT）',
            items: [
              '例如 A 账户扣 100 同时 B 账户加 100，加上写流水表',
              '放进同一个事务里：要么全成功（COMMIT），中途任一步报错就全撤销（ROLLBACK）',
              '绝不会出现“钱扣了，对方却没收到”的半吊子状态',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'tip',
          text: '记好这句：能一句 `SET col = col - 1 WHERE col >= 1` 解决的扣减，千万别先 `SELECT` 出来在 JS 里做减法再写回去！',
        },
      ],
    },
    {
      id: 'sim',
      kind: 'simulator',
      simulator: 'tx-concurrency',
      title: '交互模拟器：单步观察并发请求怎么覆盖账本',
      prompt:
        '依次切换“无保护 Read-Modify-Write”和“原子条件 UPDATE”，推进并发时间线，看账户余额和流水笔数怎么对不上。',
      explorationGoal: '先在无保护模式下观察一次丢失更新，再切换原子模式验证账实相符。',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '动手修复：并发抢购下不超卖的原子扣减',
      prompt:
        '下面 `purchaseNaive` 模拟了一个有异步延迟的“先读后写”超卖 Bug。请你实现 `createAtomicInventory(initialStock)`，提供 `buy(qty)` 方法，保证即使 `Promise.all` 同时发起 10 次抢购，也绝不超卖且不发生丢失更新，返回 `{ ok: true, remaining }` 或 `{ ok: false, reason: "out-of-stock" }`。',
      starter:
        'function createAtomicInventory(initialStock) {\n  let stock = initialStock;\n  return {\n    async buy(qty) {\n      // 在同一个同步检查/扣减步骤中原子完成，或用排队锁确保并发安全\n      return { ok: false, reason: "out-of-stock" };\n    },\n    getStock() { return stock; },\n  };\n}',
      tests:
        "__run('10 个并发各买 1 件仅 3 件库存，只能成功 3 次且库存归 0 不为负', async () => {\n  const inv = createAtomicInventory(3);\n  const results = await Promise.all(Array.from({ length: 10 }, () => inv.buy(1)));\n  const successes = results.filter((r) => r.ok);\n  assert.equal(successes.length, 3);\n  assert.equal(inv.getStock(), 0);\n});\n__run('购买数量非法或大于剩余库存时拒绝且不扣库存', async () => {\n  const inv = createAtomicInventory(2);\n  assert.equal((await inv.buy(3)).ok, false);\n  assert.equal((await inv.buy(0)).ok, false);\n  assert.equal(inv.getStock(), 2);\n});",
      hints: [
        '先校验 `!Number.isInteger(qty) || qty <= 0` 直接返回失败。',
        '如果检查 `stock >= qty` 和修改 `stock -= qty` 中间**没有任何 await 异步让出**，JavaScript 单线程就能原子完成检查与扣减；如果涉及真实异步数据库，就要用原子 SQL `WHERE stock >= qty`。',
      ],
      solution:
        "function createAtomicInventory(initialStock) {\n  let stock = initialStock;\n  return {\n    async buy(qty) {\n      if (!Number.isInteger(qty) || qty <= 0 || stock < qty) {\n        return { ok: false, reason: 'out-of-stock' };\n      }\n      stock -= qty;\n      return { ok: true, remaining: stock };\n    },\n    getStock() {\n      return stock;\n    },\n  };\n}",
      python: {
        starter:
          'import asyncio\n\nclass AtomicInventory:\n    def __init__(self, initial_stock):\n        self._stock = initial_stock\n\n    async def buy(self, qty):\n        # 使用条件校验并在无让出临界区内原子扣减库存\n        return {"ok": False, "reason": "out-of-stock"}\n\n    def get_stock(self):\n        return self._stock',
        tests:
          "import asyncio\n\nasync def _t1():\n    inv = AtomicInventory(3)\n    results = await asyncio.gather(*(inv.buy(1) for _ in range(10)))\n    successes = [r for r in results if r.get('ok')]\n    assert_eq(len(successes), 3)\n    assert_eq(inv.get_stock(), 0)\n\nasync def _t2():\n    inv = AtomicInventory(2)\n    assert_eq((await inv.buy(3))['ok'], False)\n    assert_eq((await inv.buy(0))['ok'], False)\n    assert_eq(inv.get_stock(), 2)\n\n__run('10 个并发各买 1 件仅 3 件库存，绝不超卖', _t1)\n__run('购买数量非法或超过库存时拒绝且不扣库存', _t2)",
        solution:
          "import asyncio\n\nclass AtomicInventory:\n    def __init__(self, initial_stock):\n        self._stock = initial_stock\n        self._lock = asyncio.Lock()\n\n    async def buy(self, qty):\n        async with self._lock:\n            if isinstance(qty, bool) or not isinstance(qty, int) or qty <= 0 or self._stock < qty:\n                return {'ok': False, 'reason': 'out-of-stock'}\n            self._stock -= qty\n            return {'ok': True, 'remaining': self._stock}\n\n    def get_stock(self):\n        return self._stock",
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看前文，解释：1）为什么“先 SELECT 算好再 UPDATE”会超卖；2）事务（Transaction）的 COMMIT 和 ROLLBACK 各自起什么作用。',
      checklist: [
        '先读后写之间存在并发窗口，多个请求读到同一个旧库存并覆盖写回，导致丢更新/超卖',
        '用原子条件 UPDATE ... SET stock = stock - 1 WHERE stock >= 1 让数据库持锁一步校验扣减',
        '事务把多条 SQL 绑成一体：全做完 COMMIT 生效，中途出错 ROLLBACK 全部退回原状',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '你的“发放新人优惠券”逻辑需要做两步：1）把用户的 `has_claimed` 设为 true；2）往优惠券表 `coupons` 插一张 50 元券。',
      prompt: '如果不把这两步放进同一个数据库事务，第 2 步突然因数据库连接闪断失败了，会发生什么？',
      options: [
        {
          id: 'half-state',
          label:
            '用户的 has_claimed 已经变成 true，但包里根本没有券，再领还提示“已领过”！必须放进同一事务一起成功或一起回滚。',
          feedback: '完全正确！只要是多张表需要同生共死的操作，一定要放进一个数据库事务里。',
        },
        {
          id: 'auto-undo',
          label: 'Node 报错后数据库会自动撤回刚才已经提交的第 1 步。',
          feedback:
            '没有开启事务的话，每条 SQL 执行完立即自动提交生效，第 2 步报错不会自动撤回第 1 步。',
        },
      ],
      answer: 'half-state',
    },
  ],
  review: {
    prompt: '总结如何防止高并发扣款/扣库存丢失更新，以及事务什么时候必须用。',
    checklist: [
      '避免应用层先读后写',
      '单行用原子条件 UPDATE',
      '多步关联操作包裹在 BEGIN...COMMIT/ROLLBACK 事务中',
    ],
    questions: [
      {
        id: 'q1',
        prompt: '在 PostgreSQL / MySQL 中，要安全扣减商品库存防止超卖，哪句 SQL 最稳妥？',
        options: [
          {
            id: 'atomic-where',
            label: 'UPDATE items SET stock = stock - 1 WHERE id = $1 AND stock >= 1',
            feedback: '正确！检查与扣减在行锁内原子完成，且可以通过影响行数判断是否抢到。',
          },
          {
            id: 'select-then-set',
            label: '先 SELECT stock，JS 算完 newStock 后再 UPDATE items SET stock = newStock',
            feedback: '并发时多个请求会读到同一个旧 stock 并互相覆写。',
          },
        ],
        answer: 'atomic-where',
      },
    ],
  },
  evidence: {
    task: '检查你项目里需要扣减数量或跨表写入的功能，写下它该用原子 UPDATE 还是事务包裹。',
    checklist: ['写明涉及哪张表和哪几步 SQL', '说明如果第 2 步失败如何保证不会产生半吊子数据'],
  },
  sources: ['postgres-isolation'],
  updatedAt: '2026-11-25',
};

export default lesson;
