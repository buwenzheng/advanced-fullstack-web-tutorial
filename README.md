# 从零学全栈、安全与 AI 工程实验台

面向懂一点前端基础（HTML / CSS / JS / `fetch`），但对后端、数据结构与算法、数据库、安全攻防、分布式架构和 AI 工程仍是零基础的学习者。站点是纯静态、离线优先的交互式工程实验室：本地进度写在 IndexedDB，可选再接到个人云同步。

推送 Git Tag 时自动触发 Verify 校验并通过后部署到 GitHub Pages（最近 tag 为 **v4.0.4**）。

- 在线站点：[https://buwenzheng.github.io/advanced-fullstack-web-tutorial/](https://buwenzheng.github.io/advanced-fullstack-web-tutorial/)
- 仓库：[buwenzheng/advanced-fullstack-web-tutorial](https://github.com/buwenzheng/advanced-fullstack-web-tutorial)
- 需求、课程目录与架构：[`docs/requirements.md`](docs/requirements.md) · [`docs/curriculum.md`](docs/curriculum.md) · [`docs/architecture.md`](docs/architecture.md)

课程按认知科学原则编排：先猜再测 → 机制讲解 → 模拟或动手 → 无提示回忆 → 隔天交错复习。编程练习提供 Python 3（默认）和 JavaScript 双轨，SQL 练习跑在浏览器里的真实 SQLite WASM（`sql.js-fts5`），编辑器使用 CodeMirror 6。

---

## 课程与实验

13 个阶段，108 节单核心微课，另有 8 个毕业项目里程碑。每课至少包含 1 个强动手环节：编码、SQL、模拟器、Diff 排雷、方案审校或故障诊断。

| 阶段                            | 课时 | 主要内容                                                 |
| ------------------------------- | ---- | -------------------------------------------------------- |
| 1 · 工程工具与计算机基石        | 7    | Shell、Git 救火、编码、依赖锁、供应链与排障              |
| 2 · 网络协议与加密通信          | 7    | DNS / TCP、密码学直觉、HTTPS / TLS、HTTP、CORS           |
| 3 · 前端深化与全栈边界          | 7    | TS 契约、事件循环、请求竞态、SSR 边界、实时通道          |
| 4 · 数据结构实战基础            | 8    | 复杂度、双指针、哈希、链表、栈、队列、堆与 Trie          |
| 5 · 核心算法与工程应用          | 10   | 二分、回溯、排序、滑窗、树、图、并查集、最短路、贪心、DP |
| 6 · 数据库核心与存储引擎        | 10   | 建模、SQL、B+ 树、FTS5 / BM25、事务锁、迁移、Redis       |
| 7 · 后端接口、并发与测试        | 13   | 连接池、REST 契约、鉴权、幂等、队列、测试金字塔          |
| 8 · 全栈安全攻防与威胁建模      | 10   | STRIDE、注入、XSS、CSRF、SSRF、DevSecOps、应急           |
| 9 · 可观测性与容器化运维        | 6    | 日志与追踪、Docker、Nginx、CI 门禁、回滚、压测           |
| 10 · 分布式与高可用架构         | 7    | 负载均衡、限流熔断、分片、Outbox、网关、系统设计         |
| 11 · AI 编程协作与护栏          | 6    | 任务规格、TDD、Diff 审查、方案审校、确定性护栏           |
| 12 · 大模型应用与高级 RAG       | 9    | Token、结构化输出、Embedding、混合检索、ACL              |
| 13 · Agents、MCP 与生产级 Evals | 8    | 工具身份、ReAct、MCP、人工审批、评测与红队门禁           |

配套 16 个机制模拟器，默认从常态进入，再由学习者注入故障或攻击。完整目录见 [`docs/curriculum.md`](docs/curriculum.md)。

站内主要入口：

- `#/` 学习控制台
- `#/learn/<lesson-id>` 课室
- `#/review` 交错复习
- `#/report` 能力证据报告
- `#/project` 毕业项目与 3 行 ADR
- `#/method` 教学法与沙箱说明

---

## 技术栈

- pnpm workspace：`apps/web`、`apps/sync-worker`、`packages/shared`
- 前端：React 19、React Router 7、Vite 8、TypeScript strict、Tailwind CSS v4
- 沙箱：JavaScript Worker、Pyodide（CDN 按需加载）、`sql.js-fts5`
- 本地存储：IndexedDB `fullstack_lab_v1`；Obsidian 笔记可导出 `.md` / `.zip`
- 可选同步：Cloudflare Workers + D1，仅 `OWNER_GITHUB_ID` 白名单可读写
- 门禁：ESLint、Vitest、Playwright + axe、108 课校验、首屏体积预算

静态产物兼容 GitHub Pages。路由使用 Hash，资源基路径为相对路径。

---

## 本地开发

需要 Node.js `>= 22.12`、pnpm `>= 10`。课程校验还会用到 Python 3。

```bash
pnpm install
pnpm content:build
pnpm dev
```

开发服务器默认在 `http://127.0.0.1:5173/`。先跑 `pnpm content:build`，否则课室懒加载映射可能还是旧的。

| 命令                                 | 说明                                        |
| ------------------------------------ | ------------------------------------------- |
| `pnpm dev`                           | 启动本地开发服务器                          |
| `pnpm build`                         | 生成课程索引并构建静态站                    |
| `pnpm preview`                       | 预览构建产物，默认 `http://127.0.0.1:4173/` |
| `pnpm validate:lesson <id>`          | 校验单课起始代码失败、参考解通过            |
| `pnpm validate:all -- --require-all` | 校验全部 108 课                             |
| `pnpm test`                          | 运行各 workspace 单元测试                   |
| `pnpm e2e`                           | 构建后跑 Playwright 与 axe                  |
| `pnpm verify`                        | 本地完整门禁                                |

课室正文只写在 `content/lessons/<stage>/<lesson-id>.ts`。`content/generated/` 由 `pnpm content:build` 生成，不要手改。共享 Schema 只从 `@fullstack-lab/shared` 导入。

---

## 发布

`verify.yml` 和 `deploy.yml` 只在推送 tag 时运行。`main` 上的普通提交不会自动校验或发布。

```bash
git tag -a v4.0.3 -m "release notes"
git push origin v4.0.3
```

tag 推上去之后：

1. Verify 跑格式、lint、类型、单测、108 课校验、体积预算和 Playwright / axe。
2. Deploy 用同一套门禁检查构建产物，通过后发布 GitHub Pages。
3. 同步 Worker 仅在仓库变量 `ENABLE_SYNC_WORKER=true` 且配置 Cloudflare secrets 时发布。静态站可以单独上线。

前端如需连接同步服务，构建时设置 `VITE_SYNC_API_URL`。未配置时站点保持本地模式。

---

## 文档

| 文档                                               | 内容                           |
| -------------------------------------------------- | ------------------------------ |
| [`docs/requirements.md`](docs/requirements.md)     | 项目目的、教学约束与功能需求   |
| [`docs/curriculum.md`](docs/curriculum.md)         | 108 课目录、模拟器与毕业项目   |
| [`docs/architecture.md`](docs/architecture.md)     | 目录边界、存储、同步与安全边界 |
| [`docs/execution-plan.md`](docs/execution-plan.md) | 分阶段任务与验收命令           |
| [`AGENTS.md`](AGENTS.md)                           | 仓库协作与校验铁律             |

各阶段入口提供 3 道核心判断/排障摸底诊断题，答对达标后自动将对应基础课时标记通过并纳入隔天复习队列。阶段完成度与留存说明见 [`docs/phase5-completion.md`](docs/phase5-completion.md)。
