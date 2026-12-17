# Phase 5 后续生成与终验计划（修订版）

> 基线日期：2026-12-17。当时状态：Phase 0–4 与 Wave A 已提交；Wave B 已写完并入库 **31/108** 课（阶段 1–4）；剩余 **77** 课（阶段 5–13）与 Wave C 未完成。
>
> 配套基线：[执行计划](execution-plan.md) · [课程目录](curriculum.md) · [需求](requirements.md) · [架构](architecture.md)

---

## 1. 完成定义

本计划把“项目完成”定义为同时满足：

1. 108 课全部通过 `pnpm validate:lesson` 与内容评审。
2. `pnpm validate:all -- --require-all` 通过。
3. 16 个模拟器均有常态 + 故障预设，且课程引用的 `presetId` / `failureMode` 真实存在。
4. 8 个毕业里程碑可在 `/project` 保存 3 行 ADR，并提供可下载本地脚手架说明/模板。
5. 全仓门禁、体积预算、Playwright + axe、桌面与移动抽查通过。
6. `verify.yml` 与 `deploy.yml` 均改为 `--require-all`；本地补齐 `pnpm verify`。

已知产品偏差若暂不实现，必须写入终验记录，不得假装已满足：

- 阶段摸底目前是勾选跳过，文档要求 3–5 道判断/排障题。
- 同步 Worker 仅在 `ENABLE_SYNC_WORKER=true` 且配置 Cloudflare secrets 时发布。

---

## 2. 执行原则

1. 一批一阶段，默认串行，单批最多 4 课。
2. 一课一文件：`pnpm lesson:new <id>` 后只写 `content/lessons/<stage>/<id>.ts`。
3. 禁止手改 `content/generated/`，禁止复制 Schema，禁止删断言换绿灯。
4. 先 `pnpm validate:lesson <id>`，再批次门禁。自动校验通过不等于文档达标。
5. 评审未关闭问题，不得进入下一批。
6. 提交与推送须等用户明确要求。

---

## 3. 门禁

### L1 单课

```text
pnpm validate:lesson <id>
```

### L2 批次

```text
pnpm validate:all
pnpm content:build
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm budget
```

预算基线（2026-12-17）：首屏 JS 134.1 KB gzip / 上限 145 KB。超过 140 KB gzip 必须先查拆包。

### L3 终验

```text
pnpm validate:all -- --require-all
pnpm blueprint:check
pnpm format:check && pnpm lint && pnpm typecheck
pnpm test && pnpm build && pnpm budget
pnpm e2e
```

浏览器抽测前置：`pnpm content:build` 后打开 `/#/learn/<id>`，确认不是“蓝图规划”占位页。

---

## 4. 单课评审表（自动校验盲区）

每课在 L1 通过后勾选。任一条失败即退回。

- `scenario` 是真实翻车/安全事故，面向会 `fetch` 的新手。
- `explain` **同时**包含 `compare` 与 `tone: 'boundary'`（Schema 只要求其一）。
- 至少 1 个强动手环节。
- 编码课默认 Python 3 + JS 双轨；SQL 课至少 2 组 seed，且 starter 失败、solution 通过。
- 若挂模拟器：ID、`presetId`、`failureMode` 必须存在于 `apps/web/src/simulators/registry.ts`。
- 安全课讲防御、边界与修复，不写成可复用攻击操作说明。
- `recall` + `transfer` + `review` + `evidence` + 合法 `sources`。

每批另做：执行者自检 + 独立复查（抽测课 + 本批全部安全/判断力课）。

---

## 5. 步骤

### Step 0a · 基线与 Python 前置

- 确认工作区与 31 课校验。
- 校验器探测 `python` / `python3`；CI 与 Deploy 增加 `setup-python`。

### Step 0b · 回审已写 31 课

- 全量扫描 compare/boundary、双轨、模拟器引用。
- 每阶段抽 2 课浏览器走查。
- 修复已知缺口：`bigo-complexity` 错挂 `event-loop`；阶段 4 短课与缺模拟器课。

### Step 0c · 扩展 `dsa-visualizer`

文档要求覆盖双指针、栈、堆、Trie、图。扩展后保留 LRU 常态/故障，并新增结构预设与单测。阶段 4–5 课程挂真实预设。

### Step 1 · B05 阶段 5（10 课）

`binary-search-bounds` `recursion-backtracking` `sorting-stability` `sliding-window-prefix` `tree-bst-traversal` `graph-bfs-dfs-topo` `union-find-connectivity` `shortest-path-dijkstra` `greedy-choice-intervals` `dp-memoization-state`

### Step 2 · B06 阶段 6（9 课）

除样板 `fts-inverted-index` 外全部。SQL 课必须真实 `sql.js-fts5`。

### Step 3 · B07 阶段 7（13 课）

小批次：50–53、54–58、59–62。身份与权限必须服务端闭环。

### Step 4 · B08 阶段 8（9 课）

除样板 `sql-injection-parameterized` 外全部。每课攻防对照 + 修复。

### Step 5 · B09 阶段 9（6 课）

`incident` / Docker·Nginx Diff / CI 门禁 / 回滚。

### Step 6 · B10 阶段 10（7 课）

`arch-scale` + 限流熔断双语编码 + 架构 `audit`。

### Step 7 · B11 阶段 11（6 课）

Diff / Audit / 确定性护栏编码。禁止教绕过沙箱。

### Step 8 · B12 阶段 12（9 课）

`rag-pipeline`；ACL 必须检索前过滤。

### Step 9 · B13 阶段 13（8 课）

`agent-trace` / `mcp-sandbox`；Tool 身份服务端绑定；ReAct 熔断；HITL。

Step 9 结束后立刻跑 `pnpm validate:all -- --require-all`。

### Step 10 · Wave C1 脚手架

补齐 8 个里程碑 `localScaffoldNote` 与可下载说明/模板；`/project` 可下载且不含真实密钥。

### Step 11 · Wave C2 终验

- 108 课 loader 巡检。
- 路由 + axe；桌面与移动抽查。
- 提高 Actions 超时或拆分巡检。
- `verify.yml` 与 `deploy.yml` 改为 `--require-all`。
- 补 `pnpm verify`。
- Pages 冒烟；按完成定义决定是否发布同步 Worker。

---

## 6. 每批固定作业流

```text
1. 列出本批 lesson-id
2. pnpm lesson:new <id>
3. 按评审表写完整正文
4. pnpm validate:lesson <id>
5. 独立复查并关闭问题
6. 批次门禁 + 预算对比
7. content:build 后浏览器抽测 1–2 课
8. 汇报；等待用户决定是否提交
```

---

## 7. 排期

含回审、模拟器扩展、独立评审与终验：约 **15–22 个工作日**。
