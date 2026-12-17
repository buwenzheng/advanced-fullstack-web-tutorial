import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'acid-isolation-locks',
  scenario:
    '库存剩 1 件，两个下单请求同时读到 stock=1，各自减一后写回 0。两笔订单都显示成功，仓库却超卖。开发只加了“先读再写”的应用代码，没有把判断和扣减放进同一条原子更新，也没有理解隔离级别下能看见什么。',
  objectives: [
    {
      text: '用 ACID 与隔离级别解释脏读、不可重复读和丢失更新，并选择原子更新或锁',
      evidence: '在事务模拟器里复现丢失更新，并写出带条件的原子扣减',
    },
  ],
  activities: [
    {
      id: 'predict-lost-update',
      kind: 'predict',
      title: '先猜一猜：两个请求都读到库存 1，会发生什么？',
      prompt: '两个事务都执行“读 stock，若 >0 则写回 stock-1”。没有额外保护时，典型结果是？',
      options: [
        {
          id: 'opt-lost',
          label: '两次都以为扣减成功，最终库存只减了一次，形成超卖',
          feedback: '对。这是丢失更新。',
        },
        {
          id: 'opt-serial-auto',
          label: '数据库会自动让第二个请求看到第一个已经扣完',
          feedback: '默认隔离级别并不保证这种读改写自动串行。',
        },
      ],
      answer: 'opt-lost',
    },
    {
      id: 'explain-acid',
      kind: 'explain',
      title: '机制拆解：原子性、隔离与锁',
      blocks: [
        {
          type: 'text',
          text: 'ACID 里，原子性保证一组写要么全成要么全回滚；隔离性决定并发事务能看见彼此什么。常见异常包括脏读、不可重复读、幻读。丢失更新则是两个读改写互相覆盖。工程上优先用单条原子 SQL：`UPDATE inventory SET stock = stock - 1 WHERE id = ? AND stock > 0`，再检查影响行数。需要跨多行不变量时，再用事务和合适的锁/隔离级别。',
        },
        {
          type: 'compare',
          left: {
            title: '原子条件更新',
            items: ['把判断和扣减合成一步', '影响行数为 0 表示库存不足', '适合单行库存、余额'],
          },
          right: {
            title: '显式事务与锁',
            items: [
              '跨表转账、订单+库存一起成功',
              '悲观锁防止别人同时改',
              '乐观锁用版本号检测冲突后重试',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：不要在应用内存里读改写共享库存。长事务不要包住外部 HTTP 调用，否则锁会被拖住，连接池被耗尽。隔离级别越高，并发能力通常越低，要按业务异常来选，而不是一律最高。',
        },
      ],
    },
    {
      id: 'sim-lost-update',
      kind: 'simulator',
      title: '推演：并发扣减与丢失更新',
      simulator: 'tx-concurrency',
      presetId: 'tx-atomic-update',
      failureMode: 'tx-lost-update',
      prompt: '先看原子条件更新如何只让一个请求成功；再注入丢失更新，观察两个请求都读到同一库存。',
      explorationGoal: '确认超卖来自读改写被拆开，而不是“数据库随机出错”。',
    },
    {
      id: 'code-atomic-deduct',
      kind: 'code',
      title: '动手：带条件的库存扣减',
      prompt:
        '实现内存版 `deduct(stock, qty)` / `deduct(stock, qty)`：若 `qty <= 0` 或 `stock < qty`，返回原 stock 且表示失败；成功则返回新库存。再实现 `apply_all(start, ops)` / `applyAll(start, ops)`，按顺序执行多次扣减，返回最终库存。失败的操作不改变库存。',
      hints: ['先校验 qty 与剩余库存。', '失败时不要部分扣减。'],
      python: {
        starter: `def deduct(stock: int, qty: int) -> tuple[int, bool]:
    return stock, True


def apply_all(start: int, ops: list[int]) -> int:
    return start
`,
        tests: `assert deduct(5, 2) == (3, True)
assert deduct(1, 2) == (1, False)
assert deduct(3, 0) == (3, False)
assert apply_all(5, [2, 2, 2]) == 1
assert apply_all(1, [1, 1]) == 0
`,
        solution: `def deduct(stock: int, qty: int) -> tuple[int, bool]:
    if qty <= 0 or stock < qty:
        return stock, False
    return stock - qty, True


def apply_all(start: int, ops: list[int]) -> int:
    stock = start
    for qty in ops:
        stock, _ok = deduct(stock, qty)
    return stock
`,
      },
      js: {
        starter: `function deduct(stock, qty) {
  return [stock, true];
}

function applyAll(start, ops) {
  return start;
}
`,
        tests: `if (JSON.stringify(deduct(5, 2)) !== JSON.stringify([3, true])) throw new Error('ok deduct');
if (JSON.stringify(deduct(1, 2)) !== JSON.stringify([1, false])) throw new Error('reject');
if (JSON.stringify(deduct(3, 0)) !== JSON.stringify([3, false])) throw new Error('zero qty');
if (applyAll(5, [2, 2, 2]) !== 1) throw new Error('apply');
if (applyAll(1, [1, 1]) !== 0) throw new Error('second fail');
`,
        solution: `function deduct(stock, qty) {
  if (qty <= 0 || stock < qty) return [stock, false];
  return [stock - qty, true];
}

function applyAll(start, ops) {
  let stock = start;
  for (const qty of ops) {
    stock = deduct(stock, qty)[0];
  }
  return stock;
}
`,
      },
    },
    {
      id: 'recall-acid',
      kind: 'recall',
      title: '遮蔽回忆：超卖到底缺了哪一步？',
      prompt: '合上讲解后回答：',
      checklist: ['丢失更新如何发生', '原子条件更新如何用影响行数判断成败'],
    },
    {
      id: 'transfer-wallet',
      kind: 'transfer',
      title: '迁移：钱包扣款',
      scenario: '两个提现请求同时读到余额 100，各提 80。',
      prompt: '首选保护是？',
      options: [
        {
          id: 'opt-atomic-balance',
          label:
            '用 `UPDATE ... SET balance = balance - 80 WHERE id = ? AND balance >= 80` 并检查影响行数',
          feedback: '对。判断和扣减必须原子完成。',
        },
        {
          id: 'opt-check-then-write',
          label: '先 SELECT 余额，应用里判断后再 UPDATE',
          feedback: '这正是丢失更新的写法。',
        },
      ],
      answer: 'opt-atomic-balance',
    },
  ],
  review: {
    prompt: '复习事务与锁：',
    checklist: ['原子条件更新', '长事务不要包外部调用'],
    questions: [
      {
        id: 'q-isolation',
        prompt: '为什么不能靠“把隔离级别调到最高”解决所有并发问题？',
        options: [
          {
            id: 'a-cost',
            label: '更高隔离通常降低并发，还可能增加锁等待；应先选对原子操作',
            feedback: '正确。',
          },
          {
            id: 'a-always-best',
            label: '最高隔离没有任何代价，应该永远开启',
            feedback: '代价是吞吐和延迟。',
          },
        ],
        answer: 'a-cost',
      },
    ],
  },
  evidence: {
    task: '复现丢失更新，并跑通条件扣减测试。',
    checklist: ['库存不足时不扣成负数', '模拟器里能指出超卖原因'],
  },
  sources: ['sqlite-docs', 'system-design-primer'],
  updatedAt: '2026-12-17',
};

export default lesson;
