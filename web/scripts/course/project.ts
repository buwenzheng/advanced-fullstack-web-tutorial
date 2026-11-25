import type { Project } from './schema.js';

export const CAPSTONE: Project = {
  id: 'capstone',
  title: '贯穿项目：带 AI 助手的知识库应用',
  summary:
    '自选一个业务域（团队文档、课程笔记、客服 FAQ 均可），交付一个可部署的全栈应用：有数据模型和 API、可用的界面、测试与安全防护、可观测与发布流程，并包含一个可评估、可降级的 RAG 问答功能。每个里程碑独立验收，证据保存在本地学习档案中。',
  milestones: [
    {
      id: 'm-workflow',
      title: '可回滚的工作流',
      domain: 'workflow',
      lessons: ['flow-git-history', 'flow-debugging', 'flow-test-feedback'],
      deliverable: '仓库初始化、CI 中运行的第一条测试，以及按功能拆分的提交历史。',
      checklist: ['每个提交只做一件事且信息说明“为什么”', 'CI 在失败测试时阻止合并', '记录一次从复现到修复的调试过程'],
    },
    {
      id: 'm-data-api',
      title: '数据模型与 API',
      domain: 'backend-data',
      lessons: ['data-modeling', 'data-sql', 'data-indexes', 'data-transactions', 'data-api-contract', 'data-auth', 'data-idempotency'],
      deliverable: '文档与问答记录的表结构、迁移脚本，以及带输入校验和授权检查的 REST API。',
      checklist: ['约束（外键、唯一、非空）在数据库层生效', '列表查询有索引并检查过查询计划', '写接口支持 Idempotency-Key', '越权访问有自动化测试'],
    },
    {
      id: 'm-fullstack',
      title: '可用的界面',
      domain: 'fullstack',
      lessons: ['stack-ui-state', 'stack-bff', 'stack-web-performance', 'stack-accessibility'],
      deliverable: '文档列表、详情和问答界面，覆盖加载、错误、空态，并能只用键盘完成主流程。',
      checklist: ['每个请求都有加载/错误/空/成功四种界面', '主流程键盘可达，axe 无严重问题', '记录一次 LCP 或 INP 的测量与改进'],
    },
    {
      id: 'm-quality',
      title: '测试与安全基线',
      domain: 'quality-security',
      lessons: ['qa-test-strategy', 'qa-threat-model', 'qa-web-attacks', 'qa-supply-chain'],
      deliverable: '测试矩阵、数据流图上的威胁模型，以及针对 XSS/注入/越权的回归测试。',
      checklist: ['测试矩阵说明每层测什么、不测什么', '威胁模型标出信任边界与对应防护', '依赖锁定并开启漏洞扫描', '密钥不进入仓库与前端产物'],
    },
    {
      id: 'm-production',
      title: '上线与可观测',
      domain: 'production',
      lessons: ['ops-observability', 'ops-slo', 'ops-resilience', 'ops-release', 'ops-incident'],
      deliverable: '结构化日志与追踪、一个 SLO 和告警、灰度发布与回滚脚本、一次故障演练复盘。',
      checklist: ['请求能用 trace id 串起前后端日志', 'SLO 有明确分母和窗口', '下游调用设置超时与有上限的重试', '演练过一次回滚并记录耗时'],
    },
    {
      id: 'm-ai-feature',
      title: '可评估的 AI 问答',
      domain: 'llm-agent',
      lessons: ['llm-tokens', 'llm-structured-output', 'llm-rag', 'llm-rag-evaluation', 'llm-tool-calling', 'llm-prompt-injection'],
      deliverable: '基于自有文档的 RAG 问答（可用 mock provider），附离线评估集、引用校验和注入护栏。',
      checklist: ['评估集覆盖事实、拒答、引用和注入', '输出经过结构化校验，失败时降级', '工具调用有白名单与参数校验', '记录每次回答的 token 与延迟'],
    },
    {
      id: 'm-ai-coding',
      title: 'AI 协作记录',
      domain: 'ai-coding',
      lessons: ['aic-task-framing', 'aic-context', 'aic-verification', 'aic-diff-review'],
      deliverable: '至少一个由 AI 辅助完成的功能，附任务说明、上下文清单、验证命令和自己的审查意见。',
      checklist: ['任务说明含目标、约束和验收命令', '验证不依赖 AI 的自我声明', '审查发现并处理至少一处问题'],
    },
    {
      id: 'm-design',
      title: '设计决策与答辩',
      domain: 'design-collab',
      lessons: ['arch-modules', 'arch-adr', 'arch-code-review', 'arch-system-design'],
      deliverable: '两份 ADR、一次容量估算，以及面向同伴的 10 分钟架构讲解。',
      checklist: ['ADR 写明被否决的选项及原因', '容量估算给出数量级与瓶颈', '讲解包含一次真实故障或取舍'],
    },
  ],
};
