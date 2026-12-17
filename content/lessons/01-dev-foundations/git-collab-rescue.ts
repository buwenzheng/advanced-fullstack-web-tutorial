import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'git-collab-rescue',
  scenario:
    '周五上线前夕连环踩雷：A 同学为了让“提交图成一条直线”，把跟同事共享开发的 `feat/pay` 分支本地 `rebase` 后强推 `git push --force`，瞬间把同事半天前推上去的两笔提交覆写消失；B 同学解合并冲突手一抖执行了 `git reset --hard HEAD~2` 急得直冒汗；与此同时线上登录按钮莫名失效，大家翻着最近 64 条提交毫无头绪。',
  objectives: [
    {
      text: '分清 merge 与 rebase 的核心机制及协作红线：明确何时可用变基整理个人草稿，何时严禁对共享历史强推覆写',
      evidence: '完成 Git 多人协作流程 Audit 审校并识别错误合入/残留冲突标记的 PR Diff 陷阱',
    },
    {
      text: '掌握线上救火三大武器：安全解冲突、用 reflog 时光机打捞误 reset 提交、用 bisect 二分排查定位回归 Bug 提交',
      evidence: '在 git-dag 模拟器从误 reset 故障现场找回丢失提交，并制定 64 条提交的二分排错方案',
    },
  ],
  activities: [
    {
      id: 'predict-rebase-shared',
      kind: 'predict',
      title: '先猜一猜：对共享分支 rebase 后强推，为什么会惹出协作灾难？',
      prompt:
        '你和搭档都在开发已经推上 GitHub 的 `feat/checkout` 分支，搭档昨晚刚推了 2 笔提交。今天你在自己电脑上跑了 `git rebase main` 后发现 `git push` 被服务器拒绝，如果你顺手加了 `--force` 硬推上去，最致命的后果是什么？',
      options: [
        {
          id: 'opt-rewrite-history',
          label:
            'rebase 为旧提交生成了全新 SHA 哈希并改写了历史线，强推会抹掉搭档已推的提交并让所有人本地仓库历史彻底分裂打架',
          feedback:
            '完全正确！`rebase` 本质上是“换个新基座重新复制一份新哈希的提交”，强推会直接把远端分支指针硬掰到你的新线上，覆盖别人尚未同步的进度。',
        },
        {
          id: 'opt-delete-gitignore',
          label: 'git push --force 会顺便清空仓库里的 .gitignore 和环境变量配置',
          feedback: '不会专门清空 `.gitignore`，真正的毁灭打击在于篡改公共历史 SHA 覆盖同伴提交。',
        },
        {
          id: 'opt-just-speed',
          label: '完全没有风险，只要搭档再跑一次 git pull 就能完美自动合好',
          feedback:
            '大坑！搭档执行 `git pull` 时会发现本地旧 SHA 与远端新 SHA 分道扬镳，立刻陷入大量重复提交与莫名其妙的二次冲突泥潭。',
        },
      ],
      answer: 'opt-rewrite-history',
    },
    {
      id: 'explain-merge-rebase-rescue',
      kind: 'explain',
      title: '机制拆解：合流日记本 vs 重抄草稿纸，以及两把救火神器',
      blocks: [
        {
          type: 'text',
          text: '理解 `merge` 和 `rebase` 只需要一个画面：**`merge` 就像保留真实历史的合订本**，把两条时间线用一个双父节点拴在一起，绝不修改任何旧提交的 SHA；而 **`rebase` 就像把你还没交给别人看的草稿纸撕下来，重新贴到最新一页 `main` 后面抄写一遍**——内容看似一样，但每一页的“新拍照 SHA”全都变了！',
        },
        {
          type: 'flow',
          caption: '日常协作与两类高频救火处理路径',
          nodes: [
            '多人共用分支 / 公共 main -> 只用 merge（保留真实上下文）',
            '仅在自己本地未推送分支 -> 可 rebase main 保持历史整洁',
            '误执行 reset --hard 丢提交 -> 查 git reflog 找原 SHA 后切新分支打捞',
            '不知哪条提交引入 Bug -> 用 git bisect good/bad 二分折半锁定元凶',
          ],
        },
        {
          type: 'code',
          lang: 'bash',
          caption: '三条高危时刻救命命令（解冲突 / 时光机打捞 / 二分定位）',
          code: `# 1) 遇到冲突先看标记 <<<<<<< HEAD ... ======= ... >>>>>>>，手工选留并删干净标记后再 add + commit

# 2) 误 reset --hard HEAD~1 后通过本地操作日志找回 99dead
git reflog
git switch -c rescue-wip 99dead

# 3) 64 个提交里最多测 7 步抓出坏提交
git bisect start HEAD v1.2.0   # 分别标记当前坏点与过去好点
git bisect good                # 或 bad，直到输出 "<sha> is the first bad commit"
git bisect reset               # 排查结束切回原分支`,
        },
        {
          type: 'compare',
          left: {
            title: 'git merge（忠实记录分叉汇合）',
            items: [
              '绝不改写历史 SHA，天然适配多人并行共享分支',
              '明确留下何时分叉、何时合流与谁解了冲突的审计证据',
              '回滚整套上线功能时只需 git revert -m 1 <merge_sha>',
            ],
          },
          right: {
            title: 'git rebase（线性重放草稿历史）',
            items: [
              '整理出一根笔直干净的提交线，后续 git bisect 极其顺畅',
              '会生成全新 SHA 哈希，**严禁对已共享分支强推**',
              '即便推自己的个人 PR 分支，也必须用 `--force-with-lease` 防盲覆盖',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式红线：1）**黄金法则（Golden Rule of Rebasing）**：绝不向他人已拉取的公共分支（如 `main` 或协作特性分支）执行 `rebase` + `git push --force`；推个人整理分支请使用 `git push --force-with-lease`（若远端有人比你先推了新东西会自动拒绝覆写）；2）**`reflog` 不是无敌后悔药**：它只记录本机 `.git` 里已经 `commit` 过的快照移动轨迹，**从未 `git add/commit` 过的工作区草稿，一旦被 `reset --hard` 或 `git checkout -- .` 覆盖就真的永久消失了**！',
        },
      ],
    },
    {
      id: 'sim-git-rescue',
      kind: 'simulator',
      title: '救火演练：在 Git DAG 沙箱用 Reflog 抢救误 Reset 丢失的提交',
      simulator: 'git-dag',
      presetId: 'git-branch-normal',
      failureMode: 'git-detached-reset',
      prompt:
        '模拟器已自动注入「误执行 `git reset --hard HEAD~1`」故障现场：观察提交 `99dead` 为何显示“悬空（仍在 .git）”，并查看下方本地 `HEAD Reflog` 列表里留下的轨迹；随后点击「`reflog` 找回丢失提交」把 `99dead` 重新接回救援分支，再切到「常态分支创建与合并」练习一次完整 `merge`。',
      explorationGoal:
        '亲眼观察 `reset --hard` 只是把分支指针往后拨、并未瞬间销毁本地对象，并通过 `reflog` 记录把悬空提交重新挂载回活动分支。',
    },
    {
      id: 'diff-conflict-resolution',
      kind: 'diff',
      title: 'PR Diff 排雷：揪出粗心解冲突时留下的隐藏炸弹',
      prompt:
        '开发者刚刚在本地解完一次合并冲突并匆匆提交推送，CI 还没来得及跑全量语法检查。请找出下面 Diff 中存在致命合并冲突遗漏或破坏语法的 Hunk：',
      prTitle: 'merge: resolve conflicts between feat/sso-login and main',
      hunks: [
        {
          id: 'hunk-config-clean',
          file: 'src/config/timeout.ts',
          header: '@@ -8,5 +8,7 @@ export const HTTP_CONFIG = {',
          lines: [
            { op: 'ctx', text: '  baseUrl: "/api/v1",' },
            { op: 'add', text: '  timeoutMs: 5000,' },
            { op: 'add', text: '  maxRetries: 2,' },
          ],
          feedback: '这处配置文件正常合入了双方需要的新字段，未残留任何冲突标记。',
        },
        {
          id: 'hunk-leftover-marker',
          file: 'src/auth/guard.ts',
          header: '@@ -21,6 +21,10 @@ export function canAccessAdmin(role: string) {',
          lines: [
            { op: 'ctx', text: '  if (role === "superadmin") return true;' },
            { op: 'add', text: '  if (role === "sso_auditor") return true;' },
            { op: 'add', text: '>>>>>>> origin/main' },
            { op: 'add', text: '  return false;' },
          ],
          feedback:
            '抓到致命疏漏！手改冲突时漏删了 `>>>>>>> origin/main` 冲突分隔线，这会让整个 TS/JS 文件直接解析语法报错导致构建崩溃。解完冲突务必搜索 `<<<<<<<` / `=======` / `>>>>>>>` 并本地跑通 lint 和单测再提交！',
        },
        {
          id: 'hunk-helper-format',
          file: 'src/utils/format.ts',
          header: '@@ -4,4 +4,6 @@ export function formatUserLabel(name: string) {',
          lines: [
            { op: 'ctx', text: '  const trimmed = name.trim();' },
            { op: 'add', text: '  return trimmed || "Anonymous";' },
          ],
          feedback: '格式化函数平滑兼容了空字符串边界，代码合法无缺陷。',
        },
      ],
      buggyHunk: 'hunk-leftover-marker',
    },
    {
      id: 'audit-git-workflow',
      kind: 'audit',
      title: '团队协作规范 Audit：审校三条 Git 协作与备份提案',
      prompt: '对照多人协作与快速救火约束条件，逐条裁决下列团队规范提议（保留 / 精简 / 驳回）：',
      proposalTitle: '5 人全栈小组 Git 日常协作与危机兜底公约 V1',
      constraints: [
        '常有 2 名开发者共同接力同一个功能特性分支',
        '绝对不能默默覆盖或丢失队友已提交的成果',
        '保持仓库轻量化并能快速定位线上回归 Bug',
      ],
      items: [
        {
          id: 'item-keep-pr-protection',
          title:
            '主干保护：锁定 main 禁止强推，合入必须走 PR（本地未推送前允许 rebase，公共分支一律 merge）',
          proposal: '合入主干用标准 merge 或 squash merge，既保清晰审计线索又杜绝强推毁史。',
          verdict: 'keep',
          feedback: '非常稳健！守住了“本地整理自由，共享分支绝不篡改历史”的黄金分界线。',
        },
        {
          id: 'item-reject-force-main',
          title:
            '强推统一线：规定每次上线前全员轮流对公共 main 分支本地 rebase 后执行 git push --force',
          proposal: '这样提交图里连一个分叉节点都不会出现，看起来特别整齐。',
          verdict: 'reject',
          feedback:
            '必须立刻驳回！对公共 main 分支强推会把其他 4 个人本地的所有分支基座全盘掀翻，甚至悄无声息覆写刚合入的热修提交。',
        },
        {
          id: 'item-simplify-zip-backup',
          title:
            '物理笨备份：要求每次解冲突或 rebase 前，先把整个 2GB 仓库含 node_modules 手动打包成 backup.zip 放桌面',
          proposal: '万一解冲突把代码改乱，可以直接删库解压桌面压缩包。',
          verdict: 'simplify',
          feedback:
            '太笨重且浪费时间，应果断精简！利用 Git 轻指针特性，操作前只需顺手敲一句 `git branch backup-before-rebase`，1 毫秒打好备份标签，改砸了随时 `reset` 回来，再配合 `reflog` 双保险。',
          recommendedFix: '用 `git branch backup-<date>` 轻量快照指针替代人工复制打包整个目录。',
        },
      ],
    },
    {
      id: 'recall-git-rescue',
      kind: 'recall',
      title: '遮蔽回忆：不用参考步骤讲清三大救火场景做法',
      prompt: '合上上方讲解区，默想以下三个真实危机该如何处置：',
      checklist: [
        '为什么说 `git rebase` 只能用于本地未共享分支，而推个人已拉分支前最坏也得用 `--force-with-lease`？',
        '手滑 `git reset --hard HEAD~2` 之后，如何一步步通过 `reflog` 打捞回消失的提交？但什么情况下它救不了？',
        '`git bisect` 二分排查需要给 Git 提供哪两个起始已知状态？它把 1000 个提交的排查步数压到了几次？',
      ],
    },
    {
      id: 'transfer-git-bisect',
      kind: 'transfer',
      title: '跨情境迁移：周一能跑周五大崩溃，64 个提交里怎么最快抓出真凶？',
      scenario:
        '周一发布的版本 `v1.4.0` 登录功能完全正常；到周五主分支已经新增了 64 次提交，现在 `HEAD` 上点击登录必现报错 500。每次运行完整回归验证脚本大约需要 2 分钟。',
      prompt: '下面哪种排障方案能以最少次数和最短时间精准定位“第一笔坏提交”？',
      options: [
        {
          id: 'opt-bisect-log2',
          label:
            '运行 git bisect start HEAD v1.4.0，每次在 Git 自动检出的中点提交跑一次验证并标 good/bad，最多约 7 步（~14 分钟）精准锁定首条问题提交',
          feedback:
            '标准正解！二分搜索每次斩掉一半嫌疑区间，64 个提交只需要 $\\log_2 64 + 1 = 7$ 次验证就能精确抓出引入故障的那一次提交，而不是傻测 64 遍。',
        },
        {
          id: 'opt-linear-walk',
          label: '从 HEAD 倒着一个提交一个提交手动 checkout 验证，运气差也不过测两个小时',
          feedback: '线性回退是 O(N) 苦力活；工程规模再大一点（512 个提交）更是完全不可接受。',
        },
        {
          id: 'opt-reset-monday',
          label: '直接 git reset --hard v1.4.0 把整周 64 个同事的新功能全撤回，周一后需求重做一遍',
          feedback: '杀敌一百自损三千，且根本没定位到具体缺陷逻辑在哪，以后照样重犯。',
        },
      ],
      answer: 'opt-bisect-log2',
    },
  ],
  review: {
    prompt: '离开本课前锁定两条 Git 多人协作与急救铁律：',
    checklist: [
      '公共与共享分支禁止 rebase + --force；推个人改写分支优先 --force-with-lease',
      '先提交再冒险（哪怕是 WIP），才有 reflog 保底；善用 bisect 二分抓回归',
    ],
    questions: [
      {
        id: 'q-force-with-lease',
        prompt:
          '你本地 rebase 了自己的个人 PR 分支准备重推，为什么推荐用 `--force-with-lease` 而不是 `--force`？',
        options: [
          {
            id: 'a-lease-check',
            label:
              '它先核对远端分支是否仍停留在你上次拉取的 SHA，若期间有协作者推入新提交会自动拒绝覆盖',
            feedback: '精准！这相当于加上了一把乐观锁，防止在不知情的情况下把他人新提交覆盖掉。',
          },
          {
            id: 'a-lease-skip-ci',
            label: '它可以绕过 GitHub 的 CI 检查直接强行合并进 main 分支',
            feedback: '它只保护远程指针不被盲覆写，与绕过 CI 保护分支规则无关。',
          },
        ],
        answer: 'a-lease-check',
      },
      {
        id: 'q-reflog-limit',
        prompt: '以下哪种操作丢失的内容，即使用 `git reflog` 也**无法**找回？',
        options: [
          {
            id: 'a-uncommitted-work',
            label:
              '写了 2 小时但一次 `git add / commit` 都没执行过的本地修改，被 `git reset --hard` 清空',
            feedback:
              '答对了！`reflog` 只记提交快照指针的移动；未进入提交（甚至未进暂存区 Blob）的工作区草稿不会被快照留底。',
          },
          {
            id: 'a-committed-reset',
            label:
              '半小时前刚执行过 `git commit`，随后被 `git reset --hard HEAD~1` 抹掉分支指针的提交',
            feedback:
              '只要执行过 `git commit`，该提交对象与 Reflog 指针记录都会在本机保留数十天，完全能救回。',
          },
        ],
        answer: 'a-uncommitted-work',
      },
    ],
  },
  evidence: {
    task: '在 `git-dag` 模拟器完成一次误 reset 丢失提交的 Reflog 救援与 merge 演练，并通关 PR 冲突标记排雷与协作 Audit。',
    checklist: [
      '完成误 reset 故障救援且本地 Reflog 记录清晰可辨',
      '一眼识别残留 `>>>>>>>` 冲突标记的 PR Diff 缺陷',
      '掌握 git bisect 在几十/上千次提交中二分排障的起始步骤',
    ],
  },
  sources: ['pro-git', 'mit-missing-semester'],
  updatedAt: '2026-12-17',
};

export default lesson;
