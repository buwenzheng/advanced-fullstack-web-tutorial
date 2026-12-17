import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'concurrency-models-pools',
  scenario:
    '订单接口把“查库存、调支付、写日志”都丢进同一个无上限线程池。支付下游变慢后，池子被占满，连健康检查都排不上队，整站假死。另一处 Python 服务把 CPU 密集的缩略图计算塞进 asyncio，事件循环被同步计算堵住，所有协程一起停摆。',
  objectives: [
    {
      text: '分清进程、线程、协程的适用边界，并用有上限的连接池/工作池防止下游变慢拖死全站',
      evidence: '实现有界池：满员时拒绝新任务，而不是无限排队',
    },
  ],
  activities: [
    {
      id: 'predict-pool-full',
      kind: 'predict',
      title: '先猜一猜：连接池打满时新请求会怎样？',
      prompt: '池大小 10，已有 10 个请求卡在慢下游。第 11 个请求若继续无限等待，最危险的结果是？',
      options: [
        {
          id: 'opt-cascade',
          label: '等待队列越积越长，健康检查和无关接口一起超时，故障扩散成全站假死',
          feedback: '对。池必须有上限和获取超时，满了要快速失败。',
        },
        {
          id: 'opt-auto-scale',
          label: '运行时会自动无限加连接，直到下游恢复',
          feedback: '无上限加连接会把下游和本机一起压垮。',
        },
      ],
      answer: 'opt-cascade',
    },
    {
      id: 'explain-concurrency',
      kind: 'explain',
      title: '机制拆解：三种并发模型和池化上限',
      blocks: [
        {
          type: 'text',
          text: '进程隔离内存，适合 CPU 密集和故障隔离。线程共享内存，适合阻塞 IO，但要防数据竞争。协程由事件循环调度，适合大量等待型 IO；一旦在协程里跑同步 CPU 或阻塞调用，整个循环都会停。连接池把昂贵连接复用起来，但池大小是舱壁：它限制同时占用下游的数量。',
        },
        {
          type: 'compare',
          left: {
            title: 'IO 密集',
            items: ['网络/磁盘等待为主', '协程或适量线程', '瓶颈常在下游延迟和池大小'],
          },
          right: {
            title: 'CPU 密集',
            items: ['计算占满核心', '多进程或独立 worker', '不要堵在单线程事件循环里'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：禁止无上限线程池和“获取连接永不超时”。Python 里 CPU 密集任务不要直接丢进 asyncio 主循环。池耗尽时返回 503/快速失败，比让所有请求一起排队更安全。',
        },
      ],
    },
    {
      id: 'sim-pool',
      kind: 'simulator',
      title: '推演：连接被占满后的连锁超时',
      simulator: 'event-loop',
      presetId: 'loop-async-normal',
      failureMode: 'loop-cpu-block',
      prompt:
        '先看异步任务如何让出事件循环；再注入同步大计算，观察其他请求和心跳一起停摆。对照连接池：等待型 IO 与 CPU 计算不能混在同一条执行路径上无限堆积。',
      explorationGoal: '把协程卡住理解成整条循环停摆，而不是只有当前任务变慢。',
    },
    {
      id: 'code-bounded-pool',
      kind: 'code',
      title: '动手：有界工作池',
      prompt:
        '实现 `BoundedPool`。构造参数 `limit`。`try_acquire()` / `tryAcquire()` 在未满时占用一个名额并返回 True，已满返回 False。`release()` 释放一个名额；若当前没有占用则保持 0，不要变成负数。`in_use` / `inUse` 返回当前占用数。',
      hints: ['占用数不能超过 limit。', 'release 时用 max(0, in_use-1)。'],
      python: {
        starter: `class BoundedPool:
    def __init__(self, limit: int):
        self.limit = limit
        self.in_use = 0

    def try_acquire(self) -> bool:
        return True

    def release(self) -> None:
        return None
`,
        tests: `pool = BoundedPool(2)
assert pool.try_acquire() is True
assert pool.try_acquire() is True
assert pool.try_acquire() is False
assert pool.in_use == 2
pool.release()
assert pool.in_use == 1
assert pool.try_acquire() is True
pool.release(); pool.release(); pool.release()
assert pool.in_use == 0
`,
        solution: `class BoundedPool:
    def __init__(self, limit: int):
        self.limit = limit
        self.in_use = 0

    def try_acquire(self) -> bool:
        if self.in_use >= self.limit:
            return False
        self.in_use += 1
        return True

    def release(self) -> None:
        if self.in_use > 0:
            self.in_use -= 1
`,
      },
      js: {
        starter: `class BoundedPool {
  constructor(limit) {
    this.limit = limit;
    this.inUse = 0;
  }
  tryAcquire() { return true; }
  release() {}
}
`,
        tests: `const pool = new BoundedPool(2);
if (pool.tryAcquire() !== true || pool.tryAcquire() !== true) throw new Error('acquire');
if (pool.tryAcquire() !== false) throw new Error('full');
if (pool.inUse !== 2) throw new Error('inUse');
pool.release();
if (pool.inUse !== 1) throw new Error('release');
if (pool.tryAcquire() !== true) throw new Error('reuse');
pool.release(); pool.release(); pool.release();
if (pool.inUse !== 0) throw new Error('floor');
`,
        solution: `class BoundedPool {
  constructor(limit) {
    this.limit = limit;
    this.inUse = 0;
  }
  tryAcquire() {
    if (this.inUse >= this.limit) return false;
    this.inUse += 1;
    return true;
  }
  release() {
    if (this.inUse > 0) this.inUse -= 1;
  }
}
`,
      },
    },
    {
      id: 'recall-pool',
      kind: 'recall',
      title: '遮蔽回忆：池为什么必须有上限？',
      prompt: '合上讲解后回答：',
      checklist: ['协程里跑 CPU 密集任务会怎样', '池满时快速失败比无限排队好在哪里'],
    },
    {
      id: 'transfer-health',
      kind: 'transfer',
      title: '迁移：健康检查也被拖死',
      scenario: '支付池和普通 API 共用同一个无上限执行器。支付超时后 /healthz 也开始排队。',
      prompt: '更稳妥的隔离是？',
      options: [
        {
          id: 'opt-bulkhead',
          label: '给下游调用单独的有界池和超时，健康检查走独立容量',
          feedback: '对。舱壁隔离避免一个下游拖死全站。',
        },
        {
          id: 'opt-bigger-pool',
          label: '把共用池调到 10000，先扛过去',
          feedback: '更大的无隔离池只会把故障放大。',
        },
      ],
      answer: 'opt-bulkhead',
    },
  ],
  review: {
    prompt: '复习并发与池化：',
    checklist: ['IO 与 CPU 分工', '池上限与超时'],
    questions: [
      {
        id: 'q-gil',
        prompt: 'CPython 里多线程为什么不适合加速纯 CPU 计算？',
        options: [
          {
            id: 'a-gil',
            label: 'GIL 让同一时刻通常只有一个线程执行 Python 字节码',
            feedback: '正确。CPU 密集更适合多进程。',
          },
          {
            id: 'a-no-thread',
            label: 'Python 根本不能创建线程',
            feedback: '能创建，但受 GIL 限制。',
          },
        ],
        answer: 'a-gil',
      },
    ],
  },
  evidence: {
    task: '跑通有界池测试，并说明池满时的失败策略。',
    checklist: ['满员拒绝', 'release 不会把占用数减成负数'],
  },
  sources: ['python-docs', 'system-design-primer'],
  updatedAt: '2026-12-17',
};

export default lesson;
