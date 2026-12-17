# 课程全景目录（13 阶段 · 100 节实战微课 + 8 里程碑毕业项目）

> **对标参考**：综合 **MIT Missing Semester**（工程工具与排障）、**The Odin Project / Full Stack Open**（现代全栈、TS、测试、CI/CD 与容器）、**Boot.dev / CS50W**（网络、后端与 SQL 实战）、**NeetCode**（数据结构与算法核心模式）、**System Design Primer / DDIA**（数据库内核与分布式高可用）、**OWASP Top 10 / API Security Top 10 / LLM Top 10 (2025–2026)**（全栈与 AI 安全攻防）以及 **AI Engineer Roadmap**（高级 RAG、Agents、MCP 与 Evals）。
>
> **设计原则**：不压缩学习时间，坚持**“一课只吃透 1 个核心机制”**；不把安全、判断力、架构与系统工程当成最后补丁，而是从第 1 课起贯穿全课程。

---

## 一、AI 时代四大核心能力如何贯穿全课程

1. **工程判断力（Engineering Judgment）**
   - **全课贯穿 `diff` 排雷**：不仅在 AI 编程阶段，在数据库、并发、鉴权、前端竞态、安全课中也放入“AI 生成的看似能跑实则埋雷”的 Diff，训练 30 秒抓缺陷的反射能力。
   - **新增 `audit`（AI 方案审校与驳回）活动**：给出带业务/预算约束的需求与一份“AI 过度设计或埋有安全隐患的提案”，要求学员裁减冗余组件、驳回错误设计。
   - **选型边界与反模式卡片**：每课 `explain` 强制标注“用什么换什么（Trade-off）”以及“什么时候绝不要用它”。
   - **无提示交错辨别**：`review` 队列隐藏课名打乱出题，训练脱离提示后的技术选型直觉。

2. **架构能力（Architectural Capability）**
   - **克制演进路线**：明确“从单机模块化单体 → 读写分离/缓存/异步队列 → 按瓶颈演进分布式”的决策门槛，反对盲目炫技。
   - **轻量 ADR（架构决策记录）检查点**：毕业项目每个里程碑均需填写 3 项决策记录——所选方案、放弃方案的代价、未来触发重构的流量/复杂度信号。

3. **系统工程能力（Systems Engineering）**
   - **三条贯穿暗线**：① 故障与过载传播（前端连点 → 连接池耗尽/锁等待 → 重试风暴 → Agent 死循环）；② 跨层不变量（身份与契约校验必须在服务端执行边界闭环）；③ 可观测与可回滚（无指标基线和 3 分钟回滚方案不算交付）。
   - **故障注入演练（Failure Injection）**：在网络、并发、架构、RAG 与 Agent 模拟器中支持一键注入主从延迟、连接池打满、下游超时、缓存雪崩或恶意文档，训练从局部故障推演全局崩溃与调参恢复的能力。

4. **全链路安全工程（Security by Design）**
   - 对标 **OWASP Top 10 + API Security Top 10 + LLM Top 10**，既设有独立的**阶段 8「全栈安全攻防与威胁建模」**，也将供应链安全、密码学直觉、CORS/Cookie 加固、BOLA/Mass Assignment 防护、DevSecOps 扫描及 AI 输出/投毒/越权红队分散嵌入各对应阶段，并配套安全攻防演练模拟器。

---

## 二、学习路线减负与防劝退机制

面对 13 个阶段 100 节课的完整体量，为兼顾“零基础循序渐进”与“已有部分基础者的学习效率”，提供两项路径控制机制：
- **多专题路径视图**：支持在“完整全栈 AI 主线”之外按专题筛选关注（如 **安全攻防专题 / 系统架构专题 / AI 工程专题**），并可视化前置依赖树，避免页面一次铺开 100 课造成压迫感。
- **阶段入门摸底卡（Placement Check）**：每个阶段入口提供 3–5 道核心判断/排障测试题；若已掌握该阶段基础，可一键将对应基础课标记为“已通过并直接纳入隔天交错复习队列”，直接推进到薄弱或高阶课时。

---

## 三、全局学习路径与阶段总览

| 阶段 | 阶段 ID | 课时数 | 能力跃迁目标 | 核心对标基准 |
| --- | --- | --- | --- | --- |
| 1 · 工程工具与计算机基石 | `dev-foundations` | 7 | 终端、Git 救火、编码/进程、依赖隔离与供应链防泄露 | MIT Missing Semester / TOP |
| 2 · 网络协议与加密通信 | `network-http` | 7 | DNS/TCP、工程密码学直觉、HTTPS/TLS、HTTP 与 CORS 安全头 | Boot.dev / Roadmap.sh |
| 3 · 前端深化与全栈边界 | `frontend-fullstack-bridge` | 6 | TS+运行时契约、事件循环、竞态、乐观更新、SSE/WS 与性能 | Full Stack Open / CS50W |
| 4 · 数据结构实战基础 | `dsa-foundations` | 8 | 复杂度、双指针、哈希、LRU、栈/单调栈、队列、堆与 Trie | Boot.dev / NeetCode |
| 5 · 核心算法与工程应用 | `dsa-algorithms` | 8 | 二分、回溯、排序稳定性、滑窗、树/BST、图拓扑、并查集与动规 | NeetCode 150 |
| 6 · 数据库核心与存储引擎 | `databases-storage` | 9 | 建模、外键、SQLite 联查、B+ 树与倒排全文检索、MVCC 与 Redis | SQL / DDIA |
| 7 · 后端接口、并发与测试 | `backend-engineering` | 11 | 并发与连接池、REST/GraphQL/gRPC 演进、上传/Webhook、OAuth2/BOLA 与测试 | Full Stack Open / OWASP API Top 10 |
| 8 · 全栈安全攻防与威胁建模 | `appsec-defense` | 8 | STRIDE 建模、注入、XSS、CSRF、SSRF、配置加固、DevSecOps 与应急响应 | OWASP Top 10 / AppSec |
| 9 · 可观测性与容器化运维 | `ops-observability-devops` | 6 | Logs/Metrics/OTel Trace、Docker 非 root 加固、Nginx/CDN、CI/CD 与回滚 | Roadmap.sh DevOps |
| 10 · 分布式与高可用架构 | `system-architecture` | 7 | 无状态扩容、限流熔断、分片、Outbox/Saga、CDC、网关演进与案例推演 | System Design Primer / DDIA |
| 11 · AI 编程协作与工程护栏 | `ai-coding` | 6 | 上下文规格、AI TDD、Diff 排雷、AI 方案审校与驳回、确定性沙箱、安全重构 | AI Engineering Practice |
| 12 · 大模型应用与高级 RAG | `llm-rag-engineering` | 9 | 流式输出、Prompt/RAG/微调选型、输出防注入/脱敏、向量/混合检索与防投毒 | AI Engineer / OWASP LLM |
| 13 · Agents、MCP 与生产级 Evals | `ai-agents-evals` | 8 | Tool 身份绑定、ReAct 熔断、记忆编排、MCP 安全、HITL 沙箱、成本追踪与红队 Evals | AI Engineer / OWASP LLM |
| **合计** | **13 个阶段** | **100 课** | **零基础 → 兼具判断力、安全感与系统架构思维的现代全栈 AI 工程师** | **+ 8 个 ADR 里程碑项目** |

---

## 四、分阶段课程详表

### 阶段一 · 工程工具与计算机基石（`dev-foundations` · 7 课）
1. `cli-shell-filesystem` — **命令行、路径、权限与环境变量**：不用鼠标也能掌控文件、权限掩码、管道重定向与 `PATH`
2. `git-internals-branching` — **Git 快照机制与分支指针**：为什么切分支只要一瞬间？（提交对象、树与 `HEAD`）
3. `git-collab-rescue` — **Git 多人协作与救火**：`merge` vs `rebase`、冲突解决与 `reflog` / `bisect` 二分抓 bug 提交
4. `process-memory-encoding` — **进程、内存与字符编码**：ASCII、UTF-8、Base64 与为什么跨系统传输会乱码
5. `packages-runtime-env` — **包管理、锁文件与环境隔离**：`package-lock.json` 与 Python `venv` 为什么不能删？
6. `supply-chain-secrets-hygiene` — **【安全】开源供应链投毒与密钥防泄露**：为什么删掉提交里的 `.env` 依然算泄露？假冒依赖包（Typosquatting）与锁文件校验
7. `debugging-profiling-mindset` — **系统化排障思维**：二分缩小故障面、最小可复现案例（MRE）与读懂堆栈报错

### 阶段二 · 网络协议与加密通信（`network-http` · 7 课）
8. `what-is-backend` — **后端到底在干嘛？从熟悉的 `fetch()` 说起**：前端 F12 可篡改边界与餐厅前厅后厨模型
9. `dns-tcp-ip` — **从网址到服务器连接**：DNS 解析、IP 与端口、TCP 三次握手、重传直觉与 DNS 劫持风险
10. `crypto-engineering-basics` — **【安全】工程密码学直觉**：彻底分清编码（Base64）、哈希（SHA-256 vs 慢哈希）、对称加密（AES-GCM）与非对称数字签名
11. `https-tls-handshake` — **【安全】HTTPS 与 TLS 握手真相**：为什么明文 HTTP 会被窃听篡改？证书链校验与为什么绝不能关闭 TLS 验证
12. `http-anatomy` — **拆开一次 HTTP 对话**：请求行、Header、JSON Body、幂等方法语义与 `2xx/4xx/5xx` 状态码
13. `server-process-env` — **服务器进程与配置安全**：常驻监听、`127.0.0.1` vs `0.0.0.0` 暴露面与运行期密钥注入
14. `cors-browser-security` — **【安全】CORS、同源保安与浏览器安全基线**：`OPTIONS` 预检、禁止 `Allow-Origin: *` 配凭证、开发代理绕行原理

### 阶段三 · 前端深化与全栈边界（`frontend-fullstack-bridge` · 6 课）
15. `ts-contract-schema` — **TypeScript 与运行时 Schema 校验**：为什么静态类型防不住线上的脏 JSON？（Zod / Pydantic 双向契约）
16. `async-event-loop` — **事件循环与异步防阻塞**：调用栈、宏任务与微任务，为什么同步大循环会卡死页面和 Node 服务
17. `frontend-race-state` — **前端请求竞态与状态机**：快速连敲搜索时旧响应覆盖新结果怎么办？（`AbortController` 与请求版本号）
18. `server-state-optimistic` — **服务端状态缓存与乐观更新**：缓存失效策略、游标分页与失败回滚一致性
19. `realtime-sse-websocket` — **实时通信与流式传输**：短/长轮询、SSE（AI 流式输出核心）与 WebSocket 全双工（含 Origin 校验与鉴权注意）
20. `web-perf-a11y` — **浏览器渲染管线、首屏性能与无障碍（a11y）**：关键渲染路径、资源加载与键盘/语义化底线

### 阶段四 · 数据结构实战基础（`dsa-foundations` · 8 课）
21. `bigo-complexity` — **Big-O 时间与空间复杂度**：为什么本地 10 条秒开，线上 10 万条触发超时与算法复杂度 DoS？
22. `arrays-two-pointers` — **连续内存、动态数组与双指针**：内存连续性、对撞指针与快慢指针原地去重
23. `hash-map-set` — **哈希表与集合（`dict` / `set`）**：哈希函数、冲突处理直觉与 $O(1)$ 查重（含哈希碰撞攻击注意）
24. `linked-list-lru` — **链表与 $O(1)$ LRU 缓存**：指针重连优势，以及哈希表 + 双向链表实现带容量上限的热文淘汰
25. `stack-and-monotonic` — **栈与单调栈**：括号匹配、编辑器 Undo/Redo 与单调栈求最近更大元素
26. `queue-and-deque` — **队列、环形队列与双端队列**：FIFO 有界缓冲（防内存打爆）与 `deque` 维护滑动窗口极值
27. `heap-priority-queue` — **二叉堆与优先队列（`heapq`）**：如何在百万条日志里实时维护 Top-K 高耗时请求
28. `trie-prefix-tree` — **前缀树（Trie）**：搜索框自动补全、API 路由前缀树与敏感词高速过滤

### 阶段五 · 核心算法与工程应用（`dsa-algorithms` · 8 课）
29. `binary-search-bounds` — **二分查找与答案二分**：左右边界闭区间不变量，以及“对答案二分”规划限流/分片阈值
30. `recursion-backtracking` — **递归与回溯剪枝**：递归树模型、状态恢复与防止深层递归爆栈 / ReDoS 回溯陷阱
31. `sorting-stability` — **快排、归并排序与稳定性**：分治思想、最坏退化防范，以及多条件排序为什么必须稳定
32. `sliding-window-prefix` — **滑动窗口与前缀和**：连续子区间统计与接口精确滑动窗口限流计数
33. `tree-bst-traversal` — **二叉树、BST 与遍历范式**：前/中/后序 DFS 与层序 BFS（直连 DOM 树与代码 AST 解析）
34. `graph-bfs-dfs-topo` — **图建模、遍历与拓扑排序**：依赖树解析（包管理器/课程前置）、最短无权路径与死锁成环检测
35. `union-find-shortest-path` — **并查集与最短路径（Dijkstra）**：动态连通分量合并与带权重路由选路
36. `greedy-and-dp` — **贪心选择 vs 动态规划**：何时局部最优会翻车？从重叠子问题到记忆化与状态转移表

### 阶段六 · 数据库核心与存储引擎（`databases-storage` · 9 课）
37. `why-database-modeling` — **告别 JSON 文件：关系数据建模**：1:1、1:N、M:N 拆表与范式/适度反范式权衡
38. `constraints-and-keys` — **主键、外键与约束防线**：`NOT NULL`、`UNIQUE`、`CHECK` 与外键级联如何兜底数据一致性
39. `sql-select-aggregation` — **SQL 查询、过滤与分组统计**：`WHERE` vs `HAVING`、`COUNT(*)` vs `COUNT(col)` 与 `NULL` 陷阱（SQLite 实战）
40. `sql-join-subquery-cte` — **多表联查、子查询与 CTE**：`INNER` / `LEFT JOIN`、窗口函数直觉与消除 $N+1$ 查询（SQLite 实战）
41. `btree-index-explain` — **B+ 树索引与执行计划（`EXPLAIN`）**：聚簇/二级索引、回表代价、联合索引最左前缀与失效陷阱
42. `fts-inverted-index` — **倒排索引与全文检索（BM25）**：为什么 B+ 树扛不住 `LIKE '%关键词%'`？分词、倒排表与 BM25 相关度（SQLite FTS5 直觉，衔接混合 RAG）
43. `acid-isolation-locks` — **ACID 事务、隔离级别与锁机制**：脏读、不可重复读、幻读、MVCC 快照读与悲观/乐观锁选型
44. `schema-migrations-nosql` — **零停机 Schema 迁移与多模选型**：Expand-Contract 迁移策略，SQL vs 文档库 vs KV vs 向量库边界
45. `redis-caching-patterns` — **Redis 缓存工程模式**：Cache-Aside 失效顺序、缓存穿透（布隆/空值）、击穿与雪崩防护

### 阶段七 · 后端接口、并发与测试（`backend-engineering` · 11 课）
46. `concurrency-models-pools` — **进程、线程、协程与连接池原理**：CPU 密集 vs I/O 密集任务分工、Python GIL/`asyncio` 边界，以及为什么连接池打满会让全站假死
47. `rest-pagination-validation` — **RESTful 设计、DTO 与分页演进**：资源规范、Offset 深分页灾难、游标分页与防 Mass Assignment 批量赋值（API3）
48. `api-protocols-evolution` — **【判断力】API 协议选型与向后兼容演进**：REST vs GraphQL（防深度查询/N+1 攻击）vs gRPC 选型，以及不破坏旧客户端的契约升级规则
49. `file-upload-webhooks` — **【安全】文件直传与 Webhook 回调安全**：预签名 URL 防打爆内存、文件类型魔数校验/防路径穿越、HMAC 验签与时间戳防重放
50. `password-session-jwt` — **【安全】认证基石（API2）**：加盐慢哈希（Argon2/bcrypt）、防撞库限流、Session vs JWT 签名验证与吊销难题
51. `oauth2-oidc-rbac` — **【安全】现代授权体系（API5）**：OAuth 2.0 PKCE / OIDC 授权码流、State 防劫持与 RBAC/ABAC 功能级权限模型
52. `authz-idor-defense` — **【安全】对象级防越权（BOLA/IDOR, API1）**：为什么“登录了”不代表“能改别人的订单”？服务端强绑定 `current_user.id`
53. `tx-idempotency-retry` — **并发扣减与支付级幂等**：原子条件更新、`Idempotency-Key` 状态机与带抖动的指数退避重试（防重试风暴）
54. `async-queue-dlq` — **异步任务队列与死信隔离**：耗时解耦、有界队列背压、至少一次投递语义与死信队列（DLQ）巡检
55. `unsafe-third-party-apis` — **【安全】零信任消费外部 API 与业务流防刷（API6/API10）**：第三方超时熔断、响应体校验、防接口枚举与防薅羊毛限流
56. `testing-pyramid-tdd` — **后端自动化测试金字塔**：单元测试、Fake/Mock 边界、数据库集成测试、API 契约测试与越权安全回归用例

### 阶段八 · 全栈安全攻防与威胁建模（`appsec-defense` · 8 课）
> 对标 **OWASP Top 10 & API Security Top 10**，独立成章讲透常见漏洞的攻击路径、代码级修补与工程防线。

57. `threat-modeling-stride` — **威胁建模（STRIDE）与信任边界**：写代码前先画数据流图——哪里跨越了信任边界？谁能伪造或越权？
58. `sql-cmd-path-injection` — **服务端注入攻防全解**：SQL 参数化防注入、OS 命令注入（禁止拼 Shell 字符串）、模板注入（SSTI）与路径遍历
59. `xss-dom-sanitization` — **XSS 跨站脚本与前端消毒**：存储/反射/DOM 型 XSS、危险 `innerHTML` / `javascript:` 链接、富文本白名单与 CSP 策略
60. `csrf-clickjacking-cookies` — **CSRF 跨站请求伪造与会话安全**：为什么恶意网页能借你身份发请求？`HttpOnly` + `SameSite` + CSRF Token 与防点击劫持
61. `ssrf-internal-network` — **SSRF 服务端请求伪造（API7）**：用户传 URL 让后端抓取头像/Webhook 时，如何堵死内网探测与云元数据 `169.254.169.254`？
62. `security-misconfig-headers` — **安全配置加固与敏感脱敏（API8）**：关闭线上调试堆栈、默认口令清理、API 资产清点（API9）与安全响应头
63. `devsecops-sast-sca` — **左移安全（DevSecOps）**：把 SAST 静态代码扫描、SCA 依赖漏洞检测与 Git 提交防密钥钩子接进 CI 门禁
64. `security-incident-response` — **安全审计与数据生命周期**：不可篡改审计流、静态数据加密与软删除/匿名化隐私边界、密钥轮换与 5 步应急止血

### 阶段九 · 可观测性与容器化交付运维（`ops-observability-devops` · 6 课）
65. `observability-logs-traces` — **可观测性三大支柱**：结构化脱敏日志、Metrics（RED/USE）、OpenTelemetry Trace ID 与 SLI/SLO 告警
66. `docker-containers-layers` — **Docker 容器原理与镜像安全加固**：分层缓存、多阶段构建压缩体积、非 root 用户运行与 PID 1 信号处理
67. `reverse-proxy-nginx-cdn` — **Nginx 反向代理与 CDN 边缘缓存**：请求转发、TLS 卸载、`Cache-Control` / `ETag` 与缓存投毒注意
68. `cicd-pipeline-gates` — **CI/CD 自动化流水线**：PR 质量与安全门禁、测试隔离、环境密钥注入与制品不可变性
69. `zero-downtime-rollback` — **零停机发布与灰度回滚**：健康检查探针、蓝绿/金丝雀发布与数据库前向兼容回滚预案
70. `perf-profiling-bottlenecks` — **全栈性能压测与瓶颈定位**：P95/P99 尾延迟分析、连接池打满、慢查询与内存泄漏定位

### 阶段十 · 分布式与高可用架构设计（`system-architecture` · 7 课）
71. `loadbalance-stateless` — **负载均衡与无状态水平扩展**：L4/L7 负载均衡策略、Session 外置与优雅停机（Graceful Shutdown）
72. `ratelimit-circuit-breaker` — **高并发过载与抗消耗保护（API4）**：令牌桶/漏桶限流、熔断器三态切换、舱壁隔离与降级兜底
73. `replication-sharding-hashing` — **数据库横向扩展**：主从读写分离、主从延迟兜底策略、分库分表与一致性哈希路由
74. `cap-outbox-saga` — **CAP 取舍与分布式最终一致**：网络分区真相、Transactional Outbox 发件箱与 Saga 补偿模式
75. `event-driven-cdc` — **事件驱动架构与消息流**：Pub/Sub 解耦、消费者组背压、消息乱序/幂等与 CDC 变更捕获
76. `gateway-bff-modular` — **架构演进路线图**：API Gateway（统一认证/限流/WAF）、BFF 聚合层与“先模块化单体、再按痛点拆服务”
77. `system-design-cases` — **经典系统设计实战推演**：高并发短链、社交 Feed 流（推拉结合）与高并发 AI 对话系统架构对比

### 阶段十一 · AI 编程协作与工程护栏（`ai-coding` · 6 课）
78. `ai-context-task-spec` — **上下文工程与 5 行硬约束规格书**：用项目规约文件与最小变更范围限制防止 AI 自由发挥越界
79. `ai-tdd-verification` — **测试驱动的 AI 协作流**：先定契约与失败测试再让 AI 实现，严禁 AI 删改断言或吞异常敷衍通过
80. `ai-diff-review` — **30 秒审查 AI PR Diff**：高危雷达——并发共享状态串户、被删掉的权限校验、SQL 拼接注入与虚假 API
81. `ai-proposal-audit` — **【判断力】识别与驳回 AI 的过度/错误方案**：面对 AI 动辄推荐微服务+Kafka+向量库的提案，学会做减法与纠偏
82. `ai-deterministic-guardrails` — **【安全】确定性代码护栏**：路径逃逸（`../`）沙箱、工具白名单校验与危险系统命令拦截
83. `ai-refactoring-legacy` — **用 AI 安全重构存量代码**：先补特征测试锁定外部行为，再小步拆解重构并即时回归

### 阶段十二 · 大模型应用与高级 RAG（`llm-rag-engineering` · 9 课）
84. `llm-api-tokens-sampling` — **大模型工程接口基座**：Token 预算、上下文窗口限制、采样参数（Temperature/Top-P）与流式 SSE 传输
85. `prompt-structured-outputs` — **Prompt 模式与确定性结构化输出**：System/Few-shot/CoT、JSON Schema 强制约束与截断修复重试
86. `llm-strategy-prompt-rag-ft` — **【判断力】Prompt vs RAG vs 微调选型框架**：何时无需用 LLM？什么时候改 Prompt 就够了？RAG 与微调的时效/成本/开源部署权衡
87. `llm-output-pii-safety` — **【安全】模型输出防注入与信息防泄露（LLM02/05/07）**：把 LLM 输出当不可信用户输入做 XSS/SQLi 隔离、PII 脱敏，以及绝不在 System Prompt 藏密钥
88. `embeddings-vector-search` — **Embedding 向量表示与相似检索**：文本向量直觉、余弦相似度、HNSW 近似最近邻索引与向量库选型
89. `rag-chunking-ingestion` — **文档解析与切片工程**：PDF/HTML 清洗、固定长度 vs 结构/语义切片、Overlap 重叠与来源元数据保留
90. `rag-hybrid-rerank` — **高级 RAG 检索流水线**：关键词 BM25 + 向量混合检索（RRF 融合）、Query 改写与 Cross-Encoder Rerank 重排
91. `rag-citations-grounding` — **引用溯源与无证据拒答（LLM09）**：强制输出原文 Chunk 引用编号、校验引用真实性，杜绝幻觉误导
92. `rag-security-poisoning` — **【安全】RAG 权限隔离与投毒防御（LLM01/04/08）**：检索前多租户 ACL 过滤（绝不在检索后靠 Prompt 过滤）与间接提示注入清洗

### 阶段十三 · AI Agents、MCP 与生产级 Evals（`ai-agents-evals` · 8 课）
93. `tool-calling-identity` — **【安全】Tool Calling 最小权限与身份绑定（LLM06）**：工具白名单、参数校验与服务端强制覆盖 `user_id`（防越权调用）
94. `agent-react-loop` — **Agent 循环引擎（ReAct）与防失控**：思考→调用→观察闭环、最大步数与 Token 预算熔断（防无限循环耗尽资源 LLM10）
95. `agent-state-memory` — **有状态 Agent 编排与记忆系统**：有向图状态机持久化与断点恢复、短期上下文压缩与长期记忆检索
96. `mcp-architecture-server` — **【安全】MCP（Model Context Protocol）实战**：Host/Client/Server 架构、作用域令牌、防工具描述投毒（Rug Pull）
97. `agent-hitl-sandbox` — **【安全】人工审批（HITL）与隔离执行沙箱**：涉及删改写/发外部请求等高危动作的中断确认与无网络执行容器
98. `llm-observability-cost` — **AI 可观测性与成本/防刷治理**：全链路 Span 追踪、语义缓存（Semantic Cache）、大小模型路由与 Fallback 降级
99. `evals-ragas-judge` — **系统化评估体系（Evals）**：确定性规则断言、RAG 三角指标（Recall@K / Faithfulness）与 LLM-as-a-Judge 校准
100. `ai-cicd-redteam` — **【安全】AI 上线门禁与安全红队**：Prompt 注入、越狱、PII 泄露对抗测试进 CI 回归流水线与线上漂移监控

---

## 五、升级版贯穿毕业项目（8 个独立验收里程碑 + ADR 检查点）

围绕“**从零打造可高并发扩展的安全分布式 AI 全栈知识库与智能助手**”，每个里程碑除功能与安全验收清单外，必须提交一份 **3 行轻量 ADR（选了什么 / 放弃了什么代价 / 何时演进）**；涉及 Docker/Nginx/Git CLI/SAST 等真机工具的任务，随站提供**本地实验脚手架下载与自检命令清单**：

| 里程碑 | 对应阶段 | 核心交付物、安全底线与架构验收标准 |
| --- | --- | --- |
| **M1 · 工程基线与加密通信层** | 阶段 1–2 | Git 规范与防密钥提交钩子；跑通 HTTPS/TLS、CORS 白名单（禁止 `*` 配凭证）与运行时契约接口 |
| **M2 · 抗竞态与流式前端界面** | 阶段 3 | TS + 运行时 Schema 校验；抗乱序搜索状态机、乐观更新与支持鉴权隔离的 SSE 流式打字输出 |
| **M3 · 算法驱动核心性能引擎** | 阶段 4–5 | 接入搜索框 Trie 自动补全、$O(1)$ LRU 缓存、有界缓冲与防资源耗尽的滑动窗口限流 |
| **M4 · 持久化存储与检索缓存** | 阶段 6 | 外键约束、多表统计、`EXPLAIN` 索引与倒排全文检索、MVCC 事务锁与防雪崩 Redis Cache-Aside |
| **M5 · 生产级并发安全后端与测试** | 阶段 7–8 | 合理连接池配额与协议版本策略、Argon2/OAuth2/RBAC、防 BOLA/IDOR 与 Mass Assignment、外部 API 零信任、XSS/SQLi/CSRF/SSRF 防线与 STRIDE 威胁表 |
| **M6 · 可观测性与自动化交付** | 阶段 9 | Logs/Metrics/Trace ID 脱敏日志、非 root 多阶段 Docker 构建、Nginx 安全头、CI/CD 含 SAST/SCA 门禁与回滚预案 |
| **M7 · 十倍流量高可用架构** | 阶段 10 | 无状态水平扩容、网关限流熔断、读写分离 + Outbox 一致性及高并发系统演进 ADR 文档 |
| **M8 · 安全可控的 RAG + Agent + MCP** | 阶段 11–13 | AI TDD/Diff/方案审校记录；Prompt/RAG/微调选型说明、检索前 ACL + 混合重排、最小权限 MCP + HITL 审批、输出转义防 XSS 与 CI 红队 Evals |

---

## 六、配套交互模拟器规划（15 个专用机制模拟器）

所有架构、网络、并发、安全与 AI 模拟器均支持**“故障注入 / 攻击演示（Failure & Attack Injection）”**模式，并全部在浏览器内由确定性内核驱动，不依赖外部付费服务或本地 Docker：

1. Git 快照与分支指针模拟器（`git-dag`，阶段 1）
2. DNS / TCP / TLS 握手报文模拟器（`network-handshake`，阶段 2）
3. HTTP 请求解剖器（`http-anatomy`，阶段 2）
4. CORS 与安全响应头调参器（`http-cors`，阶段 2 / 8）
5. 事件循环双队列模拟器（`event-loop`，阶段 3）
6. 前端竞态状态机模拟器（`ui-state-machine`，阶段 3）
7. 数据结构与算法推演器（`dsa-visualizer`，阶段 4–5）
8. SQL 索引与全文检索对比器（`query-plan`，阶段 6）
9. Redis 缓存读写与雪崩穿透模拟器（`redis-cache`，阶段 6）
10. 并发事务、锁与连接池时序模拟器（`tx-concurrency`，阶段 6–7）
11. Web / API / LLM 安全攻防演练实验室（`security-sandbox`，阶段 7–8 / 12–13）
12. 系统架构扩容、限流熔断与故障注入压测器（`arch-scale`，阶段 10）
13. 高级 RAG 混合检索、ACL 隔离与重排调参器（`rag-pipeline`，阶段 12）
14. Agent ReAct 循环与预算熔断追踪器（`agent-trace`，阶段 13）
15. MCP 权限边界与工具调用模拟器（`mcp-sandbox`，阶段 13）
