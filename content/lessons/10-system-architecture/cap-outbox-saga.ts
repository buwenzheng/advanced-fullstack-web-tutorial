import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'cap-outbox-saga',
  scenario:
    '下单要同时改订单库、扣库存、发积分。团队上了跨库两阶段提交，协调者一抖，所有参与方一起卡住。后来改成先写订单再发消息，却在写库成功、发消息失败后出现“订单有了、下游不知道”。',
  objectives: [
    {
      text: '在分区和局部失败下选择可接受的一致性，并用本地事务发件箱与 Saga 补偿替代脆弱的跨库两阶段提交',
      evidence: '实现 outbox 同事务写入，以及失败步骤的补偿顺序',
    },
  ],
  activities: [
    {
      id: 'predict-2pc',
      kind: 'predict',
      title: '先猜一猜：跨服务两阶段提交卡住会怎样？',
      prompt: '下单协调者在提交阶段失联，参与者已进入准备完成状态。',
      options: [
        {
          id: 'opt-block',
          label: '参与者可能长时间锁住资源，等待最终决定',
          feedback: '对。这是 2PC 在故障下的阻塞风险。',
        },
        {
          id: 'opt-auto-ok',
          label: '参与者会自动全部提交，不会等待',
          feedback: '没有协调者决定时，参与者不能擅自当作成功。',
        },
      ],
      answer: 'opt-block',
    },
    {
      id: 'explain-cap',
      kind: 'explain',
      title: '机制拆解：CAP 取舍、Outbox 与 Saga',
      blocks: [
        {
          type: 'text',
          text: '网络分区发生时，系统很难同时保证强一致和持续可用。很多业务选择在短时间内接受最终一致。Transactional Outbox 把业务写和待发送事件放进同一个本地事务，再由投递器可靠发出。Saga 把长事务拆成一串本地步骤，失败时按相反顺序做补偿，而不是锁住所有参与方。',
        },
        {
          type: 'compare',
          left: {
            title: '更可落地',
            items: ['本地事务 + Outbox', '幂等消费', 'Saga 补偿'],
          },
          right: {
            title: '高风险做法',
            items: ['跨库 2PC 当默认方案', '先写库再发消息但没有出箱', '补偿不可重复执行'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：最终一致必须能解释给业务：用户可能短暂看到中间状态。补偿不是自动回滚数据库，要单独设计和测试。',
        },
      ],
    },
    {
      id: 'code-outbox-saga',
      kind: 'code',
      title: '动手：同事务出箱与补偿顺序',
      prompt:
        '实现 `commit_order(order_ok, outbox_ok)` / `commitOrder`：只有订单写入和 outbox 写入都成功才返回 True。实现 `compensate(steps)` / `compensate`：输入已成功步骤列表，返回相反顺序的补偿步骤名，规则是在原步骤名前加 `undo-`。',
      hints: ['任一写入失败都不能当成功。', '补偿顺序与成功顺序相反。'],
      python: {
        starter: `def commit_order(order_ok, outbox_ok):
    return order_ok


def compensate(steps):
    return steps
`,
        tests: `assert commit_order(True, True) is True
assert commit_order(True, False) is False
assert compensate(["reserve", "charge"]) == ["undo-charge", "undo-reserve"]
assert compensate([]) == []
`,
        solution: `def commit_order(order_ok, outbox_ok):
    return bool(order_ok and outbox_ok)


def compensate(steps):
    return ["undo-" + step for step in reversed(steps)]
`,
      },
      js: {
        starter: `function commitOrder(orderOk, outboxOk) {
  return orderOk;
}

function compensate(steps) {
  return steps;
}
`,
        tests: `if (commitOrder(true, true) !== true) throw new Error('both');
if (commitOrder(true, false) !== false) throw new Error('outbox');
if (JSON.stringify(compensate(['reserve', 'charge'])) !== JSON.stringify(['undo-charge', 'undo-reserve'])) throw new Error('order');
if (compensate([]).length !== 0) throw new Error('empty');
`,
        solution: `function commitOrder(orderOk, outboxOk) {
  return Boolean(orderOk && outboxOk);
}

function compensate(steps) {
  return [...steps].reverse().map((step) => 'undo-' + step);
}
`,
      },
    },
    {
      id: 'recall-cap',
      kind: 'recall',
      title: '遮蔽回忆：Outbox 解决哪段不一致？',
      prompt: '合上讲解后回答：',
      checklist: ['为什么业务写和事件要同一事务', 'Saga 失败后为什么要补偿而不是继续往下做'],
    },
    {
      id: 'transfer-points',
      kind: 'transfer',
      title: '迁移：积分发放失败',
      scenario: '订单和扣库存已成功，积分服务超时。',
      prompt: 'Saga 风格的处理是？',
      options: [
        {
          id: 'opt-retry-or-compensate',
          label: '按幂等重试积分；若确认无法完成，再补偿库存和订单状态',
          feedback: '对。先区分可重试失败和必须补偿的失败。',
        },
        {
          id: 'opt-ignore-points',
          label: '对用户显示全部成功，积分丢失也不再处理',
          feedback: '这会留下未完成的业务事务。',
        },
      ],
      answer: 'opt-retry-or-compensate',
    },
  ],
  review: {
    prompt: '复习分布式事务：',
    checklist: ['本地出箱', '补偿可重入'],
    questions: [
      {
        id: 'q-cap',
        prompt: 'CAP 里的分区发生时，常见取舍是？',
        options: [
          {
            id: 'a-choose',
            label: '在一致性和可用性之间按业务选择，并设计可恢复的中间状态',
            feedback: '正确。',
          },
          {
            id: 'a-always-both',
            label: '只要加机器就能同时永远保证强一致和无限可用',
            feedback: '分区发生时两者难以同时完美保证。',
          },
        ],
        answer: 'a-choose',
      },
    ],
  },
  evidence: {
    task: '跑通出箱提交与补偿顺序测试。',
    checklist: ['outbox 失败则整单失败', '补偿顺序相反'],
  },
  sources: ['system-design-primer', 'sqlite-docs'],
  updatedAt: '2026-12-17',
};

export default lesson;
