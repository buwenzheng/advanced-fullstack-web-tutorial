import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'cli-shell-filesystem',
  scenario:
    '你刚把项目推上云主机准备首次部署：自己在本地跑得好好的，连上服务器执行 `./deploy.sh` 却先报 `node: command not found`，紧接着拉代码又被 `ssh` 一句 `WARNING: UNPROTECTED PRIVATE KEY FILE! (Permissions 0777)` 直接拒连，旁边的 `.env` 文件还被同机其他账户一眼读光。',
  objectives: [
    {
      text: '分清当前工作目录、PATH 查找路径与八进制文件权限三位数字的真实含义',
      evidence: '在虚拟 Shell 沙箱修复权限与 PATH 故障，并完成权限/PATH 解析函数的代码断言',
    },
    {
      text: '建立环境变量隔离、最小权限原则与管道组合排障的第一反应',
      evidence: '在无提示回忆中说清为何私钥必须 600、以及绝不能随手 chmod 777 的边界',
    },
  ],
  activities: [
    {
      id: 'predict-path',
      kind: 'predict',
      title: '先猜一猜：Node 明明装好了，为何终端说找不到？',
      prompt:
        '你在服务器刚把编译好的 `node` 可执行文件放进了 `/usr/local/bin/node`，权限也是可执行的 `755`。切回 `/home/dev/app` 目录后敲 `node -v`，终端却报错 `node: command not found`。最可能的原因是什么？',
      options: [
        {
          id: 'opt-cwd',
          label: '必须先用 cd 切进 /usr/local/bin 目录才能运行 node',
          feedback:
            '不需要！平时你在任意目录都能直接运行 git 或 python，就是因为它们所在的目录被登记在通讯录里。',
        },
        {
          id: 'opt-path',
          label: '环境变量 PATH 里漏掉了 /usr/local/bin，Shell 只会按 PATH 顺序去翻列表里的目录',
          feedback:
            '完全正确！Shell 出于速度与安全考虑，绝不会满硬盘地毯式搜索，只会按冒号分隔的 PATH 清单依次查找。',
        },
        {
          id: 'opt-chmod-777',
          label: '因为文件权限不是 777，Linux 只允许 777 的程序全局运行',
          feedback:
            '777 是允许“任何人修改你的程序”，极度危险！执行脚本只需属主或对应角色有 x 执行位（如 755 或 700）即可。',
        },
      ],
      answer: 'opt-path',
    },
    {
      id: 'explain-shell',
      kind: 'explain',
      title: '机制拆解：快递柜路径、通讯录 PATH 与三把权限钥匙',
      blocks: [
        {
          type: 'text',
          text: '很多前端新手害怕黑色终端，其实是缺少一张脑内地图。整套 POSIX 文件与命令查找只依赖三个极朴素的规则：第一，所有路径不是从总根目录 `/` 出发的“绝对地址”，就是从你当前站立位置 `pwd` 出发的“相对地址”；第二，你敲一个不带斜杠的命令名（例如 `node`），Shell 会拿着 `PATH` 这份冒号分隔的通讯录从左往右找，找到第一个同名可执行文件就停下执行。',
        },
        {
          type: 'flow',
          caption: 'Shell 解析命令的真实流转链路',
          nodes: [
            '输入命令 (如 node 或 ./deploy.sh)',
            '是否带路径斜杠?',
            '若带斜杠：按 pwd 解析相对/绝对路径并查 x 位',
            '若不带斜杠：按 PATH 从左到右遍历目录',
            '命中首个可执行文件并拉起子进程（继承 env）',
          ],
        },
        {
          type: 'text',
          text: '第三是三组权限钥匙：八进制三位数字如 `600` 或 `755`，依次代表 **属主(User) · 同组(Group) · 其他人(Other)**。每一位的数字都是 `读(r)=4`、`写(w)=2`、`执行(x)=1` 相加的结果。所以 `600 = 属主可读可写(4+2)、其余人一概不可见(0)`；`755 = 属主读写执行(7)、其他人只能读和执行(5)`。',
        },
        {
          type: 'compare',
          left: {
            title: '安全稳妥做法',
            items: [
              'SSH 私钥与 .env 锁死 600（仅属主读写）',
              '部署脚本设为 755 或 700，明确 PATH',
              '用 cat app.log | grep ERROR | head 管道精准筛选',
            ],
          },
          right: {
            title: '线上经典翻车陷阱',
            items: [
              '报错 Permission denied 就闭眼 chmod -R 777',
              '把含密钥的 .env 放进 public/ 或 Git 仓库',
              '在多个目录装不同版本二进制导致 PATH 影子覆盖',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式红线：永远不要用 `chmod 777` 当“万能权限解药”。一旦私钥或环境变量文件被设成 `777` 或 `644`，同一台机器上的任何低权限进程、被攻破的第三方插件都能直接读取或篡改你的密钥。OpenSSH 客户端正是为了防你自毁，遇到私钥 `group/other > 0` 会直接硬拒绝连接。',
        },
      ],
    },
    {
      id: 'sim-cli-sandbox',
      kind: 'simulator',
      title: '动手排障：在虚拟 Shell 沙箱里修好私钥、脚本与 PATH',
      simulator: 'cli-shell-sandbox',
      presetId: 'shell-normal',
      failureMode: 'shell-perm-leak',
      prompt:
        '点击右上角「故障注入：权限过宽 + PATH 缺失」，分别运行 `ssh-check`、`which node` 和 `./deploy.sh` 观察三种报错，再用 `chmod` 与 `export PATH=...` 修通全链路并生成模拟快照。',
      explorationGoal:
        '在故障模式下分别把私钥权限修到 600、赋予 deploy.sh 可执行位 755，并将 /usr/local/bin 加入 PATH，直到 `./deploy.sh` 与 `ssh-check` 均输出正常。',
    },
    {
      id: 'incident-deploy',
      kind: 'incident',
      title: '线上事故定位：深夜 CI 发布脚本连环失败',
      prompt: '根据发布机监控与标准错误输出，选出最直接的根因与修复顺序：',
      service: 'ci-runner-prod-02',
      metrics: [
        { label: 'SSH 状态', value: 'Exit 255', tone: 'error' },
        { label: '私钥文件模式', value: '0777 (root/dev)', tone: 'error' },
        { label: 'PATH', value: '/usr/bin:/bin', tone: 'warn' },
      ],
      logs: [
        {
          time: '00:12:04',
          level: 'ERROR',
          message: "Permissions 0777 for '/home/dev/.ssh/id_ed25519' are too open.",
        },
        {
          time: '00:12:05',
          level: 'WARN',
          message: 'Ignored private key; fallback password auth disabled.',
        },
        {
          time: '00:12:09',
          level: 'ERROR',
          message: './deploy.sh: line 4: node: command not found (/usr/local/bin/node exists)',
        },
      ],
      options: [
        {
          id: 'opt-fix-perms-path',
          label: '先将私钥收回为 chmod 600 ~/.ssh/id_ed25519，并把 /usr/local/bin 补入 PATH',
          feedback:
            '精准命中两处根因！前者解除 OpenSSH 安全拒绝，后者让子进程 Shell 能按 PATH 定位 /usr/local/bin/node。',
        },
        {
          id: 'opt-disable-ssh-check',
          label: '直接把整个 /home/dev 目录改成 chmod 777 让所有脚本都有权访问',
          feedback:
            '南辕北辙！权限过宽正是 SSH 拒连的原因，扩成 777 只会让同机所有进程拿到你的私密凭据。',
        },
        {
          id: 'opt-reinstall-os',
          label: '重装操作系统并用 root 用户跑所有业务进程',
          feedback:
            '不仅无法解决非交互式 PATH 配置，用 root 跑应用还会把一次 RCE 漏洞直接升级成整机接管。',
        },
      ],
      answer: 'opt-fix-perms-path',
    },
    {
      id: 'code-path-perm',
      kind: 'code',
      title: '动手实现：命令路径解析器与密钥权限门禁检查',
      prompt:
        '用代码巩固两个日常运维核心判断：1）`has_safe_secret_mode(mode)` / `hasSafeSecretMode(mode)` 判断三位八进制权限是否安全（仅属主可读或读写 `mode[0] in 4..7` 且同组与所有人权限均为 `0`）；2）`resolve_bin(path_env, installed_bins, cmd)` / `resolveBin(...)` 模拟 Shell 按 `PATH` 从左到右匹配已安装可执行文件路径（未命中返回 None / null）。',
      hints: [
        '三位权限字符串需先校验长度等于 3 且每位是 0-7 的数字。',
        '同组与其他人无任何权限意味着后两位必须完全等于 "00"，第一位至少包含读权限 (>= 4，通常 4 或 6)。',
        'PATH 拆分时用 ":" 切分，跳过空字符串，按顺序检查 `${dir.replace(/\\/$/, "")}/${cmd}` 是否在已安装列表中。',
      ],
      python: {
        starter: `def has_safe_secret_mode(mode: str) -> bool:
    # TODO: 校验 3 位八进制权限字符串（如 "600" / "400" 为安全，"644" / "777" / "000" 不安全）
    return False


def resolve_bin(path_env: str, installed_bins: list[str], cmd: str) -> str | None:
    # TODO: 按 PATH 冒号列表从左到右查找第一个存在的 cmd 完整路径
    return None
`,
        tests: `assert has_safe_secret_mode("600") is True, "600 should be safe"
assert has_safe_secret_mode("400") is True, "400 should be safe"
assert has_safe_secret_mode("644") is False, "644 leaks to group/other"
assert has_safe_secret_mode("777") is False, "777 must fail"
assert has_safe_secret_mode("000") is False, "000 unreadable"
assert has_safe_secret_mode("999") is False, "invalid octal"

bins = ["/usr/local/bin/node", "/usr/bin/node", "/usr/bin/git"]
assert resolve_bin("/usr/local/bin:/usr/bin", bins, "node") == "/usr/local/bin/node"
assert resolve_bin("/usr/bin:/usr/local/bin", bins, "node") == "/usr/bin/node"
assert resolve_bin(":/bin:", bins, "node") is None
assert resolve_bin("/usr/local/bin:/usr/bin", bins, "python") is None
`,
        solution: `def has_safe_secret_mode(mode: str) -> bool:
    if len(mode) != 3 or any(ch < "0" or ch > "7" for ch in mode):
        return False
    owner = int(mode[0])
    return owner >= 4 and mode[1] == "0" and mode[2] == "0"


def resolve_bin(path_env: str, installed_bins: list[str], cmd: str) -> str | None:
    installed_set = set(installed_bins)
    for raw_dir in path_env.split(":"):
        clean_dir = raw_dir.rstrip("/")
        if not raw_dir:
            continue
        candidate = f"{clean_dir}/{cmd}" if clean_dir else f"/{cmd}"
        if candidate in installed_set:
            return candidate
    return None
`,
      },
      js: {
        starter: `function hasSafeSecretMode(mode) {
  // TODO: 校验 3 位八进制权限字符串（如 "600" / "400" 为安全）
  return false;
}

function resolveBin(pathEnv, installedBins, cmd) {
  // TODO: 按 PATH 冒号列表从左到右查找第一个存在的 cmd 完整路径
  return null;
}
`,
        tests: `if (hasSafeSecretMode('600') !== true) throw new Error('600 should be safe');
if (hasSafeSecretMode('400') !== true) throw new Error('400 should be safe');
if (hasSafeSecretMode('644') !== false) throw new Error('644 leaks to group/other');
if (hasSafeSecretMode('777') !== false) throw new Error('777 must fail');
if (hasSafeSecretMode('000') !== false) throw new Error('000 unreadable');
if (hasSafeSecretMode('999') !== false) throw new Error('invalid octal');

const bins = ['/usr/local/bin/node', '/usr/bin/node', '/usr/bin/git'];
if (resolveBin('/usr/local/bin:/usr/bin', bins, 'node') !== '/usr/local/bin/node') {
  throw new Error('PATH priority mismatch');
}
if (resolveBin('/usr/bin:/usr/local/bin', bins, 'node') !== '/usr/bin/node') {
  throw new Error('reverse PATH order mismatch');
}
if (resolveBin(':/bin:', bins, 'node') !== null) {
  throw new Error('missing dir must return null');
}
`,
        solution: `function hasSafeSecretMode(mode) {
  if (typeof mode !== 'string' || !/^[0-7]{3}$/.test(mode)) return false;
  const owner = Number(mode[0]);
  return owner >= 4 && mode[1] === '0' && mode[2] === '0';
}

function resolveBin(pathEnv, installedBins, cmd) {
  const installedSet = new Set(installedBins);
  for (const rawDir of pathEnv.split(':')) {
    if (!rawDir) continue;
    const cleanDir = rawDir.replace(/\\/+$/, '');
    const candidate = cleanDir ? \`\${cleanDir}/\${cmd}\` : \`/\${cmd}\`;
    if (installedSet.has(candidate)) return candidate;
  }
  return null;
}
`,
      },
    },
    {
      id: 'recall-cli',
      kind: 'recall',
      title: '遮蔽回忆：不用看讲解自己复述核心机制',
      prompt: '开启顶部「遮蔽讲解」开关，对照下面清单自我检验是否都能脱口说出：',
      checklist: [
        '为什么命令行敲 node 时不需要带路径，而敲当前目录脚本要写 ./deploy.sh？',
        '八进制 600、644、755 的三位数字和 4/2/1 权重分别代表谁有什么权限？',
        '为什么给私钥或 .env 执行 chmod 777 是高危反模式？',
      ],
    },
    {
      id: 'transfer-docker',
      kind: 'transfer',
      title: '跨情境迁移：Docker 容器化构建里的环境变量与文件权限',
      scenario:
        '你在构建生产 Docker 镜像时，把包含数据库密码的 `.env.prod` 和部署私钥直接 `COPY . .` 打包进镜像，还怕跑不起来顺手加了 `RUN chmod -R 777 /app`。',
      prompt: '作为系统工程审核者，最应该立即拦截哪两项风险？',
      options: [
        {
          id: 'opt-leak-layer',
          label:
            '敏感密钥被永久固化进镜像只读层历史中，且 777 让同容器任何低权限进程均可窃取或篡改代码',
          feedback:
            '完全准确！镜像层即便后续 rm 也无法抹去历史层中的密钥，密钥必须在运行时通过 Secret/Env 注入且严格收敛权限。',
        },
        {
          id: 'opt-speed',
          label: '只需要把 chmod 777 改成 chmod 775 就完全安全了',
          feedback: '核心隐患除了过宽权限，还有敏感文件绝不能打包进可分发的容器镜像层。',
        },
      ],
      answer: 'opt-leak-layer',
    },
  ],
  review: {
    prompt: '离开本课前最后核对两条终端边界规则：',
    checklist: [
      '会读 ls -la 输出的八进制权限并精准修正敏感文件权限',
      '懂得用 which 与 echo $PATH 排查可执行程序版本冲突与缺失',
    ],
    questions: [
      {
        id: 'q-chmod-640',
        prompt:
          '某服务配置文件需要允许属主读写、同组只读、其他所有用户完全不可访问，应设置哪组权限？',
        options: [
          {
            id: 'a-640',
            label: '640',
            feedback: '正确！属主 4+2=6，同组 4，其他人 0。',
          },
          {
            id: 'a-644',
            label: '644',
            feedback: '644 允许“所有人”只读，存在同机信息泄露风险。',
          },
          {
            id: 'a-755',
            label: '755',
            feedback: '普通配置文件不需要执行位 x，且 5 对其他人开放了读权限。',
          },
        ],
        answer: 'a-640',
      },
      {
        id: 'q-path-order',
        prompt:
          'PATH="/home/dev/.nvm/bin:/usr/bin"，两个目录里都有 python3，终端输入 python3 会运行哪一个？',
        options: [
          {
            id: 'a-first',
            label: '先命中列在最前面的 /home/dev/.nvm/bin/python3',
            feedback: '准确！PATH 严格按从左到右最先匹配原则执行，找到就不再往后翻。',
          },
          {
            id: 'a-newest',
            label: '自动比较两个文件的版本号并挑最新版本',
            feedback: 'Shell 不会解析语义版本号，只认 PATH 目录的先后顺序。',
          },
        ],
        answer: 'a-first',
      },
    ],
  },
  evidence: {
    task: '完成虚拟 Shell 故障模式演练并将快照保存到 Obsidian 随堂笔记，同时跑通双语路径/权限代码检查。',
    checklist: [
      '使用 chmod 600 与 export PATH 修复故障',
      'Python / JS 代码断言全部通过',
      '写出遇到 Permission denied 时不盲目 chmod 777 的判断依据',
    ],
  },
  sources: ['mit-missing-semester', 'docker-docs'],
  updatedAt: '2026-12-17',
};

export default lesson;
