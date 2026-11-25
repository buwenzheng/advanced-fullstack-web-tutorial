import type { Project } from './schema.js';

export const CAPSTONE: Project = {
  id: 'capstone',
  title: '贯穿毕业项目：从零搭一个可高并发扩展的 AI 全栈知识库',
  summary:
    '把 9 个阶段学到的后端、数据结构与算法、SQLite/SQL、分布式系统架构与 AI 工程能力串成一条龙。每学完对应阶段就验收一个里程碑，把思路、代码截图与复盘笔记保存在本机。',
  milestones: [
    {
      id: 'm-backend-basics',
      title: '1. 跑通前后端第一个安全接口',
      domain: 'backend-basics',
      lessons: [
        'what-is-backend',
        'http-anatomy',
        'server-process-port',
        'json-api-validation',
        'cors-and-proxy',
      ],
      deliverable:
        '一个本地 Python / Node 后端服务：用 .env 存密钥、严格校验 POST JSON 入参并正确配置 CORS 白名单。',
      checklist: [
        '前端能通过 fetch 成功创建并读取一条笔记',
        '传空标题或负数参数时后端明确返回 400 错误',
        '密钥不在前端代码和 Git 仓库里出现',
      ],
    },
    {
      id: 'm-dsa',
      title: '2. 用数据结构与算法优化核心链路性能',
      domain: 'dsa-algorithms',
      lessons: [
        'bigo-complexity',
        'arrays-two-pointers',
        'hash-map-set',
        'linked-list-lru',
        'stack-queue-deque',
        'heap-priority-queue',
        'binary-search-bounds',
        'sorting-quicksort-mergesort',
        'sliding-window-prefix',
        'tree-bst-trie',
        'graph-bfs-dfs-topo',
        'greedy-dp-basics',
      ],
      deliverable:
        '在知识库服务里接入 3 项算法模块：热词/标题 Trie 前缀提示、O(1) LRU 热文缓存以及滑动窗口接口限流。',
      checklist: [
        '搜索防重/标签索引使用哈希集合或字典（O(1) 查询）',
        '热点文章缓存使用 LRU 策略并带有容量上限淘汰',
        '基于滑动窗口统计最近 60 秒单用户调用频次',
      ],
    },
    {
      id: 'm-data-sql',
      title: '3. 接上数据库约束、SQL 统计、索引与 Redis 缓存',
      domain: 'data-sql',
      lessons: [
        'why-database',
        'table-and-keys',
        'sql-select-where',
        'sql-join-groupby',
        'index-slow-query',
        'redis-cache',
      ],
      deliverable: '用户表与文档表的外键建表约束、分页/统计 SQL 查询，以及 Cache-Aside 缓存失效。',
      checklist: [
        '外键能拦住不属于任何用户的孤儿文档',
        '用 LEFT JOIN + COUNT(col) 统计出每位用户的文档数（含 0 篇）',
        '为高频查询建了复合索引并说明更新数据后先写库再删缓存',
      ],
    },
    {
      id: 'm-api-reliability',
      title: '4. 守住登录、越权、并发与幂等底线',
      domain: 'api-reliability',
      lessons: [
        'auth-session-jwt',
        'authz-idor',
        'tx-lost-update',
        'idempotency-retry',
        'async-queue',
      ],
      deliverable: '带登录认证与资源归属检查的修改接口、防连点重复创建的幂等中间件及异步索引队列。',
      checklist: [
        '用户 A 试图修改用户 B 的文档时接口返回 403/404（防 IDOR）',
        '同一 Idempotency-Key 重试请求不会生成两篇重复文档',
        '耗时切片任务丢进异步队列且设 maxAttempts + 死信队列',
      ],
    },
    {
      id: 'm-fullstack-ops',
      title: '5. 抗竞态界面、安全防线与可观测上线',
      domain: 'fullstack-ops',
      lessons: [
        'event-loop-node',
        'ui-bff-race',
        'xss-injection',
        'logs-metrics-errors',
        'deploy-docker-rollback',
      ],
      deliverable:
        '抗搜索乱序的前端界面、XSS 转义防护、带 Trace ID 脱敏日志与 Docker 灰度回滚预案。',
      checklist: [
        '连续快速搜索时旧响应不会覆盖新结果',
        '笔记里的 <script> 与 javascript: 链接无法触发执行',
        '日志里能用同一个 Trace ID 查到一次失败请求的完整路径且无密码泄露',
      ],
    },
    {
      id: 'm-system-architecture',
      title: '6. 应对十倍流量：高可用扩展与容错架构设计',
      domain: 'system-architecture',
      lessons: [
        'arch-loadbalance-stateless',
        'arch-ratelimit-circuit',
        'arch-readwrite-sharding',
        'arch-cap-outbox',
        'arch-gateway-monolith',
      ],
      deliverable:
        '一份知识库系统的演进架构图与高可用策略：Nginx 负载均衡 + 无状态实例 + 网关限流/熔断 + Outbox 一致性。',
      checklist: [
        '登录态剥离出应用内存，支持任意水平扩展到多台实例',
        '设计了超额限流 429 与下游 AI 模型超时熔断降级开关',
        '核心写操作写后读走主库或缓存兜底，避免主从延迟造成“刚建完看不见”',
      ],
    },
    {
      id: 'm-ai-engineering',
      title: '7. 用 AI 协作并上线可评估的 RAG 问答',
      domain: 'llm-engineering',
      lessons: [
        'ai-task-spec',
        'ai-diff-review',
        'ai-guardrails',
        'llm-tokens-json',
        'llm-structured-tools',
        'llm-rag-basics',
        'llm-rag-eval-safety',
      ],
      deliverable:
        '一份 AI Diff 审查记录 + 基于知识库文档的 RAG 问答（含 Schema 校验、引用核验与注入评测集）。',
      checklist: [
        '审查并修掉 AI 生成代码里的至少一处并发共享或路径逃逸缺陷',
        '模型输出先过 JSON Schema 与工具白名单校验、身份强制覆盖后再执行',
        '评估集包含 Recall@K 验证、无证据拒答和文档投毒样本',
      ],
    },
  ],
};
