import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'perf-profiling-bottlenecks',
  scenario:
    '首页平均打开时间看起来还行，但活动开始后一部分用户要等 6 秒。团队先加了两台应用机器，延迟几乎没变。后来才发现连接池排队和一条未走索引的慢查询才是主因。',
  objectives: [
    {
      text: '沿前端、网关、连接池、慢 SQL 和内存逐段定位瓶颈，并用 P95/P99 而不是平均值判断体验',
      evidence: '根据分段耗时找出当前主瓶颈，并给出下一步测量动作',
    },
  ],
  activities: [
    {
      id: 'predict-scale-first',
      kind: 'predict',
      title: '先猜一猜：加机器为什么可能没用？',
      prompt: 'P99 很高。应用 CPU 只有 30%，数据库却在排队。先扩应用实例。',
      options: [
        {
          id: 'opt-wrong-layer',
          label: '瓶颈若在数据库或连接池，加应用机器可能让下游更堵',
          feedback: '对。先定位最慢的一段，再决定扩哪里。',
        },
        {
          id: 'opt-more-always',
          label: '任何慢请求都可以通过加应用机器解决',
          feedback: '下游饱和时加应用只会放大排队。',
        },
      ],
      answer: 'opt-wrong-layer',
    },
    {
      id: 'explain-perf',
      kind: 'explain',
      title: '机制拆解：分段测量与尾延迟',
      blocks: [
        {
          type: 'text',
          text: '性能问题先定义慢在哪：首屏资源、接口等待、连接池获取、SQL 执行还是内存回收。用追踪看每一跳耗时，用剖析看 CPU 热点。平均值会掩盖尾部。压测要接近真实流量形状，并观察饱和点，而不是只看空载最快一次。',
        },
        {
          type: 'flow',
          caption: '一次慢请求的分段',
          nodes: ['浏览器下载与渲染', '网关与应用排队', '获取数据库连接', '执行 SQL', '序列化返回'],
        },
        {
          type: 'compare',
          left: {
            title: '有效定位',
            items: ['看 P95/P99', '按段拆耗时', '对照饱和资源'],
          },
          right: {
            title: '盲目优化',
            items: ['只看平均', '先改代码再测量', '到处加缓存却不验证命中'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：没有基线的优化无法证明变好。缓存、索引和扩容都有代价，必须对着测量结果选择。',
        },
      ],
    },
    {
      id: 'sim-bottleneck-scale',
      kind: 'simulator',
      title: '推演：限流保护 vs 无熔断重试雪崩',
      simulator: 'arch-scale',
      presetId: 'arch-healthy',
      failureMode: 'arch-retry-storm',
      prompt: '对比下游出现慢查询/抖动时，开启限流与熔断保护，与盲目放任客户端重试放大队列的区别。',
      explorationGoal: '确认下游瓶颈未解除前，单纯加并发或无保护重试只会扩大 P99 尾延迟与错误率。',
    },
    {
      id: 'incident-p99',
      kind: 'incident',
      title: '排障：活动开始后的尾延迟',
      prompt: '根据分段耗时判断主瓶颈。',
      service: 'home-api',
      metrics: [
        { label: '应用 CPU', value: '28%', tone: 'ok' },
        { label: '连接池等待 P99', value: '2.8s', tone: 'error' },
        { label: 'SQL 执行 P99', value: '1.9s', tone: 'warn' },
      ],
      logs: [
        { time: '20:00:01', level: 'INFO', message: 'scale out app replicas 2 -> 4' },
        { time: '20:05:11', level: 'WARN', message: 'db pool wait 2800ms' },
        { time: '20:05:12', level: 'ERROR', message: 'slow query seq scan articles filter' },
      ],
      options: [
        {
          id: 'opt-db-pool',
          label: '先查慢查询和连接池上限，而不是继续只扩应用',
          feedback: '对。应用 CPU 不高，等待集中在池和 SQL。',
        },
        {
          id: 'opt-more-app',
          label: '再加 4 台应用机器，直到 P99 下降',
          feedback: '下游已饱和，继续加应用帮助有限。',
        },
      ],
      answer: 'opt-db-pool',
    },
    {
      id: 'code-bottleneck',
      kind: 'code',
      title: '动手：找出最慢的一段',
      prompt:
        '实现 `main_bottleneck(spans)` / `mainBottleneck(spans)`。`spans` 是 `{name, ms}` 列表，返回耗时最大的 name；若并列，返回先出现的那个。空列表返回空字符串。再实现 `tail_slow(p99_ms, budget_ms)` / `tailSlow`：p99 大于 budget 返回 True。',
      hints: ['遍历时只在更大时更新。', '空列表单独处理。'],
      python: {
        starter: `def main_bottleneck(spans):
    return "app"


def tail_slow(p99_ms, budget_ms):
    return False
`,
        tests: `spans = [{"name": "cdn", "ms": 40}, {"name": "pool", "ms": 2800}, {"name": "sql", "ms": 1900}]
assert main_bottleneck(spans) == "pool"
assert main_bottleneck([]) == ""
assert main_bottleneck([{"name": "a", "ms": 10}, {"name": "b", "ms": 10}]) == "a"
assert tail_slow(600, 300) is True
assert tail_slow(200, 300) is False
`,
        solution: `def main_bottleneck(spans):
    if not spans:
        return ""
    best = spans[0]
    for span in spans[1:]:
        if span["ms"] > best["ms"]:
            best = span
    return best["name"]


def tail_slow(p99_ms, budget_ms):
    return p99_ms > budget_ms
`,
      },
      js: {
        starter: `function mainBottleneck(spans) {
  return 'app';
}

function tailSlow(p99Ms, budgetMs) {
  return false;
}
`,
        tests: `const spans = [{ name: 'cdn', ms: 40 }, { name: 'pool', ms: 2800 }, { name: 'sql', ms: 1900 }];
if (mainBottleneck(spans) !== 'pool') throw new Error('pool');
if (mainBottleneck([]) !== '') throw new Error('empty');
if (mainBottleneck([{ name: 'a', ms: 10 }, { name: 'b', ms: 10 }]) !== 'a') throw new Error('tie');
if (tailSlow(600, 300) !== true) throw new Error('slow');
if (tailSlow(200, 300) !== false) throw new Error('ok');
`,
        solution: `function mainBottleneck(spans) {
  if (spans.length === 0) return '';
  let best = spans[0];
  for (const span of spans.slice(1)) {
    if (span.ms > best.ms) best = span;
  }
  return best.name;
}

function tailSlow(p99Ms, budgetMs) {
  return p99Ms > budgetMs;
}
`,
      },
    },
    {
      id: 'recall-perf',
      kind: 'recall',
      title: '遮蔽回忆：为什么要先测量再扩容？',
      prompt: '合上讲解后回答：',
      checklist: ['P99 和平均值差在哪', '连接池等待为什么会表现为接口慢'],
    },
    {
      id: 'transfer-memory',
      kind: 'transfer',
      title: '迁移：延迟呈锯齿上升',
      scenario: '接口延迟每隔一段时间突然升高再下降，同时内存曲线也呈锯齿。CPU 并不高。',
      prompt: '下一步更该查什么？',
      options: [
        {
          id: 'opt-gc',
          label: '查内存泄漏或垃圾回收停顿，并对照尾延迟时间点',
          feedback: '对。锯齿内存和周期性卡顿常一起出现。',
        },
        {
          id: 'opt-cdn-only',
          label: '只把静态资源再缓存一层，不必看进程内存',
          feedback: '现象更像运行时停顿，而不是静态资源下载。',
        },
      ],
      answer: 'opt-gc',
    },
  ],
  review: {
    prompt: '复习性能定位：',
    checklist: ['分段', '尾延迟'],
    questions: [
      {
        id: 'q-load-test',
        prompt: '为什么空载时很快，不能证明高峰也很快？',
        options: [
          {
            id: 'a-saturation',
            label: '排队和饱和通常在并发升高后才出现',
            feedback: '正确。',
          },
          {
            id: 'a-empty-enough',
            label: '单次空载耗时就能代表所有用户体验',
            feedback: '高峰体验取决于排队和资源上限。',
          },
        ],
        answer: 'a-saturation',
      },
    ],
  },
  evidence: {
    task: '完成尾延迟故障判断，并跑通瓶颈定位测试。',
    checklist: ['识别连接池/慢 SQL', '并列时返回先出现的段'],
  },
  sources: ['web-dev-vitals', 'otel-docs'],
  updatedAt: '2026-12-17',
};

export default lesson;
