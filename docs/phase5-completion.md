# Phase 5 完成定义记录

> 日期：2026-12-17。本记录对照 [phase5-follow-up-plan.md](phase5-follow-up-plan.md) 的完成定义，写明已满足项与仍保留的产品偏差。

## 已满足

1. 108 课均有独立正文，并通过 `pnpm validate:lesson` / `pnpm validate:all -- --require-all`。
2. 16 个模拟器均保留常态与故障预设；课程引用的模拟器 ID 来自注册表。
3. 8 个毕业里程碑均可在 `/project` 保存 3 行 ADR，并下载本地脚手架说明/模板。模板不含真实密钥。
4. 本地补齐 `pnpm verify`；`verify.yml` 与 `deploy.yml` 改为 `--require-all`，并增加 loader/模拟器巡检。
5. 体积预算、单测与 Playwright/axe 门禁继续作为发布前检查。

## 明确保留的产品偏差

以下两项按完成定义记录，不假装已经做成文档里的完整形态：

1. **阶段摸底**：当前仍是勾选已掌握课时并标记摸底通过，不是 3–5 道判断/排障题。
2. **同步 Worker 发布**：仅在仓库变量 `ENABLE_SYNC_WORKER=true` 且配置 Cloudflare secrets 时发布。默认 Pages 静态站可以独立上线。

## 未在本轮自动执行的发布动作

- 未推送 `main`。
- 未对生产 GitHub Pages 做线上冒烟；本地以 `vite preview` 与 Playwright 覆盖路由、脚手架下载和移动视口。
- 未发布同步 Worker。
