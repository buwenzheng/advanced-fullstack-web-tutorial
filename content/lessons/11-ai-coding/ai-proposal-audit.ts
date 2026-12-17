import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'ai-proposal-audit',
  scenario:
    '只是给内部后台加一个导出按钮，模型方案却是：上微服务、Kafka、向量库和独立推荐集群。预算、流量和团队规模都对不上。若照单全收，交付会被基础设施拖死。',
  objectives: [
    {
      text: '按流量、预算、团队和失败模式审校 AI 方案，保留必要设计，驳回过度架构',
      evidence: '对一份华丽但过重的提案做出保留/精简/驳回裁决',
    },
  ],
  activities: [
    {
      id: 'predict-overbuild',
      kind: 'predict',
      title: '先猜一猜：方案越完整越好吗？',
      prompt: '内部工具日活几十人。模型建议先上事件总线和多区域集群。',
      options: [
        {
          id: 'opt-overkill',
          label: '超出当前约束的组件会增加故障面和交付成本，应先做减法',
          feedback: '对。完整不等于合适。',
        },
        {
          id: 'opt-always-scale',
          label: '只要组件先进，任何规模都应该先上',
          feedback: '架构要匹配真实负载和团队能力。',
        },
      ],
      answer: 'opt-overkill',
    },
    {
      id: 'explain-audit',
      kind: 'explain',
      title: '机制拆解：用约束审方案，而不是用气势',
      blocks: [
        {
          type: 'text',
          text: '审校先列出约束：用户量、延迟、预算、合规、团队人数。再看方案是否解决当前问题、是否引入不必要的分布式复杂度、失败时如何降级。合理部分保留，可延后的精简，违反约束的驳回并给出替代。',
        },
        {
          type: 'compare',
          left: {
            title: '值得保留',
            items: ['直接解决当前缺陷', '失败模式清楚', '团队能运维'],
          },
          right: {
            title: '应当削减',
            items: ['为未来想象的规模预支复杂度', '没有容量依据', '把安全问题用新中间件掩盖'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：不要因为方案来自模型就默认专业。也不要为了反对而反对：真正降低风险的小改动应保留。',
        },
      ],
    },
    {
      id: 'audit-export',
      kind: 'audit',
      title: '审校：导出功能方案',
      prompt: '按“内部后台、日活 < 100、两人维护”判定。',
      proposalTitle: '导出功能先建设事件驱动微服务和向量检索',
      constraints: ['两周内可用', '导出要做权限校验', '不能新增无人维护的集群'],
      items: [
        {
          id: 'item-authz-export',
          title: '导出接口做角色校验和审计',
          proposal: '管理员才能导出，并记录谁导出了什么。',
          verdict: 'keep',
          feedback: '这是当前必须有的安全控制。',
        },
        {
          id: 'item-reject-kafka',
          title: '为导出先上 Kafka 和独立微服务',
          proposal: '以后扩展更方便。',
          verdict: 'reject',
          feedback: '当前规模不需要，运维成本过高。',
          recommendedFix: '在现有应用里做受控导出任务。',
        },
        {
          id: 'item-simplify-queue',
          title: '若导出较慢，先用现有数据库任务表，而不是新总线',
          proposal: '异步生成文件即可。',
          verdict: 'simplify',
          feedback: '先用团队已能维护的队列方式。',
        },
      ],
    },
    {
      id: 'code-fit',
      kind: 'code',
      title: '动手：按约束给方案打分',
      prompt:
        '实现 `proposal_fit(dau, needs_new_cluster, has_authz)` / `proposalFit`：若没有 authz 返回 `reject`；若 dau < 1000 且 needs_new_cluster 返回 `simplify`；否则返回 `keep`。',
      hints: ['安全缺失优先驳回。', '小流量却要新集群则精简。'],
      python: {
        starter: `def proposal_fit(dau, needs_new_cluster, has_authz):
    return "keep"
`,
        tests: `assert proposal_fit(50, False, True) == "keep"
assert proposal_fit(50, True, True) == "simplify"
assert proposal_fit(5000, True, True) == "keep"
assert proposal_fit(50, False, False) == "reject"
`,
        solution: `def proposal_fit(dau, needs_new_cluster, has_authz):
    if not has_authz:
        return "reject"
    if dau < 1000 and needs_new_cluster:
        return "simplify"
    return "keep"
`,
      },
      js: {
        starter: `function proposalFit(dau, needsNewCluster, hasAuthz) {
  return 'keep';
}
`,
        tests: `if (proposalFit(50, false, true) !== 'keep') throw new Error('keep');
if (proposalFit(50, true, true) !== 'simplify') throw new Error('simplify');
if (proposalFit(5000, true, true) !== 'keep') throw new Error('scale');
if (proposalFit(50, false, false) !== 'reject') throw new Error('authz');
`,
        solution: `function proposalFit(dau, needsNewCluster, hasAuthz) {
  if (!hasAuthz) return 'reject';
  if (dau < 1000 && needsNewCluster) return 'simplify';
  return 'keep';
}
`,
      },
    },
    {
      id: 'recall-audit',
      kind: 'recall',
      title: '遮蔽回忆：审校先问哪三类约束？',
      prompt: '合上讲解后回答：',
      checklist: ['为什么安全缺失应直接驳回', '精简和驳回有什么差别'],
    },
    {
      id: 'transfer-rag',
      kind: 'transfer',
      title: '迁移：给帮助中心加搜索',
      scenario: '文档只有 80 篇。模型建议先上向量库、重排模型和独立检索服务。',
      prompt: '更合适的第一版是？',
      options: [
        {
          id: 'opt-simple-search',
          label: '先用现有数据库全文检索或简单关键词，确认召回不够再升级',
          feedback: '对。规模不够时先验证需求。',
        },
        {
          id: 'opt-full-rag',
          label: '直接按完整 RAG 平台建设，避免以后返工',
          feedback: '当前规模会把简单搜索做成平台工程。',
        },
      ],
      answer: 'opt-simple-search',
    },
  ],
  review: {
    prompt: '复习方案审校：',
    checklist: ['约束', '减法'],
    questions: [
      {
        id: 'q-keep-part',
        prompt: '一份方案里既有必要鉴权，又有过度集群，应如何处理？',
        options: [
          {
            id: 'a-split-verdict',
            label: '保留鉴权，驳回或精简过度集群，而不是整单通过或整单否定',
            feedback: '正确。',
          },
          {
            id: 'a-all-or-nothing',
            label: '要么全部接受，要么全部丢掉',
            feedback: '审校应按条目裁决。',
          },
        ],
        answer: 'a-split-verdict',
      },
    ],
  },
  evidence: {
    task: '完成导出方案审校，并跑通适配判断测试。',
    checklist: ['驳回当前规模下的新集群', '缺少鉴权时返回 reject'],
  },
  sources: ['system-design-primer', 'anthropic-agents'],
  updatedAt: '2026-12-17',
};

export default lesson;
