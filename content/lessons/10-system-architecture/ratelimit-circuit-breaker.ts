import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'ratelimit-circuit-breaker',
  scenario:
    '推荐服务超时后，网关和客户端同时疯狂重试。没有熔断，线程全部堵在下游。也没有限流，突发流量把核心下单接口一起拖垮。',
  objectives: [
    {
      text: '用令牌桶限制入口流量，用熔断器在下游持续失败时快速失败，避免重试风暴拖死核心链路',
      evidence: '实现令牌桶放行和熔断器开闭状态切换',
    },
  ],
  activities: [
    {
      id: 'predict-retry-storm',
      kind: 'predict',
      title: '先猜一猜：下游变慢时立刻全体重试会怎样？',
      prompt: '支付依赖超时。所有实例马上重试 3 次。',
      options: [
        {
          id: 'opt-amplify',
          label: '流量被放大，下游更难恢复，故障扩散到核心接口',
          feedback: '对。需要限流、熔断和有限退避。',
        },
        {
          id: 'opt-retry-heal',
          label: '重试越多，下游恢复越快',
          feedback: '过载时重试会雪上加霜。',
        },
      ],
      answer: 'opt-amplify',
    },
    {
      id: 'explain-protect',
      kind: 'explain',
      title: '机制拆解：限流、熔断与舱壁',
      blocks: [
        {
          type: 'text',
          text: '令牌桶按固定速率补充令牌，请求消耗令牌，桶空则拒绝或排队。熔断器在失败率过高时打开，后续请求直接失败，过一段时间进入半开探测。舱壁则把不同下游的线程池和配额隔开，避免一个依赖占满全部容量。',
        },
        {
          type: 'compare',
          left: {
            title: '保护核心链路',
            items: ['入口限流', '下游熔断', '依赖隔离与超时'],
          },
          right: {
            title: '放任过载',
            items: ['无限重试', '共用无界线程池', '失败后继续把请求打满下游'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：限流阈值要按容量和业务优先级设置。熔断打开后应返回可理解的降级，而不是让调用方继续同步死等。',
        },
      ],
    },
    {
      id: 'sim-arch-scale',
      kind: 'simulator',
      title: '推演：熔断开启与重试风暴',
      simulator: 'arch-scale',
      presetId: 'arch-healthy',
      failureMode: 'arch-retry-storm',
      prompt: '先看限流和熔断保护下的高峰；再关闭熔断，观察重试把错误率推高。',
      explorationGoal: '确认过载保护是为了保住核心链路，而不是让所有请求都成功。',
    },
    {
      id: 'code-bucket-breaker',
      kind: 'code',
      title: '动手：令牌桶与熔断器',
      prompt:
        '实现 `TokenBucket`：构造 `capacity`，初始满桶。`allow()` 在 tokens>0 时减 1 并返回 True，否则 False。`refill(n)` 增加令牌但不超过 capacity。实现 `CircuitBreaker`：`fail()` 累加失败；失败次数达到 3 后 `allow()` 返回 False；`reset()` 清零并恢复允许。',
      hints: ['桶空不能变成负数。', '熔断打开后 allow 为 False。'],
      python: {
        starter: `class TokenBucket:
    def __init__(self, capacity):
        self.capacity = capacity
        self.tokens = capacity

    def allow(self):
        return True

    def refill(self, n):
        return None


class CircuitBreaker:
    def __init__(self):
        self.fails = 0

    def fail(self):
        return None

    def allow(self):
        return True

    def reset(self):
        return None
`,
        tests: `bucket = TokenBucket(2)
assert bucket.allow() is True
assert bucket.allow() is True
assert bucket.allow() is False
bucket.refill(5)
assert bucket.tokens == 2
assert bucket.allow() is True
cb = CircuitBreaker()
assert cb.allow() is True
cb.fail(); cb.fail()
assert cb.allow() is True
cb.fail()
assert cb.allow() is False
cb.reset()
assert cb.allow() is True
`,
        solution: `class TokenBucket:
    def __init__(self, capacity):
        self.capacity = capacity
        self.tokens = capacity

    def allow(self):
        if self.tokens <= 0:
            return False
        self.tokens -= 1
        return True

    def refill(self, n):
        self.tokens = min(self.capacity, self.tokens + max(n, 0))


class CircuitBreaker:
    def __init__(self):
        self.fails = 0

    def fail(self):
        self.fails += 1

    def allow(self):
        return self.fails < 3

    def reset(self):
        self.fails = 0
`,
      },
      js: {
        starter: `class TokenBucket {
  constructor(capacity) {
    this.capacity = capacity;
    this.tokens = capacity;
  }
  allow() { return true; }
  refill(n) {}
}

class CircuitBreaker {
  constructor() { this.fails = 0; }
  fail() {}
  allow() { return true; }
  reset() {}
}
`,
        tests: `const bucket = new TokenBucket(2);
if (bucket.allow() !== true || bucket.allow() !== true) throw new Error('take');
if (bucket.allow() !== false) throw new Error('empty');
bucket.refill(5);
if (bucket.tokens !== 2) throw new Error('cap');
if (bucket.allow() !== true) throw new Error('again');
const cb = new CircuitBreaker();
if (cb.allow() !== true) throw new Error('closed');
cb.fail(); cb.fail();
if (cb.allow() !== true) throw new Error('two');
cb.fail();
if (cb.allow() !== false) throw new Error('open');
cb.reset();
if (cb.allow() !== true) throw new Error('reset');
`,
        solution: `class TokenBucket {
  constructor(capacity) {
    this.capacity = capacity;
    this.tokens = capacity;
  }
  allow() {
    if (this.tokens <= 0) return false;
    this.tokens -= 1;
    return true;
  }
  refill(n) {
    this.tokens = Math.min(this.capacity, this.tokens + Math.max(n, 0));
  }
}

class CircuitBreaker {
  constructor() { this.fails = 0; }
  fail() { this.fails += 1; }
  allow() { return this.fails < 3; }
  reset() { this.fails = 0; }
}
`,
      },
    },
    {
      id: 'recall-protect',
      kind: 'recall',
      title: '遮蔽回忆：熔断打开后请求去哪？',
      prompt: '合上讲解后回答：',
      checklist: ['令牌桶如何限制突发', '舱壁隔离防的是什么'],
    },
    {
      id: 'transfer-degrade',
      kind: 'transfer',
      title: '迁移：推荐服务熔断',
      scenario: '首页依赖推荐服务。推荐超时后熔断打开。',
      prompt: '更合理的降级是？',
      options: [
        {
          id: 'opt-fallback',
          label: '首页仍返回核心内容，推荐位展示兜底列表，并限制探测流量',
          feedback: '对。核心链路不能被非核心依赖拖死。',
        },
        {
          id: 'opt-wait-all',
          label: '首页继续同步等待推荐恢复，哪怕整页超时',
          feedback: '这会把非核心故障变成首页故障。',
        },
      ],
      answer: 'opt-fallback',
    },
  ],
  review: {
    prompt: '复习过载保护：',
    checklist: ['限流', '熔断与降级'],
    questions: [
      {
        id: 'q-half-open',
        prompt: '熔断器半开状态的作用是？',
        options: [
          {
            id: 'a-probe',
            label: '放少量请求探测下游是否恢复，成功后再关闭熔断',
            feedback: '正确。',
          },
          {
            id: 'a-open-forever',
            label: '永久拒绝所有请求，直到人工重启全部机器',
            feedback: '半开是为了自动探测恢复。',
          },
        ],
        answer: 'a-probe',
      },
    ],
  },
  evidence: {
    task: '跑通令牌桶与熔断测试。',
    checklist: ['桶空拒绝', '连续失败后熔断打开'],
  },
  sources: ['system-design-primer', 'owasp-api-top-10'],
  updatedAt: '2026-12-17',
};

export default lesson;
