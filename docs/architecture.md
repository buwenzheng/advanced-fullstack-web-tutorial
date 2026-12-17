# 技术架构与工程规范文档

> 本架构以**“科学严谨、前后端契约唯一事实来源、对 AI Agent 并行开发极致友好”**为核心设计目标。所有目录边界、Schema 约束、安全策略与按需分包规范均服务于这一目标。

---

## 1. 系统总体架构（静态主体 + 本地优先 + 个人安全云同步）

```text
+-------------------------------------------------------------------------+
|  Browser (GitHub Pages 纯静态 SPA: React 19 + TS + Tailwind CSS v4)    |
|                                                                         |
|  [UI & Router (Hash)] ---> [按需懒加载 Chunk: Lesson / 16 Simulators]   |
|         |                                                               |
|         +---> [CodeMirror 6] ---> [Web Workers 沙箱]                    |
|         |                            |- js.worker (Native JS)           |
|         |                            |- pyodide.worker (CDN + CacheAPI) |
|         |                            |- sqlite.worker (sql.js-fts5)     |
|         |                                                               |
|         +---> [IndexedDB (idb)] <---(增量同步队列)---> [SyncAdapter]      |
|         |       |- drafts / attempts / reviews / notes / adrs           |
|         +---> [Obsidian Engine] ---> .md / .zip(fflate) / FS Access API |
+---------------------------------------------------|---------------------+
                                                    | HTTPS (CORS 白名单 + HttpOnly Cookie)
                                                    v
+-------------------------------------------------------------------------+
|  Cloudflare Workers (Hono + Zod + Drizzle ORM) ---> Cloudflare D1       |
|  - 单人白名单 GitHub OAuth (OWNER_GITHUB_ID 校验，非本人返回 403)          |
|  - 增量拉取 GET /api/sync/pull & 增量推送 POST /api/sync/push            |
+-------------------------------------------------------------------------+
```

---

## 2. Monorepo 目录边界（pnpm Workspaces）

专为 **AI Agent 小上下文、无冲突并行开发** 设计的目录划分：

```text
advanced-fullstack-web-tutorial/
├─ package.json                   # pnpm workspaces 根脚本与统一门禁
├─ pnpm-workspace.yaml
├─ tsconfig.base.json             # strict + noUncheckedIndexedAccess + exactOptionalPropertyTypes
├─ eslint.config.js               # 禁止未定义 Tailwind 颜色魔数、jsx-a11y 强规则
├─ .github/workflows/
│  ├─ verify.yml                  # PR / Push 质量门禁
│  └─ deploy.yml                  # 门禁通过后发布 GitHub Pages + Cloudflare Worker/D1
│
├─ packages/
│  └─ shared/                     # 【唯一事实来源】前后端/校验器/Content 共享契约
│     ├─ src/schema/
│     │  ├─ course.ts             # 13 阶段、LessonSpec、9+1 种 ActivitySchema（含 audit）
│     │  ├─ learning.ts           # Attempt、ReviewSchedule、NoteRecord、AdrRecord
│     │  ├─ sync.ts               # SyncEntity、Pull/Push DTO（Zod）
│     │  └─ simulator.ts          # 16 个模拟器 ID 与常态/故障注入预设契约
│     ├─ src/learning/
│     │  ├─ review-scheduler.ts   # 纯函数艾宾浩斯/间隔复习调度
│     │  └─ report.ts             # 纯函数能力报告聚合（含 audit/diff/安全/ADR）
│     └─ src/obsidian/
│        └─ exporter.ts           # Obsidian Frontmatter/Wikilinks/Callouts 纯函数渲染
│
├─ content/                       # 【一课一文件】AI Agent 编课隔离区
│  ├─ blueprint.ts                # 13 阶段元数据 + 108 课目录与软前置图 + 8 里程碑
│  ├─ sources.ts                  # 参考权威资料白名单
│  ├─ lessons/
│  │  ├─ 01-dev-foundations/
│  │  │  └─ cli-shell-filesystem.ts
│  │  └─ ...                      # 13 个目录共 108 个独立单课文件
│  └─ generated/                  # 由 tools/build-content.ts 自动生成，禁止手改
│     ├─ catalog.json
│     └─ search-index.json
│
├─ apps/
│  ├─ web/                        # 纯静态前端应用（发布到 GitHub Pages）
│  │  ├─ index.html
│  │  ├─ vite.config.ts
│  │  └─ src/
│  │     ├─ styles/
│  │     │  ├─ theme.css          # Tailwind v4 `@import "tailwindcss";` + `@theme` 语义令牌
│  │     │  ├─ prose.css          # 长文讲解与代码块排版
│  │     │  └─ simulator.css      # 复杂模拟器的辅助图形/动画样式
│  │     ├─ storage/
│  │     │  ├─ db.ts              # IndexedDB (idb) 封装
│  │     │  ├─ prefs.ts           # localStorage 极简偏好（theme / lang）
│  │     │  ├─ sync-client.ts     # Local-First 后台同步客户端
│  │     │  └─ obsidian-vault.ts  # fflate ZIP 打包 + File System Access API 直写
│  │     ├─ workers/              # 三引擎沙箱 Worker
│  │     │  ├─ js.worker.ts
│  │     │  ├─ pyodide.worker.ts
│  │     │  └─ sqlite.worker.ts   # sql.js-fts5（免 COOP/COEP，支持 FTS5）
│  │     ├─ simulators/           # 16 个懒加载模拟器（1 个文件/组件对应 1 个模拟器）
│  │     └─ app/                  # 路由、课室、复习、报告、项目、搜索、Obsidian 导出面板
│  │
│  └─ sync-worker/                # 个人轻量云同步后端（发布到 Cloudflare Workers + D1）
│     ├─ wrangler.jsonc
│     ├─ drizzle.config.ts
│     ├─ migrations/
│     └─ src/
│        ├─ db/schema.ts          # D1 Drizzle 表结构
│        ├─ auth/github.ts        # GitHub OAuth + OWNER_GITHUB_ID 单人白名单 + HMAC Cookie
│        ├─ routes/sync.ts        # /api/sync/pull & /api/sync/push
│        └─ index.ts              # Hono 入口、CORS、Origin 校验与 Rate Limit
│
├─ tools/                         # Agent 友好的构建、校验与脚手架工具
│  ├─ build-content.ts            # 扫描 content/lessons/** 自动生成目录与懒加载映射
│  ├─ validate-lesson.ts          # 【关键】单课极速校验 CLI（pnpm validate:lesson <id>）
│  ├─ validate-all.ts             # 全量门禁（108 课 + Python/JS/SQL 起止断言 + 无环 + 模拟器预设）
│  ├─ new-lesson.ts               # 从 blueprint 生成标准单课模板脚手架
│  └─ bundle-budget.ts            # 分层体积预算检查（区分首屏核心包与按需 WASM）
│
└─ e2e/                           # Playwright + axe-core 端到端与无障碍回归
```

---

## 3. 核心数据模型与存储设计

### 3.1 `IndexedDB`（`idb`）表结构（数据库名 `fullstack_lab_v1`）

使用统一实体包装模型以天然支持增量同步与冲突消解：

| Object Store | KeyPath                                      | 索引                          | 用途说明                                                    |
| ------------ | -------------------------------------------- | ----------------------------- | ----------------------------------------------------------- |
| `progress`   | `lessonId`                                   | `by_updatedAt`                | 课室活动进度、完成时间、信心值、摸底跳过标记                |
| `drafts`     | `key`（`${lessonId}:${activityId}:${lang}`） | `by_updatedAt`                | 每道编码/SQL 题的最新代码草稿                               |
| `reviews`    | `skillId`                                    | `by_dueAt`, `by_updatedAt`    | 艾宾浩斯复习调度状态（间隔、连胜、遗忘次数）                |
| `attempts`   | `id`（UUID）                                 | `by_lessonId`, `by_createdAt` | 答题事件摘要（不存大段源码，控制单条体积）                  |
| `notes`      | `id`（`${targetType}:${targetId}`）          | `by_updatedAt`                | 课室与毕业项目随堂 Markdown 笔记（用于 Obsidian 导出）      |
| `adrs`       | `milestoneId`                                | `by_updatedAt`                | 8 个毕业项目里程碑的 3 行 ADR 与自检证据                    |
| `sync_meta`  | `key`                                        | —                             | 记录 `lastPulledAt`、待推送的 `dirtyKeys` 与本地 Vault 句柄 |

- **`localStorage` 限制**：仅保存 `{ theme: 'dark' | 'light', lang: 'py' | 'js', sidebarCollapsed: boolean }`，总量 < 1 KB，永不存放草稿或日志。

### 3.2 Cloudflare D1 表结构（Drizzle ORM）与增量同步策略

云端不保存臃肿的单个大 JSON，而是**按实体的 `(entity_type, entity_id)` 粒度存储增量记录**：

```sql
CREATE TABLE sync_entities (
  entity_type TEXT NOT NULL,   -- 'progress' | 'draft' | 'review' | 'note' | 'adr' | 'attempt_summary'
  entity_id   TEXT NOT NULL,
  version     INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL, -- UTC 毫秒时间戳
  deleted     INTEGER NOT NULL DEFAULT 0,
  payload     TEXT NOT NULL,    -- 受大小限制的 JSON 字符串（<= 64 KB/条）
  PRIMARY KEY (entity_type, entity_id)
);
CREATE INDEX idx_sync_updated ON sync_entities (updated_at);
```

- **冲突消解（LWW + 幂等）**：客户端推送携带 `version` 与 `updated_at`，服务端比较 `updated_at` 取较新者落库（`Last-Write-Wins`），对单人多设备场景简单、无锁且幂等。
- **单人防刷安全边界**：
  1. **GitHub OAuth + 单人白名单**：OAuth 回调拿到 GitHub 用户信息后，严格校验 `String(user.id) === c.env.OWNER_GITHUB_ID`；非本人直接返回 `403`，不签发任何会话。
  2. **签名会话 Cookie**：使用 WebCrypto HMAC-SHA256 签发 `HttpOnly; Secure; SameSite=None`（因前端在 `*.github.io`、Worker 在自定义域或 `*.workers.dev`，需跨域携带 Cookie），并**强制校验请求头 `Origin` 严格匹配白名单源**防 CSRF。
  3. **载荷防爆与限流**：Zod 严格校验 `POST /api/sync/push` 每批最多 100 条、单条 `payload <= 64 KB`，Worker 层配合 Cloudflare Rate Limiting 或简易 IP 限流保护免费额度。

---

## 4. 浏览器三引擎沙箱与 16 模拟器规范

### 4.1 三引擎 Web Worker 策略（适配 GitHub Pages）

1. **JS 沙箱（`js.worker.ts`）**：纯原生隔离 Worker，支持异步 `async/await` 测试断言；执行超时（如 3 秒）由主线程直接 `worker.terminate()` 并重建，彻底防死循环。
2. **Python 3 沙箱（`pyodide.worker.ts`）**：
   - 不将 Pyodide 几十 MB 二进制放入 Git 仓库或 `dist/`；
   - 点击 Python 编码题或运行按钮时按需从官方 CDN 加载，并通过 **Cache API / Service Worker** 缓存在本地实现二次离线秒开；
   - 加载失败或离线未命中缓存时，UI 提示可一键切换至内置 JS 沙箱继续练习。
3. **SQL 沙箱（`sqlite.worker.ts`）**：
   - 选用 **`sql.js-fts5`**（支持建表、外键约束、`JOIN`/`CTE` 及 **`FTS5` + `bm25()`**），**无需 GitHub Pages 不支持的 COOP/COEP 响应头**；
   - WASM 文件放 `apps/web/public/wasm/` 随站离线打包（体积小且可控）；每次检查独立新建内存库、注入 `seed`、执行学员 SQL 并深对比结果集。

### 4.2 16 个模拟器的统一契约（禁止空壳）

每个模拟器在 `packages/shared/src/schema/simulator.ts` 注册唯一 ID，且组件遵循统一 Props 契约：

```ts
export interface SimulatorProps {
  presetId?: string;
  initialFailureMode?: string; // 若提供，进入即加载故障/攻击注入场景
  onSnapshotToNote?: (markdownSnippet: string) => void; // 一键将当前模拟状态插入 Obsidian 随堂笔记
}
```

- 每个模拟器文件独立位于 `apps/web/src/simulators/<SimName>.tsx`，通过 `React.lazy()` 按需加载。
- 构建校验门禁要求：每个模拟器至少绑定 **1 个常态推演预设 + 1 个故障/攻击注入预设**。

---

## 5. Obsidian 笔记引擎设计（纯前端无损转换）

由 `packages/shared/src/obsidian/exporter.ts` 实现纯函数转换（100% 单元测试覆盖）：

1. **YAML Frontmatter 生成**：`id`, `title`, `stage`, `status`, `confidence`, `tags`, `prerequisites`（自动转 `"[[id]]"`）, `updated`。
2. **正文模板**：
   - `> [!abstract] 核心机制与生活类比`
   - `> [!warning] 代价权衡与反模式边界`
   - `## 我的随堂笔记`（用户的 Markdown 正文，含一键插入的代码/报错/模拟器快照）
   - `## 无提示回忆与纠偏`（`> [!question]` 折叠块记录回忆自检结果与错题记录）
   - `## 通过的实操代码 / SQL`（带语言标签的代码块）
   - `## 关联知识图谱`（前置与后继课程 `[[wikilinks]]` + 对应毕业项目里程碑链接）
3. **三端输出通道（`apps/web/src/storage/obsidian-vault.ts`）**：
   - **单课复制 / `.md` 下载**：零依赖即时触发。
   - **全库 `.zip` 打包**：使用 `fflate`（同步/异步轻量化压缩，约几 KB）输出目录树：`00-MOC-课程总览.md` + `01..13-阶段目录/*.md` + `90-毕业项目-ADR/*.md` + `99-Review-错题复盘.md`。
   - **本地 Vault 直写**：检测 `'showDirectoryPicker' in window`，授权一次 Obsidian Vault 根目录句柄并缓存在 `IndexedDB`（`sync_meta`），后续点“增量同步到 Vault”直接写入变更文件（跨浏览器或取消授权时平滑降级为 `.zip` 下载）。

---

## 6. Tailwind CSS v4 与 AI Agent 友好约束

### 6.1 样式规范（`apps/web/src/styles/theme.css`）

- 使用 `@tailwindcss/vite` + `@theme` 严格定义语义色彩、字体与间距变量（如 `--color-canvas`、`--color-surface`、`--color-ink`、`--color-accent`、`--color-danger`、`--color-warn`、`--color-success`、`--font-mono`）。
- **ESLint / Review 约束**：业务 TSX 中统一使用语义类（如 `bg-surface text-ink border-line`），**禁止硬编码任意 Hex 色值（如 `bg-[#123456]`）**，保证暗色/亮色主题切换与整体实验室视觉一致。
- 长文排版（`.prose-lesson`）与复杂模拟器 SVG 动画单独放在 `prose.css` / `simulator.css`。

### 6.2 让 AI Agent 稳定高产的四大工程护栏

1. **一课一文件 + 自动注册**：`content/lessons/<stage>/<lesson-id>.ts` 是标准独立模块；运行 `pnpm content:build` 自动扫描全部单课文件校验并生成目录与按需 `import()` 映射表，Agent 新增或修改一节课**永远不需要碰总表或路由文件**。
2. **单课脚手架与极速校验**：
   - `pnpm lesson:new <lesson-id>` 从 `content/blueprint.ts` 读取元数据，自动生成合规的 `.ts` 骨架；
   - `pnpm validate:lesson <lesson-id>` 在数秒内跑完该课的 Zod 校验、前置概念校验、JS/Python/SQL 起止断言校验与“至少 1 个强动手环节 + 边界提示”校验。
3. **分层构建体积预算**：
   - 首屏入口 JS+CSS 预算严格控制（不含课程正文、CodeMirror、16 模拟器和 WASM）；
   - 每节课正文、CodeMirror、各模拟器、`sql.js-fts5` 独立拆 Chunk 按需加载。
4. **严格类型与不可篡改测试**：Root `tsconfig.base.json` 开启 `strict` 与 `noUncheckedIndexedAccess`；所有校验断言由 `tools/` 与 `packages/shared` 统一维护，禁止在单课文件中绕过校验。
