import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'async-queue-dlq',
  scenario:
    '下单接口同步生成发票、发邮件、调物流，偶发超时导致用户看到失败，其实订单已创建。改成队列后，消费失败的消息被无限立即重试，一条坏数据堵住整个队列。队列也没有长度上限，堆积把内存打满。',
  objectives: [
    {
      text: '用有界队列和消费幂等承接至少一次投递，并用最大重试加死信队列隔离毒丸消息',
      evidence: '实现入队背压、失败重试计数和超限进入死信',
    },
  ],
  activities: [
    {
      id: 'predict-poison',
      kind: 'predict',
      title: '先猜一猜：失败消息立刻无限重试会怎样？',
      prompt: '某条消息的 payload 永远无法解析。消费者失败后马上重新入队。',
      options: [
        {
          id: 'opt-poison-block',
          label: '这条毒丸消息会反复占用消费者，后面的正常任务也被堵住',
          feedback: '对。必须限制重试并转入死信。',
        },
        {
          id: 'opt-auto-skip',
          label: '队列会自动跳过永远失败的消息',
          feedback: '默认不会。要靠重试上限和 DLQ。',
        },
      ],
      answer: 'opt-poison-block',
    },
    {
      id: 'explain-queue',
      kind: 'explain',
      title: '机制拆解：至少一次、幂等消费与死信',
      blocks: [
        {
          type: 'text',
          text: '异步队列把慢任务从请求路径拿开。常见投递语义是至少一次：消息可能重复，所以消费必须按业务键幂等。队列要有界，满了就背压或拒绝。处理失败先有限次退避重试，仍失败则进入死信队列，留给人工或补偿，而不是卡住主队列。',
        },
        {
          type: 'compare',
          left: {
            title: '健康队列',
            items: ['容量上限与背压', '消费幂等', '重试上限 + DLQ'],
          },
          right: {
            title: '危险队列',
            items: ['无界堆积', '失败立即无限重试', '把“至少一次”当成“恰好一次”'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：不要在 HTTP 请求里同步等待所有副作用完成，也不要让死信无人看管。消费者崩溃后未确认的消息会再投递，业务必须能承受重复。',
        },
      ],
    },
    {
      id: 'sim-queue',
      kind: 'simulator',
      title: '推演：有界队列与无界堆积',
      simulator: 'dsa-visualizer',
      presetId: 'dsa-queue',
      failureMode: 'dsa-queue-unbounded',
      prompt: '先看有界队列满员拒绝；再打开无界模式，观察积压和低效出队。',
      explorationGoal: '把背压理解成保护系统的闸门，而不是可有可无的优化。',
    },
    {
      id: 'code-dlq',
      kind: 'code',
      title: '动手：有界入队与死信',
      prompt:
        '实现 `Worker`。`enqueue(job)` 在队列长度达到 `limit` 时返回 False，否则入队并返回 True。`process(handler)` 取出队头：handler 返回 True 表示成功；失败则 `attempts+1`，未达 `max_attempts`/`maxAttempts` 则重新入队尾，达到则放入 `dead` 列表。空队列返回 `"idle"`，成功返回 `"ok"`，重试返回 `"retry"`，进死信返回 `"dead"`。',
      hints: ['失败且未超限时放回队尾。', '死信不要再回到主队列。'],
      python: {
        starter: `class Worker:
    def __init__(self, limit, max_attempts):
        self.limit = limit
        self.max_attempts = max_attempts
        self.queue = []
        self.dead = []

    def enqueue(self, job):
        self.queue.append(job)
        return True

    def process(self, handler):
        return "idle"
`,
        tests: `w = Worker(2, 2)
assert w.enqueue({"id": "a", "attempts": 0}) is True
assert w.enqueue({"id": "b", "attempts": 0}) is True
assert w.enqueue({"id": "c", "attempts": 0}) is False
assert w.process(lambda job: True) == "ok"
assert w.process(lambda job: False) == "retry"
assert w.process(lambda job: False) == "dead"
assert w.dead[0]["id"] == "b"
assert w.process(lambda job: True) == "idle"
`,
        solution: `class Worker:
    def __init__(self, limit, max_attempts):
        self.limit = limit
        self.max_attempts = max_attempts
        self.queue = []
        self.dead = []

    def enqueue(self, job):
        if len(self.queue) >= self.limit:
            return False
        self.queue.append(job)
        return True

    def process(self, handler):
        if not self.queue:
            return "idle"
        job = self.queue.pop(0)
        if handler(job):
            return "ok"
        job["attempts"] = job.get("attempts", 0) + 1
        if job["attempts"] >= self.max_attempts:
            self.dead.append(job)
            return "dead"
        self.queue.append(job)
        return "retry"
`,
      },
      js: {
        starter: `class Worker {
  constructor(limit, maxAttempts) {
    this.limit = limit;
    this.maxAttempts = maxAttempts;
    this.queue = [];
    this.dead = [];
  }
  enqueue(job) { this.queue.push(job); return true; }
  process(handler) { return 'idle'; }
}
`,
        tests: `const w = new Worker(2, 2);
if (w.enqueue({ id: 'a', attempts: 0 }) !== true) throw new Error('a');
if (w.enqueue({ id: 'b', attempts: 0 }) !== true) throw new Error('b');
if (w.enqueue({ id: 'c', attempts: 0 }) !== false) throw new Error('full');
if (w.process(() => true) !== 'ok') throw new Error('ok');
if (w.process(() => false) !== 'retry') throw new Error('retry');
if (w.process(() => false) !== 'dead') throw new Error('dead');
if (w.dead[0].id !== 'b') throw new Error('dlq');
if (w.process(() => true) !== 'idle') throw new Error('idle');
`,
        solution: `class Worker {
  constructor(limit, maxAttempts) {
    this.limit = limit;
    this.maxAttempts = maxAttempts;
    this.queue = [];
    this.dead = [];
  }
  enqueue(job) {
    if (this.queue.length >= this.limit) return false;
    this.queue.push(job);
    return true;
  }
  process(handler) {
    if (this.queue.length === 0) return 'idle';
    const job = this.queue.shift();
    if (handler(job)) return 'ok';
    job.attempts = (job.attempts || 0) + 1;
    if (job.attempts >= this.maxAttempts) {
      this.dead.push(job);
      return 'dead';
    }
    this.queue.push(job);
    return 'retry';
  }
}
`,
      },
    },
    {
      id: 'recall-dlq',
      kind: 'recall',
      title: '遮蔽回忆：为什么需要死信？',
      prompt: '合上讲解后回答：',
      checklist: ['至少一次投递对消费者意味着什么', '队列满了应该怎样背压'],
    },
    {
      id: 'transfer-email',
      kind: 'transfer',
      title: '迁移：发信任务重复投递',
      scenario: '消费者发信成功后、确认消息前进程崩溃。队列再次投递同一封邮件任务。',
      prompt: '正确处理是？',
      options: [
        {
          id: 'opt-idempotent-mail',
          label: '按邮件任务 ID 做幂等，已发送则直接确认，不再发第二封',
          feedback: '对。至少一次必须配消费幂等。',
        },
        {
          id: 'opt-send-again',
          label: '每次收到任务都再发一封，避免漏发',
          feedback: '用户会收到重复邮件。',
        },
      ],
      answer: 'opt-idempotent-mail',
    },
  ],
  review: {
    prompt: '复习异步队列：',
    checklist: ['有界与背压', '重试上限与 DLQ'],
    questions: [
      {
        id: 'q-exactly-once',
        prompt: '业务上为什么通常按“至少一次 + 幂等”设计，而不是假设队列恰好一次？',
        options: [
          {
            id: 'a-redeliver',
            label: '确认丢失或消费者崩溃时消息会再来，业务必须能消化重复',
            feedback: '正确。',
          },
          {
            id: 'a-never-dup',
            label: '主流队列保证任何情况下都不会重复投递',
            feedback: '默认不能这样假设。',
          },
        ],
        answer: 'a-redeliver',
      },
    ],
  },
  evidence: {
    task: '跑通有界队列与死信测试。',
    checklist: ['满员拒绝入队', '超过重试次数进入 dead'],
  },
  sources: ['system-design-primer', 'redis-patterns'],
  updatedAt: '2026-12-17',
};

export default lesson;
