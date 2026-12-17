import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'api-protocols-evolution',
  scenario:
    '移动端还在用 v1 的 `/articles` 字段 `author`。后端为了“更现代”直接改成嵌套对象 `author.name`，旧客户端全部白屏。另一组内部服务把所有查询都换成可任意深度的 GraphQL，结果一个嵌套查询把数据库打满。',
  objectives: [
    {
      text: '按客户端与查询形态选择 REST/GraphQL/gRPC，并用兼容演进规则保护旧客户端',
      evidence: '审校一份破坏兼容的协议升级方案',
    },
  ],
  activities: [
    {
      id: 'predict-break-field',
      kind: 'predict',
      title: '先猜一猜：直接改字段形状会怎样？',
      prompt: '旧 App 把 `author` 当字符串渲染。服务端未升版本号，直接改成对象。结果是？',
      options: [
        {
          id: 'opt-break-old',
          label: '旧客户端解析失败或显示异常，属于破坏兼容的变更',
          feedback: '对。字段形状变化需要新版本或并行字段过渡。',
        },
        {
          id: 'opt-client-adapt',
          label: '客户端会自动识别新结构',
          feedback: '旧客户端按旧契约编写，不会自动适配。',
        },
      ],
      answer: 'opt-break-old',
    },
    {
      id: 'explain-protocols',
      kind: 'explain',
      title: '机制拆解：协议选型与兼容演进',
      blocks: [
        {
          type: 'text',
          text: 'REST 适合资源清晰、缓存友好的公开 API。GraphQL 适合多端需要灵活字段组合，但必须限制深度、复杂度和批量查询。gRPC 适合内部低延迟、强契约的服务调用。无论哪种协议，兼容演进都遵循：只加可选字段、不改旧字段语义、删除字段要跨版本废弃。',
        },
        {
          type: 'compare',
          left: {
            title: '更适合 REST',
            items: [
              '公开资源与 CDN 缓存',
              '客户端简单、变更要可预期',
              '需要清晰的状态码与幂等语义',
            ],
          },
          right: {
            title: '更适合 GraphQL / gRPC',
            items: ['多端字段组合差异大', '内部服务强类型契约', '但要额外治理深度、超时与版本'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：不要为了追新协议一次性替换全部接口。GraphQL 若没有深度/成本限制，会把灵活查询变成资源消耗入口。破坏性变更必须升版本，并给旧版本留迁移窗口。',
        },
      ],
    },
    {
      id: 'audit-protocol',
      kind: 'audit',
      title: '审校：接口现代化提案',
      prompt: '按“旧移动端仍在线、团队很小”判定。',
      proposalTitle: '本周把全部 REST 换成无深度限制的 GraphQL，并直接改旧字段',
      constraints: ['旧 App 无法强制立刻升级', '公开接口需要可缓存', '后端只有 2 人维护'],
      items: [
        {
          id: 'item-keep-rest',
          title: '公开列表继续提供 REST v1',
          proposal: '旧客户端继续走稳定资源接口。',
          verdict: 'keep',
          feedback: '兼容窗口必须保留。',
        },
        {
          id: 'item-reject-break',
          title: '直接把 author 改成对象',
          proposal: '不升版本，减少同时维护两套字段。',
          verdict: 'reject',
          feedback: '这会立刻打破旧客户端。',
          recommendedFix: '新增 v2 或并行字段，观察后再废弃旧字段。',
        },
        {
          id: 'item-simplify-gql',
          title: '对内提供有深度和成本上限的 GraphQL',
          proposal: '先服务新后台，而不是替换全部公开 API。',
          verdict: 'simplify',
          feedback: '可以试点，但不能无限制开放查询。',
        },
      ],
    },
    {
      id: 'recall-protocol',
      kind: 'recall',
      title: '遮蔽回忆：什么叫兼容变更？',
      prompt: '合上讲解后回答：',
      checklist: ['哪些变更必须升版本', 'GraphQL 为什么要限制深度'],
    },
    {
      id: 'transfer-internal',
      kind: 'transfer',
      title: '迁移：内部推荐服务调用',
      scenario: '两个内部服务高频互调，需要强类型契约和较低开销。',
      prompt: '更合适的选择是？',
      options: [
        {
          id: 'opt-grpc',
          label: '内部用 gRPC/明确 IDL，对外仍保留兼容的 REST',
          feedback: '对。内外协议可以不同。',
        },
        {
          id: 'opt-graphql-public',
          label: '把内部高频互调也改成浏览器随意拼的深层 GraphQL',
          feedback: '内部高频调用更需要稳定契约和成本上限。',
        },
      ],
      answer: 'opt-grpc',
    },
  ],
  review: {
    prompt: '复习协议演进：',
    checklist: ['只做兼容加法', '破坏性变更升版本'],
    questions: [
      {
        id: 'q-optional-field',
        prompt: '给响应增加一个可选新字段，通常算哪类变更？',
        options: [
          {
            id: 'a-compatible',
            label: '兼容变更，旧客户端可忽略未知字段',
            feedback: '正确，前提是旧字段语义不变。',
          },
          {
            id: 'a-breaking',
            label: '一定是破坏性变更，必须立刻废弃 v1',
            feedback: '加可选字段通常可兼容。',
          },
        ],
        answer: 'a-compatible',
      },
    ],
  },
  evidence: {
    task: '完成协议升级审校，写出一条兼容演进规则。',
    checklist: ['驳回直接改旧字段', '保留旧版本窗口'],
  },
  sources: ['mdn-http', 'rfc-9110-http'],
  updatedAt: '2026-12-17',
};

export default lesson;
