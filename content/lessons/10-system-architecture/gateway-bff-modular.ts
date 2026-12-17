import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'gateway-bff-modular',
  scenario:
    '团队只有 4 个人，却按“流行架构”拆了 12 个微服务。一次改下单流程要同时发 5 个仓库，本地联调靠手工起全套服务。前端还要自己拼多个内部接口，鉴权逻辑散落各处。',
  objectives: [
    {
      text: '按团队规模和边界选择模块化单体、网关与 BFF，避免过早拆成大量微服务',
      evidence: '审校拆分提案，并判断请求该由网关还是 BFF 聚合',
    },
  ],
  activities: [
    {
      id: 'predict-split-early',
      kind: 'predict',
      title: '先猜一猜：小团队过早拆微服务最常见的代价是什么？',
      prompt: '4 人团队拆出 12 个服务，每个服务独立发布。',
      options: [
        {
          id: 'opt-coord-cost',
          label: '联调、发布、观测和数据一致性成本迅速超过拆分收益',
          feedback: '对。边界不清时，分布式只会放大协作成本。',
        },
        {
          id: 'opt-always-faster',
          label: '服务越多，交付一定越快',
          feedback: '没有独立团队和清晰边界时，拆分通常更慢。',
        },
      ],
      answer: 'opt-coord-cost',
    },
    {
      id: 'explain-modular',
      kind: 'explain',
      title: '机制拆解：模块边界、网关与 BFF',
      blocks: [
        {
          type: 'text',
          text: '模块化单体在一个部署单元里保持清晰模块边界。API 网关负责入口鉴权、限流和路由。BFF 为某一类客户端聚合接口，避免浏览器直接编排一堆内部服务。只有当模块已经独立变化、独立扩展，并且团队能承担运维成本时，再拆成服务。',
        },
        {
          type: 'compare',
          left: {
            title: '更适合先这样做',
            items: ['模块化单体', '统一网关', '按客户端需要再加 BFF'],
          },
          right: {
            title: '过早拆分信号',
            items: ['一次需求改很多仓库', '本地必须起全套服务', '没有独立扩缩容需求'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：网关不是业务垃圾桶。BFF 也不应绕过核心鉴权。拆分决策要看痛点，而不是看架构图是否时髦。',
        },
      ],
    },
    {
      id: 'audit-split',
      kind: 'audit',
      title: '审校：微服务拆分提案',
      prompt: '按“4 人团队、日活尚未需要独立扩缩容”判定。',
      proposalTitle: '本季度拆成 12 个微服务并上服务网格',
      constraints: ['先保证交付速度', '鉴权入口要统一', '不要为拆而拆'],
      items: [
        {
          id: 'item-modular',
          title: '先把单体按订单/账户/内容划清模块',
          proposal: '模块间通过明确接口交互。',
          verdict: 'keep',
          feedback: '这为以后真要拆分准备边界。',
        },
        {
          id: 'item-reject-mesh',
          title: '立刻上 12 个服务和服务网格',
          proposal: '先把架构做完整。',
          verdict: 'reject',
          feedback: '当前团队规模和流量撑不起这套复杂度。',
          recommendedFix: '先模块化单体 + 网关。',
        },
        {
          id: 'item-simplify-bff',
          title: '若移动端聚合需求明确，再加一个薄 BFF',
          proposal: '不要先建多个 BFF。',
          verdict: 'simplify',
          feedback: 'BFF 按真实客户端痛点增加。',
        },
      ],
    },
    {
      id: 'code-route',
      kind: 'code',
      title: '动手：入口职责划分',
      prompt:
        '实现 `owner_of(path)` / `ownerOf(path)`：`/api/` 开头返回 `gateway`；`/mobile/home` 返回 `bff`；`/internal/` 开头返回 `service`；其他返回 `web`。',
      hints: ['按前缀判断。', '更具体的路径先匹配。'],
      python: {
        starter: `def owner_of(path):
    return "web"
`,
        tests: `assert owner_of("/api/orders") == "gateway"
assert owner_of("/mobile/home") == "bff"
assert owner_of("/internal/stock") == "service"
assert owner_of("/about") == "web"
`,
        solution: `def owner_of(path):
    if path.startswith("/api/"):
        return "gateway"
    if path == "/mobile/home":
        return "bff"
    if path.startswith("/internal/"):
        return "service"
    return "web"
`,
      },
      js: {
        starter: `function ownerOf(path) {
  return 'web';
}
`,
        tests: `if (ownerOf('/api/orders') !== 'gateway') throw new Error('gw');
if (ownerOf('/mobile/home') !== 'bff') throw new Error('bff');
if (ownerOf('/internal/stock') !== 'service') throw new Error('svc');
if (ownerOf('/about') !== 'web') throw new Error('web');
`,
        solution: `function ownerOf(path) {
  if (path.startsWith('/api/')) return 'gateway';
  if (path === '/mobile/home') return 'bff';
  if (path.startsWith('/internal/')) return 'service';
  return 'web';
}
`,
      },
    },
    {
      id: 'recall-modular',
      kind: 'recall',
      title: '遮蔽回忆：什么时候才值得拆服务？',
      prompt: '合上讲解后回答：',
      checklist: ['网关和 BFF 分别解决什么', '模块化单体为什么不是落后'],
    },
    {
      id: 'transfer-mobile',
      kind: 'transfer',
      title: '迁移：移动端首页要拼 6 个接口',
      scenario: 'App 首页串行调用账户、订单、推荐等内部接口，弱网下很慢。',
      prompt: '更合适的演进是？',
      options: [
        {
          id: 'opt-bff',
          label: '增加面向移动端的 BFF 做聚合和裁剪，内部模块先保持清晰',
          feedback: '对。这是 BFF 的典型场景。',
        },
        {
          id: 'opt-split-all',
          label: '先把 6 个接口各自拆成独立微服务',
          feedback: '聚合问题不必先靠拆服务解决。',
        },
      ],
      answer: 'opt-bff',
    },
  ],
  review: {
    prompt: '复习架构演进：',
    checklist: ['先边界后拆分', '网关统一入口'],
    questions: [
      {
        id: 'q-gateway-auth',
        prompt: '网关做了登录校验后，内部服务还要不要做授权？',
        options: [
          {
            id: 'a-still-authz',
            label: '要。网关不能代替对象级和功能级授权',
            feedback: '正确。',
          },
          {
            id: 'a-gateway-enough',
            label: '不用。进了内网的请求都可以信任',
            feedback: '内部调用同样可能越权。',
          },
        ],
        answer: 'a-still-authz',
      },
    ],
  },
  evidence: {
    task: '完成拆分审校，并跑通入口职责测试。',
    checklist: ['驳回过早微服务化', '移动端首页走 BFF'],
  },
  sources: ['system-design-primer', 'mdn-http'],
  updatedAt: '2026-12-17',
};

export default lesson;
