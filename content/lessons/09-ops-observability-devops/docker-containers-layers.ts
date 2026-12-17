import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'docker-containers-layers',
  scenario:
    '镜像每次都把源码和依赖一起重装，构建要 12 分钟。容器以 root 运行，进程还把 PID 1 交给 shell 脚本，发布时收不到优雅停机信号。本地能跑，一上多副本就因写本地磁盘而丢会话。',
  objectives: [
    {
      text: '用分层缓存和多阶段构建缩小镜像，并以非 root 与正确的 PID 1 信号处理保证可发布',
      evidence: '判断 Dockerfile 中破坏缓存、以 root 运行和错误入口的问题',
    },
  ],
  activities: [
    {
      id: 'predict-copy-all',
      kind: 'predict',
      title: '先猜一猜：为什么改一行业务代码就要重装全部依赖？',
      prompt: 'Dockerfile 先 `COPY . .`，再 `RUN npm install`。只改了一个页面文案。',
      options: [
        {
          id: 'opt-cache-bust',
          label: '源码层变化会让后续依赖安装层全部失效，缓存用不上',
          feedback: '对。应先复制锁文件并安装依赖，再复制业务代码。',
        },
        {
          id: 'opt-always-rebuild',
          label: 'Docker 每次构建都必须重装依赖，和层顺序无关',
          feedback: '未变化的层可以复用缓存。',
        },
      ],
      answer: 'opt-cache-bust',
    },
    {
      id: 'explain-docker',
      kind: 'explain',
      title: '机制拆解：层缓存、多阶段与运行时约束',
      blocks: [
        {
          type: 'text',
          text: '镜像由只读层叠成。越早变化的层越容易让后面的缓存失效，所以依赖清单应先于业务代码复制。多阶段构建把编译工具留在构建阶段，运行镜像只带产物。运行时不要用 root，入口进程必须能转发 SIGTERM，否则滚动发布会硬杀请求。容器文件系统是临时的，会话和上传不能只写本地盘。',
        },
        {
          type: 'compare',
          left: {
            title: '可发布镜像',
            items: ['锁文件优先复制', '多阶段只留运行产物', '非 root + 正确信号处理'],
          },
          right: {
            title: '常见问题',
            items: ['先 COPY 全部源码', '运行镜像带着编译器', 'shell 脚本吞掉停机信号'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：不要把密钥打进镜像层。`.dockerignore` 要排除密钥和环境文件。容器不是虚拟机，不要指望本地磁盘持久化用户状态。',
        },
      ],
    },
    {
      id: 'diff-dockerfile',
      kind: 'diff',
      title: 'Diff：找出破坏缓存和停机信号的改动',
      prompt: '找出真正有问题的 hunk。',
      prTitle: 'chore: speed up api image build',
      hunks: [
        {
          id: 'hunk-lock-first',
          file: 'Dockerfile',
          header: '@@ -3,4 +3,6 @@ FROM node:22-alpine AS deps',
          lines: [
            { op: 'add', text: 'COPY package.json pnpm-lock.yaml ./' },
            { op: 'add', text: 'RUN pnpm install --frozen-lockfile' },
          ],
          feedback: '先复制锁文件再安装依赖，有利于缓存。',
        },
        {
          id: 'hunk-shell-pid1',
          file: 'Dockerfile',
          header: '@@ -18,3 +20,4 @@ FROM node:22-alpine',
          lines: [
            { op: 'ctx', text: 'USER node' },
            { op: 'add', text: 'CMD ["sh", "-c", "node server.js"]' },
          ],
          feedback: 'shell 作为 PID 1 常常不能正确转发停机信号，应直接启动 node。',
        },
        {
          id: 'hunk-multistage',
          file: 'Dockerfile',
          header: '@@ -12,3 +14,4 @@ FROM node:22-alpine AS build',
          lines: [
            { op: 'ctx', text: 'RUN pnpm build' },
            { op: 'add', text: 'COPY --from=build /app/dist ./dist' },
          ],
          feedback: '多阶段只复制产物是正确方向。',
        },
      ],
      buggyHunk: 'hunk-shell-pid1',
    },
    {
      id: 'code-image-policy',
      kind: 'code',
      title: '动手：缓存顺序与运行策略',
      prompt:
        '实现 `cache_friendly(steps)` / `cacheFriendly(steps)`：若步骤列表中 `copy-lockfile` 出现在 `copy-src` 之前返回 True，否则 False。实现 `runtime_ok(user, pid1)` / `runtimeOk`：仅当 user 不是 `root` 且 pid1 为 `node` 或 `python` 时返回 True。',
      hints: ['比较两个步骤的下标。', 'root 或 sh 都不能过。'],
      python: {
        starter: `def cache_friendly(steps):
    return True


def runtime_ok(user, pid1):
    return True
`,
        tests: `assert cache_friendly(["copy-lockfile", "install", "copy-src"]) is True
assert cache_friendly(["copy-src", "copy-lockfile", "install"]) is False
assert runtime_ok("node", "node") is True
assert runtime_ok("root", "node") is False
assert runtime_ok("node", "sh") is False
`,
        solution: `def cache_friendly(steps):
    try:
        return steps.index("copy-lockfile") < steps.index("copy-src")
    except ValueError:
        return False


def runtime_ok(user, pid1):
    return user != "root" and pid1 in ("node", "python")
`,
      },
      js: {
        starter: `function cacheFriendly(steps) {
  return true;
}

function runtimeOk(user, pid1) {
  return true;
}
`,
        tests: `if (cacheFriendly(['copy-lockfile', 'install', 'copy-src']) !== true) throw new Error('ok');
if (cacheFriendly(['copy-src', 'copy-lockfile', 'install']) !== false) throw new Error('order');
if (runtimeOk('node', 'node') !== true) throw new Error('runtime');
if (runtimeOk('root', 'node') !== false) throw new Error('root');
if (runtimeOk('node', 'sh') !== false) throw new Error('sh');
`,
        solution: `function cacheFriendly(steps) {
  const lock = steps.indexOf('copy-lockfile');
  const src = steps.indexOf('copy-src');
  return lock >= 0 && src >= 0 && lock < src;
}

function runtimeOk(user, pid1) {
  return user !== 'root' && (pid1 === 'node' || pid1 === 'python');
}
`,
      },
    },
    {
      id: 'recall-docker',
      kind: 'recall',
      title: '遮蔽回忆：为什么 PID 1 不能随便用 shell？',
      prompt: '合上讲解后回答：',
      checklist: ['层顺序如何影响构建缓存', '为什么会话不能只写容器本地盘'],
    },
    {
      id: 'transfer-secret-layer',
      kind: 'transfer',
      title: '迁移：构建时写入密钥',
      scenario: '有人为了方便，在构建阶段把生产数据库密码 `COPY` 进镜像，运行时再读取。',
      prompt: '正确做法是？',
      options: [
        {
          id: 'opt-runtime-secret',
          label: '密钥不进镜像层，运行时由环境或密钥管理系统注入',
          feedback: '对。镜像层可被导出和扫描。',
        },
        {
          id: 'opt-private-registry',
          label: '只要镜像仓库是私有的，把密码打进层里也没关系',
          feedback: '私有仓库仍可能被越权拉取或泄露。',
        },
      ],
      answer: 'opt-runtime-secret',
    },
  ],
  review: {
    prompt: '复习容器交付：',
    checklist: ['缓存与多阶段', '非 root 与停机信号'],
    questions: [
      {
        id: 'q-root',
        prompt: '容器里继续用 root 运行应用的主要风险是？',
        options: [
          {
            id: 'a-escape-impact',
            label: '一旦进程被攻破，攻击者在容器内拥有过高权限，扩大后续影响',
            feedback: '正确。',
          },
          {
            id: 'a-root-required',
            label: 'Node 和 Python 服务必须用 root 才能监听端口',
            feedback: '应用可以非 root 运行。',
          },
        ],
        answer: 'a-escape-impact',
      },
    ],
  },
  evidence: {
    task: '指出错误的 PID 1 改动，并跑通缓存与运行策略测试。',
    checklist: ['拒绝 root', '锁文件必须先于源码复制'],
  },
  sources: ['docker-docs', 'python-docs'],
  updatedAt: '2026-12-17',
};

export default lesson;
