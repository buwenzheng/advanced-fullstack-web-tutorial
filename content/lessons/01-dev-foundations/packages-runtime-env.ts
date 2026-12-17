import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'packages-runtime-env',
  scenario:
    '典型周五上线翻车现场：同事嫌 `package-lock.json` 有 8000 行“太占地方”顺手把它加进 `.gitignore` 删掉了；2 个月后今晚 CI 重新安装上线，结果某个间接依赖昨天刚发了个带 Breaking Change 的小版本，构建直接炸成红灯；雪上加霜，部署机上的旧 Python 定时脚本与新 AI 脚本共用系统全局 Python，互相升级覆盖掉不同版本的 `pydantic`，双双瘫痪！',
  objectives: [
    {
      text: '分清声明范围文件（package.json / pyproject.toml）与精确锁文件（lockfile）的职责边界，理解 SemVer `^` 与 `~` 的漂移风险',
      evidence: '在 CI 漂移故障现场锁定根本原因，并在 PR Diff 中揪出删锁升级的隐蔽地雷',
    },
    {
      text: '掌握运行环境隔离规范（Python venv / Node 本地 node_modules）与 CI 确定性安装命令，终结“我电脑上能跑”魔咒',
      evidence:
        '独立审校全栈团队依赖管理提案 Audit，准确判断提交锁文件、忽略产物目录与环境隔离边界',
    },
  ],
  activities: [
    {
      id: 'predict-semver-drift',
      kind: 'predict',
      title: '先猜一猜：package.json 明明写着版本号，为什么删了 lockfile 还会崩？',
      prompt:
        '你的 `package.json` 明确写了 `"zod": "^3.22.0"`，你觉得既然都标出 `3.22.0` 了，删掉几千行的 `package-lock.json` 应该完全不影响线上构建结果吧？',
      options: [
        {
          id: 'opt-caret-drifts',
          label:
            '会崩！`^3.22.0` 代表允许拉取 `>=3.22.0 且 <4.0.0` 的最新次版本，删掉锁文件后每次新装都可能悄悄拉入更新的直接与间接子依赖',
          feedback:
            '完全正确！没有 lockfile 钉死整棵依赖树每个节点，今天本地装的可能是 `3.22.0`，明天 CI 装的就成了刚发布的 `3.25.0` 或其带 Bug 的子依赖。',
        },
        {
          id: 'opt-exact-always',
          label: '不会崩，npm 看到 `^3.22.0` 永远只下载精确的 `3.22.0` 版本',
          feedback:
            '脱字符 `^` 在 SemVer 语义化版本里恰恰表示“允许兼容次版本与补丁自动升级”，想钉死整棵树必须靠锁文件。',
        },
        {
          id: 'opt-lock-cache',
          label: 'lockfile 只是本地加速缓存，里面存的是源码而不是版本约束',
          feedback:
            '锁文件存的是整棵依赖树精确到补丁号的版本号、下载 URL 以及防篡改的完整性哈希，并不存源码包体。',
        },
      ],
      answer: 'opt-caret-drifts',
    },
    {
      id: 'explain-lockfile-venv',
      kind: 'explain',
      title: '机制拆解：点菜单 vs 后厨配料单，与独立小隔间隔离',
      blocks: [
        {
          type: 'text',
          text: '终结“我电脑上能跑，一上服务器就挂”需要立住两根支柱：**可复现版本锁（Lockfile）** 与 **项目级运行环境隔离（venv / 本地目录）**。打个比方：`package.json` 或 `pyproject.toml` 就像你写在点菜单上的愿望清单（“我要一份 `zod ^3.22`，大类别错就行”）；而 `package-lock.json`、`pnpm-lock.yaml` 或 `uv.lock` 则是后厨开出的**精确到每一克配料与生产批号的配方单**（连带着它的 20 个间接子依赖版本号与 SHA-512 验真指纹全部写死）。',
        },
        {
          type: 'flow',
          caption: '确定性可复现依赖交付流水线',
          nodes: [
            '本地安装/升级依赖 -> 生成精确 lockfile',
            '将源码 + lockfile 提交 Git（.gitignore 屏蔽 node_modules 与 .venv）',
            'CI 执行冻结安装 (npm ci / pnpm install --frozen-lockfile)',
            '若包清单与 lockfile 不符直接报错拒装，杜绝线上版本悄悄漂移',
          ],
        },
        {
          type: 'code',
          lang: 'bash',
          caption: 'Node 与 Python 日常隔离及确定性安装黄金命令对照',
          code: `# Node：CI 与生产构建绝不跑会暗改锁的 npm install，一律用 npm ci（严格按锁且先清旧目录）
npm ci
pnpm install --frozen-lockfile

# Python：每个项目单独开 .venv 隔离小隔间，不污染系统全局 Python
python3 -m venv .venv
source .venv/bin/activate       # Windows: .\\.venv\\Scripts\\activate
pip install -r requirements.txt  # 生产环境应搭配含精确 == 与哈希的锁清单`,
        },
        {
          type: 'compare',
          left: {
            title: '可复现隔离好习惯',
            items: [
              '应用仓库必须提交 lockfile（package-lock.json / pnpm-lock.yaml 等）',
              '把 node_modules/、.venv/、__pycache__/ 放进 .gitignore',
              'Python 坚持“一项目一 .venv”，与操作系统全局 Python 井水不犯河水',
            ],
          },
          right: {
            title: '团队常见环境自毁操作',
            items: [
              '嫌锁文件 diff 太长随手删掉或加入 .gitignore',
              '把 Mac 本地的 node_modules/ 或 .venv/ 直接提交进 Git 推送给 Linux 服务器',
              '在服务器上跑 `sudo pip install` 把所有应用依赖全混进系统共享 Python 目录',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：1）**应用项目（App）必须把锁文件交进 Git，但要绝对屏蔽编译产物目录**：千万别把 `node_modules/` 或 `.venv/` 提交进版本库——它们不仅动辄几万个小文件撑爆仓库，里面针对 macOS 编译的原生二进制扩展放到 Linux 容器里会直接报格式错误；2）**千万别用 `sudo pip install` 往 Linux 系统 Python 里乱装库**，很多系统底层工具（如 `apt`）自己就靠系统 Python 活着，一旦覆盖核心库可能连系统软件都装不动了！',
        },
      ],
    },
    {
      id: 'audit-env-proposal',
      kind: 'audit',
      title: '工程规范 Audit：审校全栈团队依赖与环境管理方案',
      prompt: '对照跨平台协作与构建可复现约束，逐条裁决这份提案（保留 / 精简 / 驳回）：',
      proposalTitle: '全栈项目（Node Web + Python Worker）依赖隔离与交付规范',
      constraints: [
        '开发机多为 macOS/Windows，生产部署全部在 Linux 容器',
        '今天能通过测试的构建，半年后回滚重编必须产出完全一致的依赖版本',
        '保持 Git 仓库轻量，不堆积无关二进制大文件',
      ],
      items: [
        {
          id: 'item-keep-lockfile-ci',
          title:
            '锁文件入库：提交 pnpm-lock.yaml / package-lock.json，CI 强制使用 --frozen-lockfile 或 npm ci',
          proposal: '任何依赖变更必须经过 PR 审阅 lockfile 变化，CI 拒绝暗中自动升级版本。',
          verdict: 'keep',
          feedback: '完全正确！这是消除“本地能跑线上炸”以及拦截未经审核的依赖漂移的基石规范。',
        },
        {
          id: 'item-keep-venv-gitignore',
          title: '目录隔离：Python 统一使用独立 .venv 并写入 .gitignore，同时忽略 node_modules/',
          proposal: '每个项目依赖完全隔离，拉代码后按锁定清单本地重建对应平台的环境目录。',
          verdict: 'keep',
          feedback:
            '非常规范！既防止了不同 Python 项目版本互相覆盖打架，又保证了跨系统二进制兼容性。',
        },
        {
          id: 'item-reject-commit-modules',
          title:
            '图省事提交产物：把开发机上的 node_modules/ 和 .venv/ 整个提交进 Git，CI 拉下来直接运行',
          proposal: '这样流水线一秒都不用等下载，彻底省掉装包时间。',
          verdict: 'reject',
          feedback:
            '直接驳回！1）里面含 Mac/Windows 原生编译模块（`.node` / `.so`），放到 Linux 容器直接报无法执行错误；2）成千上万个小文件会让每次 `git status` 和仓库克隆变成噩梦。',
        },
        {
          id: 'item-simplify-delete-lock-prod',
          title:
            '追新策略：在每次生产 Dockerfile 构建前先 rm -f package-lock.json 再跑 npm install',
          proposal: '保证线上镜像每次发版都永远自动用上最新依赖补丁。',
          verdict: 'simplify',
          feedback:
            '极高风险的反模式，应精简并改正！每次上线前现场删锁盲目升级，等于每次发布都在拆未知炸弹且无法回滚复现；依赖升级应当在本地/测试分支定期通过专门 PR 更新 lockfile 并跑完测试后再发布。',
          recommendedFix:
            '删掉 rm lockfile 逻辑，生产构建坚持使用 `npm ci` / `--frozen-lockfile` 严格锁定安装。',
        },
      ],
    },
    {
      id: 'incident-ci-drift',
      kind: 'incident',
      title: '线上构建故障定位：半个月没改业务代码，今天 CI 突然编译报错？',
      prompt: '检查监控对比信息与构建日志，选出唯一治本的止血与根治方案：',
      service: 'github-actions-build',
      metrics: [
        { label: '本地电脑 (Mac)', value: 'PASS (2 周前装完)', tone: 'ok' },
        { label: '今天 CI 构建', value: 'FAIL (TypeError)', tone: 'error' },
        { label: '.gitignore 状态', value: '含 package-lock.json', tone: 'error' },
      ],
      logs: [
        {
          time: '09:10:01',
          level: 'INFO',
          message: 'No lockfile present; resolving dependencies from package.json (^2.1.0)...',
        },
        {
          time: '09:10:06',
          level: 'WARN',
          message:
            'Resolved transitive package tiny-parser@2.4.0 (released 12h ago; local had 2.3.1)',
        },
        {
          time: '09:10:11',
          level: 'ERROR',
          message: 'TypeError: parseConfig(...).strict is not a function at src/boot.ts:18',
        },
      ],
      options: [
        {
          id: 'opt-commit-lock-ci',
          label:
            '将 package-lock.json 移出 .gitignore 并把本地已验证的版本树锁文件提交进仓库，同时将 CI 命令改为 npm ci',
          feedback:
            '精准根治！锁文件一入库并用 `npm ci` 执行，CI 将严格安装与你本地验证完全一致的 `tiny-parser@2.3.1` 而不会撞上昨晚刚出的破坏性新包。',
        },
        {
          id: 'opt-upload-mac-modules',
          label: '把本地电脑上的 node_modules 打包成压缩包直接放进仓库根目录解压',
          feedback: '治标不治本且会引入 Mac 平台二进制无法在 Linux 运行的严重兼容错误。',
        },
        {
          id: 'opt-delete-node-version',
          label: '连续重跑 5 次 CI 构建，说不定下一次网络抖动就会下回旧版本',
          feedback:
            '只要没锁文件，`npm install` 永远按 SemVer 范围去拉最新匹配版本，重跑 100 次一样是 `2.4.0`。',
        },
      ],
      answer: 'opt-commit-lock-ci',
    },
    {
      id: 'diff-ci-package-config',
      kind: 'diff',
      title: 'PR Diff 排雷：看懂 AI 帮你“修快 CI”时偷偷埋下的隐患',
      prompt:
        'AI 助手为了帮你解决一次锁文件冲突提示，提出了一段配置修改。找出其中破坏构建可复现性的问题 Hunk：',
      prTitle: 'chore(ci): fix lockfile conflict and speed up python setup',
      hunks: [
        {
          id: 'hunk-gitignore-ok',
          file: '.gitignore',
          header: '@@ -1,4 +1,6 @@',
          lines: [
            { op: 'ctx', text: 'node_modules/' },
            { op: 'add', text: '.venv/' },
            { op: 'add', text: '.env' },
          ],
          feedback: '`.gitignore` 正确屏蔽了虚拟环境、依赖目录与本地密钥文件，没有屏蔽锁文件。',
        },
        {
          id: 'hunk-ci-rm-lock',
          file: '.github/workflows/deploy.yml',
          header: '@@ -18,4 +18,5 @@ jobs:',
          lines: [
            { op: 'del', text: '      - run: npm ci' },
            { op: 'add', text: '      - run: rm -f package-lock.json && npm install' },
          ],
          feedback:
            '抓到祸首！AI 偷懒删掉 `package-lock.json` 并退回 `npm install` 虽然绕过了锁文件过期报错，却让 CI 每次都在裸奔安装未锁定的最新版依赖！正确做法是在本地运行 `npm install` 更新并提交 `package-lock.json`，让 CI 保留 `npm ci`。',
        },
        {
          id: 'hunk-python-venv',
          file: 'scripts/bootstrap.sh',
          header: '@@ -2,3 +2,5 @@',
          lines: [
            { op: 'ctx', text: 'set -euo pipefail' },
            { op: 'add', text: 'python3 -m venv .venv' },
            { op: 'add', text: '.venv/bin/pip install -r requirements.lock' },
          ],
          feedback: '先创建项目隔离 `.venv` 再向虚拟环境内部安装锁定依赖，规范稳妥。',
        },
      ],
      buggyHunk: 'hunk-ci-rm-lock',
    },
    {
      id: 'recall-packages-env',
      kind: 'recall',
      title: '遮蔽回忆：脱口讲明锁文件与环境隔离的三条原则',
      prompt: '合上讲解区，自测下面三个核心概念是否完全清晰：',
      checklist: [
        '`package.json` 写 `^1.2.0` 与 `package-lock.json` 锁具体版本号+哈希，两者分工有什么本质区别？',
        '为什么在 CI 环境应该运行 `npm ci` / `--frozen-lockfile` 而不是普通 `npm install`？',
        '为什么必须提交锁文件，却绝不能把 `node_modules/` 或 `.venv/` 提交进 Git？',
      ],
    },
    {
      id: 'transfer-python-conflict',
      kind: 'transfer',
      title: '跨情境迁移：两个 Python 脚本需要冲突版本的同一个库怎么破？',
      scenario:
        '你电脑上有一个老数据清洗脚本依赖 `pydantic==1.10.14`，今天又新建了一个 AI Agent 实验项目需要 `pydantic==2.9.2`。此前你一直没有建虚拟环境，直接往全局 Python 里装包。',
      prompt: '如果在全局环境里执行 `pip install pydantic==2.9.2`，会发生什么？正确解法是什么？',
      options: [
        {
          id: 'opt-use-venv',
          label:
            '全局安装会直接卸载替换掉 1.10.14 导致老脚本立刻崩掉；应该为两个项目各自创建独立 `.venv` 虚拟环境并分别保存各自锁定版本的依赖文件',
          feedback:
            '完全正确！Python 同一个环境里同一个包名只能存在一个版本，只有“一项目一 `.venv`”才能让 `1.x` 与 `2.x` 在一台机器上彻底和平共处。',
        },
        {
          id: 'opt-global-coexist',
          label: 'pip 会自动在全局目录同时保留 1.10.14 和 2.9.2 两个版本并智能切换',
          feedback:
            'Python 的全局 `site-packages` 无法同时并存同一个包名的两个版本，后装的一定会覆盖前装的。',
        },
        {
          id: 'opt-rename-dir',
          label: '直接把老项目里的 import pydantic 手动改名叫 import pydantic1 就能兼容',
          feedback: '包内部各模块的相互导入依然写死了 `pydantic`，改文件夹名字会直接破坏包结构。',
        },
      ],
      answer: 'opt-use-venv',
    },
  ],
  review: {
    prompt: '离开本课前锁定两条依赖与环境铁律：',
    checklist: [
      '应用项目把 lockfile 交进 Git，产物目录 .venv/ 与 node_modules/ 进 .gitignore',
      'CI 强制冻结安装（npm ci / --frozen-lockfile），本地 Python 坚持独立 venv',
    ],
    questions: [
      {
        id: 'q-npm-ci-vs-install',
        prompt: '在团队 CI/CD 流水线中，为什么强制推荐 `npm ci` 而不是 `npm install`？',
        options: [
          {
            id: 'a-strict-lock',
            label:
              '`npm ci` 严格按 `package-lock.json` 安装并在锁文件与 `package.json` 不一致时直接报错失败，绝不悄悄改写版本',
            feedback:
              '完全正确！`npm install` 在某些不一致情况下会自动修改锁文件并拉入非预期更新，而 `npm ci` 是可复现构建的刚性门禁。',
          },
          {
            id: 'a-no-network',
            label: '`npm ci` 不需要联网就能凭空生成所有依赖文件',
            feedback:
              '`npm ci` 仍需要从源下载压缩包（或读取缓存），它的本质特征是“严格忠于 lockfile 绝不擅自改锁”。',
          },
        ],
        answer: 'a-strict-lock',
      },
      {
        id: 'q-venv-purpose',
        prompt: 'Python 的 `.venv` 虚拟环境主要解决什么问题，又**不能**解决什么问题？',
        options: [
          {
            id: 'a-dep-isolation-not-sandbox',
            label:
              '它能隔离各项目的 Python 解释器版本与依赖包路径，但它不是安全沙箱，挡不住恶意包读取主机文件或环境变量',
            feedback:
              '极具工程深度的理解！环境隔离防的是“版本冲突与环境污染”，防不住下一课要讲的供应链恶意安装脚本！',
          },
          {
            id: 'a-full-vm',
            label: '它相当于一台隔离操作系统内核的虚拟机，里面装任何木马都碰不到宿主机的环境变量',
            feedback:
              '危险误解！`.venv` 只是修改了 `PATH` 和 `sys.path` 指向的本地目录，进程权限与宿主用户完全一致。',
          },
        ],
        answer: 'a-dep-isolation-not-sandbox',
      },
    ],
  },
  evidence: {
    task: '完成依赖与环境隔离规范 Audit 审校、CI 漂移故障定位以及 AI 删锁配置 Diff 排雷。',
    checklist: [
      '能讲清 `^` 范围声明与 lockfile 精确锁树、校验哈希的互补关系',
      '能在 CI 与本地规范中准确驳回“忽略锁文件”或“提交 node_modules/.venv”的错误方案',
      '清楚区分 `.venv` 环境隔离与安全沙箱的边界',
    ],
  },
  sources: ['mit-missing-semester', 'python-docs'],
  updatedAt: '2026-12-17',
};

export default lesson;
