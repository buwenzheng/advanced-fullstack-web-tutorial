# 从零学全栈与 AI 工程实验台

面向“懂一点前端基础（HTML/CSS/JS/`fetch`），但对后端、数据结构与算法、数据库、分布式系统架构和 AI 工程完全零基础”的学习者打造的**纯静态、离线优先、交互式工程实验室**。

课程按《大脑喜欢听你这样说》中的 12 条认知科学原则编排：**生活类比破冰 → 先猜再动手 → 交互模拟器与排障 → 遮蔽回忆与交错复习**。所有编程练习均配 **Python 3（全局默认）与 JavaScript 双轨**，SQL 练习直连 **真实 SQLite WASM（`sql.js`）引擎**，编辑器采用 **CodeMirror 6**。

- **在线站点**：[https://buwenzheng.github.io/advanced-fullstack-web-tutorial/](https://buwenzheng.github.io/advanced-fullstack-web-tutorial/)
- **仓库**：[buwenzheng/advanced-fullstack-web-tutorial](https://github.com/buwenzheng/advanced-fullstack-web-tutorial)
- **系统架构与教学约束**：[`docs/architecture.md`](docs/architecture.md) · [`docs/cognitive-rubric.md`](docs/cognitive-rubric.md)

---

## 九阶段渐进课程：45 节零空壳实战课

| 阶段                                  | 课时范围                                               | 核心主题与交互实验                                                                                 |
| ------------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| **1 · 后端与 HTTP 破冰（5 课）**      | `what-is-backend` → `cors-and-proxy`                   | 前厅后厨比喻、HTTP 解剖器、端口与 `.env`、JSON 校验、CORS 预检模拟器                               |
| **2 · 数据结构基础（6 课）**          | `bigo-complexity` → `heap-priority-queue`              | Big-O 复杂度、数组双指针、哈希表/集合、链表与 O(1) LRU、栈队列、`heapq` Top-K                      |
| **3 · 核心算法与工程（6 课）**        | `binary-search-bounds` → `greedy-dp-basics`            | 二分上下界与猜阈值、快排/归并稳定性、滑动窗口限流与前缀和、树/BST/Trie、图 BFS/拓扑排序、贪心与 DP |
| **4 · 数据库、SQLite 与缓存（6 课）** | `why-database` → `redis-cache`                         | 告别 JSON 文件、外键硬约束、真实 SQLite WASM 多表联查、B+ 树索引模拟、Redis Cache-Aside            |
| **5 · 可靠后端接口（5 课）**          | `auth-session-jwt` → `async-queue`                     | Cookie/JWT、防越权 IDOR、并发扣减事务锁、支付防重幂等 Key、异步与死信队列                          |
| **6 · 全栈联调、安全与运维（5 课）**  | `event-loop-node` → `deploy-docker-rollback`           | 事件循环防阻塞、BFF 请求竞态、XSS/注入防御、Trace ID 脱敏日志、Docker 与灰度回滚                   |
| **7 · 分布式与系统架构设计（5 课）**  | `arch-loadbalance-stateless` → `arch-gateway-monolith` | 无状态负载均衡、令牌桶限流与熔断器、读写分离与一致性哈希分片、CAP 与 Outbox、API 网关与模块化单体  |
| **8 · AI 编程协作（3 课）**           | `ai-task-spec` → `ai-guardrails`                       | 5 行任务规格单、30 秒审查 AI PR Diff 并发串户雷、代码级路径逃逸护栏                                |
| **9 · 大模型与 RAG 工程（4 课）**     | `llm-tokens-json` → `llm-rag-eval-safety`              | Token 预算与 JSON 防截断、Tool Calling 身份强绑定、RAG 切片检索、Recall@K 评测与投毒防御           |

另有 1 个分 7 个里程碑独立验收的**贯穿毕业项目**（`#/project`）。

---

## 技术栈与沙箱升级

- **前端与编辑器**：React 19 + React Router 7 + Vite 7 + TypeScript 5.9（strict）+ Zod 4 + **CodeMirror 6**
- **浏览器运行时**：
  - **Python 3（默认）**：Pyodide WASM Worker + 全局顶部 `Python | JS` 语言偏好切换
  - **SQL**：**`sql.js`（SQLite WASM）** 真实关系引擎（随构建本地离线运行）
  - **JavaScript**：Web Worker 隔离异步断言沙箱（离线）
- **测试门禁**：Vitest + Testing Library + V8 覆盖率阈值 + Playwright（45 课全路由 / 键盘 / axe a11y / 响应式 / 全流程 / 视觉回归）+ 本地 Python 3.11 全量校验。

```bash
npm ci
npm run dev
```

| 命令                                | 说明                                                                                   |
| ----------------------------------- | -------------------------------------------------------------------------------------- |
| `npm run dev`                       | 启动本地开发服务器（默认 `http://127.0.0.1:5173/`）                                    |
| `npm run course:validate`           | 校验全部 45 课 Zod 契约、JS / SQLite WASM / Python 3 起始失败与参考解通过              |
| `npm run verify`                    | 完整门禁：`lint` → `typecheck` → `test:coverage` → `build` → `budget` → Playwright E2E |
| `npm run e2e:update` / `e2e:visual` | 更新或对比 Chromium 视觉回归截图基线                                                   |
| `npm run check:sources`             | 探测参考资料 HTTPS 可达性（需联网）                                                    |
