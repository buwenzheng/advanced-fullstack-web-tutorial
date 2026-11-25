import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'arch-ratelimit-circuit',
  scenario:
    '大促秒杀开始，流量瞬间翻了 50 倍；同时一个无关紧要的“猜你喜欢推荐服务”挂了且每次都要卡 30 秒才超时。结果下单接口线程全被卡死在等“猜你喜欢”上，连正常买东西的核心链路一起雪崩崩溃！',
  objectives: [
    {
      text: '掌握防高并发压垮系统的三件套：令牌桶/滑动窗口限流（挡在门口）、严格短超时（别傻等）、熔断降级（断路器跳闸保护）',
      evidence: '在架构压力模拟器打开限流熔断开关并观测主库负载与 P99 延迟稳定下来',
    },
    {
      text: '理解断路器三态转换（CLOSED 正常 → OPEN 快速失败降级 → HALF-OPEN 半开试探恢复），并实现令牌桶与状态机',
      evidence: '用 Python/JS 实现令牌桶限流器 + 熔断器逻辑并通过全部状态转换测试',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '你的“订单详情接口”会去调一个非核心的“历史积分推荐接口”。推荐接口昨天突然挂了而且连接一直 hang 住 30 秒才报错。如果你没设置短超时和熔断器，发生什么最致命？',
      options: [
        {
          id: 'cascading-failure',
          label:
            '所有用户的订单详情连接都会卡 30 秒不释放，很快占满线程池和数据库连接数，把整个核心下单/支付网站一起连带拖死（级联雪崩）！',
          feedback:
            '太精准了！系统崩溃很少因为一个服务自己挂掉，绝大多数“全站雪崩”都是因为上游没设短超时、没熔断而在傻等一个死掉的下游！',
        },
        {
          id: 'isolated-only-rec',
          label: '只有“猜你喜欢”那一栏会空白，订单页自己毫秒级打开',
          feedback:
            '如果你是同步等着它回话再拼页面且没短超时，订单页会直接陪着一起转圈 30 秒直到全站连接耗尽！',
        },
      ],
      answer: 'cascading-failure',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '小区总电闸比喻：入口限流闸机 + 家用保险丝熔断跳闸',
      blocks: [
        {
          type: 'text',
          text: '想要高并发下**核心主站死活不倒**，千万别指望服务器无限扛流量，而是靠两道“舍卒保帅”的物理防线：',
        },
        {
          type: 'compare',
          left: {
            title: '1. 入口限流（Token Bucket 令牌桶）',
            items: [
              '以固定速率（如每秒 100 枚）往桶里丢令牌，桶满上限允许适当消化一小波突发（Burst）',
              '每个请求来先拿 1 枚令牌；桶空了立刻回 **`429 Too Many Requests`**，保住后方 100 个人稳稳成交，而不是 1 万人全挤进门把店踩塌',
            ],
          },
          right: {
            title: '2. 熔断降级（Circuit Breaker 三态）',
            items: [
              'CLOSED（正常闭闸）：正常请求下游；若连续失败次数达阈值 → 跳进 OPEN',
              'OPEN（跳闸断路）：在冷却期内不再真去调那个死下游，直接秒回兜底数据（降级展示默认推荐），既省 30 秒等待又给下游喘息恢复',
              'HALF-OPEN（半开试探）：冷却到期后放 1 个探测请求过去；成了恢复 CLOSED，还挂继续回 OPEN！',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'warning',
          text: '重试风暴警报：**绝不能对没有幂等保护的接口盲目加无限重试！** 原本下游只是有点慢，上游 1 个请求超时立刻重发 3 次直接把下游压力乘以 3 倍压死（Retry Storm），重试必须配**有限次数 + 指数退避 + 抖动（Jitter）**！',
        },
      ],
    },
    {
      id: 'sim',
      kind: 'simulator',
      simulator: 'arch-scale',
      title: '雪崩攻防战：开启限流 + 熔断护航对比无保护崩溃',
      prompt:
        '选定“突发大促洪峰 + 负载均衡 3 实例”，然后来回切换“高可用护航策略”的两个选项观察数据库负载和 P99 延迟。',
      explorationGoal: '验证限流降级怎样把数据库从 98% 崩溃边缘拉回安全水位并保住 P99 延迟。',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '双语实战：实现令牌桶限流器与三态断路器',
      prompt:
        '实现 `createTokenBucket(capacity, refillPerSec)`：初始装满 `capacity` 枚令牌。提供 `allow(nowSec, cost = 1)`：1）先按 `nowSec` 与上次时间差补充令牌 `(nowSec - lastTime) * refillPerSec`，不超过 `capacity`（若 `nowSec < lastTime` 按 0 差处理）；2）若当前令牌 `>= cost`，扣减 `cost` 并返回 `true`；否则不扣减返回 `false`。',
      starter:
        'function createTokenBucket(capacity, refillPerSec) {\n  let tokens = capacity;\n  let lastTime = null;\n  return {\n    allow(nowSec, cost = 1) {\n      // 先按时间流逝补充令牌，再尝试扣减 cost\n      return false;\n    },\n  };\n}',
      tests:
        "__run('允许突发消费桶内初始容量，超额立刻拒绝', () => {\n  const bucket = createTokenBucket(3, 1);\n  assert.equal(bucket.allow(10, 1), true);\n  assert.equal(bucket.allow(10, 1), true);\n  assert.equal(bucket.allow(10, 1), true);\n  assert.equal(bucket.allow(10, 1), false);\n});\n__run('随时间匀速补充令牌且不超过桶上限 capacity', () => {\n  const bucket = createTokenBucket(2, 1);\n  assert.equal(bucket.allow(0, 2), true);\n  assert.equal(bucket.allow(0.5, 1), false);\n  assert.equal(bucket.allow(1.0, 1), true);\n  assert.equal(bucket.allow(100.0, 2), true);\n  assert.equal(bucket.allow(100.0, 1), false);\n});",
      hints: [
        '如果 `lastTime === null`，先把 `lastTime = nowSec`；之后每次算出 `elapsed = Math.max(0, nowSec - lastTime)`，`tokens = Math.min(capacity, tokens + elapsed * refillPerSec)`，并更新 `lastTime = Math.max(lastTime, nowSec)`。',
        '判断 `if (tokens >= cost)`：`tokens -= cost; return true;`，否则 `return false`。',
      ],
      solution:
        'function createTokenBucket(capacity, refillPerSec) {\n  let tokens = capacity;\n  let lastTime = null;\n  return {\n    allow(nowSec, cost = 1) {\n      if (lastTime === null) lastTime = nowSec;\n      const elapsed = Math.max(0, nowSec - lastTime);\n      tokens = Math.min(capacity, tokens + elapsed * refillPerSec);\n      lastTime = Math.max(lastTime, nowSec);\n      if (tokens >= cost) {\n        tokens -= cost;\n        return true;\n      }\n      return false;\n    },\n  };\n}',
      python: {
        starter:
          'class TokenBucket:\n    def __init__(self, capacity, refill_per_sec):\n        self._cap = capacity\n        self._rate = refill_per_sec\n        self._tokens = float(capacity)\n        self._last_time = None\n\n    def allow(self, now_sec, cost=1):\n        # 先按时间差补齐不超过 capacity 的令牌，足够则扣减并返回 True\n        return False',
        tests:
          "def _t1():\n    b = TokenBucket(3, 1)\n    assert_eq(b.allow(10, 1), True)\n    assert_eq(b.allow(10, 1), True)\n    assert_eq(b.allow(10, 1), True)\n    assert_eq(b.allow(10, 1), False)\n\ndef _t2():\n    b = TokenBucket(2, 1)\n    assert_eq(b.allow(0, 2), True)\n    assert_eq(b.allow(0.5, 1), False)\n    assert_eq(b.allow(1.0, 1), True)\n    assert_eq(b.allow(100.0, 2), True)\n    assert_eq(b.allow(100.0, 1), False)\n\n__run('允许瞬间突发并严格拦截超额请求', _t1)\n__run('随时间匀速回血且不超过桶上限', _t2)",
        solution:
          'class TokenBucket:\n    def __init__(self, capacity, refill_per_sec):\n        self._cap = float(capacity)\n        self._rate = float(refill_per_sec)\n        self._tokens = float(capacity)\n        self._last_time = None\n\n    def allow(self, now_sec, cost=1):\n        if self._last_time is None:\n            self._last_time = now_sec\n        elapsed = max(0.0, now_sec - self._last_time)\n        self._tokens = min(self._cap, self._tokens + elapsed * self._rate)\n        self._last_time = max(self._last_time, now_sec)\n        if self._tokens >= cost:\n            self._tokens -= cost\n            return True\n        return False',
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看前文说清楚：1）断路器 OPEN 和 HALF-OPEN 分别在干嘛？2）为什么限流常选用“令牌桶”而不是一刀切固定窗口？',
      checklist: [
        'OPEN 状态在冷却期间直接快速失败/返回降级兜底，不继续打死下游；HALF-OPEN 到点后放个别探测请求测试下游是否已经活过来',
        '令牌桶靠桶容量天然兼容短暂正常突发流量，同时靠均匀放水速率把长期平均流量死锁在安全上限以内，也没有固定窗口整分边界双倍突刺缺陷',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '你的“AI 知识库回答接口”突然因为上游 LLM 模型公司大面积故障连续 20 次超时，同时你的客服首页还连着订单状态查询。',
      prompt: '怎么配置超时和降级才能保证首页和查订单安然无恙？',
      options: [
        {
          id: 'isolate-and-degrade',
          label:
            '为上游 AI 客户端配独立线程池/连接池（舱壁隔离）、设 5s 超时与熔断器；一旦跳闸秒切静态常见问题推荐文案降级展示',
          feedback:
            '全栈高可用标杆答法！舱壁隔离（Bulkhead）+ 超时 + 熔断降级，非核心或外部依赖再怎么炸，都炸不到本地主交易链路！',
        },
        {
          id: 'unlimited-retry-60s',
          label: '把 LLM 超时时间放宽到 120 秒并且每次失败自动原样重试 5 次',
          feedback: '这等于主动放大 5 倍并发阻塞，瞬间把所有工作线程耗死在等待死掉的外部接口上！',
        },
      ],
      answer: 'isolate-and-degrade',
    },
  ],
  review: {
    prompt: '总结高可用架构中的限流、超时、退避重试与熔断降级防线。',
    checklist: [
      '外部 RPC 必设明确超时',
      '非核心依赖配熔断器与默认降级响应',
      '重试必须加次数上限 + 指数退避随机抖动',
    ],
    questions: [
      {
        id: 'q1',
        prompt:
          '在发生大面积故障恢复后，为什么推荐在重试间隔里加上“随机抖动（Jitter）”而不是所有客户端精准都在第 2 秒、4 秒整齐重发？',
        options: [
          {
            id: 'prevent-thundering-herd',
            label:
              '防止所有挂掉的客户端在同一毫秒齐刷刷重发再次同时把刚恢复的服务器打趴下（惊群效应）',
            feedback: '非常老练！指数退避加随机抖动是缓解惊群重试风暴的标准手法。',
          },
          {
            id: 'look-cool',
            label: '纯粹为了让后台打印时间戳好看一点',
            feedback: '加抖动是为了把整齐的并发洪峰打散平铺开，让下游服务得以平稳起死回生。',
          },
        ],
        answer: 'prevent-thundering-herd',
      },
    ],
  },
  evidence: {
    task: '为你项目里的 1 个外部 API 依赖写出降级方案（超时设为几秒、熔断触发条件、跳闸后用户界面展示什么）。',
    checklist: ['有明确的超时秒数与触发阈值', '给出了对用户友好的降级兜底方案'],
  },
  sources: ['google-sre', 'fowler-arch'],
  updatedAt: '2026-11-25',
};

export default lesson;
