import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'supply-chain-secrets-hygiene',
  scenario:
    '周二早上你在仓库里清理了一版误提交的 `.env`（里面写着 `STRIPE_SECRET_KEY`），随手提交了一个新 commit `chore: remove .env` 以为万事大吉。不到 20 分钟，云账单告警突然炸响——扫描 GitHub 公开提交的自动化脚本早就顺着历史 commit 把密钥偷走并拿去狂刷算力；同时团队另一个同学错拼包名 `pnpm add lodahs`，直接把带窃密 install 脚本的仿冒依赖装进了研发电脑。',
  objectives: [
    {
      text: '讲清为何最新提交删除 `.env` 依然等同密钥彻底暴露，以及供应链投毒（Typosquatting / postinstall）的入侵路径',
      evidence:
        '独立实现高危密钥模式检测函数，并用 Audit 裁决锁文件、私有源作用域与密钥轮换处置流程',
    },
  ],
  activities: [
    {
      id: 'predict-deleted-env',
      kind: 'predict',
      title: '先猜一猜：把 .env 从最新分支删掉再 push，秘密安全了吗？',
      prompt:
        '你发现上一个 commit 不小心提交了生产 API 密钥，立刻在本地 `rm .env && git commit -m "delete .env" && git push`。黑客还能拿到那个密钥吗？',
      options: [
        {
          id: 'opt-still-in-history',
          label:
            '能！Git 每次提交都会永久保留当时的树快照，删除只是新增一次提交，历史 SHA 依然原样留着密钥明文',
          feedback:
            '完全正确！Git 提交图是只追加的内容寻址快照数据库。一旦推到远端或被拉取，唯一安全做法是立刻去服务商后台吊销并轮换新密钥。',
        },
        {
          id: 'opt-gone-after-delete',
          label: '不能，新的 HEAD 里已经没有这个文件了，GitHub 网页上也看不到',
          feedback:
            '大错特错！任何人只要点开 Commit History 或运行 `git log -p`，1 秒钟就能翻出被删除那一版的全部内容。',
        },
      ],
      answer: 'opt-still-in-history',
    },
    {
      id: 'explain-supply-chain',
      kind: 'explain',
      title: '机制拆解：为什么供应链和历史提交是最容易被忽视的后门？',
      blocks: [
        {
          type: 'text',
          text: '把 Git 历史想象成一本用不可擦墨水写下的账本：你在第 5 页撕掉或划掉一行字，只是在第 6 页写了一句“第 5 页作废”，但翻回第 5 页依然看得一清二楚。而开源包安装则像往厨房请陌生快递员——安装 npm / PyPI 包默认可能触发 `postinstall` 脚本或执行 `setup.py`，只要拼错一个字母装进仿冒包（Typosquatting），恶意代码就能在构建甚至本地安装那一秒直接读取 `~/.ssh` 与环境变量打包发走。',
        },
        {
          type: 'flow',
          caption: '误推密钥与恶意依赖的失陷链路',
          nodes: [
            '拼错包名安装 / .env 落盘提交进 Git',
            'npm postinstall 自动执行窃密脚本 / Crawler 秒扫 GitHub Events',
            '密钥落入外部机器（即使后续提交删除仍留存快照）',
            '唯一正确应对：立即吊销轮换 + CI pre-commit / SCA + --frozen-lockfile',
          ],
        },
        {
          type: 'compare',
          left: {
            title: '供应链与密钥防线',
            items: [
              '.gitignore + pre-commit 密钥扫描阻止入库',
              '发现泄露 1 分钟内先在平台 Revoke 轮换旧密钥',
              'CI 锁定 pnpm install --frozen-lockfile + Dependabot / npm audit',
            ],
          },
          right: {
            title: '高危习惯陷阱',
            items: [
              '删文件再补一条 "remove secret" commit 以为安全',
              '闭眼执行别人复制来的 package-lock 忽略或不检版本篡改',
              '把密钥前缀写死进前端 `VITE_` / `NEXT_PUBLIC_` 变量',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式红线：1）用 `git filter-repo` 改写历史并不能保证已经克隆或被自动化机器人爬走的密钥不被滥用——**“先吊销轮换密钥，再清理历史”永远排第一步**；2）任何需要写给前端浏览器展示的变量都会被打包成明文 JS，因此凡是真私钥（DB URL、OAuth Secret、Cloudflare Token）严禁以 `VITE_` 等前端公开前缀暴露。',
        },
      ],
    },
    {
      id: 'audit-supply-chain',
      kind: 'audit',
      title: '方案审校 Audit：拦截开源工程的供应链配置提案',
      prompt: '对仓库研发流水线中提出的三项做法做出裁决（保留 / 精简 / 驳回）：',
      proposalTitle: '全栈项目依赖治理与密钥防泄露规范',
      constraints: [
        '防范开源仿冒包与锁定构建环境版本一致',
        '前端为纯静态站点构建，严禁泄漏服务端秘钥',
      ],
      items: [
        {
          id: 'keep-lock-gitleaks',
          title: 'CI 强制执行 `--frozen-lockfile` 并接入密钥正则/熵扫描门禁',
          proposal: '锁死依赖完整哈希树，任何 PR 含硬编码 Token / Private Key 直接阻断合并。',
          verdict: 'keep',
          feedback: '精准有效！防止锁文件悄悄被替换恶意小版本，同时从源头拦截密钥落库。',
        },
        {
          id: 'reject-vite-secret',
          title: '为了方便同步 Worker，把 GITHUB_CLIENT_SECRET 填进 `VITE_GITHUB_SECRET`',
          proposal: '这样前端组件可以直接读 import.meta.env 验证请求签名。',
          verdict: 'reject',
          feedback:
            '必须立即驳回！`VITE_` 前缀变量会在 Vite 构建时直接原样内联进浏览器公开 JS 源码，等于对全世界明文广播密钥。',
        },
        {
          id: 'simplify-private-registry',
          title: '只有 1 人的开源学习项目自建全量 Nexus 镜像库与人工逐行审查 400 个间接依赖',
          proposal: '全部三方源码手工审查完才允许安装。',
          verdict: 'simplify',
          feedback:
            '严重超出个人成本承载！应精简为：锁文件 + 开启 SCA（Dependabot/audit）+ 对新引入直接依赖核对仓库真实维护者与周下载量。',
          recommendedFix: '坚持 frozen-lockfile + CI 漏洞扫描 + 仅手工核验新增直接依赖名拼写。',
        },
      ],
    },
    {
      id: 'code-secret-scanner',
      kind: 'code',
      title: '动手实现：简易提交前密钥与高危前端暴露检测器',
      prompt:
        '编写 `find_secret_leaks(lines)` / `findSecretLeaks(lines)`，检测文本行中两类高危隐患：1）包含已知真实密钥前缀 `sk_live_`、`ghp_`、`AKIA` 或 `BEGIN OPENSSH PRIVATE KEY`；2）Vite 公开变量错误命名（以 `VITE_` 开头却同时含 `SECRET`、`PASSWORD` 或 `PRIVATE_KEY`）。返回命中的行索引列表（从 0 开始，升序去重）。注意：测试包含公开示例值 `sk_test_safe` 不应误报！',
      hints: [
        '敏感关键字集合可拆分为两部分：常见真实密钥前缀 + /^VITE_[A-Z0-9_]*(SECRET|PASSWORD|PRIVATE_KEY)\\b/i。',
        '注意测试要求 `sk_test_` 不误报，所以只匹配 `sk_live_` 而不是笼统匹配 `sk_`。',
      ],
      python: {
        starter: `def find_secret_leaks(lines: list[str]) -> list[int]:
    # TODO: 返回存在密钥或前端不安全 SECRET 暴露的行下标列表
    return []
`,
        tests: `sample = [
    "VITE_SYNC_API_URL=https://sync.example.com",
    "STRIPE_KEY=sk_test_safe_placeholder",
    "STRIPE_KEY=sk_live_51HabcRealSecret",
    "VITE_GITHUB_SECRET=abc123",
    "GH_TOKEN=ghp_1234567890abcdef",
    "-----BEGIN OPENSSH PRIVATE KEY-----",
]
assert find_secret_leaks(sample) == [2, 3, 4, 5], f"got {find_secret_leaks(sample)}"
assert find_secret_leaks(["PORT=3000", "NODE_ENV=production"]) == []
`,
        solution: `import re

SECRET_PATTERNS = [
    re.compile(r"sk_live_[A-Za-z0-9]+"),
    re.compile(r"ghp_[A-Za-z0-9]+"),
    re.compile(r"AKIA[0-9A-Z]{16}"),
    re.compile(r"BEGIN OPENSSH PRIVATE KEY"),
    re.compile(r"VITE_[A-Z0-9_]*(?:SECRET|PASSWORD|PRIVATE_KEY)\\s*="),
]


def find_secret_leaks(lines: list[str]) -> list[int]:
    flagged: list[int] = []
    for idx, line in enumerate(lines):
        if any(p.search(line) for p in SECRET_PATTERNS):
            flagged.append(idx)
    return flagged
`,
      },
      js: {
        starter: `function findSecretLeaks(lines) {
  // TODO: 返回存在密钥或前端不安全 SECRET 暴露的行下标列表
  return [];
}
`,
        tests: `const sample = [
  'VITE_SYNC_API_URL=https://sync.example.com',
  'STRIPE_KEY=sk_test_safe_placeholder',
  'STRIPE_KEY=sk_live_51HabcRealSecret',
  'VITE_GITHUB_SECRET=abc123',
  'GH_TOKEN=ghp_1234567890abcdef',
  '-----BEGIN OPENSSH PRIVATE KEY-----',
];
const got = findSecretLeaks(sample);
if (JSON.stringify(got) !== JSON.stringify([2, 3, 4, 5])) {
  throw new Error('Expected [2,3,4,5], got ' + JSON.stringify(got));
}
if (findSecretLeaks(['PORT=3000']).length !== 0) {
  throw new Error('Unexpected false positive');
}
`,
        solution: `const SECRET_PATTERNS = [
  /sk_live_[A-Za-z0-9]+/,
  /ghp_[A-Za-z0-9]+/,
  /AKIA[0-9A-Z]{16}/,
  /BEGIN OPENSSH PRIVATE KEY/,
  /VITE_[A-Z0-9_]*(?:SECRET|PASSWORD|PRIVATE_KEY)\\s*=/,
];

function findSecretLeaks(lines) {
  const flagged = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (SECRET_PATTERNS.some((p) => p.test(lines[i]))) {
      flagged.push(i);
    }
  }
  return flagged;
}
`,
      },
    },
    {
      id: 'recall-secrets',
      kind: 'recall',
      title: '遮蔽回忆：供应链与防泄露核心步骤',
      prompt: '开启遮蔽开关，自测能否脱口复述三条硬纪律：',
      checklist: [
        '一旦误推生产密钥到 Git 历史，第一时间应该做什么？为什么只 delete 并补新 commit 没用？',
        '前端构建工具为什么绝对不能把机密放在 VITE_ / NEXT_PUBLIC_ 变量下？',
        '锁文件与 `--frozen-lockfile` 怎样阻止隐蔽供应链投毒？',
      ],
    },
    {
      id: 'transfer-ci-token',
      kind: 'transfer',
      title: '跨情境迁移：开源 PR 流水线暴露 Secrets 的风险',
      scenario:
        '你给开源仓库配置 GitHub Actions 时用了 `pull_request_target` 触发，并在工作流里运行了来自外部 Fork PR 提交修改后的 `npm test`，还顺便挂载了仓库部署 Token。',
      prompt: '外部贡献者要怎么白嫖拿走你的部署 Token？',
      options: [
        {
          id: 'opt-pr-target-rce',
          label:
            '在 Fork 的 PR 里直接往 test/ 脚本写一行 `curl` 把 `env.DEPLOY_TOKEN` 发走，流水线会在高权限上下文执行不可信 PR 代码！',
          feedback:
            '极其精准！`pull_request_target` 拥有写权限和 Secrets，绝不能检出并运行未审核外部 Fork 的可执行脚本/测试。',
        },
        {
          id: 'opt-github-hides',
          label: 'GitHub 会自动加密环境变量，进程代码里读不到',
          feedback: 'GitHub 只会尝试打码日志输出，运行中的子进程依然拥有完整的明文环境变量读写权！',
        },
      ],
      answer: 'opt-pr-target-rce',
    },
  ],
  review: {
    prompt: '离开本课前最后巩固两点供应链防线：',
    checklist: [
      '已入库密钥立即吊销轮换而非仅删文件',
      '绝不向前端打包环境或不可信 PR 运行时传递秘钥',
    ],
    questions: [
      {
        id: 'q-leak-order',
        prompt: '发现刚推送到 GitHub 公开库的某 commit 包含生产 API Key，正确的第一反应是？',
        options: [
          {
            id: 'a-revoke',
            label: '立即去 API 平台吊销并轮换新 Key，然后再清理 Git 历史与扫描审计',
            feedback: '唯一正确次序：从泄露那秒起旧 Key 就已是公开态。',
          },
          {
            id: 'a-revert',
            label: '马上运行 git revert 后 force push 就高枕无忧',
            feedback: '自动化爬虫可能在数秒内抓走并缓存记录。',
          },
        ],
        answer: 'a-revoke',
      },
      {
        id: 'q-lockfile',
        prompt: 'CI 安装依赖时为什么要求 `pnpm install --frozen-lockfile`？',
        options: [
          {
            id: 'a-pin',
            label: '确保 CI 装出与本地锁文件哈希完全一致的依赖版本，拒绝暗自升级篡改',
            feedback: '准确！保障可重现构建与校验一致性。',
          },
          {
            id: 'a-skip',
            label: '为了完全不下载 node_modules',
            feedback: 'CI 仍需拉包安装，frozen-lockfile 是拒绝悄悄改写锁文件与跳过版本校验。',
          },
        ],
        answer: 'a-pin',
      },
    ],
  },
  evidence: {
    task: '跑通 `find_secret_leaks` 双语正则扫描，并能精准驳回公开环境变量透传与不安全 CI 配置。',
    checklist: ['Python / JS 密钥检测器测试通过', '清晰区分 `sk_test_` 占位与真实 Secret 模式'],
  },
  sources: ['owasp-top-10', 'mit-missing-semester'],
  updatedAt: '2026-12-17',
};

export default lesson;
