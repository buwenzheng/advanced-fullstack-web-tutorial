# 项目目的与核心需求文档

> 本文档沉淀项目的核心定位、教学理念、108 节课程体系、功能需求（含 Obsidian 笔记与个人云同步）以及已拍板的技术基线。配套文档：[课程全景目录](curriculum.md)、[技术架构规范](architecture.md)、[执行计划文档](execution-plan.md)。

---

## 1. 项目定位与核心目的

- **项目名称**：`advanced-fullstack-web-tutorial`（从零学全栈、安全与 AI 工程实验台）
- **目标学习者**：懂一点前端基础（HTML / CSS / JS / `fetch`），但对**后端开发、数据结构与算法、数据库、安全攻防、分布式系统架构及 AI 工程**零基础的学习者。
- **产品形态**：**纯静态主体（GitHub Pages）+ 本地 `IndexedDB` 优先 + 可选个人云同步（Cloudflare Workers + D1）**的离线优先交互式工程实验室。
- **核心目标**：用学习者熟悉的前端与生活直觉作桥梁，通过“先猜 → 看机制模拟/故障注入 → 动手排障/审校/写代码/写 SQL → 随手记 Obsidian 笔记 → 无提示回忆 → 隔天交错复习”的完整闭环，帮助学习者真正沉淀**AI 时代不可替代的四大核心能力：工程判断力、架构权衡能力、系统工程能力与全链路安全工程能力**。

---

## 2. 核心教学设计原则

严格以认知科学原则（参考《大脑喜欢听你这样说》12 条原则）约束每节课的内容结构与交互流程：

1. **Priming（预激活）**：每课以“先猜一猜”+ 1–5 信心打分开始，专门暴露直觉误区与系统权衡边界，猜错不扣分。
2. **Story（故事驱动）**：每课从一个具体好懂的真实翻车或安全事故场景切入（如连点支付扣两次钱、前端传负数下单、`.env` 误提交 Git、AI 推荐过度复杂方案）。
3. **Context / State（连到已知）**：所有新概念先用前端已有经验（`fetch`、`localStorage`）或生活类比建立连接。
4. **Text + Speech（短句大白话）**：先讲懂意思再贴术语标签，避免长篇学术黑话挤占工作记忆。
5. **Images + Speech（图像配模型）**：通过交互模拟器与流程图可视化请求、锁、缓存、索引、安全攻防、事件循环与检索链路。
6. **Space（固定空间布局）**：固定“真实场景 → 步骤条 → 单一工作台”，代码、运行结果与提示邻近摆放。
7. **Multitasking（单任务聚焦）**：**一课只吃透 1 个核心机制**，每次只做一件事，讲解区默认可折叠。
8. **Error（安全试错）**：允许无限重试，每个错误选项与失败用例均给出大白话纠偏反馈。
9. **Recall（无提示提取）**：遮蔽讲解区后要求学习者自主复述要点，写完再对照清单核验。
10. **Interleave（交错辨别）**：复习队列打乱不同阶段的卡片并隐藏所属课名，训练“先判断场景再用哪招”。
11. **Stress（适度压力）**：无倒计时、无排名，提供起始脚手架代码和逐条解锁的提示；提供专题视图与摸底跳级机制避免体量压迫感。
12. **Distribution（间隔分布）**：未想起按 `10 分钟 / 1 小时` 重试，掌握后按 `1 天 / 3 天 / 7 天 / 14 天` 可解释间隔安排复习，并区分即时通过与延迟回忆表现。

### 2.1 AI 时代核心能力与防空壳约束

- **零纯文字水课铁律**：每节课除选择与回忆外，必须包含至少 **1 个强动手环节**（`code` / `sql` / `simulator` / `diff` / `audit` / `incident` 之一）。
- **判断力与反模式显性化**：每节课的讲解（`explain`）需包含“代价权衡（用什么换什么）”与“何时别用它（反模式/适用边界）”提示；PR Diff 审查贯穿全课程而非仅限 AI 章节。
- **系统工程贯穿主线**：重点覆盖故障/过载传播（重试风暴、连接池耗尽、死循环耗尽预算）、全链路不变量（服务端身份/契约闭环）与可观测/可回滚底线。
- **Security by Design（全链路安全）**：对标 OWASP Top 10、API Security Top 10 与 LLM Top 10，把安全思维从工程工具、网络密码学、API 鉴权、Web 攻防一直延伸到 RAG ACL 隔离与 Agent 沙箱红队。

---

## 3. 课程体系与毕业项目需求

> 完整 108 节分课目录、市场对标、防劝退学习路线与配套模拟器规划详见 [课程全景目录](curriculum.md)。

### 3.1 十三阶段渐进课程（共 108 节单核心实战微课，零空壳占位）

| 阶段                            | ID                          | 课时数 | 核心覆盖内容                                                                                                                                                                                                           |
| ------------------------------- | --------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 · 工程工具与计算机基石        | `dev-foundations`           | 7      | Shell/权限、Git 快照与救火、UTF-8/Base64 编码、包锁与 venv、供应链防投毒与防密钥泄露、排障思维                                                                                                                         |
| 2 · 网络协议与加密通信          | `network-http`              | 7      | 前后端边界、DNS/TCP、工程密码学直觉、HTTPS/TLS、HTTP 报文、端口与配置安全、CORS 与安全响应头                                                                                                                           |
| 3 · 前端深化与全栈边界          | `frontend-fullstack-bridge` | 7      | TS+运行时校验、事件循环防阻塞、请求竞态、乐观更新缓存、CSR/SSR 信任边界、SSE/WebSocket、性能与 a11y                                                                                                                    |
| 4 · 数据结构实战基础            | `dsa-foundations`           | 8      | Big-O 与复杂度 DoS、数组双指针、哈希表/碰撞、链表与 LRU、栈/单调栈、队列/双端队列、堆与 Trie                                                                                                                           |
| 5 · 核心算法与工程应用          | `dsa-algorithms`            | 10     | 二分上下界与答案二分、递归回溯与 ReDoS 防护、排序稳定性、滑窗前缀和、树/BST、图拓扑、并查集、最短路 Dijkstra、贪心区间、动态规划入门                                                                                   |
| 6 · 数据库核心与存储引擎        | `databases-storage`         | 10     | 关系建模、外键约束、SQL 聚合、联查/CTE（SQLite 实战）、B+ 树索引、倒排全文检索（BM25/FTS5）、MVCC 隔离与锁、零停机迁移、多模选型、Redis                                                                                |
| 7 · 后端接口、并发与测试        | `backend-engineering`       | 13     | 进程/线程/协程与连接池、REST/DTO 防 Mass Assignment、REST/GraphQL/gRPC 演进、文件直传安全、Webhook 验签防重放、密码慢哈希防撞库、Session vs JWT、OAuth2/RBAC、防 BOLA/IDOR、幂等重试、DLQ、外部 API 零信任、测试金字塔 |
| 8 · 全栈安全攻防与威胁建模      | `appsec-defense`            | 10     | STRIDE 威胁建模、SQL 注入参数化、命令/路径/模板注入、XSS 与消毒/CSP、CSRF 与 Cookie 安全、SSRF 防内网探测、配置加固、DevSecOps SAST/SCA、静态加密与隐私生命周期、安全审计与应急止血                                    |
| 9 · 可观测性与容器化运维        | `ops-observability-devops`  | 6      | Logs/Metrics/OTel Trace、Docker 多阶段与非 root 加固、Nginx/CDN、CI/CD 门禁、零停机灰度回滚、性能压测                                                                                                                  |
| 10 · 分布式与高可用架构         | `system-architecture`       | 7      | 负载均衡与无状态扩容、限流熔断防消耗、读写分离与一致性哈希、CAP/Outbox/Saga、事件驱动 CDC、网关演进、系统设计实战                                                                                                      |
| 11 · AI 编程协作与护栏          | `ai-coding`                 | 6      | 上下文与 5 行规格卡、TDD 约束 AI、30 秒 Diff 审查、AI 方案审校与驳回（过度设计减法）、确定性沙箱护栏、安全重构                                                                                                         |
| 12 · 大模型应用与高级 RAG       | `llm-rag-engineering`       | 9      | Token/流式 SSE、结构化 JSON、Prompt/RAG/微调决策框架、模型输出防注入与 PII 脱敏、Embedding/HNSW、切片工程、混合检索/Rerank、引用溯源、ACL 隔离与防投毒                                                                 |
| 13 · Agents、MCP 与生产级 Evals | `ai-agents-evals`           | 8      | Tool 身份强绑定、ReAct 循环熔断、状态与记忆编排、MCP 安全架构、HITL 审批沙箱、AI 成本与降级、Evals、红队 CI 门禁                                                                                                       |

### 3.2 贯穿毕业项目（8 个独立验收里程碑 + 轻量 ADR）

围绕“**从零打造可高并发扩展的安全分布式 AI 全栈知识库与智能助手**”设置 8 个里程碑；每个里程碑除功能与安全检查清单外，均需提交一份 **3 行轻量 ADR（所选方案 / 放弃方案的代价 / 未来演进触发信号）**：

1. 工程基线与加密通信层（Git 规范、防密钥钩子、HTTPS/TLS、CORS 白名单与契约接口）
2. 抗竞态与流式前端界面（TS + 运行时校验、CSR/SSR 信任边界、抗乱序状态机、乐观更新与鉴权 SSE 流式输出）
3. 算法驱动核心性能引擎（Trie 自动补全、$O(1)$ LRU 缓存、有界缓冲与滑动窗口限流）
4. 持久化存储与检索缓存（外键约束、多表统计、`EXPLAIN` 索引与倒排全文检索、零停机迁移脚本、MVCC 事务锁与防雪崩 Redis Cache-Aside）
5. 生产级并发安全后端与测试（连接池配额与协议版本策略、Argon2/Session-JWT/OAuth2/RBAC、文件上传与 Webhook 验签、防 BOLA/IDOR 与 Mass Assignment、XSS/SQLi/命令/CSRF/SSRF 防线与 STRIDE 威胁表）
6. 可观测性与自动化交付（Logs/Metrics/Trace ID 日志、非 root 多阶段 Docker、Nginx 安全头、CI/CD 含 SAST/SCA 与回滚预案）
7. 十倍流量高可用架构（无状态水平扩容、限流熔断、读写分离 + Outbox 一致性及架构演进 ADR）
8. 安全可控的 RAG + Agent + MCP（AI TDD/Diff/方案审校记录、Prompt/RAG/微调选型、检索前 ACL + 混合重排、最小权限 MCP + HITL 审批、输出转义与 CI 红队 Evals）

---

## 4. 核心功能需求

### 4.1 课室学习活动引擎

每节课支持按序组织多种标准化交互活动，所有活动数据需受严格 Schema 约束：

- `predict`：猜想、系统边界预判与 1–5 信心打分
- `explain`：结构化讲解块（文本、代码块、有序/无序列表、左右对比、代价/边界提示框、流程图）
- `simulator`：嵌入式交互机制模拟器（支持常态推演与“故障注入/攻击演示”模式）
- `incident`：线上故障诊断（展示服务指标与分级日志，推导因果链定位根因）
- `diff`：PR Diff 代码审查（在多个 Hunk 中找出安全漏洞、并发串户或逻辑缺陷）
- `audit`：**AI 方案审校与驳回**（给出约束条件与 AI 提案条目列表，要求逐项判断“保留 / 精简 / 驳回”并选择理由或调整建议，支持纠偏反馈且可纳入复习队列）
- `code`：浏览器内编码与断言测试（支持起始代码、测试用例、参考解、渐进提示）
- `sql`：浏览器内真实关系型 SQL 沙箱（展示表结构、多组测试 seed 数据与预期结果行比对）
- `recall`：遮蔽式无提示回忆 + 要点自检清单
- `transfer`：跨情境迁移选择题（侧重架构取舍与安全选型判断）
- 课后复盘（`review`：回忆提示、自检项与巩固题）与实践证据/ADR 记录（`evidence`）

### 4.2 三层纯静态实操边界与编辑器

- **代码编辑器**：采用 **CodeMirror 6**，支持 Python / JavaScript / SQL / Diff 语法高亮、括号匹配、自动缩进与 Tab 缩进。
- **三层浏览器端沙箱与实操架构**：
  1. **浏览器内真实编码与 SQL 沙箱**：
     - **Python 3（全局默认）**：Pyodide WASM 隔离 Worker，支持顶部 `Python | JS` 全局切换；按需从 CDN 拉取并由浏览器 Cache API / Service Worker 持久化离线缓存。
     - **JavaScript**：原生隔离 Web Worker（支持超时强制终止 `terminate()`）。
     - **SQL**：基于无需 COOP/COEP 响应头的 **`sql.js-fts5`**（SQLite WASM 含 `FTS5` 扩展）随站打包运行，兼容 GitHub Pages 静态托管，支持建表、外键约束、多表联查与 `MATCH` / `bm25()` 全文检索。
  2. **确定性内核模拟引擎**：针对虚拟 Shell/文件权限、Git DAG、TLS 握手、Redis 缓存、并发连接池、Web/API/LLM 攻防沙箱、BM25+向量打分及 RAG ACL、Agent ReAct 工具流，采用纯前端确定性状态机与可编程 Harness 模拟执行，不依赖外部付费服务或后端执行环境。
  3. **毕业项目本地实操脚手架**：针对需要真实本地环境的工程任务（Git CLI、Docker 多阶段构建、Nginx 反代、SAST/SCA 扫描），随站提供可下载实验模板与本地自检命令清单，并在 `/project` 提交验证结果与 ADR。

### 4.3 16 个专用交互机制模拟器

1. 虚拟 Shell 与文件权限沙箱（`cli-shell-sandbox`）
2. Git 快照与分支指针模拟器（`git-dag`）
3. DNS / TCP / TLS 握手报文模拟器（`network-handshake`）
4. HTTP 请求解剖器（`http-anatomy`）
5. CORS 与安全响应头调参器（`http-cors`）
6. 事件循环双队列模拟器（`event-loop`）
7. 前端竞态状态机模拟器（`ui-state-machine`）
8. 数据结构与算法推演器（`dsa-visualizer`）
9. SQL 索引与全文检索对比器（`query-plan`）
10. Redis 缓存读写与雪崩穿透模拟器（`redis-cache`）
11. 并发事务、锁与连接池时序模拟器（`tx-concurrency`）
12. Web / API / LLM 安全攻防演练实验室（`security-sandbox`）
13. 系统架构扩容、限流熔断与故障注入压测器（`arch-scale`）
14. 高级 RAG 混合检索、ACL 隔离与重排调参器（`rag-pipeline`）
15. Agent ReAct 循环与预算熔断追踪器（`agent-trace`）
16. MCP 权限边界与工具调用模拟器（`mcp-sandbox`）

### 4.4 Obsidian 笔记工作流与导出需求（核心个人效率功能）

1. **课室与里程碑随堂笔记（零摩擦记录）**：
   - 每节课室（`/learn/:lessonId`）与毕业项目里程碑（`/project`）配备可折叠/侧栏 Markdown 随堂笔记编辑器，实时异步持久化至 `IndexedDB` 并支持同步到云端 D1。
   - 提供**上下文一键插入**快捷按钮：自动将当前课的**关键机制/反模式摘要、我的无提示回忆文本、我写通过的代码或 SQL、或模拟器故障复现快照**格式化插入笔记中。
2. **标准 Obsidian Flavored Markdown 生成规范**：
   - **YAML Frontmatter 属性头**：包含 `id`、`title`、`stage`、`status`、`confidence`、`tags`（层次标签如 `fullstack-lab/security`）、`prerequisites`、`updated`，完美兼容 Obsidian Properties 与 Dataview 插件。
   - **双向链接（Wikilinks `[[...]]`）**：自动把前置依赖课程、后继课程、关联毕业里程碑渲染为 `[[lesson-id|课程标题]]`，导入 Obsidian 后直接生成完整知识图谱（Graph View）。
   - **Obsidian Callouts**：把翻车故事、代价权衡/反模式、我的纠偏错题与回忆自检渲染为标准 `> [!abstract]`、`> [!warning]`、`> [!tip]`、`> [!question]` 折叠块。
3. **三种导出与同步路径**：
   - **单课/单里程碑一键导出**：复制 Markdown 到剪贴板，或下载标准命名 `.md` 文件（如 `058-authz-idor-defense.md`）。
   - **全库目录结构 `.zip` 一键打包**：纯前端（`fflate`）生成完整目录树，包含 `00-MOC-课程总览.md`、13 个阶段子目录（含全部已完成与记笔记的课时）、`90-毕业项目-ADR/` 以及 `99-Review-错题复盘.md`。
   - **本地 Obsidian Vault 直写同步（Chromium File System Access API）**：支持一次性授权本地 Obsidian Vault 文件夹目录句柄，后续一键将增量变更的 `.md` 文件直接写入本地 Vault；在不支持该 API 的浏览器自动降级为下载 `.md`/`.zip`。

### 4.5 学习档案、云同步与导航视图

- **本地优先存储架构**：主力数据（108 课进度、代码草稿、答题记录、复习调度、随堂笔记、ADR 证据）存于 **`IndexedDB`（`idb`）**；`localStorage` 仅保留主题、`Python | JS` 默认偏好等轻量首屏设置；支持全量 **JSON 导出 / 导入** 备份恢复。
- **个人云端同步（Cloudflare Workers + Hono + D1）**：默认不强制登录，游客纯本地可用；配置单人 GitHub OAuth 白名单（校验 `github_user_id === OWNER_GITHUB_ID`）后，支持跨设备增量同步学习档案与随堂笔记，同时阻止非本人写入消耗免费额度。
- **核心页面路由**：首页（`/`，含专题路径筛选）、阶段总览（`/domain/:domainId`，含软前置提示与摸底卡 Placement Check）、课室（`/learn/:lessonId`）、交错复习队列（`/review`，含巩固题/`recall`/`diff`/`audit`）、能力证据报告（`/report`，含 `audit`/`diff`/安全意识/ADR 维度及导出入口）、毕业项目（`/project`）、教学法说明（`/method`）与全局搜索。

---

## 5. 已定稿技术基线与质量门禁

> 详细目录结构、数据库 Schema、接口安全规范与代码约束见 [技术架构规范](architecture.md)；分阶段任务拆解见 [执行计划文档](execution-plan.md)。

- **前端与样式栈**：React 19 + TypeScript（`strict`）+ Vite + React Router（Hash 路由）+ **Tailwind CSS v4**（`@tailwindcss/vite` + `@theme` 锁定语义设计令牌，仅长文课程排版与复杂模拟器图形区辅以少量语义 CSS）。
- **个人云同步栈**：Cloudflare Workers + Hono + Drizzle ORM + Cloudflare D1（SQLite）+ Zod（前后端通过 `packages/shared` 共享 Schema 契约）。
- **包管理与工程布局**：pnpm Workspaces Monorepo，遵循**一课一独立文件（One-File-Per-Lesson）**与自动扫描索引，最大化 AI Agent 并行开发效率与最小上下文边界。
- **自动化校验与测试门禁**：
  - GitHub Actions 流水线统一执行：ESLint + Prettier + `tsc` + 课程全量校验（Zod Schema + 前置图无环 + 每课至少 1 项强动手环节 + JS/Python/SQLite 起止断言 + `audit` 结构 + 16 个模拟器双模式预设）+ Vitest 单元测试与覆盖率 + 分层包体积预算检查 + Playwright E2E 与 `axe-core` 无障碍回归；
  - 门禁全部通过后，同一流水线自动部署静态前端至 **GitHub Pages** 并部署同步后端至 **Cloudflare Workers & D1**。
