import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'git-internals-branching',
  scenario:
    '以前改网页时你习惯复制出 `project-final`、`project-v2`、`project-bak` 一堆文件夹，硬盘瞬间爆满还分不清改了哪行；切到 Git 后在 500MB 仓库敲 `git branch feat-login`，0.01 秒就建好分支。可某天你为了回看旧版本直接 `git checkout` 了一串哈希提交并顺手改完提交 3 次，切回 `main` 后发现那 3 次工作在 `git log` 里彻底“消失”了。',
  objectives: [
    {
      text: '破除“Git 存补丁 / 分支是完整拷贝目录”的直觉误区，看清 Blob / Tree / Commit 快照有向无环图与 HEAD 指针机制',
      evidence:
        '在 git-dag 模拟器操作分支切换，并在 Python / JS 代码中实现从 refs 出发识别悬空提交的 DAG 追踪器',
    },
    {
      text: '辨别游离 HEAD（detached HEAD）与常规分支提交的本质区别，防范切回分支后“看似丢提交”的事故',
      evidence: '在真实告警现场定位游离指针孤立提交，并用创建分支指针的方式零损失找回工作成果',
    },
  ],
  activities: [
    {
      id: 'predict-git-branch-speed',
      kind: 'predict',
      title: '先猜一猜：500MB 仓库新建分支为什么只要 5 毫秒？',
      prompt:
        '你的全栈仓库已经有 2 万个文件、总体积约 500MB。当你在终端执行 `git branch feat-login`（或 `git switch -c feat-login`）时，为什么不需要等几分钟拷贝文件，几乎瞬间就完成了？',
      options: [
        {
          id: 'opt-copy-files',
          label: 'Git 在后台偷偷按多线程把 2 万个文件完整复制到了另一个隐藏目录里',
          feedback:
            '如果真的复制 500MB 文件，建 10 个分支就会立刻吃掉 5GB 硬盘，也绝对不可能在几毫秒内完成。',
        },
        {
          id: 'opt-diff-only',
          label: 'Git 根本不保存文件内容，只存空文本补丁，新建分支等于建了个空 txt',
          feedback:
            '常见误解！Git 内部模型存的是每次提交的完整目录快照（Tree + Blob 内容寻址复用），只是相同文件不会重复存储；建分支快则是因为分支本身另有玄机。',
        },
        {
          id: 'opt-pointer-file',
          label:
            'Git 分支本质只是一个写着 40 位提交哈希（SHA）的 41 字节小标签文件，新建分支只是新贴了一张便利贴指向当前 Commit',
          feedback:
            '完全正确！`.git/refs/heads/feat-login` 里真的只有一行 40 字符的提交 SHA 哈希加换行符，切分支只是改写 `HEAD` 指向哪张便利贴并同步工作区变更。',
        },
      ],
      answer: 'opt-pointer-file',
    },
    {
      id: 'explain-git-objects',
      kind: 'explain',
      title: '机制拆解：拍立得快照相册（Blob / Tree / Commit）与便利贴指针',
      blocks: [
        {
          type: 'text',
          text: '把 Git 想象成一套**按内容编号的拍立得相册 + 彩色便利贴**，而不是 Word 的“修订对比记录”。每次 `git commit` 拍下整个项目此刻的快照，但**只要文件内容没变，就只存一份共享底片**。支撑这套魔法的底层对象只有三种，再加上两个可移动的指针：',
        },
        {
          type: 'list',
          ordered: false,
          items: [
            '**Blob（文件底片）**：按文件内容算出哈希 ID 存进 `.git/objects`。两个文件哪怕在不同文件夹、只要内容一字不差，就只存同一个 Blob。',
            '**Tree（目录清单）**：记录当前目录里“哪个文件名对应哪个 Blob 哈希、哪个子目录对应哪个子 Tree”。',
            '**Commit（提交快照卡）**：指向顶层 Tree 哈希，并附带 `parent`（指向上一个 Commit 的指针）、作者与提交说明——一条条 `parent` 串联起整张有向无环图（DAG）。',
            '**Branch 与 HEAD（便利贴指针）**：`main`、`feature` 这些分支只是贴在某个 Commit 上的可移动便利贴；`HEAD` 则是“你此刻正站在哪”的当前视角指针——平时 `HEAD` 指着分支名（如 `ref: refs/heads/main`），提交时分支便利贴会自动跟着往前移。',
          ],
        },
        {
          type: 'flow',
          caption: '从改代码到快照指针前移的底层链路',
          nodes: [
            '工作区改好 src/app.ts',
            'git add 生成新 Blob 写入暂存区 (Index)',
            'git commit 固化新 Tree 与 Commit (parent 指向原 Commit)',
            '当前分支指针前移到新 Commit（HEAD 随分支前进）',
          ],
        },
        {
          type: 'text',
          text: '当你直接 `git checkout <某个历史SHA>` 时，**`HEAD` 摘掉了分支便利贴，直接站到了那张老照片上**——这就叫**游离 HEAD（detached HEAD）**。此时再做提交，新 Commit 虽然真真切切写进了 `.git/objects`，却没有任何分支便利贴挂在它身上；一旦切回 `main`，这几个新 Commit 就成了悬空节点（在垃圾回收宽限期前依然完好存在，只是 `git log main` 顺着 `main` 的父链摸不到它们）。',
        },
        {
          type: 'compare',
          left: {
            title: 'Git 快照与指针真相',
            items: [
              '分支只是 41 字节哈希引用，创建/切换几乎零成本',
              'Commit 一旦生成即不可变，旧提交快照永久冻结',
              '切分支时无主提交仍在对象库里等待 GC 前打捞',
            ],
          },
          right: {
            title: '新手高频直觉误区',
            items: [
              '以为建 20 个分支会复制 20 份源代码',
              '以为在新提交删掉文件就能抹去老提交里的大文件或密钥',
              '看到 detached HEAD 切回 main 后没见提交，误以为文件永久销毁而直接删库重来',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：1）因为每个 Commit 都是不可变历史快照，**一旦把 200MB 视频、打包目录 `dist/` 或含密码的 `.env` 提交进历史，后面再补一次 `git rm` 提交根本无法缩小仓库或消除泄露**——老 Commit 的 Tree 依然死死拽着那个 Blob；2）绝不要长期在 detached HEAD 状态开发而不打分支标签，否则过几周 `git gc` 清理悬空对象时真的会回收丢失。',
        },
      ],
    },
    {
      id: 'sim-git-branching',
      kind: 'simulator',
      title: '动手推演：在 Git DAG 模拟器观察分支指针移动与悬空节点',
      simulator: 'git-dag',
      presetId: 'git-branch-normal',
      failureMode: 'git-detached-reset',
      prompt:
        '在常态模式下依次点击 `checkout main`、`git commit`、`checkout feature`、`git commit`，观察两个分支便利贴如何各自顺着 `parent` 生长而不打架；最后再点击 `git merge feature` 生成双父节点合流提交，并切换顶部「故障注入：误 reset 丢提交」观察指针回退后节点变红（悬空但仍在 `.git`）的样子。',
      explorationGoal:
        '亲眼确认分支只是指向 SHA 的指针、合流提交拥有双父指针（parent + secondParent），以及被撤回指针的提交对象依然留在本地。',
    },
    {
      id: 'code-git-dag-walker',
      kind: 'code',
      title: '动手实现：Git 提交 DAG 祖先追溯与“悬空孤儿提交”扫描器',
      prompt:
        '用代码亲手写一遍 Git 垃圾回收（`git gc`）前的核心判断逻辑！给定提交有向无环图 `commits`（字典/对象：`sha -> 父提交列表`，根提交父列表为空 `[]`，合并提交有两个父 SHA）以及当前所有活动引用 `refs`（如 `{"main": "c4", "feat": "c5"}`）：实现 `find_unreachable_commits(commits, refs)` / `findUnreachableCommits(commits, refs)`，从所有 `refs` 指向的提交出发沿着父指针向上遍历（注意用已访问集合避免重复遍历合并环路，并忽略不在 `commits` 中的无效 ref），返回所有**无法从任何分支/标签抵达的悬空提交 SHA**（按字典序升序排列）。',
      hints: [
        '准备一个队列/栈与 `visited` 集合：先把 `refs` 中存在于 `commits` 里的全部起点 SHA 放进队列。',
        '循环弹出当前 `sha`，遍历它的 `parents` 列表：只要父 SHA 存在于 `commits` 且尚未访问过，就加入 `visited` 并入队继续往上追溯。',
        '遍历完成后，找出 `commits` 所有键里不在 `visited` 中的 SHA，排序后返回即可。',
      ],
      python: {
        starter: `def find_unreachable_commits(
    commits: dict[str, list[str]],
    refs: dict[str, str],
) -> list[str]:
    # TODO: 从 refs 出发顺着父指针遍历可达提交，返回按字母序排列的悬空（不可达）SHA 列表
    return []
`,
        tests: `dag = {
    "a1": [],
    "b2": ["a1"],
    "c3": ["b2"],
    "d4": ["b2"],
    "m5": ["c3", "d4"],
    "orphan1": ["b2"],
    "orphan2": ["orphan1"],
}

# main 指向合并节点 m5 时，a1/b2/c3/d4/m5 全部可达，orphan1 与 orphan2 悬空
assert find_unreachable_commits(dag, {"main": "m5"}) == ["orphan1", "orphan2"]

# 若在 detached 救援后补了一个分支指针指回 orphan2，则全部节点都重新可达
assert find_unreachable_commits(dag, {"main": "m5", "rescue": "orphan2"}) == []

# 若只保留指向 b2 的分支，c3/d4/m5/orphan1/orphan2 全都成为悬空提交
assert find_unreachable_commits(dag, {"main": "b2"}) == ["c3", "d4", "m5", "orphan1", "orphan2"]

# 无有效引用时所有提交均不可达
assert find_unreachable_commits(dag, {"broken": "missing"}) == [
    "a1",
    "b2",
    "c3",
    "d4",
    "m5",
    "orphan1",
    "orphan2",
]
`,
        solution: `def find_unreachable_commits(
    commits: dict[str, list[str]],
    refs: dict[str, str],
) -> list[str]:
    visited: set[str] = set()
    stack: list[str] = []

    for sha in refs.values():
        if sha in commits and sha not in visited:
            visited.add(sha)
            stack.append(sha)

    while stack:
        cur = stack.pop()
        for parent in commits[cur]:
            if parent in commits and parent not in visited:
                visited.add(parent)
                stack.append(parent)

    return sorted(sha for sha in commits if sha not in visited)
`,
      },
      js: {
        starter: `function findUnreachableCommits(commits, refs) {
  // TODO: 从 refs 出发沿父指针遍历可达提交，返回按字典序排序的悬空 SHA 数组
  return [];
}
`,
        tests: `const dag = {
  a1: [],
  b2: ['a1'],
  c3: ['b2'],
  d4: ['b2'],
  m5: ['c3', 'd4'],
  orphan1: ['b2'],
  orphan2: ['orphan1'],
};

const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

if (!eq(findUnreachableCommits(dag, { main: 'm5' }), ['orphan1', 'orphan2'])) {
  throw new Error('Expected orphan1 and orphan2 unreachable from m5');
}
if (!eq(findUnreachableCommits(dag, { main: 'm5', rescue: 'orphan2' }), [])) {
  throw new Error('Expected all commits reachable after adding rescue branch');
}
if (
  !eq(findUnreachableCommits(dag, { main: 'b2' }), [
    'c3',
    'd4',
    'm5',
    'orphan1',
    'orphan2',
  ])
) {
  throw new Error('Expected descendants unreachable when main moves back to b2');
}
if (
  !eq(findUnreachableCommits(dag, { broken: 'missing' }), [
    'a1',
    'b2',
    'c3',
    'd4',
    'm5',
    'orphan1',
    'orphan2',
  ])
) {
  throw new Error('Expected all commits unreachable when refs are missing');
}
`,
        solution: `function findUnreachableCommits(commits, refs) {
  const visited = new Set();
  const stack = [];

  for (const sha of Object.values(refs)) {
    if (Object.hasOwn(commits, sha) && !visited.has(sha)) {
      visited.add(sha);
      stack.push(sha);
    }
  }

  while (stack.length > 0) {
    const cur = stack.pop();
    const parents = commits[cur] || [];
    for (const parent of parents) {
      if (Object.hasOwn(commits, parent) && !visited.has(parent)) {
        visited.add(parent);
        stack.push(parent);
      }
    }
  }

  return Object.keys(commits)
    .filter((sha) => !visited.has(sha))
    .sort();
}
`,
      },
    },
    {
      id: 'incident-detached-head',
      kind: 'incident',
      title: '现场排障：游离 HEAD 上写完代码切回 main，提交“失踪”了？',
      prompt: '查看终端历史记录和仓库状态，选出零损失救回代码的正确动作：',
      service: 'local-git-workspace',
      metrics: [
        { label: '当前 HEAD', value: 'main (d4e5f6)', tone: 'warn' },
        { label: '工作区未保存修改', value: '0 个文件', tone: 'ok' },
        { label: '.git 对象库', value: '完好未运行 gc', tone: 'ok' },
      ],
      logs: [
        {
          time: '15:10:02',
          level: 'INFO',
          message: "git checkout a1b2c3 -> You are in 'detached HEAD' state.",
        },
        {
          time: '15:28:40',
          level: 'INFO',
          message: 'git commit -m "fix: token expiry check" -> [detached HEAD 7f8e9a]',
        },
        {
          time: '15:29:10',
          level: 'WARN',
          message:
            'git switch main -> Warning: you are leaving 1 commit behind, not connected to any of your branches: 7f8e9a',
        },
        {
          time: '15:30:05',
          level: 'ERROR',
          message: 'git log main -> 7f8e9a not found in main branch history!',
        },
      ],
      options: [
        {
          id: 'opt-branch-rescue',
          label:
            '提交 7f8e9a 仍在本地 .git 对象库里，立即执行 git branch fix-token 7f8e9a（或 git switch -c）把分支便利贴重新贴上去',
          feedback:
            '精准救回！只要在终端警示或 reflog 里拿到 7f8e9a，给它补上一条新分支指针就立刻恢复完整可合并状态，一行代码也不会丢。',
        },
        {
          id: 'opt-git-reinit',
          label: '删除 .git 目录重新执行 git init，再手动回想刚改了什么代码重写一遍',
          feedback:
            '绝对别删 `.git`！你的快照 7f8e9a 正在 `.git/objects` 里完好躺着，删掉 `.git` 才是真把历史连根销毁。',
        },
        {
          id: 'opt-pull-origin',
          label: '执行 git pull --rebase origin main 把远端代码拉下来就会自动出现 7f8e9a',
          feedback: '你还没把 7f8e9a 推到远端过，`origin/main` 根本不知道这个本地游离提交的存在。',
        },
      ],
      answer: 'opt-branch-rescue',
    },
    {
      id: 'recall-git-internals',
      kind: 'recall',
      title: '遮蔽回忆：不用参考图复述 Git 底层对象与指针',
      prompt: '开启顶部「遮蔽讲解」开关，对照三题检查自己是否真的吃透了机制：',
      checklist: [
        'Blob、Tree、Commit 三种对象各自负责存什么？为什么切 50 个分支几乎不涨磁盘占用？',
        '普通状态下 `HEAD -> main -> Commit` 是两级指针，detached HEAD 时发生了什么变化？',
        '为什么往 Git 误提交一个大文件后再新交一次 `git rm` 提交，仓库体积依然没有变小？',
      ],
    },
    {
      id: 'transfer-git-repo-bloat',
      kind: 'transfer',
      title: '跨情境迁移：误传 200MB 数据库备份后删掉文件，为什么克隆依然慢？',
      scenario:
        '实习生昨天在提交 `C2` 不小心把一个 200MB 的 `dump.sql` 推上了团队仓库，随后在今天提交 `C3` 运行 `git rm dump.sql && git commit` 删掉了它。可大家今天 `git clone` 新拉仓库时仍然需要下载 205MB，CI 每次拉代码照样耗时 3 分钟。',
      prompt: '根本原因是什么？工程上应如何真正根治？',
      options: [
        {
          id: 'opt-immutable-history',
          label:
            'C2 快照对象永久留在主分支父链上并引用着该 200MB Blob；必须用历史重写工具（如 git filter-repo）从所有提交 Tree 彻底剥离并强制同步清理，同时加进 .gitignore',
          feedback:
            '一针见血！因为 Commit C3 只是在 C3 的目录清单里移除了文件，C2 的快照依然是历史链路一部分；只有重写剥离历史对象并配合 GC 才能瘦身。',
        },
        {
          id: 'opt-commit-empty',
          label: '因为删掉后只多做了一次提交，再连续提交 5 次空快照就会把 C2 自动挤出去',
          feedback: 'Git 的提交链永远不会“自动挤掉老提交”，只要分支可达就会永久下载完整历史快照。',
        },
        {
          id: 'opt-checkout-new',
          label: '在 C3 上新建一个叫 prod 的分支并删掉 main 分支就能让 200MB 消失',
          feedback:
            '新建分支只是多贴一张指向 C3 的指针，C3 的 `parent` 照样连着 C2，200MB 对象依旧随历史一同被下载。',
        },
      ],
      answer: 'opt-immutable-history',
    },
  ],
  review: {
    prompt: '离开本课前最后巩固两条 Git 底层指针直觉：',
    checklist: [
      '知道分支和 HEAD 本质上是指针，切分支只移动指针并更新差异工作区',
      '记住 Commit 不可变规律：大文件/密钥进历史不能靠下一笔普通删除掩盖',
    ],
    questions: [
      {
        id: 'q-git-branch-content',
        prompt: '在仓库目录下打开 `.git/refs/heads/main` 文件，里面实际存的是什么？',
        options: [
          {
            id: 'a-sha-line',
            label: '当前 main 分支最新那个 Commit 对象的 40 位十六进制 SHA 哈希值',
            feedback: '完全正确！所以建分支本质是写入一个几十字节的文本文件，快到几乎无感。',
          },
          {
            id: 'a-all-files',
            label: 'main 分支上全部源代码文件打包后的压缩二进制',
            feedback: '文件底片都存在 `.git/objects` 里，分支引用文件本身只有一行 SHA 哈希。',
          },
        ],
        answer: 'a-sha-line',
      },
      {
        id: 'q-git-detached-fix',
        prompt:
          '当你意外在 detached HEAD 状态下做了一个提交 `9f8e7d`，准备切回 main 前应如何保住它？',
        options: [
          {
            id: 'a-new-branch',
            label:
              '原地执行 `git switch -c temp-fix`（或 `git branch temp-fix`）给该提交挂上一条分支指针',
            feedback:
              '精准无误！挂上分支标签后，该提交就重新变成可达状态，再切回 main 也能随时 merge 回来。',
          },
          {
            id: 'a-stash',
            label: '直接运行 `git checkout main` 再运行 `git stash pop`',
            feedback:
              '`git stash` 只管工作区/暂存区未提交的草稿，已经 `git commit` 的游离提交不在 stash 栈里。',
          },
        ],
        answer: 'a-new-branch',
      },
    ],
  },
  evidence: {
    task: '在 `git-dag` 模拟器演练分支指针切换、双父节点 merge 与悬空节点救援，并跑通 Python / JS 悬空提交识别代码检查。',
    checklist: [
      '完成至少一次正常提交合流与一次故障指针现象观察',
      'Python / JS `find_unreachable_commits` 全部边界断言通过',
      '能脱口讲出为何误删文件后补充一次 git rm 无法清除历史记录',
    ],
  },
  sources: ['pro-git', 'mit-missing-semester'],
  updatedAt: '2026-12-17',
};

export default lesson;
