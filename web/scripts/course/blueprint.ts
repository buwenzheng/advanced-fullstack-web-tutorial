import type { Concept, Domain, DomainId, LessonSummary, Tier } from './schema.js';

export const DOMAINS: Domain[] = [
  {
    id: 'workflow',
    title: '编程工作流',
    short: '工作流',
    summary: 'Git、调试、测试反馈和终端：每天都在用、却最常被跳过的基本功。',
    outcome: '能把一个小需求拆成可回滚的提交，用复现—假设—验证的循环定位缺陷。',
    evidence: '一组带测试的提交记录和一份缺陷定位笔记。',
    boundary: '不覆盖具体 IDE 与 Git 托管平台的操作细节。',
  },
  {
    id: 'cs-web',
    title: '计算机与 Web 基础',
    short: 'CS/Web',
    summary: '数据表示、并发、事件循环、HTTP、浏览器安全与渲染。',
    outcome: '能追踪一次请求从浏览器到服务器再回到屏幕的全过程，并指出瓶颈和失败点。',
    evidence: '一份带时间线的请求追踪与瓶颈解释。',
    boundary: '不深入操作系统内核实现与网络协议栈源码。',
  },
  {
    id: 'algorithms',
    title: '算法与数据结构',
    short: '算法',
    summary: '按可迁移的解题模式组织：先判断用哪种模式，再写出不变量。',
    outcome: '能为陌生问题选择合适模式，写出正确实现并说明复杂度。',
    evidence: '通过测试的实现及复杂度、边界用例说明。',
    boundary: '不以竞赛题量为目标；高级图论与数论只作参考。',
  },
  {
    id: 'backend-data',
    title: '数据与后端',
    short: '后端数据',
    summary: '关系模型、SQL、索引、事务、API 契约、认证授权、幂等和缓存。',
    outcome: '能交付一个有约束、有契约测试、在重试和并发下行为正确的服务。',
    evidence: '迁移脚本、契约测试和一次并发/重试故障演练记录。',
    boundary: '不覆盖特定云数据库的运维操作。',
  },
  {
    id: 'fullstack',
    title: '全栈产品工程',
    short: '全栈',
    summary: '界面状态、前后端契约、渲染模式、性能、可访问性与实时通信。',
    outcome: '能端到端交付一个可用的功能，并解释数据如何从存储流到界面。',
    evidence: '一个可演示的功能切片和端到端数据流说明。',
    boundary: '不教单一框架的 API 细节；框架只是载体。',
  },
  {
    id: 'quality-security',
    title: '测试与安全',
    short: '质量安全',
    summary: '测试分层、威胁建模、常见 Web 攻击、密钥与依赖供应链。',
    outcome: '能为功能选择测试层级，识别主要威胁并给出可验证的防护。',
    evidence: '测试矩阵、威胁模型和至少一条安全回归测试。',
    boundary: '不覆盖渗透测试工具链与合规认证流程。',
  },
  {
    id: 'production',
    title: '生产工程',
    short: '生产',
    summary: '可观测性、SLO、韧性、限流、发布回滚与事故响应。',
    outcome: '能让服务在部分故障下仍可控，并用数据判断何时回滚。',
    evidence: 'SLO 定义、一份仪表盘草图、灰度与回滚演练和事故复盘。',
    boundary: '不绑定特定云厂商或监控产品。',
  },
  {
    id: 'ai-coding',
    title: 'AI Coding',
    short: 'AI Coding',
    summary: '把 AI 当作需要明确任务、上下文、权限和验收的协作者。',
    outcome: '能用 AI 完成真实改动，并独立验证、审查和回滚它的产出。',
    evidence: '一次 AI 协作记录：任务说明、上下文选择、验证命令与审查意见。',
    boundary: '具体工具与模型会变化；课程只教稳定的方法和检查点。',
  },
  {
    id: 'llm-agent',
    title: 'LLM 与 Agent 工程',
    short: 'LLM',
    summary: 'Token 与上下文、结构化输出、检索、RAG 评估、工具调用、Agent 与护栏。',
    outcome: '能设计可评估、可追踪、成本可控并可降级的 LLM 功能。',
    evidence: '离线评估集、失败分类和护栏测试结果。',
    boundary: '不训练模型；供应商 SDK 用 mock 代替，机制知识与厂商实践分离。',
  },
  {
    id: 'design-collab',
    title: '软件设计与协作',
    short: '设计协作',
    summary: '模块边界、ADR、代码评审、系统设计估算与一致性取舍。',
    outcome: '能用证据做工程取舍，写出他人可审阅、可反驳的决策记录。',
    evidence: '一份 ADR、一次代码评审意见和一份容量估算。',
    boundary: '不覆盖组织管理与职级晋升话题。',
  },
];

type Row = {
  id: string;
  concept: string;
  title: string;
  lede: string;
  minutes: number;
  tier: Tier;
  ready?: boolean;
  after?: string[];
};

const ROWS: Record<DomainId, Row[]> = {
  workflow: [
    { id: 'flow-git-history', concept: 'flow.git-history', title: 'Git：用小提交讲清变更', lede: '每个提交只做一件事，才能审查、二分和回滚。', minutes: 15, tier: 'core' },
    { id: 'flow-debugging', concept: 'flow.debugging', title: '调试：先复现，再假设', lede: '把“改改试试”换成可证伪的假设和最小复现。', minutes: 18, tier: 'core' },
    { id: 'flow-test-feedback', concept: 'flow.test-feedback', title: '测试是最快的反馈回路', lede: '先写会失败的测试，再让它通过。', minutes: 16, tier: 'core', after: ['flow.debugging'] },
    { id: 'flow-terminal', concept: 'flow.terminal', title: '终端与管道排障', lede: '用小工具组合回答“哪里出了问题”。', minutes: 14, tier: 'elective' },
  ],
  'cs-web': [
    { id: 'cs-encoding', concept: 'cs.encoding', title: '数据表示：字节、编码与浮点', lede: '乱码、精度丢失和长度不一致都来自同一件事：表示方式。', minutes: 16, tier: 'core' },
    { id: 'cs-concurrency', concept: 'cs.concurrency', title: '进程、线程与竞态', lede: '共享可变状态 + 交错执行 = 偶现缺陷。', minutes: 18, tier: 'core' },
    { id: 'cs-event-loop', concept: 'cs.event-loop', title: '事件循环：宏任务与微任务', lede: '预测 JavaScript 回调的执行顺序。', minutes: 16, tier: 'core', after: ['cs.concurrency'] },
    { id: 'cs-http', concept: 'cs.http', title: '一次 HTTP 请求的完整链路', lede: '从 DNS 到响应体，每一段都可能慢或失败。', minutes: 18, tier: 'core' },
    { id: 'cs-browser-security', concept: 'cs.browser-security', title: '同源、CORS 与 Cookie', lede: 'CORS 保护的是用户，不是你的服务器。', minutes: 18, tier: 'core', after: ['cs.http'] },
    { id: 'cs-rendering', concept: 'cs.rendering', title: '浏览器渲染流水线', lede: '样式、布局、绘制、合成：哪一步被你触发了？', minutes: 16, tier: 'core' },
    { id: 'cs-memory', concept: 'cs.memory', title: '内存、引用与泄漏', lede: '垃圾回收只回收不可达对象。', minutes: 14, tier: 'elective' },
    { id: 'cs-dns-cdn', concept: 'cs.dns-cdn', title: 'DNS 与 CDN 缓存', lede: '“我已经发布了，为什么用户还看到旧版？”', minutes: 14, tier: 'elective', after: ['cs.http'] },
  ],
  algorithms: [
    { id: 'algo-complexity', concept: 'algo.complexity', title: '复杂度：估算增长，而不是计时', lede: '输入翻倍时，耗时怎样变化？', minutes: 15, tier: 'core' },
    { id: 'algo-hash-map', concept: 'algo.hash-map', title: '哈希表：用空间换查找', lede: '把“再扫一遍”变成一次查表。', minutes: 15, tier: 'core', after: ['algo.complexity'] },
    { id: 'algo-stack-queue', concept: 'algo.stack-queue', title: '栈与队列：处理顺序决定结构', lede: '最近的先处理，还是最早的先处理？', minutes: 15, tier: 'core', after: ['algo.complexity'] },
    { id: 'algo-binary-search', concept: 'algo.binary-search', title: '二分查找：守住不变量', lede: '边界写错一位，就会死循环或漏解。', minutes: 16, tier: 'core', after: ['algo.complexity'] },
    { id: 'algo-two-pointers', concept: 'algo.two-pointers', title: '双指针：利用有序性剪枝', lede: '每一步都排除一批不可能的组合。', minutes: 15, tier: 'core', after: ['algo.complexity'] },
    { id: 'algo-sliding-window', concept: 'algo.sliding-window', title: '滑动窗口：让边界跟着约束移动', lede: '右端扩张，约束破坏时持续收缩左端。', minutes: 12, tier: 'core', ready: true, after: ['algo.two-pointers'] },
    { id: 'algo-recursion', concept: 'algo.recursion', title: '递归与树遍历', lede: '相信子问题，写清基线条件。', minutes: 18, tier: 'core', after: ['algo.stack-queue'] },
    { id: 'algo-heap', concept: 'algo.heap', title: '堆与 Top-K', lede: '只关心最大的 K 个，就不必全排序。', minutes: 15, tier: 'core', after: ['algo.recursion'] },
    { id: 'algo-graph-search', concept: 'algo.graph-search', title: '图搜索：BFS 与 DFS', lede: '队列给出最短步数，栈给出一条完整路径。', minutes: 18, tier: 'core', after: ['algo.stack-queue', 'algo.recursion'] },
    { id: 'algo-backtracking', concept: 'algo.backtracking', title: '回溯：枚举加剪枝', lede: '做选择、递归、撤销选择。', minutes: 18, tier: 'elective', after: ['algo.recursion'] },
    { id: 'algo-dynamic-programming', concept: 'algo.dynamic-programming', title: '动态规划：定义状态与转移', lede: '把重复的子问题记下来。', minutes: 20, tier: 'core', after: ['algo.recursion'] },
    { id: 'algo-lru', concept: 'algo.lru', title: 'LRU 缓存：组合数据结构', lede: '哈希表负责找，有序结构负责淘汰。', minutes: 16, tier: 'elective', after: ['algo.hash-map'] },
  ],
  'backend-data': [
    { id: 'data-modeling', concept: 'data.modeling', title: '关系建模与约束', lede: '让数据库替你拒绝不合法的数据。', minutes: 16, tier: 'core' },
    { id: 'data-sql', concept: 'data.sql', title: 'SQL：连接与聚合', lede: 'JOIN 会放大行数，GROUP BY 会折叠行数。', minutes: 18, tier: 'core', after: ['data.modeling'] },
    { id: 'data-indexes', concept: 'data.indexes', title: '索引与查询计划', lede: '索引是否被用，要看计划，不要猜。', minutes: 18, tier: 'core', after: ['data.sql', 'algo.binary-search'] },
    { id: 'data-transactions', concept: 'data.transactions', title: '事务与隔离级别', lede: '“先读再写”在并发下会丢更新。', minutes: 18, tier: 'core', after: ['data.sql', 'cs.concurrency'] },
    { id: 'data-api-contract', concept: 'data.api-contract', title: 'API 契约与输入校验', lede: '在边界处校验一次，内部就能信任类型。', minutes: 16, tier: 'core', after: ['cs.http'] },
    { id: 'data-auth', concept: 'data.auth', title: '认证与授权', lede: '“你是谁”和“你能做什么”是两道检查。', minutes: 18, tier: 'core', after: ['data.api-contract', 'cs.browser-security'] },
    { id: 'data-idempotency', concept: 'data.idempotency', title: '幂等与安全重试', lede: '网络会超时，客户端会重试，扣款不能发生两次。', minutes: 16, tier: 'core', after: ['data.transactions'] },
    { id: 'data-cache', concept: 'data.cache', title: '缓存策略与失效', lede: '缓存加速读取，也制造了第二份可能过期的真相。', minutes: 16, tier: 'core', after: ['data.sql'] },
    { id: 'data-queue', concept: 'data.queue', title: '消息队列与异步处理', lede: '至少一次投递意味着消费者必须能处理重复。', minutes: 16, tier: 'elective', after: ['data.idempotency'] },
  ],
  fullstack: [
    { id: 'stack-ui-state', concept: 'stack.ui-state', title: '界面状态：加载、错误与空态', lede: '一个请求至少有四种界面状态。', minutes: 15, tier: 'core' },
    { id: 'stack-bff', concept: 'stack.bff', title: '前后端契约与 BFF', lede: '让后端为界面需要的形状负责。', minutes: 16, tier: 'core', after: ['data.api-contract', 'stack.ui-state'] },
    { id: 'stack-rendering-modes', concept: 'stack.rendering-modes', title: 'CSR、SSR 与流式渲染', lede: '在哪里生成 HTML，决定了首屏和交互的时间。', minutes: 16, tier: 'core', after: ['cs.rendering'] },
    { id: 'stack-web-performance', concept: 'stack.web-performance', title: 'Web 性能：先测量再优化', lede: 'LCP、INP、CLS 各自对应不同的问题。', minutes: 16, tier: 'core', after: ['cs.rendering'] },
    { id: 'stack-accessibility', concept: 'stack.accessibility', title: '可访问性：语义与键盘', lede: '能用键盘完成，读屏能读懂，才算完成。', minutes: 15, tier: 'core' },
    { id: 'stack-realtime', concept: 'stack.realtime', title: '实时通信：轮询、SSE 与 WebSocket', lede: '按数据方向和频率选择通道。', minutes: 15, tier: 'elective', after: ['cs.http'] },
  ],
  'quality-security': [
    { id: 'qa-test-strategy', concept: 'qa.test-strategy', title: '测试策略：选对层级', lede: '用最便宜的测试抓住最可能的缺陷。', minutes: 16, tier: 'core', after: ['flow.test-feedback'] },
    { id: 'qa-threat-model', concept: 'qa.threat-model', title: '威胁建模', lede: '先画数据流和信任边界，再谈防护。', minutes: 18, tier: 'core' },
    { id: 'qa-web-attacks', concept: 'qa.web-attacks', title: '注入与 XSS', lede: '数据被当成代码执行，就是注入。', minutes: 18, tier: 'core', after: ['qa.threat-model'] },
    { id: 'qa-supply-chain', concept: 'qa.supply-chain', title: '密钥与依赖供应链', lede: '你运行的代码，大部分不是你写的。', minutes: 15, tier: 'core' },
    { id: 'qa-integration-tests', concept: 'qa.integration-tests', title: '集成测试与端到端测试的边界', lede: '真实依赖带来信心，也带来脆弱。', minutes: 15, tier: 'elective', after: ['qa.test-strategy'] },
  ],
  production: [
    { id: 'ops-observability', concept: 'ops.observability', title: '可观测性：日志、指标与追踪', lede: '指标告诉你“有问题”，追踪告诉你“在哪里”。', minutes: 18, tier: 'core' },
    { id: 'ops-slo', concept: 'ops.slo', title: 'SLO 与错误预算', lede: '把“够可靠”变成可以花的预算。', minutes: 16, tier: 'core', after: ['ops.observability'] },
    { id: 'ops-resilience', concept: 'ops.resilience', title: '超时、重试与熔断', lede: '没有超时的调用，迟早拖垮调用方。', minutes: 18, tier: 'core', after: ['data.idempotency'] },
    { id: 'ops-rate-limit', concept: 'ops.rate-limit', title: '限流：令牌桶', lede: '允许突发，限制平均速率。', minutes: 15, tier: 'elective' },
    { id: 'ops-release', concept: 'ops.release', title: '发布、灰度与回滚', lede: '先让少数用户承担风险，再用指标决定是否继续。', minutes: 16, tier: 'core', after: ['ops.slo'] },
    { id: 'ops-incident', concept: 'ops.incident', title: '事故响应与复盘', lede: '先止血，再定位；复盘找系统原因，不找人。', minutes: 16, tier: 'core', after: ['ops.observability'] },
  ],
  'ai-coding': [
    { id: 'aic-task-framing', concept: 'aic.task-framing', title: '给 AI 的任务：目标、约束与验收', lede: '模糊的任务得到看似合理的错误答案。', minutes: 14, tier: 'core' },
    { id: 'aic-context', concept: 'aic.context', title: '上下文工程：给够而不过量', lede: '相关文件、约定和反例比长篇背景更有用。', minutes: 15, tier: 'core', after: ['aic.task-framing'] },
    { id: 'aic-verification', concept: 'aic.verification', title: '验证 AI 产出', lede: '“看起来对”不是验收标准。', minutes: 16, tier: 'core', after: ['flow.test-feedback'] },
    { id: 'aic-diff-review', concept: 'aic.diff-review', title: '审查 AI 生成的 Diff', lede: '重点看它悄悄改了什么。', minutes: 15, tier: 'core', after: ['aic.verification'] },
    { id: 'aic-agent-permissions', concept: 'aic.agent-permissions', title: 'Agent 权限与工作区边界', lede: '给 Agent 的权限，就是事故的爆炸半径。', minutes: 14, tier: 'elective' },
  ],
  'llm-agent': [
    { id: 'llm-tokens', concept: 'llm.tokens', title: 'Token、上下文窗口与成本', lede: '模型按 token 读、按 token 收费、按 token 截断。', minutes: 15, tier: 'core' },
    { id: 'llm-structured-output', concept: 'llm.structured-output', title: '结构化输出与校验', lede: '把模型输出当作不可信的外部输入。', minutes: 16, tier: 'core', after: ['data.api-contract'] },
    { id: 'llm-embeddings', concept: 'llm.embeddings', title: 'Embedding 与语义检索', lede: '相似度高不等于答案正确。', minutes: 16, tier: 'core', after: ['llm.tokens'] },
    { id: 'llm-rag', concept: 'llm.rag', title: 'RAG 流水线', lede: '切分、检索、重排、生成、引用，每一段都能失败。', minutes: 18, tier: 'core', after: ['llm.embeddings'] },
    { id: 'llm-rag-evaluation', concept: 'llm.rag-evaluation', title: 'RAG 评估：先定位证据链，再谈模型好坏', lede: '区分检索缺失、生成不忠实和间接注入。', minutes: 15, tier: 'core', ready: true, after: ['llm.rag'] },
    { id: 'llm-tool-calling', concept: 'llm.tool-calling', title: '工具调用与参数校验', lede: '模型只提出调用，执行与授权由你的代码负责。', minutes: 16, tier: 'core', after: ['llm.structured-output'] },
    { id: 'llm-agent-loop', concept: 'llm.agent-loop', title: 'Agent 循环与停止条件', lede: '没有预算和停止条件的循环会一直花钱。', minutes: 16, tier: 'core', after: ['llm.tool-calling'] },
    { id: 'llm-prompt-injection', concept: 'llm.prompt-injection', title: '提示注入与护栏', lede: '指令和数据混在同一段文本里。', minutes: 16, tier: 'core', after: ['llm.tool-calling', 'qa.threat-model'] },
    { id: 'llm-cost-latency', concept: 'llm.cost-latency', title: '成本、延迟与降级', lede: '最贵的模型不一定是最合适的模型。', minutes: 15, tier: 'elective', after: ['llm.tokens'] },
    { id: 'llm-mcp', concept: 'llm.mcp', title: 'MCP：工具协议与信任边界', lede: '标准化连接方式，但不替你决定该信任谁。', minutes: 15, tier: 'elective', after: ['llm.tool-calling'] },
  ],
  'design-collab': [
    { id: 'arch-modules', concept: 'arch.modules', title: '模块边界与依赖方向', lede: '变化频繁的代码，不该被稳定的代码依赖。', minutes: 16, tier: 'core' },
    { id: 'arch-adr', concept: 'arch.adr', title: 'ADR：把取舍写下来', lede: '记录背景、选项和后果，而不只是结论。', minutes: 14, tier: 'core' },
    { id: 'arch-code-review', concept: 'arch.code-review', title: '代码评审', lede: '评审的目标是降低风险，不是展示品味。', minutes: 14, tier: 'core' },
    { id: 'arch-system-design', concept: 'arch.system-design', title: '系统设计：从容量估算开始', lede: '先算数量级，再选架构。', minutes: 18, tier: 'core', after: ['data.cache', 'data.indexes'] },
    { id: 'arch-consistency', concept: 'arch.consistency', title: '分布式一致性取舍', lede: '副本之间的延迟，迟早被用户看见。', minutes: 18, tier: 'elective', after: ['data.transactions', 'data.cache'] },
  ],
};

export const LESSONS: LessonSummary[] = DOMAINS.flatMap((domain) =>
  ROWS[domain.id].map((row) => ({
    id: row.id,
    domain: domain.id,
    concept: row.concept,
    title: row.title,
    lede: row.lede,
    minutes: row.minutes,
    tier: row.tier,
    status: row.ready ? ('ready' as const) : ('planned' as const),
  })),
);

export const CONCEPTS: Concept[] = DOMAINS.flatMap((domain) =>
  ROWS[domain.id].map((row) => ({
    id: row.concept,
    domain: domain.id,
    title: row.title.split('：')[0] ?? row.title,
    prerequisites: row.after ?? [],
  })),
);

const lessonById = new Map(LESSONS.map((lesson) => [lesson.id, lesson]));
const lessonByConcept = new Map(LESSONS.map((lesson) => [lesson.concept, lesson]));
const domainById = new Map(DOMAINS.map((domain) => [domain.id, domain]));
const conceptById = new Map(CONCEPTS.map((concept) => [concept.id, concept]));

export function getLesson(id: string): LessonSummary | undefined {
  return lessonById.get(id);
}

export function lessonForConcept(conceptId: string): LessonSummary | undefined {
  return lessonByConcept.get(conceptId);
}

export function getDomain(id: string): Domain | undefined {
  return domainById.get(id as DomainId);
}

export function getConcept(id: string): Concept | undefined {
  return conceptById.get(id);
}

export function lessonsInDomain(domain: DomainId): LessonSummary[] {
  return LESSONS.filter((lesson) => lesson.domain === domain);
}

export function prerequisiteLessons(lesson: LessonSummary): LessonSummary[] {
  return (getConcept(lesson.concept)?.prerequisites ?? [])
    .map((conceptId) => lessonForConcept(conceptId))
    .filter((item): item is LessonSummary => Boolean(item));
}
