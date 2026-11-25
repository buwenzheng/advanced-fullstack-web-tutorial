import type { Concept, Domain, DomainId, LessonSummary } from './schema.js';

export const DOMAINS: Domain[] = [
  {
    id: 'backend-basics',
    title: '一、后端到底是什么',
    short: '1·后端入门',
    summary: '从你最熟悉的 fetch() 出发，彻底看懂服务器、端口、HTTP 报文、入参校验和 CORS 报错。',
    outcome: '能用大白话画出一次前后端通信的全貌，看懂接口状态码，写出安全接收 JSON 的接口函数。',
    evidence: '在 HTTP 与 CORS 模拟器完成实操，并用 Python/JS 完成路由与校验练习。',
    boundary: '不讲冷门网络协议包头字节位，只学写接口和联调必须懂的原理。',
  },
  {
    id: 'dsa-foundations',
    title: '二、数据结构基础（零基础工程版）',
    short: '2·数据结构',
    summary:
      '用超市找货、火车车厢与指纹柜比喻，学会复杂度、数组双指针、链表/LRU、哈希表、栈队列和堆。',
    outcome: '拿到工程慢代码知道怎么用 dict/Set、deque、heapq 与 LRU 缓存把耗时从几秒降到 1 毫秒。',
    evidence: '使用数据结构可视化模拟器对比 O(n) 与 O(1)，并独立用 Python/JS 实现 LRU 与优先队列。',
    boundary: '不搞偏门竞赛奇技淫巧，聚焦日常开发与面试最高频的数据结构。',
  },
  {
    id: 'dsa-algorithms',
    title: '三、核心算法与工程应用',
    short: '3·核心算法',
    summary:
      '把二分查找、快排归并、滑动窗口限流、二叉树/前缀树（Trie）、图拓扑排序与动态规划一次打通。',
    outcome:
      '能手写二分上下界、滑动窗口限流、树图 BFS/DFS 与记忆化动规，并看穿它们在后端与 AI 里的应用。',
    evidence: '独立跑通 6 节算法双语沙箱的边界与大数据规模断言测试。',
    boundary: '不硬背偏难冷门定理，每节算法都直连真实全栈与 AI 工程场景。',
  },
  {
    id: 'data-sql',
    title: '四、数据库、SQLite 与缓存',
    short: '4·数据SQL',
    summary:
      '告别 JSON 文件存数据：建表约束、真实 SQLite WASM 沙箱联查、B+ 树索引与 Redis Cache-Aside。',
    outcome:
      '能设计带外键约束的数据表，在浏览器真实 SQLite 引擎里写出多表联查，看懂索引与缓存失效策略。',
    evidence: '完成两节真实 SQLite 沙箱测验，并在索引与 Redis 缓存模拟器通过验证。',
    boundary: '不教数据库安装命令行与复杂 DBA 运维调参。',
  },
  {
    id: 'api-reliability',
    title: '五、写出线上敢用的可靠后端',
    short: '5·可靠接口',
    summary:
      '登录态（Cookie vs JWT）、防越权（IDOR）、并发扣款事务锁、防连点幂等，以及耗时任务的异步队列。',
    outcome: '能分清认证与授权，守住并发扣款和超时重试边界，避免上线第一天就出现越权或重复扣费。',
    evidence: '通过并发事务模拟器、越权 Diff 审查，并实现 Python/JS 双语幂等执行器与死信队列。',
    boundary: '不堆砌冷僻协议细节，先把单服务可靠性做扎实。',
  },
  {
    id: 'fullstack-ops',
    title: '六、全栈联调、安全与上线运维',
    short: '6·上线运维',
    summary:
      '事件循环防阻塞、前端请求竞态、XSS/SQL 注入防线、Trace ID 脱敏日志，以及 Docker 与灰度回滚。',
    outcome: '能端到端跑通前后端开发到上线排障的闭环，线上出错知道顺着 Trace ID 去哪里救火。',
    evidence: '完成事件循环与 UI 竞态模拟、XSS 转义修复及日志脱敏实验。',
    boundary: '不绑定某家云厂商控制台菜单，重在通用交付与安全判断。',
  },
  {
    id: 'system-architecture',
    title: '七、分布式与系统架构设计',
    short: '7·系统架构',
    summary:
      '用户量翻百倍怎么办？负载均衡与无状态扩容、限流熔断降级、主从读写分离、CAP/Outbox 与网关微服务。',
    outcome:
      '遇到高并发、单库瓶颈和下游雪崩时，能给出从单机平滑演进到高可用分布式架构的合理取舍方案。',
    evidence: '在架构扩容压力模拟器调优防雪崩参数，并实现令牌桶限流、熔断器与一致性哈希分片路由。',
    boundary: '反对一上来就盲目上几十个微服务，强调按痛点渐进演进。',
  },
  {
    id: 'ai-coding',
    title: '八、用 AI 写代码不翻车',
    short: '8·AI编程',
    summary:
      '怎样写清 AI 任务规格书防删校验、怎样 30 秒看穿 AI PR Diff 串户雷，以及如何用代码锁死 Agent 权限。',
    outcome: '能用最小修改范围和硬验收命令约束 AI，抓出并发串户和静默吞错，写出防路径逃逸护栏。',
    evidence: '完成真实 AI PR Diff 审查，并实现 Python/JS 双语任务规格校验与路径沙箱守卫。',
    boundary: '不教某款 IDE 快捷键，教你换任何模型都好用的工程防线。',
  },
  {
    id: 'llm-engineering',
    title: '九、给应用加上靠谱的 AI 功能',
    short: '9·AI应用',
    summary:
      'Token 成本控制与 JSON 防截断、Tool Calling 身份强绑定、RAG 切片检索原理，以及召回评估与防文档投毒。',
    outcome:
      '能把非确定性的大模型输出关进确定性代码护栏里，搭出可度量 Recall@K 且防越权投毒的 RAG 应用。',
    evidence: '在 RAG 流水线模拟器定位断点，并通过 Python/JS 双语评估与投毒隔离练习。',
    boundary: '不教模型底层预训练公式，专注全栈工程师把模型安全接进业务系统。',
  },
];

type Row = {
  id: string;
  concept: string;
  title: string;
  lede: string;
  minutes: number;
  focus: LessonSummary['focus'];
  after?: string[];
};

const ROWS: Record<DomainId, Row[]> = {
  'backend-basics': [
    {
      id: 'what-is-backend',
      concept: 'basics.what-is-backend',
      title: '后端到底在干嘛？从你熟悉的 fetch() 说起',
      lede: '前端代码人人都能按 F12 改掉！用餐厅前厅与后厨的比喻，看清为什么核心逻辑必须放服务器。',
      minutes: 10,
      focus: '入门破冰',
    },
    {
      id: 'http-anatomy',
      concept: 'basics.http-anatomy',
      title: '拆开一次网络请求：GET / POST、JSON 与状态码',
      lede: '200、201、400、401、403、404、500 到底谁在报错？用交互解剖器一眼看穿前后端对话。',
      minutes: 12,
      focus: '机制模拟',
      after: ['basics.what-is-backend'],
    },
    {
      id: 'server-process-port',
      concept: 'basics.server-process-port',
      title: '服务器进程、端口与 .env 环境变量',
      lede: '为什么 localhost:3000 能一直挂着等请求？127.0.0.1 和 0.0.0.0 有啥区别，密码该放哪？',
      minutes: 12,
      focus: '入门破冰',
      after: ['basics.http-anatomy'],
    },
    {
      id: 'json-api-validation',
      concept: 'basics.json-api-validation',
      title: '前后端契约：永远别轻信前端传来的 JSON',
      lede: '就算你在 React 表单写好了必填校验，攻击者照样能用 curl 发空金额或负数过来。',
      minutes: 12,
      focus: '入门破冰',
      after: ['basics.http-anatomy'],
    },
    {
      id: 'cors-and-proxy',
      concept: 'basics.cors-and-proxy',
      title: '前端最烦的 CORS 报错，到底是谁拦了谁？',
      lede: '其实你的请求已经发到后端了！弄懂浏览器同源保安、OPTIONS 预检和为什么开发期代理能绕开。',
      minutes: 14,
      focus: '机制模拟',
      after: ['basics.http-anatomy'],
    },
  ],
  'dsa-foundations': [
    {
      id: 'bigo-complexity',
      concept: 'dsa.bigo-complexity',
      title: '时间与空间复杂度：为什么两层循环一多就卡死？',
      lede: '不用数学证明！用超市找商品对比 O(1)、O(log n)、O(n) 和 O(n²) 在 10 万条数据下的天壤之别。',
      minutes: 12,
      focus: '数据结构',
      after: ['basics.what-is-backend'],
    },
    {
      id: 'arrays-two-pointers',
      concept: 'dsa.arrays-two-pointers',
      title: '数组连续内存与双指针技巧',
      lede: '为什么列表头部插入慢而尾部快？用左右双指针和快慢指针一趟扫完有序去重与日志合并。',
      minutes: 14,
      focus: '数据结构',
      after: ['dsa.bigo-complexity'],
    },
    {
      id: 'hash-map-set',
      concept: 'dsa.hash-map-set',
      title: '哈希表（Dict/Map）与集合（Set）：1 步定位的指纹柜',
      lede: '把 1 万次遍历加速到 1 次直达！搞懂哈希函数、冲突和如何写 O(n) 频次统计与两数配对。',
      minutes: 14,
      focus: '数据结构',
      after: ['dsa.bigo-complexity'],
    },
    {
      id: 'linked-list-lru',
      concept: 'dsa.linked-list-lru',
      title: '链表、哨兵节点与 LRU 缓存淘汰',
      lede: '像火车车厢一样随时摘挂节点，亲手把“哈希表 + 双向链表（OrderedDict）”拼出 O(1) LRU 缓存！',
      minutes: 16,
      focus: '数据结构',
      after: ['dsa.hash-map-set', 'dsa.arrays-two-pointers'],
    },
    {
      id: 'stack-queue-deque',
      concept: 'dsa.stack-queue-deque',
      title: '栈（LIFO）、队列（FIFO）与双端队列',
      lede: '浏览器后退撤回用栈，排队派单用队列。亲手写出括号/标签合法匹配器与时间窗队列。',
      minutes: 14,
      focus: '数据结构',
      after: ['dsa.arrays-two-pointers'],
    },
    {
      id: 'heap-priority-queue',
      concept: 'dsa.heap-priority-queue',
      title: '堆与优先队列：急诊分诊台怎样只挑最紧要的 Top-K？',
      lede: '100 万条商品里只要销量前 10 名，全量排序太慢！用大小为 K 的小顶堆流式动态筛出 Top-K。',
      minutes: 16,
      focus: '数据结构',
      after: ['dsa.stack-queue-deque'],
    },
  ],
  'dsa-algorithms': [
    {
      id: 'binary-search-bounds',
      concept: 'dsa.binary-search-bounds',
      title: '二分查找与答案二分：100 万条日志 20 刀查准边界',
      lede: '再也不怕 `left <= right` 还是 `< right` 死循环！学会精确匹配、找第一个>=目标的左边界，及二分猜阈值。',
      minutes: 15,
      focus: '算法推演',
      after: ['dsa.arrays-two-pointers'],
    },
    {
      id: 'sorting-quicksort-mergesort',
      concept: 'dsa.sorting-quicksort-mergesort',
      title: '排序家族：快排、归并排序与稳定排序取舍',
      lede: '为什么内置 sort 能既快又稳？分治砍两半 vs 原地划分基准，什么时候相同价格顺序绝不能乱？',
      minutes: 15,
      focus: '算法推演',
      after: ['dsa.bigo-complexity'],
    },
    {
      id: 'sliding-window-prefix',
      concept: 'dsa.sliding-window-prefix',
      title: '滑动窗口与前缀和：动态统计“最近 60 秒”与连续区间',
      lede: '限流器怎么在不扫描全表的情况下算出最近 1 分钟请求数？一进一出动态维护区间边界。',
      minutes: 15,
      focus: '算法推演',
      after: ['dsa.arrays-two-pointers', 'dsa.stack-queue-deque'],
    },
    {
      id: 'tree-bst-trie',
      concept: 'dsa.tree-bst-trie',
      title: '二叉树遍历、BST 与前缀树（Trie 自动补全）',
      lede: '从前中后序递归、层序遍历到搜索框输入前两个字秒出候选词的前缀字典树（顺便看懂数据库树索引）。',
      minutes: 16,
      focus: '算法推演',
      after: ['dsa.stack-queue-deque'],
    },
    {
      id: 'graph-bfs-dfs-topo',
      concept: 'dsa.graph-bfs-dfs-topo',
      title: '图、BFS 最短路径、DFS 回溯与拓扑排序',
      lede: '关系网里找最短几跳（BFS）、走迷宫试错（DFS）以及先修课/任务工作流怎么检测死循环并排序（Topo）？',
      minutes: 16,
      focus: '算法推演',
      after: ['dsa.tree-bst-trie'],
    },
    {
      id: 'greedy-dp-basics',
      concept: 'dsa.greedy-dp-basics',
      title: '贪心、记忆化递归与动态规划入门',
      lede: '为什么“每次挑最大面额”有时会凑不出最少硬币？一步步把暴力递归缓存成表格求最省方案（DP）。',
      minutes: 16,
      focus: '算法推演',
      after: ['dsa.sorting-quicksort-mergesort'],
    },
  ],
  'data-sql': [
    {
      id: 'why-database',
      concept: 'data.why-database',
      title: '为什么后端不能用 JSON 文件存数据？',
      lede: '前端习惯了 JSON 和 localStorage，但两个人同时写一个文件就会直接写坏、几万条查起来慢成蜗牛。',
      minutes: 10,
      focus: '入门破冰',
      after: ['basics.what-is-backend'],
    },
    {
      id: 'table-and-keys',
      concept: 'data.table-and-keys',
      title: '建第一张表：主键、外键与数据库硬约束',
      lede: '把“用户”和“订单”拆成两张表，用外键和非空约束让数据库替你挡住脏数据。',
      minutes: 12,
      focus: '入门破冰',
      after: ['data.why-database'],
    },
    {
      id: 'sql-select-where',
      concept: 'data.sql-select-where',
      title: 'SQL 上手：在真实 SQLite 沙箱里查数据、过滤和分页',
      lede: '用你熟悉的列表筛选切片类比 SELECT / WHERE / ORDER BY / LIMIT，顺便避开 NULL 陷阱。',
      minutes: 15,
      focus: 'SQL 沙箱',
      after: ['data.table-and-keys'],
    },
    {
      id: 'sql-join-groupby',
      concept: 'data.sql-join-groupby',
      title: '把两张表拼起来算账：JOIN 与 GROUP BY',
      lede: '为什么统计每个人的订单数时，没下过单的人突然全消失了？用真实 SQLite WASM 沙箱亲手修好它。',
      minutes: 16,
      focus: 'SQL 沙箱',
      after: ['data.sql-select-where'],
    },
    {
      id: 'index-slow-query',
      concept: 'data.index-slow-query',
      title: '数据涨到百万行就卡死？索引与查询计划',
      lede: '结合刚刚学过的树结构！搞懂 B+ 树目录最左前缀和什么时候“建了索引数据库也不用”。',
      minutes: 15,
      focus: '机制模拟',
      after: ['data.sql-select-where', 'dsa.tree-bst-trie'],
    },
    {
      id: 'redis-cache',
      concept: 'data.redis-cache',
      title: '数据库快扛不住了怎么办？内存缓存与过期时间',
      lede: '把热点数据贴在手边便利贴（Redis）上，结合 LRU 淘汰直觉，看懂数据库改了之后便利贴旧了怎么办？',
      minutes: 14,
      focus: '机制模拟',
      after: ['data.index-slow-query', 'dsa.linked-list-lru'],
    },
  ],
  'api-reliability': [
    {
      id: 'auth-session-jwt',
      concept: 'api.auth-session-jwt',
      title: '登录怎么记住“你是谁”？Cookie/Session 与 JWT',
      lede: '密码绝不能存原文！对比游乐园手环（JWT）和前台存根（Session），以及为什么令牌放 HttpOnly Cookie 更安全。',
      minutes: 14,
      focus: '入门破冰',
      after: ['basics.cors-and-proxy', 'data.why-database'],
    },
    {
      id: 'authz-idor',
      concept: 'api.authz-idor',
      title: '登录了就能改别人的数据？认识水平越权（IDOR）',
      lede: '把 URL 里的 /orders/101 改成 /orders/102 就看到了别人的地址！登录校验和资源归属校验是两码事。',
      minutes: 14,
      focus: '排障审查',
      after: ['api.auth-session-jwt'],
    },
    {
      id: 'tx-lost-update',
      concept: 'api.tx-lost-update',
      title: '两个人同时抢最后一件商品：事务与并发锁',
      lede: '先查库存再减库存，在并发请求下会把库存扣成负数！亲眼看清怎么用原子 SQL 和事务锁住它。',
      minutes: 16,
      focus: '机制模拟',
      after: ['data.sql-select-where'],
    },
    {
      id: 'idempotency-retry',
      concept: 'api.idempotency-retry',
      title: '用户弱网连点两下支付，怎么保证只扣一次钱？',
      lede: '给每次下单发一张唯一“防重号码牌”（Idempotency-Key），超时重试多少次都只执行一次扣款。',
      minutes: 15,
      focus: '机制模拟',
      after: ['api.tx-lost-update', 'dsa.hash-map-set'],
    },
    {
      id: 'async-queue',
      concept: 'api.async-queue',
      title: '发邮件、生成 PDF 太慢拖垮接口？异步消息队列',
      lede: '别让用户干等 10 秒！先收下任务回个“处理中”，交给后台工人慢慢干，再防止工人重复干两遍。',
      minutes: 13,
      focus: '排障审查',
      after: ['api.idempotency-retry', 'dsa.stack-queue-deque'],
    },
  ],
  'fullstack-ops': [
    {
      id: 'event-loop-node',
      concept: 'ops.event-loop-node',
      title: '异步后端的心脏：事件循环与别堵死主线程',
      lede: '无论是 Python asyncio 还是 Node.js，一条同步死算都能卡住整台机器！看懂微任务、宏任务与异步让步。',
      minutes: 15,
      focus: '机制模拟',
      after: ['basics.server-process-port'],
    },
    {
      id: 'ui-bff-race',
      concept: 'ops.ui-bff-race',
      title: '前端快速搜索结果错乱？请求竞态与 BFF 状态机',
      lede: '第 1 个慢请求晚于第 2 个快请求回来，把界面覆盖成了旧词！用 reqId 与互斥状态消灭闪烁。',
      minutes: 15,
      focus: '机制模拟',
      after: ['ops.event-loop-node', 'basics.json-api-validation'],
    },
    {
      id: 'xss-injection',
      concept: 'ops.xss-injection',
      title: '输入框里写段代码就能攻击网站？XSS 与注入防线',
      lede: '黑客最喜欢把代码伪装成普通文字。学会安全转义、拦截 javascript: 链接和 SQL 参数化占位符。',
      minutes: 15,
      focus: '排障审查',
      after: ['basics.json-api-validation', 'api.authz-idor'],
    },
    {
      id: 'logs-metrics-errors',
      concept: 'ops.logs-metrics-errors',
      title: '线上突然报 500 怎么查？结构化日志与 Trace ID',
      lede: '别只打印 print("error") 了！给每个请求配一个身份证号（Trace ID），三步顺藤摸瓜找元凶并脱敏密码。',
      minutes: 13,
      focus: '排障审查',
      after: ['basics.server-process-port'],
    },
    {
      id: 'deploy-docker-rollback',
      concept: 'ops.deploy-docker-rollback',
      title: '从本机放到线上：容器打包、反向代理与灰度回滚',
      lede: '告别“我电脑上明明能跑”！看懂 Nginx 转发、Docker 把环境打包带走，以及出事怎么 1 分钟切回旧版。',
      minutes: 14,
      focus: '排障审查',
      after: ['ops.logs-metrics-errors', 'basics.server-process-port'],
    },
  ],
  'system-architecture': [
    {
      id: 'arch-loadbalance-stateless',
      concept: 'arch.loadbalance-stateless',
      title: '单台服务器扛不住了？负载均衡与无状态水平扩展',
      lede: '加到 3 台机器后，为什么用户刷新页面突然掉了登录态？学会剥离本地状态实现随时扩缩容。',
      minutes: 15,
      focus: '架构设计',
      after: ['api.auth-session-jwt', 'ops.deploy-docker-rollback'],
    },
    {
      id: 'arch-ratelimit-circuit',
      concept: 'arch.ratelimit-circuit',
      title: '大促洪峰与下游雪崩：令牌桶限流、超时与熔断降级',
      lede: '一个非核心积分服务挂掉，为什么会拖垮整个下单主站？在架构模拟器里体验限流闸机与断路器跳闸保护。',
      minutes: 16,
      focus: '架构设计',
      after: ['arch.loadbalance-stateless', 'dsa.sliding-window-prefix'],
    },
    {
      id: 'arch-readwrite-sharding',
      concept: 'arch.readwrite-sharding',
      title: '单库读写快爆了怎么办？读写分离、主从延迟与分片路由',
      lede: '刚注册完立刻读从库却说“用户不存在”？看清主从复制延迟坑，并用哈希分片（Consistent Hash）打散数据。',
      minutes: 15,
      focus: '架构设计',
      after: ['data.redis-cache', 'arch.loadbalance-stateless'],
    },
    {
      id: 'arch-cap-outbox',
      concept: 'arch.cap-outbox',
      title: '分布式两难（CAP）与最终一致性：发钱又发通知不丢单',
      lede: '网络断成两半时，选“先暂停接单保绝对准确（CP）”还是“先接单再补对账（AP）”？用 Outbox 表保底。',
      minutes: 16,
      focus: '架构设计',
      after: ['api.async-queue', 'arch.readwrite-sharding'],
    },
    {
      id: 'arch-gateway-monolith',
      concept: 'arch.gateway-monolith',
      title: '架构演进：模块化单体、API 网关与什么时候别拆微服务',
      lede: '千万别拿 3 个人团队去学大厂拆 20 个微服务！搞懂 API 网关统一收敛认证限流，先做模块化单体再按痛点拆分。',
      minutes: 14,
      focus: '架构设计',
      after: ['arch.ratelimit-circuit', 'arch.cap-outbox'],
    },
  ],
  'ai-coding': [
    {
      id: 'ai-task-spec',
      concept: 'aic.task-spec',
      title: '别只给 AI 丢一句话：5 行写清目标、禁区和验收',
      lede: '为什么你让 AI “修好接口”它却顺手删了校验？学会用最小文件和硬验收标准框住它。',
      minutes: 12,
      focus: '入门破冰',
      after: ['basics.json-api-validation'],
    },
    {
      id: 'ai-diff-review',
      concept: 'aic.diff-review',
      title: 'AI 测试全绿却藏着大雷？30 秒审查 PR Diff',
      lede: 'AI 最爱写只测单个用户的 Happy Path。教你一眼抓出模块级共享串户变量和静默吞错。',
      minutes: 15,
      focus: '排障审查',
      after: ['aic.task-spec', 'api.authz-idor'],
    },
    {
      id: 'ai-guardrails',
      concept: 'aic.guardrails',
      title: '别让编程 Agent 乱改配置与删库：权限与路径保护',
      lede: '你给 Agent 的工具权限就是事故的爆炸半径。用代码锁死只读边界和受保护配置文件。',
      minutes: 13,
      focus: 'AI 护栏',
      after: ['aic.diff-review'],
    },
  ],
  'llm-engineering': [
    {
      id: 'llm-tokens-json',
      concept: 'llm.tokens-json',
      title: '调大模型接口跟普通 API 有何不同？Token 与概率输出',
      lede: '它不是查数据库的确定函数，而是按 Token 算钱、会截断、还会随时胡说八道的概率生成器。',
      minutes: 12,
      focus: '入门破冰',
      after: ['basics.json-api-validation'],
    },
    {
      id: 'llm-structured-tools',
      concept: 'llm.structured-tools',
      title: '让 AI 返回稳定 JSON 并安全调用你的后端工具',
      lede: '模型只能“提议”调用哪个函数，绝不能直接 eval 或信任它的参数！加上白名单、Schema 校验和超时降级。',
      minutes: 16,
      focus: 'AI 护栏',
      after: ['llm.tokens-json', 'ops.xss-injection'],
    },
    {
      id: 'llm-rag-basics',
      concept: 'llm.rag-basics',
      title: '让 AI 看懂你公司的文档：RAG 检索增强入门',
      lede: '大模型没学过你的内部文档，怎么办？结合前面滑动窗口与检索思路，先切块建索引再挑最相关几段给它总结。',
      minutes: 14,
      focus: '入门破冰',
      after: ['llm.tokens-json', 'data.index-slow-query', 'dsa.sliding-window-prefix'],
    },
    {
      id: 'llm-rag-eval-safety',
      concept: 'llm.rag-eval-safety',
      title: 'RAG 答错了怎么查？检索缺失、胡编与文档投毒',
      lede: '别急着换更贵的模型！先沿“检索 → 上下文 → 生成 → 护栏”抓出真正断点，并用 Python/JS 评估。',
      minutes: 16,
      focus: '机制模拟',
      after: ['llm.rag-basics'],
    },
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
    focus: row.focus,
  })),
);

export const CONCEPTS: Concept[] = DOMAINS.flatMap((domain) =>
  ROWS[domain.id].map((row) => ({
    id: row.concept,
    domain: domain.id,
    title: row.title,
    prerequisites: row.after ?? [],
  })),
);

export function getLesson(id: string): LessonSummary | undefined {
  return LESSONS.find((lesson) => lesson.id === id);
}

export function lessonForConcept(conceptId: string): LessonSummary | undefined {
  return LESSONS.find((lesson) => lesson.concept === conceptId);
}

export function getDomain(id: string): Domain | undefined {
  return DOMAINS.find((domain) => domain.id === id);
}

export function getConcept(id: string): Concept | undefined {
  return CONCEPTS.find((concept) => concept.id === id);
}

export function lessonsInDomain(domainId: DomainId): LessonSummary[] {
  return LESSONS.filter((lesson) => lesson.domain === domainId);
}

export function prerequisiteLessons(lesson: LessonSummary): LessonSummary[] {
  const concept = getConcept(lesson.concept);
  if (!concept) return [];
  return concept.prerequisites
    .map((reqId) => lessonForConcept(reqId))
    .filter((item): item is LessonSummary => Boolean(item));
}
