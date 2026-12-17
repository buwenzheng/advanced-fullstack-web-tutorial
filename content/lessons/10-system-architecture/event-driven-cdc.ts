import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'event-driven-cdc',
  scenario:
    '搜索索引靠应用在写库后同步更新。偶发失败后，数据库已有新标题，搜索仍返回旧标题。消费者没有幂等，重复事件把库存又扣了一次。高峰时消费速度跟不上，队列无限堆积。',
  objectives: [
    {
      text: '用事件和 CDC 解耦读写模型，并用幂等消费与背压处理至少一次投递和积压',
      evidence: '实现按事件 ID 去重，以及消费落后时的背压判断',
    },
  ],
  activities: [
    {
      id: 'predict-dual-write',
      kind: 'predict',
      title: '先猜一猜：写库后再同步改索引，失败了会怎样？',
      prompt: '数据库更新成功，更新搜索索引的请求超时。',
      options: [
        {
          id: 'opt-diverge',
          label: '两边数据分叉，搜索结果与主库不一致',
          feedback: '对。双写缺少可靠事件或 CDC 时很难对齐。',
        },
        {
          id: 'opt-auto-sync',
          label: '搜索引擎会自动发现数据库变化',
          feedback: '没有变更捕获或可靠事件，索引不会自己跟上。',
        },
      ],
      answer: 'opt-diverge',
    },
    {
      id: 'explain-events',
      kind: 'explain',
      title: '机制拆解：发布订阅、CDC 与背压',
      blocks: [
        {
          type: 'text',
          text: '事件驱动让写入方发布“发生了什么”，读模型各自更新。CDC 从数据库变更日志捕获插入更新，减少应用双写。投递通常是至少一次，所以消费者要按事件 ID 幂等。消费落后时必须背压：降速、扩消费者或限流入站，而不是无限堆积。',
        },
        {
          type: 'compare',
          left: {
            title: '更稳的同步',
            items: ['Outbox 或 CDC', '幂等消费', '积压可见并限流'],
          },
          right: {
            title: '脆弱同步',
            items: ['写库后同步调用所有下游', '重复事件再执行一遍业务', '队列无上限'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：事件不是免费解耦。要处理乱序、重复和延迟。CDC 也要考虑权限和敏感字段，不能把整行秘密广播出去。',
        },
      ],
    },
    {
      id: 'sim-queue-backpressure',
      kind: 'simulator',
      title: '推演：消费跟不上时的积压',
      simulator: 'dsa-visualizer',
      presetId: 'dsa-queue',
      failureMode: 'dsa-queue-unbounded',
      prompt: '对照有界队列的拒绝与无界堆积，理解事件积压为什么必须可见。',
      explorationGoal: '把背压看成保护下游的闸门。',
    },
    {
      id: 'code-idempotent-consumer',
      kind: 'code',
      title: '动手：幂等消费与背压',
      prompt:
        '实现 `consume(event_id, seen)` / `consume`：若 event_id 已在 seen 中返回 `duplicate`，否则加入 seen 并返回 `applied`。实现 `should_slow_down(lag, limit)` / `shouldSlowDown`：lag 大于 limit 返回 True。',
      hints: ['先查再写入 seen。', 'lag 等于 limit 时还不必减速。'],
      python: {
        starter: `def consume(event_id, seen):
    return "applied"


def should_slow_down(lag, limit):
    return False
`,
        tests: `seen = set()
assert consume("e1", seen) == "applied"
assert consume("e1", seen) == "duplicate"
assert consume("e2", seen) == "applied"
assert should_slow_down(11, 10) is True
assert should_slow_down(10, 10) is False
`,
        solution: `def consume(event_id, seen):
    if event_id in seen:
        return "duplicate"
    seen.add(event_id)
    return "applied"


def should_slow_down(lag, limit):
    return lag > limit
`,
      },
      js: {
        starter: `function consume(eventId, seen) {
  return 'applied';
}

function shouldSlowDown(lag, limit) {
  return false;
}
`,
        tests: `const seen = new Set();
if (consume('e1', seen) !== 'applied') throw new Error('first');
if (consume('e1', seen) !== 'duplicate') throw new Error('dup');
if (consume('e2', seen) !== 'applied') throw new Error('second');
if (shouldSlowDown(11, 10) !== true) throw new Error('lag');
if (shouldSlowDown(10, 10) !== false) throw new Error('ok');
`,
        solution: `function consume(eventId, seen) {
  if (seen.has(eventId)) return 'duplicate';
  seen.add(eventId);
  return 'applied';
}

function shouldSlowDown(lag, limit) {
  return lag > limit;
}
`,
      },
    },
    {
      id: 'recall-cdc',
      kind: 'recall',
      title: '遮蔽回忆：CDC 比应用双写稳在哪？',
      prompt: '合上讲解后回答：',
      checklist: ['至少一次投递对消费者意味着什么', '积压为什么不能无限增长'],
    },
    {
      id: 'transfer-order-event',
      kind: 'transfer',
      title: '迁移：订单事件乱序到达',
      scenario: '“订单已取消”事件比“订单已支付”更早被某个消费者看到。',
      prompt: '更稳妥的处理是？',
      options: [
        {
          id: 'opt-version',
          label: '按订单版本或状态机处理，拒绝让旧事件覆盖新状态',
          feedback: '对。乱序时不能只按到达顺序盲写。',
        },
        {
          id: 'opt-last-write',
          label: '永远以最后到达的事件覆盖当前状态',
          feedback: '迟到的旧事件会把状态打回去。',
        },
      ],
      answer: 'opt-version',
    },
  ],
  review: {
    prompt: '复习事件驱动：',
    checklist: ['幂等', '背压'],
    questions: [
      {
        id: 'q-cdc-secret',
        prompt: 'CDC 把数据库变更广播给下游时，为什么要过滤字段？',
        options: [
          {
            id: 'a-least-data',
            label: '下游通常不需要密钥、证件号等敏感列，广播会扩大泄露面',
            feedback: '正确。',
          },
          {
            id: 'a-all-columns',
            label: '下游必须收到每一列原文，否则无法消费',
            feedback: '应按用途最小化字段。',
          },
        ],
        answer: 'a-least-data',
      },
    ],
  },
  evidence: {
    task: '跑通幂等消费与背压测试。',
    checklist: ['重复事件返回 duplicate', '积压超限时减速'],
  },
  sources: ['system-design-primer', 'redis-patterns'],
  updatedAt: '2026-12-17',
};

export default lesson;
