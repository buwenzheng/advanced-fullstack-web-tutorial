# 课程重构工作交接（供新 coding 工具接续）

> 更新：2026-11-25  
> 仓库：`D:\Project\ost\advanced-fullstack-web-tutorial`  
> 当前目标：以《Stop Talking, Start Influencing》的 12 个认知原则改造程序员课程的教学方式；课程内容仍为 AI 时代程序员知识体系，不学习该书本身。  
> 状态：P1 学习内核与算法滑动窗口纵向切片已通过整仓 verify；旧课程仍保持运行。

## 给接手工具的第一条指令

先完整阅读：

1. 本交接文件；
2. [`30-learning-rearchitecture-plan.md`](30-learning-rearchitecture-plan.md)；
3. [`../brain-science-learning-rearchitecture.md`](../brain-science-learning-rearchitecture.md)；
4. 相关现有实现：`web/scripts/learning/*`、`web/scripts/state/store.ts`、`web/scripts/content/schema.ts`、`web/scripts/app/router.tsx`、`web/scripts/app/pages/LessonPage.tsx`。

随后运行下方“下一步命令”，先恢复可验证的绿色基线，再按任务顺序继续。**不要再向用户询问已经回答过的课程目标，也不要把脑科学原则改成课程章节。**

## 1. 目标与已锁定决策

- 课程教的是程序员能力：全栈、计算机与 Web 基础、算法/数据结构、数据库/API、测试/安全/生产、AI Coding、LLM/RAG/Agent、系统设计和协作。
- 12 条认知原则是跨课程的教学、内容和交互设计规范：Text + Speech、Images + Speech、Space、Context/State、Multitasking、Interleave、Error、Recall、Priming、Story、Stress、Distribution。
- 新课应围绕“预测 → 简明解释 → 示例渐隐 → 动手练习 → 具体反馈/纠错 → 交错练习 → 新情境迁移 → 延迟回忆 → 项目证据”设计。
- 保留 React/Vite/TypeScript、Zod、内容构建、静态部署、判题设施及质量工具；按价值复用原技术课程资产。
- 用户允许不保留已实现的历史课程版本：不维护旧课程 runtime、ID/hash 路由兼容和旧学习进度语义迁移。Git 历史照常保留。
- 旧课程可审计后 keep/rewrite/merge/drop，不要求 45 讲全部保留。
- 初版静态优先、无需外部 AI 密钥；mock AI 和确定性活动必须可重复。复习安排用可解释规则，不宣称精确预测遗忘。
- 内容 Schema 必须用严格类型和 Zod discriminated union，不以 `unknown` 作宽松活动契约。
- 先验证算法与 LLM 两种不同课型的教学切片，再冻结通用活动契约/批量生产。

## 2. 已新增文件与代码现状

本轮重构新增文件尚未提交；项目中存在以下实现和文档改动：

```text
?? docs/brain-science-learning-rearchitecture.md
?? docs/implementation/30-learning-rearchitecture-plan.md
?? docs/implementation/31-learning-rearchitecture-handoff.md
?? web/scripts/app/pages/LearningPilotRoute.tsx
?? e2e/learning-pilot.spec.ts
?? web/scripts/app/pages/LearningPilotPage.tsx
?? web/scripts/learning/
?? web/scripts/test/learning-pilot-page.test.tsx
?? web/scripts/test/pilot-lesson.test.ts
?? web/scripts/test/learning-store.test.ts
?? web/scripts/test/review-scheduler.test.ts
?? web/styles/learning-pilot.css
```

并修改了 router、Sidebar、index.html、路由/a11y/E2E 清单和两份实施文档；旧课程文件和旧学习进度未删除或迁移。

### 方案文档

- `docs/brain-science-learning-rearchitecture.md`：课程目标、当前能力盘点、建议能力地图、12 原则映射、单课循环、Schema/进度建议、分阶段方案。
- `docs/implementation/30-learning-rearchitecture-plan.md`：代码级 review、M0–M9 模块依赖图、W0–W7 生成计划、T-W1.1/T-W1.2/T-W3.1 任务卡和质量门禁。
- 本文件是接手导航和真实进度快照。

### 已实现学习内核

- `web/scripts/learning/review-scheduler.ts`
  - 定义 `RecallQuality`、`SkillProgress`。
  - 初始复习间隔：立即、1 天、3 天、7 天、14 天。
  - 失败重试：质量 0 为 10 分钟；质量 1 为 1 小时；部分成功/成功按规则延长。
  - 提供 `createSkillProgress`、`isDue`、`applyReview`、`markTransfer`、`dueSkills`。
- `web/scripts/learning/learning-store.ts`
  - 独立存储键 `ai-programmer-learning-v1`，当前 schema version 2，不读/改写旧 `bff-lab-progress-v1`。
  - 记录活动尝试、回忆质量、信心、迁移次数；支持订阅、due list、reset 和 JSON export。
  - 对坏 JSON/未知版本回退空态；localStorage 写入失败时保留内存态。
- `web/scripts/learning/pilot-lesson.ts` 和 `LearningPilotPage.tsx`
  - 独立路由 `#/learning/sliding-window`，流程为预测 → 渐进轨迹 → 练习纠错 → 自评回忆/信心 → 字符串迁移 → 复习安排。
  - 页面只读写新的学习 store；进度通过持久化事件推导；局部重置不会清空其他技能进度。
- `web/scripts/app/pages/LearningPilotRoute.tsx` 将 pilot 页面懒加载，避免抬高旧课程的首屏入口体积。
- `web/scripts/test/review-scheduler.test.ts`：10 tests。
- `web/scripts/test/learning-store.test.ts`：9 tests。
- `web/scripts/test/pilot-lesson.test.ts`：3 tests；`learning-pilot-page.test.tsx`：3 tests。

## 3. 当前验证快照（必须准确理解）

本轮完整验收结果：

- `npm run verify`：通过。包含 lint、内容校验/build、typecheck、coverage、内容/练习审计、生产构建、bundle budget 和 Chromium E2E。
- Vitest：35 files / 331 tests 通过；总行覆盖率 93.35%。
- Playwright：146 tests 通过，包含算法与 RAG pilot 全流程、刷新恢复、键盘/手机溢出、a11y 和 64 条页面路由。
- Bundle budget：入口 gzip 178.0KB / 180KB；最大 lazy chunk 104KB / 150KB；搜索索引 194.2KB / 300KB。
- 构建仍提示 Zod 上游纯注释告警和单个 chunk 超过 500KB（minified，不影响 gzip 预算）；后续可单独优化，不阻塞 P1。

## 4. 下一步

1. 基于算法滑窗与 RAG 双切片冻结 Zod Activity/Concept/Source schema 和 curriculum blueprint。
2. 对照新蓝图审计旧课并分批重写课程，补齐 Web、计算机基础、后端/数据、质量安全、生产与 AI Coding 课型。
3. 按 30 号计划审计旧课并分批重写课程，随后整合首页、复习队列和新报告。
4. 全部新路径通过部署/离线/数据控制/质量验收后，再一次性切换并清理旧课程运行语义。

## 4A. 最终目标与阶段出口

最终产品是一个静态优先的 AI 时代程序员学习站：知识主体仍是 Web、计算机基础、算法、数据、质量安全、生产工程、AI Coding、LLM/RAG/Agent、系统设计与协作；认知科学原则只约束教学编排和交互，不作为课程章节。

产品切换前必须满足：

- 每个核心概念都有可观察目标、主动回忆、错误诊断、变式迁移、延迟复习和项目证据；
- 复习与掌握分开记录即时表现、延迟回忆、迁移和项目证据，旧课程进度不迁移成新掌握；
- 核心活动无需外部 AI 密钥、录音或网络，刷新可恢复，数据可导出并可重置；
- 主路径覆盖算法、Web/计算机基础、后端/数据、质量安全、生产和 AI 工程，并通过端到端项目收束；
- 新内容契约、导航、报告、搜索、E2E、a11y、响应式和构建门禁全部转向新目录后，才删除旧内容和兼容代码。

P1 算法滑动窗口和 P2 LLM/RAG 评估两个切片均已通过完整 `npm run verify`。第二切片可诊断检索缺失、生成不忠实及间接提示注入，设计评估集、主动回忆并迁移到引用与证据冲突的新例子；桌面/手机闭环刷新恢复、a11y、路由和窄屏检查均通过，旧课程保持原样。完整最终产品及 P2–P6 出口见 [`30-learning-rearchitecture-plan.md`](30-learning-rearchitecture-plan.md)。

### 然后再做

1. 以算法滑窗和 LLM/RAG 评估两切片冻结严格 Zod `Activity`/`Concept`/`Source` 契约及校验器。
2. 锁定课程蓝图：core/elective/reference、课程出口、概念 ID、内容 ID、时效与来源规范。
3. 建设新首页、导航、复习队列和基于回忆/迁移/项目证据的新报告。
4. 课程内容按 3–5 概念小批生产；全栈/Web、安全和 AI 工程都保留为知识主体。
5. 所有新路径通过部署、离线、数据控制和质量门禁后，再切换并删除旧目录、LinkHub、redirect/migration 和旧门禁/快照。

详细任务及依赖见 `docs/implementation/30-learning-rearchitecture-plan.md`，不要并行修改共享 Schema 或同一课程 ID。

## 5. 易导致返工的错误路线

- 不要把课程改成“讲 12 个脑科学原则”。原则是教学方式，不是学员要学习的知识域。
- 不要在尚无课程概念 Schema 时批量重写 45 讲。
- 不要只加视频、语音、动效；先证明它改善当前活动，并提供无障碍回退。
- 不要把“做对一次”或已读时长重新命名为长期掌握；分开报告即时表现、延迟回忆、迁移、项目证据。
- 不要把旧 BFF 进度迁移为新课程已掌握。
- 不要使用 `unknown` 放松 Zod/TypeScript 活动契约。
- 不要为首版增加云账号、强制 AI API key、录音上传或不可复现的模型判分。
- 不要对 ID 做全仓库短字符串替换；清理旧内容时先按引用图、构建入口和测试矩阵分模块处理。
- 不要声称没有样本支撑的“学习效果显著”或精确神经科学结论。

## 6. 项目现状参考

- 原项目 README：`README.md`。
- 原课程唯一事实源：`docs/curriculum-plan.md`（目前仍是旧目录事实源，M0 任务要明确替换/重写）。
- 原 Schema 文档：`docs/content-schema.md`。
- 原工程总纲：`docs/implementation/18-track-restructure.md`（是已完成旧课程重构的历史实施依据，不应照搬其兼容/冻结规则到新课程）。
- `npm run typecheck` 要求先运行 `npm run content:build` 以生成 catalog/search 类型依赖。
- package 验收路径：`npm run verify`（完整旧应用门禁）；视觉 `npm run e2e:visual`；Python `npm run e2e:python` 需要 CDN。
- 当前 `git status` 含方案文件和 learning 内核/测试，尚未 commit。

## 7. 交接后完成定义

下一步从双切片归纳共享活动语义，设计并测试严格 Zod `Activity`/`Concept`/`Source` 契约，再锁定课程蓝图。完整课程生产、首页/报告整合、整体课程切换和旧内容清理仍未完成，不要报告为已经完成。
