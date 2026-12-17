# AGENTS.md — 工程协作与 AI Agent 开发铁律

本项目正在按 [docs/execution-plan.md](docs/execution-plan.md) 分阶段构建。所有在此仓库工作的 Agent 必须严格遵守以下规范：

## 1. 核心文档索引

- 项目目的与功能需求：[docs/requirements.md](docs/requirements.md)
- 13 阶段 108 课目录与 16 模拟器规划：[docs/curriculum.md](docs/curriculum.md)
- 技术架构、Schema 与安全边界：[docs/architecture.md](docs/architecture.md)
- 分阶段任务拆解与验收标准：[docs/execution-plan.md](docs/execution-plan.md)

## 2. 不可违背的工程原则

1. **唯一事实来源**：所有课程、活动、笔记、ADR 与同步契约统一从 `@fullstack-lab/shared`（`packages/shared`）导入，禁止在各 app 中复制或分叉 Schema。
2. **一课一独立文件**：单课正文写在 `content/lessons/<stage>/<lesson-id>.ts`，禁止手工修改 `content/generated/`（一律由 `pnpm content:build` 生成）。
3. **禁止空壳与篡改断言**：
   - 每课必须遵循《大脑喜欢听你这样说》12 条原则，包含 `explain` 代价/反模式边界提示，以及至少 1 个强动手环节（`code` / `sql` / `simulator` / `diff` / `audit` / `incident`）。
   - 编码与 SQL 题的起始代码必须无法通过断言，参考解必须 100% 通过校验。
   - 严禁删除、跳过或放宽测试/校验门禁断言以求“绿灯”。
4. **严格类型与样式约束**：
   - 全仓开启 TypeScript `strict`、`noUncheckedIndexedAccess`、`exactOptionalPropertyTypes`。
   - `apps/web` 中禁止使用 Tailwind 任意 Hex 色值（如 `bg-[#123456]`），必须使用 `theme.css` `@theme` 语义令牌。
5. **纯静态与安全底线**：
   - 前端静态产物需兼容 GitHub Pages（无自定义 COOP/COEP 响应头，SQLite 使用 `sql.js-fts5`，Pyodide 走 CDN 按需加载 + Cache API）。
   - 同步后端（`apps/sync-worker`）仅允许 `OWNER_GITHUB_ID` 单人白名单读写，严禁在服务端执行用户代码或放宽 CORS/Origin 校验。

## 3. 常用验收命令（随进度逐步启用）

- `pnpm lint` — ESLint 全仓检查
- `pnpm typecheck` — 全部 Workspace 与根目录 TS 严格检查
- `pnpm blueprint:check` — 校验 `content/blueprint.ts` 与 `content/sources.ts`（13 阶段 / 108 课 / 无环前置）
- `pnpm test` — 运行各 Workspace 单元测试
