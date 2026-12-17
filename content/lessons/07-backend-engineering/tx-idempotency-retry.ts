import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'tx-idempotency-retry',
  scenario:
    '秒杀按钮被连点两次，两个请求都读到库存 1，各自减一，库存变成 -1。支付超时后客户端立刻重试，服务端又创建了一笔扣款。下游抖动时，所有客户端同时重试，错误率被放大成雪崩。',
  objectives: [
    {
      text: '用原子条件更新防超卖，用幂等键吸收重复提交，并用退避抖动避免重试风暴',
      evidence: '实现库存条件扣减与 Idempotency-Key 状态机',
    },
  ],
  activities: [
    {
      id: 'predict-double-click',
      kind: 'predict',
      title: '先猜一猜：两个请求同时读到库存 1 会怎样？',
      prompt: '流程都是先 SELECT stock，再 UPDATE stock = stock - 1。两个请求交错执行。',
      options: [
        {
          id: 'opt-lost-update',
          label: '可能两次都成功，出现超卖或丢失更新',
          feedback: '对。读改写必须变成带条件的原子更新。',
        },
        {
          id: 'opt-db-serial',
          label: '数据库会自动把所有业务请求排成完全串行，所以不会超卖',
          feedback: '默认隔离级别下，先读后写仍可能交错。',
        },
      ],
      answer: 'opt-lost-update',
    },
    {
      id: 'explain-idempotency',
      kind: 'explain',
      title: '机制拆解：条件更新、幂等键与退避',
      blocks: [
        {
          type: 'text',
          text: '防超卖应写成 `UPDATE ... SET stock = stock - 1 WHERE id=? AND stock >= 1`，用影响行数判断成败。支付和创建订单要带 Idempotency-Key：第一次执行并记下结果，重复键直接返回同一结果。客户端重试必须有上限、指数退避和随机抖动，服务端对非幂等接口不能假装“再试一次也没事”。',
        },
        {
          type: 'compare',
          left: {
            title: '可安全重试',
            items: ['带同一幂等键的创建', '查询类 GET', '已完成请求的结果回放'],
          },
          right: {
            title: '不能盲目重试',
            items: ['无幂等键的扣款', '超时后未知是否成功仍立刻连打', '所有客户端同时重试'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：前端禁用按钮只能减少连点，不能代替服务端幂等。重试次数必须封顶。库存扣减和支付入账都要在服务端做并发控制。',
        },
      ],
    },
    {
      id: 'sim-atomic',
      kind: 'simulator',
      title: '推演：条件更新与丢失更新',
      simulator: 'tx-concurrency',
      presetId: 'tx-atomic-update',
      failureMode: 'tx-lost-update',
      prompt:
        '先看 WHERE stock >= qty 的原子扣减；再关闭条件，观察两个事务读到同一余额后互相覆盖。',
      explorationGoal: '把超卖理解成并发丢失更新，而不是单纯的前端连点。',
    },
    {
      id: 'code-stock-idem',
      kind: 'code',
      title: '动手：条件扣减与幂等键',
      prompt:
        '实现 `deduct(stock, qty)` / 同名 JS：若 `stock >= qty` 返回新库存，否则返回原库存。实现 `IdempotencyStore`：`run(key, fn)` 第一次调用 fn 并保存结果，之后同一 key 直接返回已存结果，不再调用 fn。',
      hints: ['扣减失败不要把库存减成负数。', '幂等存储按 key 记住第一次结果。'],
      python: {
        starter: `def deduct(stock, qty):
    return stock - qty


class IdempotencyStore:
    def __init__(self):
        self.saved = {}

    def run(self, key, fn):
        return fn()
`,
        tests: `assert deduct(1, 1) == 0
assert deduct(0, 1) == 0
store = IdempotencyStore()
calls = {"n": 0}

def charge():
    calls["n"] += 1
    return "paid-" + str(calls["n"])

assert store.run("k1", charge) == "paid-1"
assert store.run("k1", charge) == "paid-1"
assert calls["n"] == 1
assert store.run("k2", charge) == "paid-2"
`,
        solution: `def deduct(stock, qty):
    if stock >= qty:
        return stock - qty
    return stock


class IdempotencyStore:
    def __init__(self):
        self.saved = {}

    def run(self, key, fn):
        if key in self.saved:
            return self.saved[key]
        result = fn()
        self.saved[key] = result
        return result
`,
      },
      js: {
        starter: `function deduct(stock, qty) {
  return stock - qty;
}

class IdempotencyStore {
  constructor() { this.saved = {}; }
  run(key, fn) { return fn(); }
}
`,
        tests: `if (deduct(1, 1) !== 0) throw new Error('ok deduct');
if (deduct(0, 1) !== 0) throw new Error('no negative');
const store = new IdempotencyStore();
let n = 0;
const charge = () => { n += 1; return 'paid-' + n; };
if (store.run('k1', charge) !== 'paid-1') throw new Error('first');
if (store.run('k1', charge) !== 'paid-1') throw new Error('replay');
if (n !== 1) throw new Error('called twice');
if (store.run('k2', charge) !== 'paid-2') throw new Error('second key');
`,
        solution: `function deduct(stock, qty) {
  if (stock >= qty) return stock - qty;
  return stock;
}

class IdempotencyStore {
  constructor() { this.saved = {}; }
  run(key, fn) {
    if (Object.prototype.hasOwnProperty.call(this.saved, key)) return this.saved[key];
    const result = fn();
    this.saved[key] = result;
    return result;
  }
}
`,
      },
    },
    {
      id: 'recall-retry',
      kind: 'recall',
      title: '遮蔽回忆：超时后能不能立刻重试扣款？',
      prompt: '合上讲解后回答：',
      checklist: ['条件更新如何判断扣减成功', '幂等键解决的是哪类重复'],
    },
    {
      id: 'transfer-gateway-timeout',
      kind: 'transfer',
      title: '迁移：支付网关超时',
      scenario: '客户端没收到响应，不确定扣款是否成功。',
      prompt: '正确策略是？',
      options: [
        {
          id: 'opt-same-key',
          label: '用同一个 Idempotency-Key 查询或重试，由服务端返回第一次的最终结果',
          feedback: '对。未知状态下不能换新键再扣一次。',
        },
        {
          id: 'opt-new-charge',
          label: '立刻换一个新请求再扣一次，确保用户付上钱',
          feedback: '这会造成重复扣款。',
        },
      ],
      answer: 'opt-same-key',
    },
  ],
  review: {
    prompt: '复习幂等与重试：',
    checklist: ['原子条件更新', '退避与上限'],
    questions: [
      {
        id: 'q-jitter',
        prompt: '重试时加随机抖动的主要目的是？',
        options: [
          {
            id: 'a-desync',
            label: '避免大量客户端在同一时刻一起重试，把下游再次打满',
            feedback: '正确。',
          },
          {
            id: 'a-faster',
            label: '让每次重试都比上一次更快发出',
            feedback: '退避是拉长间隔，不是加快。',
          },
        ],
        answer: 'a-desync',
      },
    ],
  },
  evidence: {
    task: '跑通库存扣减与幂等键测试。',
    checklist: ['库存不会减成负数', '同一 key 只执行一次扣款函数'],
  },
  sources: ['rfc-9110-http', 'system-design-primer'],
  updatedAt: '2026-12-17',
};

export default lesson;
