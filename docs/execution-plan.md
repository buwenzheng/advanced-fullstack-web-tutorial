# 工程执行计划（AI Agent 友好优先）

> 本文档将项目从零重建拆解为 **Phase 0 → Phase 5** 的原子化任务卡片。设计原则：**小上下文边界、文件互不冲突可并行、每步均有确定性命令行验收门禁（Exit Gate），让 AI Agent 随时可按图索骥稳定交付。**
>
> 配套基线：[项目目的与需求](requirements.md) · [课程全景目录（108 课）](curriculum.md) · [技术架构规范](architecture.md)

---

## 一、AI Agent 协作与防翻车铁律

任何 Agent（或子 Agent）在执行本计划中的任意 Task 前，必须遵守以下 5 条约束：

1. **严格限定修改范围（File Ownership）**：每个 Task 明确列出允许创建/修改的文件边界；禁止修改无关模块或绕过共享契约自造临时类型。
2. **契约先行，禁止自造字段**：全部课程、活动、同步、笔记、ADR 类型统一引用 `@fullstack-lab/shared`（`packages/shared`）。
3. **禁止空壳占位与篡改断言**：任何编码/SQL 课必须“起始代码运行失败、参考解运行通过”；任何模拟器必须具备“常态预设 + 故障/攻击注入预设”；禁止删除或弱化校验脚本断言以求通过。
4. **先单点验证，再跑全局门禁**：编课 Agent 完成单课后先运行 `pnpm validate:lesson <id>` 秒级验证，批次合流后运行 `pnpm verify`。
5. **不碰 `content/generated/` 手写内容**：自动索引文件由 `pnpm content:build` 生成，禁止人工编辑。

---

## 二、总体实施阶段与里程碑节奏

| 阶段        | 目标                      | 关键可运行产出                                                           | 并行度                        |
| ----------- | ------------------------- | ------------------------------------------------------------------------ | ----------------------------- |
| **Phase 0** | 契约与工程底座            | Monorepo、`AGENTS.md`、Shared Zod Schema、108 课 Blueprint、CI 验证架子  | 串行（打地基）                |
| **Phase 1** | 内核引擎、存储与静态壳    | `IndexedDB`、Obsidian 导出引擎、内容校验 CLI、Tailwind v4 路由壳         | 高（前后端/工具可并行）       |
| **Phase 2** | 编辑器、三沙箱与全活动 UI | CodeMirror 6、JS/Pyodide/`sql.js-fts5` Workers、课室全组件（含 `audit`） | 高（3 个沙箱与 UI 并行）      |
| **Phase 3** | 黄金样板闭环验证          | **4 节跨模态样板课 + 4 个核心模拟器** + 完整 Vitest & Playwright E2E     | 适中（跑通范式）              |
| **Phase 4** | 个人安全云同步上线        | Cloudflare Workers + Hono + D1、单人 GitHub OAuth、Actions 双发布        | 串行收口                      |
| **Phase 5** | 规模化生产与终验收        | 剩余 **12 个模拟器** + 剩余 **104 课** + 毕业脚手架 + 全量门禁           | **极高（多 Agent 按课并行）** |

---

## 三、分阶段原子化任务拆解

### Phase 0：契约与工程底座（打地基，必须顺序通过）

| Task ID | 任务名称                             | 依赖   | 允许修改范围（Scope）                                                                                                          | 验收标准（DoD）与命令                                                                                                                                              |
| ------- | ------------------------------------ | ------ | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `P0-1`  | 初始化 pnpm Monorepo 与工具链        | —      | `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `eslint.config.js`, `.prettierrc.json`, `.gitignore`, `AGENTS.md` | `pnpm -r typecheck` 与 `pnpm lint` 空跑通过；`AGENTS.md` 固化 Agent 约束                                                                                           |
| `P0-2`  | 建立 `packages/shared` 全量 Zod 契约 | `P0-1` | `packages/shared/src/schema/*`                                                                                                 | 覆盖 13 阶段、`LessonSpec`、10 种活动（含 `audit`）、16 个模拟器 ID、`NoteRecord`、`AdrRecord`、`SyncEntity`；`pnpm --filter @fullstack-lab/shared typecheck` 通过 |
| `P0-3`  | 录入 108 课目录蓝图与权威源表        | `P0-2` | `content/blueprint.ts`, `content/sources.ts`                                                                                   | 13 阶段 ID、108 节唯一 slug 课、软前置 DAG 与 8 个毕业里程碑与 `curriculum.md` 100% 一致；脚本检查图无环                                                           |
| `P0-4`  | 搭建 CI 质量门禁工作流               | `P0-1` | `.github/workflows/verify.yml`                                                                                                 | PR/Push 自动执行 `lint`、`typecheck`、`test`、`build` 的骨架可用                                                                                                   |

**Phase 0 出口门禁**：`pnpm lint && pnpm typecheck` 通过，且 blueprint 校验脚本确认 13 阶段 / 108 课 / 8 里程碑 / 16 模拟器映射无误。

---

### Phase 1：存储、Obsidian 引擎、内容校验 CLI 与静态前端壳

_(注：`P1-1` 与 `P1-2` 在 `P0-2` 完成后可并行；`P1-3` 与 `P1-4` 可并行)_

| Task ID | 任务名称                             | 依赖           | 允许修改范围（Scope）                                                                                                          | 验收标准（DoD）与命令                                                                                                                                                                                                                    |
| ------- | ------------------------------------ | -------------- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `P1-1`  | 实现领域纯函数（复习/报告/Obsidian） | `P0-2`         | `packages/shared/src/learning/*`, `packages/shared/src/obsidian/*`, `packages/shared/test/*`                                   | 调度规则（10m/1h 与 1/3/7/14d）、能力报告聚合（含 `audit`/`diff`/安全/ADR）、Obsidian Markdown（Frontmatter + `[[wikilinks]]` + Callouts）100% 单测通过                                                                                  |
| `P1-2`  | 实现 Agent 编课脚手架与校验 CLI      | `P0-3`         | `tools/new-lesson.ts`, `tools/build-content.ts`, `tools/validate-lesson.ts`, `tools/validate-all.ts`, `tools/bundle-budget.ts` | 能生成标准单课模板；能对单课执行 Zod + 强动手环节 + 边界块 + JS/Python/SQLite 起止断言校验；自动生成 `content/generated/`                                                                                                                |
| `P1-3`  | 搭建 `apps/web` 与 Tailwind v4 底座  | `P0-2`         | `apps/web/package.json`, `apps/web/vite.config.ts`, `apps/web/index.html`, `apps/web/src/styles/*`, `apps/web/src/app/*`       | 配好 `@tailwindcss/vite` + `@theme` 语义令牌；ESLint 禁止随意 Hex 色值；HashRouter 懒加载首页（含专题筛选）、阶段页（软前置+摸底卡）、教学法页与搜索框可运行                                                                             |
| `P1-4`  | 实现 `IndexedDB` 与 Obsidian 导出器  | `P1-1`, `P1-3` | `apps/web/src/storage/*`, `apps/web/src/app/components/ObsidianExport*`                                                        | `idb` 读写 7 个 store（`progress`/`drafts`/`reviews`/`attempts`/`notes`/`adrs`/`sync_meta`）；`localStorage` 仅存轻量偏好；支持 JSON 全量导出/导入、`fflate` 全库 `.zip` 导出与 File System Access API 本地 Vault 增量写入（含降级测试） |

**Phase 1 出口门禁**：`pnpm --filter @fullstack-lab/shared test && pnpm --filter @fullstack-lab/web test && pnpm --filter @fullstack-lab/web build`。

---

### Phase 2：CodeMirror 6、三引擎沙箱与课室全活动组件

_(注：`P2-1`、`P2-2`、`P2-3` 可同时并行开发)_

| Task ID | 任务名称                               | 依赖                           | 允许修改范围（Scope）                                                                                                     | 验收标准（DoD）与命令                                                                                                                                                                                                                              |
| ------- | -------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `P2-1`  | 封装 CodeMirror 6 懒加载编辑器         | `P1-3`                         | `apps/web/src/components/editor/*`                                                                                        | 独立 Chunk 按需加载；支持 Python / JS / SQL / Diff 高亮、Tab 缩进与暗/亮主题联动；无障碍键盘焦点测试通过                                                                                                                                           |
| `P2-2`  | 实现 JS Worker 与 `sql.js-fts5` Worker | `P1-3`                         | `apps/web/src/workers/js.worker.ts`, `apps/web/src/workers/sqlite.worker.ts`, `apps/web/src/engine/*`                     | JS 沙箱支持异步断言与死循环超时 `terminate()`；SQLite WASM（`sql.js-fts5`）验证建表、外键及 **`FTS5 MATCH / bm25()`** 在无 COOP/COEP 头下正常跑通                                                                                                  |
| `P2-3`  | 实现 Pyodide Worker 与离线缓存         | `P1-3`                         | `apps/web/src/workers/pyodide.worker.ts`, `apps/web/public/sw.js` (或 Vite PWA/Cache API), `apps/web/src/engine/python/*` | 点击 Python 练习后按需从 CDN 加载 Pyodide 并写入 Cache API；模拟离线可命中缓存；加载失败展示切换 JS 沙箱降级提示                                                                                                                                   |
| `P2-4`  | 实现课室全活动组件与随堂 Obsidian 笔记 | `P1-4`, `P2-1`, `P2-2`, `P2-3` | `apps/web/src/app/learn/*`                                                                                                | 完整实现 `predict`, `explain`(含代价/反模式卡片), `simulator`(常态+故障注入容器), `incident`, `diff`, `audit`(逐项保留/精简/驳回), `code`, `sql`, `recall`(遮蔽), `transfer`, `review`, `evidence` 及随堂 Markdown 笔记抽屉（含一键插入快照/代码） |
| `P2-5`  | 实现复习队列、能力报告与毕业项目页     | `P2-4`                         | `apps/web/src/app/pages/ReviewPage.tsx`, `ReportPage.tsx`, `ProjectPage.tsx`                                              | `/review` 支持混排巩固题/`recall`/`diff`/`audit`；`/report` 统计含 `audit`/`diff`/安全意识/ADR 进度及导出入口；`/project` 支持 8 个里程碑清单 + 3 行 ADR 编辑与保存                                                                                |

**Phase 2 出口门禁**：单元/组件测试覆盖率达标，`apps/web` 首屏分层体积预算（不含课正文与 WASM）检查通过。

---

### Phase 3：黄金样板验证（4 课 + 4 模拟器 + E2E 全通）

> 在批量生成剩余 104 课之前，必须先用 **4 个最典型的模态样板** 端到端压穿所有系统假设。

| Task ID | 样板课 & 模拟器                                                      | 覆盖验证目标                                                                                                                                                                                  | 验收命令                                           |
| ------- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `P3-1`  | `01-dev-foundations/cli-shell-filesystem` + `cli-shell-sandbox`      | 验证虚拟命令行/文件权限沙箱、常态+权限故障注入、Obsidian 一键插快照                                                                                                                           | `pnpm validate:lesson cli-shell-filesystem`        |
| `P3-2`  | `04-dsa-foundations/linked-list-lru` + `dsa-visualizer`              | 验证 Python 3（默认）+ JS 双语起止断言、算法可视化步骤推演与 `diff` 排雷                                                                                                                      | `pnpm validate:lesson linked-list-lru`             |
| `P3-3`  | `06-databases-storage/fts-inverted-index` + `query-plan`             | 验证 `sql.js-fts5` 建 FTS5 虚表、`MATCH` / `bm25()` 真实执行与执行计划对比                                                                                                                    | `pnpm validate:lesson fts-inverted-index`          |
| `P3-4`  | `08-appsec-defense/sql-injection-parameterized` + `security-sandbox` | 验证 Web/API 安全攻防交互实验室、漏洞注入演示与防御修补编码                                                                                                                                   | `pnpm validate:lesson sql-injection-parameterized` |
| `P3-5`  | 编写 Phase 3 核心 E2E 回归套件                                       | Playwright 覆盖：学习一节课完整闭环（含 `audit`/编码/SQL/随堂笔记）→ Obsidian `.md`/`.zip` 导出 → `/review` 交错复习 → `/report` 证据更新 → `/project` ADR 保存 → `axe-core` 无障碍零严重告警 | `pnpm e2e`                                         |

**Phase 3 出口门禁**：4 个样板课 + 4 个模拟器 + E2E + 分层包预算 100% 绿灯后，才解锁 Phase 4 与 Phase 5 规模生产。

---

### Phase 4：个人安全云同步后端与双端自动部署

| Task ID | 任务名称                                   | 依赖           | 允许修改范围（Scope）                                                              | 验收标准（DoD）与命令                                                                                                                                                                            |
| ------- | ------------------------------------------ | -------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `P4-1`  | 搭建 `apps/sync-worker` 与 D1 数据库       | `P0-2`         | `apps/sync-worker/wrangler.jsonc`, `drizzle.config.ts`, `migrations/*`, `src/db/*` | Drizzle 定义 `sync_entities` 表；本地 `wrangler d1 migrations apply --local` 成功                                                                                                                |
| `P4-2`  | 实现单人白名单 GitHub OAuth 与安全同步 API | `P4-1`         | `apps/sync-worker/src/auth/*`, `src/routes/*`, `src/index.ts`, `test/*`            | 实现 GitHub OAuth + `OWNER_GITHUB_ID` 403 白名单拦截 + HMAC `HttpOnly/Secure/SameSite=None` Cookie + `Origin` 校验 + CORS 锁定 + Zod 载荷/大小校验 + `/api/sync/pull` & `/push` LWW 幂等测试全过 |
| `P4-3`  | 接入前端 `SyncClient`（Local-First 同步）  | `P1-4`, `P4-2` | `apps/web/src/storage/sync-client.ts`, 登录状态栏 UI                               | 未登录纯本地无报错；登录后自动拉取与增量推送 `dirtyKeys`，离线断网队列保留，恢复在线自动重试                                                                                                     |
| `P4-4`  | 配置 `deploy.yml` 双端自动发布流水线       | `P3-5`, `P4-3` | `.github/workflows/deploy.yml`                                                     | 门禁全过自动部署 `apps/web` 至 GitHub Pages，并执行 `wrangler d1 migrations apply --remote && wrangler deploy` 发布个人同步 Worker                                                               |

**Phase 4 出口门禁**：本地模拟联调 + Worker 集成测试通过 + GitHub Actions 试运行部署验证。

---

### Phase 5：规模化并行生产（12 个剩余模拟器 + 104 课 + 毕业脚手架）

#### Wave A：补齐剩余 12 个交互机制模拟器（可按批 3–4 个并行）

每个模拟器独立文件位于 `apps/web/src/simulators/`，互不冲突：

- **Batch A1（网络与前端机制）**：`git-dag`、`network-handshake`、`http-anatomy`、`http-cors`
- **Batch A2（异步与并发数据）**：`event-loop`、`ui-state-machine`、`redis-cache`、`tx-concurrency`
- **Batch A3（分布式与 AI 工程）**：`arch-scale`、`rag-pipeline`、`agent-trace`、`mcp-sandbox`
- **验收标准**：每个模拟器通过单测（校验预设渲染、状态切换与至少 1 个故障/攻击注入场景状态变化 + `onSnapshotToNote` 快照生成）。

#### Wave B：按 13 个阶段并行生成剩余 104 课（每批一阶段，一课一文件零冲突）

依赖关系：每个阶段等待对应模拟器就绪后即可派发并行 Agent 生成，每生成 1 课立即跑 `pnpm validate:lesson <id>`：

| 生产批次 | 阶段                            | 待补课时数       | 依赖前置                             | 批次校验重点                                                              |
| -------- | ------------------------------- | ---------------- | ------------------------------------ | ------------------------------------------------------------------------- |
| `B01`    | 1 · 工程工具与计算机基石        | 6（已有 1 样板） | `git-dag`                            | 虚拟 CLI/Git 实操、编码与供应链防泄露                                     |
| `B02`    | 2 · 网络协议与加密通信          | 7                | `Batch A1`                           | DNS/TCP/TLS 握手、密码学边界、CORS 安全                                   |
| `B03`    | 3 · 前端深化与全栈边界          | 7                | `event-loop`, `ui-state-machine`     | TS/Zod 契约、竞态状态机、CSR/SSR 信任边界、SSE/WS                         |
| `B04`    | 4 · 数据结构实战基础            | 7（已有 1 样板） | `dsa-visualizer`                     | 全部配 Python 3 默认 + JS 双语性能/边界断言                               |
| `B05`    | 5 · 核心算法与工程应用          | 10               | `dsa-visualizer`                     | 全部配双语边界测试（含回溯爆栈/并查集/Dijkstra/DP）                       |
| `B06`    | 6 · 数据库核心与存储引擎        | 9（已有 1 样板） | `redis-cache`, `tx-concurrency`      | SQL 实战用真实 `sql.js-fts5` seed+结果比对；MVCC/迁移/选型用模拟器+Audit  |
| `B07`    | 7 · 后端接口、并发与测试        | 13               | `tx-concurrency`, `security-sandbox` | 并发池、REST/GraphQL/gRPC、上传/Webhook/BOLA/API 零信任、双语与 Diff      |
| `B08`    | 8 · 全栈安全攻防与威胁建模      | 9（已有 1 样板） | `security-sandbox`                   | STRIDE、XSS/CSRF/SSRF/注入/DevSecOps/隐私与应急，均配攻防演练或 Diff 修补 |
| `B09`    | 9 · 可观测性与容器化运维        | 6                | `cli-shell-sandbox`                  | 日志追踪排障（`incident`）、Docker/Nginx Diff 与 Audit                    |
| `B10`    | 10 · 分布式与高可用架构         | 7                | `arch-scale`                         | 限流器/一致性哈希双语编码 + 雪崩压测调优 + 架构 `audit`                   |
| `B11`    | 11 · AI 编程协作与工程护栏      | 6                | —                                    | 上下文规格、TDD 门禁、30 秒 Diff、过度设计驳回 `audit`、沙箱护栏编码      |
| `B12`    | 12 · 大模型应用与高级 RAG       | 9                | `rag-pipeline`, `security-sandbox`   | Prompt/RAG/微调选型 `audit`、混合召回/Rerank/ACL 隔离编码与调参           |
| `B13`    | 13 · Agents、MCP 与生产级 Evals | 8                | `agent-trace`, `mcp-sandbox`         | ReAct 熔断、MCP 安全边界、Evals 指标计算与红队对抗用例                    |

#### Wave C：毕业项目本地脚手架与全站终验收

- `P5-C1`：完善 8 个毕业项目里程碑的本地实验脚手架下载包/说明与 3 行 ADR 引导模板。
- `P5-C2`：全量 108 课 + 16 个模拟器端到端巡检、Playwright 路由与无障碍全量扫描、桌面/移动端响应式与分层体积预算终审。

---

## 四、编课 Agent 单课交付标准 Checklist（模板协议）

每次派发 Agent 编写任何一节课，必须在 Prompt 中附上此检查清单，缺一不可：

1. **生成骨架**：先运行 `pnpm lesson:new <lesson-id>` 创建标准单课文件 `content/lessons/<stage>/<lesson-id>.ts`。
2. **认知结构完整**：
   - `scenario`：用真实翻车/安全事故开场，贴近懂 `fetch`/前端直觉的新手；
   - `predict`：制造直觉冲突，提供 1–5 信心打分及每个选项的大白话纠偏反馈；
   - `explain`：先大白话 + 生活类比再贴术语，**必须包含代价权衡对比（`compare`）与反模式边界（`callout: boundary`）**；
   - **强动手环节（至少 1 项）**：`code`（Python 3 + JS 双轨）/ `sql`（`sql.js-fts5` 多组 seed）/ `simulator`（含常态与故障注入目标）/ `diff` / `audit` / `incident`；
   - `recall`（遮蔽回忆清单）+ `transfer`（跨情境判断）+ `review`（2–4 道巩固题）+ `evidence`（实践证据）+ `sources`（引用 `content/sources.ts` 中合法条目）。
3. **单课自动化通关**：执行 `pnpm validate:lesson <lesson-id>` 返回退出码 `0`。
4. **注册刷新**：执行 `pnpm content:build` 验证总索引更新无报错。
