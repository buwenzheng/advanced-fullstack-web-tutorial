import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'observability-logs-traces',
  scenario:
    '下单偶发失败，值班只能翻散落在三台机器上的文本日志。日志里没有请求 ID，却打印了完整密码。平均耗时看起来正常，但少数用户已经等到超时。没有指标和追踪，团队只能靠猜。',
  objectives: [
    {
      text: '用结构化日志、RED/USE 指标和 Trace ID 定位故障，同时禁止把密钥和密码写入日志',
      evidence: '给日志补上追踪字段并脱敏，再根据错误率和延迟判断是否突破 SLO',
    },
  ],
  activities: [
    {
      id: 'predict-avg-latency',
      kind: 'predict',
      title: '先猜一猜：平均耗时正常，用户为什么还在投诉超时？',
      prompt: '接口平均 80ms，但 P99 已经到 4s。只看板平均值会怎样？',
      options: [
        {
          id: 'opt-tail',
          label: '平均值会掩盖尾部慢请求，少数用户的真实体验被淹没',
          feedback: '对。要看 P95/P99 和错误率，而不是只看平均。',
        },
        {
          id: 'opt-avg-enough',
          label: '平均值正常就说明所有用户都很快',
          feedback: '长尾会被平均值稀释。',
        },
      ],
      answer: 'opt-tail',
    },
    {
      id: 'explain-observability',
      kind: 'explain',
      title: '机制拆解：日志、指标、追踪如何拼成证据链',
      blocks: [
        {
          type: 'text',
          text: '日志记录离散事件，指标记录可聚合的数字，追踪把一次请求在多个服务中的跨度串起来。RED 看请求量、错误和延迟；USE 看资源利用率、饱和度和错误。SLI 是可测量的服务质量，SLO 是目标。没有 Trace ID，多服务日志无法对齐。日志必须结构化，并脱敏密码、令牌和证件号。',
        },
        {
          type: 'compare',
          left: {
            title: '可排障信号',
            items: ['结构化日志 + Trace ID', '错误率与尾延迟', '资源饱和度'],
          },
          right: {
            title: '危险日志',
            items: ['打印密码和 Authorization', '没有关联 ID', '只看平均耗时'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：可观测性不是把所有原文都存下来。高基数标签会撑爆指标系统。采样要保留错误和慢请求，不能把故障样本全部丢掉。',
        },
      ],
    },
    {
      id: 'incident-checkout',
      kind: 'incident',
      title: '排障：下单失败但平均耗时正常',
      prompt: '根据指标和日志判断下一步最该看什么。',
      service: 'checkout-api',
      metrics: [
        { label: '平均延迟', value: '82ms', tone: 'ok' },
        { label: 'P99 延迟', value: '4.1s', tone: 'error' },
        { label: '错误率', value: '6.4%', tone: 'error' },
      ],
      logs: [
        { time: '21:10:01', level: 'INFO', message: 'checkout ok latency=70ms' },
        {
          time: '21:10:08',
          level: 'ERROR',
          message: 'payment timeout trace=none user_password=***',
        },
        { time: '21:10:09', level: 'WARN', message: 'pool wait exceeded 3s' },
      ],
      options: [
        {
          id: 'opt-trace-pool',
          label: '按慢请求和连接池等待继续查支付依赖，并给日志补上 Trace ID',
          feedback: '对。平均值正常不能排除尾部超时和下游等待。',
        },
        {
          id: 'opt-ignore-p99',
          label: '平均延迟正常，可以先忽略用户投诉',
          feedback: 'P99 和错误率已经突破可接受范围。',
        },
      ],
      answer: 'opt-trace-pool',
    },
    {
      id: 'code-log-slo',
      kind: 'code',
      title: '动手：脱敏日志与 SLO 判断',
      prompt:
        '实现 `safe_log(event)` / `safeLog(event)`：复制事件对象，若存在 `password` 或 `token` 字段，将其值替换为 `[redacted]`，并保证返回对象带有原有 `traceId`。实现 `slo_ok(error_rate, p99_ms)` / `sloOk`：错误率 <= 0.01 且 p99_ms <= 300 时返回 True。',
      hints: ['不要修改入参对象。', '阈值按题面比较。'],
      python: {
        starter: `def safe_log(event):
    return event


def slo_ok(error_rate, p99_ms):
    return True
`,
        tests: `src = {"traceId": "t1", "password": "secret", "token": "abc", "msg": "login"}
got = safe_log(src)
assert got["password"] == "[redacted]"
assert got["token"] == "[redacted]"
assert got["traceId"] == "t1"
assert src["password"] == "secret"
assert slo_ok(0.01, 300) is True
assert slo_ok(0.02, 100) is False
assert slo_ok(0.0, 301) is False
`,
        solution: `def safe_log(event):
    out = dict(event)
    for key in ("password", "token"):
        if key in out:
            out[key] = "[redacted]"
    return out


def slo_ok(error_rate, p99_ms):
    return error_rate <= 0.01 and p99_ms <= 300
`,
      },
      js: {
        starter: `function safeLog(event) {
  return event;
}

function sloOk(errorRate, p99Ms) {
  return true;
}
`,
        tests: `const src = { traceId: 't1', password: 'secret', token: 'abc', msg: 'login' };
const got = safeLog(src);
if (got.password !== '[redacted]' || got.token !== '[redacted]') throw new Error('redact');
if (got.traceId !== 't1') throw new Error('trace');
if (src.password !== 'secret') throw new Error('mutate');
if (sloOk(0.01, 300) !== true) throw new Error('ok');
if (sloOk(0.02, 100) !== false) throw new Error('err');
if (sloOk(0, 301) !== false) throw new Error('p99');
`,
        solution: `function safeLog(event) {
  const out = { ...event };
  if (Object.prototype.hasOwnProperty.call(out, 'password')) out.password = '[redacted]';
  if (Object.prototype.hasOwnProperty.call(out, 'token')) out.token = '[redacted]';
  return out;
}

function sloOk(errorRate, p99Ms) {
  return errorRate <= 0.01 && p99Ms <= 300;
}
`,
      },
    },
    {
      id: 'recall-observability',
      kind: 'recall',
      title: '遮蔽回忆：三大支柱各回答什么？',
      prompt: '合上讲解后回答：',
      checklist: ['日志、指标、追踪分别擅长什么', '为什么日志必须带 Trace ID 且脱敏'],
    },
    {
      id: 'transfer-slo-budget',
      kind: 'transfer',
      title: '迁移：错误预算被烧光',
      scenario: '本月 SLO 是错误率不超过 1%。连续发布后错误预算已经用完。',
      prompt: '更合理的动作是？',
      options: [
        {
          id: 'opt-freeze-risk',
          label: '暂停高风险发布，优先修稳定性和补观测缺口',
          feedback: '对。错误预算用尽意味着可靠性目标已被突破。',
        },
        {
          id: 'opt-ship-faster',
          label: '继续加速发版，用更多功能抵消投诉',
          feedback: '这会进一步消耗已经见底的可靠性。',
        },
      ],
      answer: 'opt-freeze-risk',
    },
  ],
  review: {
    prompt: '复习可观测性：',
    checklist: ['尾延迟', '脱敏与追踪'],
    questions: [
      {
        id: 'q-high-cardinality',
        prompt: '为什么不要把用户 ID 直接做成指标标签？',
        options: [
          {
            id: 'a-cardinality',
            label: '高基数会让时间序列数量爆炸，成本和查询都会失控',
            feedback: '正确。用户级细节更适合放日志或追踪。',
          },
          {
            id: 'a-id-best',
            label: '用户 ID 是最适合的指标标签，越多越好',
            feedback: '指标系统不适合无限基数。',
          },
        ],
        answer: 'a-cardinality',
      },
    ],
  },
  evidence: {
    task: '完成下单故障判断，并跑通脱敏与 SLO 测试。',
    checklist: ['不忽略 P99', '密码和令牌被替换'],
  },
  sources: ['otel-docs', 'system-design-primer'],
  updatedAt: '2026-12-17',
};

export default lesson;
