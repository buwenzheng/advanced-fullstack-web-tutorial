import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'system-design-cases',
  scenario:
    '面试或评审时被问到短链、动态 Feed 和 AI 对话。有人一上来就画微服务和消息队列，却说不清峰值 QPS、读写比和失败时用户看到什么。方案看起来很大，关键路径却没有容量和取舍。',
  objectives: [
    {
      text: '用容量估算、读写路径和失败降级推演短链、Feed 与 AI 对话，而不是先堆组件',
      evidence: '根据读写特征选择存储与缓存，并写出一条可执行的降级策略',
    },
  ],
  activities: [
    {
      id: 'predict-start-with-kafka',
      kind: 'predict',
      title: '先猜一猜：系统设计为什么不能先画组件图？',
      prompt: '需求只说“做个短链服务”，还没有流量和一致性要求。',
      options: [
        {
          id: 'opt-need-numbers',
          label: '没有容量、读写比和延迟目标，组件选择无法验证是否过度或不足',
          feedback: '对。先澄清约束，再选路径。',
        },
        {
          id: 'opt-components-first',
          label: '先把常见中间件都画上，需求可以后补',
          feedback: '这会把设计变成堆砌。',
        },
      ],
      answer: 'opt-need-numbers',
    },
    {
      id: 'explain-cases',
      kind: 'explain',
      title: '机制拆解：三类系统的关键路径',
      blocks: [
        {
          type: 'text',
          text: '短链是写少读多，核心是短码生成、跳转延迟和防刷。Feed 要在推模式和拉模式之间按关注规模取舍，并用缓存降低热点。AI 对话要管首字延迟、上下文预算、流式输出和失败降级。三者都要先估 QPS、存储增长和峰值，再决定缓存、分片和队列是否必要。',
        },
        {
          type: 'compare',
          left: {
            title: '短链 / Feed',
            items: ['短链重定向要快', 'Feed 热点靠缓存和推拉结合', '写路径保证唯一与幂等'],
          },
          right: {
            title: 'AI 对话',
            items: ['流式降低首字等待', '上下文超预算要裁剪', '模型失败要有兜底答复'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：设计题的完成标准是关键路径、容量和失败模式说得清，不是组件越多越好。安全上短链要防开放重定向和刷量，对话要防把密钥和隐私写进提示词日志。',
        },
      ],
    },
    {
      id: 'audit-feed',
      kind: 'audit',
      title: '审校：Feed 方案',
      prompt: '按“普通用户关注少、少数明星粉丝极多”判定。',
      proposalTitle: '所有作者发帖都立刻推送到每个粉丝收件箱',
      constraints: ['明星粉丝量极大', '普通用户要及时看到关注内容', '高峰不能把写路径打满'],
      items: [
        {
          id: 'item-hybrid',
          title: '普通作者可推，明星作者改拉或混合',
          proposal: '避免一次发帖写出千万收件箱。',
          verdict: 'keep',
          feedback: '这是经典的推拉结合。',
        },
        {
          id: 'item-reject-push-all',
          title: '明星发帖也全量推送',
          proposal: '实现简单。',
          verdict: 'reject',
          feedback: '写放大会把系统打满。',
          recommendedFix: '对大 V 使用拉模式或分层推送。',
        },
        {
          id: 'item-simplify-cache',
          title: '先缓存热点 Feed 页，而不是先上复杂推荐集群',
          proposal: '先保证关注时间线可读。',
          verdict: 'simplify',
          feedback: '先满足核心阅读路径。',
        },
      ],
    },
    {
      id: 'code-capacity',
      kind: 'code',
      title: '动手：跳转缓存与对话降级',
      prompt:
        '实现 `shortlink_store(qps, read_ratio)` / `shortlinkStore`：若 read_ratio >= 0.9 且 qps >= 1000 返回 `cache-aside`，否则返回 `db`。实现 `chat_fallback(model_ok, cached)` / `chatFallback`：模型可用返回 `stream`；模型不可用但有缓存返回 `cached`；否则返回 `busy`。',
      hints: ['按题面阈值判断。', '降级顺序先流式，再缓存，再繁忙。'],
      python: {
        starter: `def shortlink_store(qps, read_ratio):
    return "db"


def chat_fallback(model_ok, cached):
    return "stream"
`,
        tests: `assert shortlink_store(2000, 0.95) == "cache-aside"
assert shortlink_store(100, 0.95) == "db"
assert shortlink_store(2000, 0.5) == "db"
assert chat_fallback(True, False) == "stream"
assert chat_fallback(False, True) == "cached"
assert chat_fallback(False, False) == "busy"
`,
        solution: `def shortlink_store(qps, read_ratio):
    if read_ratio >= 0.9 and qps >= 1000:
        return "cache-aside"
    return "db"


def chat_fallback(model_ok, cached):
    if model_ok:
        return "stream"
    if cached:
        return "cached"
    return "busy"
`,
      },
      js: {
        starter: `function shortlinkStore(qps, readRatio) {
  return 'db';
}

function chatFallback(modelOk, cached) {
  return 'stream';
}
`,
        tests: `if (shortlinkStore(2000, 0.95) !== 'cache-aside') throw new Error('cache');
if (shortlinkStore(100, 0.95) !== 'db') throw new Error('low qps');
if (shortlinkStore(2000, 0.5) !== 'db') throw new Error('write');
if (chatFallback(true, false) !== 'stream') throw new Error('stream');
if (chatFallback(false, true) !== 'cached') throw new Error('cached');
if (chatFallback(false, false) !== 'busy') throw new Error('busy');
`,
        solution: `function shortlinkStore(qps, readRatio) {
  if (readRatio >= 0.9 && qps >= 1000) return 'cache-aside';
  return 'db';
}

function chatFallback(modelOk, cached) {
  if (modelOk) return 'stream';
  if (cached) return 'cached';
  return 'busy';
}
`,
      },
    },
    {
      id: 'recall-cases',
      kind: 'recall',
      title: '遮蔽回忆：三类系统各自的第一瓶颈？',
      prompt: '合上讲解后回答：',
      checklist: ['短链为什么适合缓存', 'AI 对话为什么要流式和降级'],
    },
    {
      id: 'transfer-open-redirect',
      kind: 'transfer',
      title: '迁移：短链可跳到任意 URL',
      scenario: '创建短链时不校验目标地址，任何人都可以生成跳到外部站点的短链。',
      prompt: '上线前至少要补什么？',
      options: [
        {
          id: 'opt-allow-target',
          label: '限制目标协议和域名策略，并记录创建者与点击审计，防止开放跳转被滥用',
          feedback: '对。短链是信任传递，不能无限制跳转。',
        },
        {
          id: 'opt-any-url',
          label: '短链只是跳转，目标地址完全不用管',
          feedback: '开放重定向会被用于钓鱼和绕过检查。',
        },
      ],
      answer: 'opt-allow-target',
    },
  ],
  review: {
    prompt: '复习系统设计推演：',
    checklist: ['先约束后组件', '失败可降级'],
    questions: [
      {
        id: 'q-feed-hybrid',
        prompt: '为什么 Feed 常对大 V 采用拉模式？',
        options: [
          {
            id: 'a-fanout',
            label: '全量推送会造成巨大写放大',
            feedback: '正确。',
          },
          {
            id: 'a-pull-always',
            label: '任何规模的 Feed 都只能拉，不能推',
            feedback: '普通作者仍可能适合推。',
          },
        ],
        answer: 'a-fanout',
      },
    ],
  },
  evidence: {
    task: '完成 Feed 审校，并跑通缓存与对话降级测试。',
    checklist: ['高读短链走缓存', '模型失败时可回退缓存或繁忙提示'],
  },
  sources: ['system-design-primer', 'web-dev-vitals'],
  updatedAt: '2026-12-17',
};

export default lesson;
