import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'cmd-ssti-path-injection',
  scenario:
    '图片处理接口把用户文件名拼进 shell 字符串。下载接口用用户给的相对路径读文件。邮件预览把用户模板直接交给可执行模板引擎。三处都把“数据”当成了“可执行指令或可逃逸路径”。',
  objectives: [
    {
      text: '用参数数组调用外部程序、用目录前缀锁定文件访问，并禁止对用户输入做模板求值',
      evidence: '实现命令允许名单、路径监禁和纯文本模板渲染',
    },
  ],
  activities: [
    {
      id: 'predict-shell-concat',
      kind: 'predict',
      title: '先猜一猜：把文件名拼进 shell 字符串会怎样？',
      prompt: '服务端执行由 `"convert " + userFile` 组成的命令字符串。风险本质是？',
      options: [
        {
          id: 'opt-cmd-as-code',
          label: '用户输入可能被 shell 解释成额外指令，而不再只是文件名',
          feedback: '对。应改为固定程序 + 参数数组，并校验允许的文件。',
        },
        {
          id: 'opt-quote-enough',
          label: '只要在前后加引号，任何输入都绝对安全',
          feedback: '引号规则容易漏，正确做法是避免把输入交给 shell 解析。',
        },
      ],
      answer: 'opt-cmd-as-code',
    },
    {
      id: 'explain-injection',
      kind: 'explain',
      title: '机制拆解：命令、路径与模板的共同根因',
      blocks: [
        {
          type: 'text',
          text: '命令注入来自把不可信字符串交给 shell 再解析。修复是调用固定二进制，参数按数组传递，并且命令名走允许名单。路径穿越来自未规范化的拼接；必须 resolve 后确认仍在允许根目录下。SSTI 来自把用户文本当模板编译执行；预览场景应只做文本替换或使用无逻辑的安全渲染。',
        },
        {
          type: 'compare',
          left: {
            title: '安全做法',
            items: ['固定命令 + argv 数组', '路径规范化后做前缀检查', '用户内容按纯文本输出'],
          },
          right: {
            title: '危险做法',
            items: ['shell=True 拼接字符串', '直接 open(user_path)', '把用户模板交给可执行引擎'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：黑名单过滤特殊字符挡不住所有解析差异。本课只讲隔离数据与指令的修复，不提供可复用的注入载荷或绕过步骤。',
        },
      ],
    },
    {
      id: 'diff-shell',
      kind: 'diff',
      title: 'Diff：找出仍把输入交给 shell 的改动',
      prompt: '找出真正危险的 hunk。',
      prTitle: 'fix: harden image convert endpoint',
      hunks: [
        {
          id: 'hunk-argv',
          file: 'src/convert.py',
          header: '@@ -8,4 +8,5 @@ def convert(src, dest):',
          lines: [
            { op: 'del', text: '    os.system("convert " + src + " " + dest)' },
            { op: 'add', text: '    subprocess.run(["convert", src, dest], check=True)' },
          ],
          feedback: '这是正确修复：不再经过 shell 解析。',
        },
        {
          id: 'hunk-shell-true',
          file: 'src/convert.py',
          header: '@@ -20,3 +21,4 @@ def preview(user_name):',
          lines: [
            { op: 'ctx', text: '    # keep a debug helper' },
            { op: 'add', text: '    subprocess.run("echo " + user_name, shell=True)' },
          ],
          feedback: '这里仍把用户输入交给 shell，属于命令注入面。',
        },
        {
          id: 'hunk-allow-ext',
          file: 'src/convert.py',
          header: '@@ -30,3 +32,4 @@ def convert(src, dest):',
          lines: [
            { op: 'ctx', text: '    if not src.endswith((".png", ".jpg")):' },
            { op: 'add', text: '        raise ValueError("unsupported type")' },
          ],
          feedback: '扩展名允许名单是辅助控制，不是这条 PR 的漏洞点。',
        },
      ],
      buggyHunk: 'hunk-shell-true',
    },
    {
      id: 'code-safe-exec',
      kind: 'code',
      title: '动手：允许名单、路径监禁与纯文本渲染',
      prompt:
        '实现 `build_argv(cmd, arg)` / `buildArgv`：仅当 cmd 为 `convert` 或 `identify` 时返回 `[cmd, arg]`，否则返回空列表。实现 `safe_join(root, user_path)` / `safeJoin`：若 user_path 含 `..` 或以 `/` 开头则返回空字符串，否则返回 `root + "/" + user_path`。实现 `render_text(template, name)` / `renderText`：只把 `{{name}}` 替换成 name 的纯文本，不执行任何表达式。',
      hints: ['命令不在名单就拒绝。', '模板函数不要 eval。'],
      python: {
        starter: `def build_argv(cmd, arg):
    return [cmd, arg]


def safe_join(root, user_path):
    return root + "/" + user_path


def render_text(template, name):
    return eval(template)
`,
        tests: `assert build_argv("convert", "a.png") == ["convert", "a.png"]
assert build_argv("bash", "a.png") == []
assert safe_join("/data", "img/a.png") == "/data/img/a.png"
assert safe_join("/data", "../etc/passwd") == ""
assert safe_join("/data", "/etc/passwd") == ""
assert render_text("Hello {{name}}", "Ann") == "Hello Ann"
assert render_text("{{name}}", "<b>x</b>") == "<b>x</b>"
`,
        solution: `def build_argv(cmd, arg):
    if cmd not in ("convert", "identify"):
        return []
    return [cmd, arg]


def safe_join(root, user_path):
    if user_path.startswith("/") or ".." in user_path.split("/"):
        return ""
    return root + "/" + user_path


def render_text(template, name):
    return template.replace("{{name}}", name)
`,
      },
      js: {
        starter: `function buildArgv(cmd, arg) {
  return [cmd, arg];
}

function safeJoin(root, userPath) {
  return root + '/' + userPath;
}

function renderText(template, name) {
  return eval(template);
}
`,
        tests: `if (JSON.stringify(buildArgv('convert', 'a.png')) !== JSON.stringify(['convert', 'a.png'])) throw new Error('argv');
if (buildArgv('bash', 'a.png').length !== 0) throw new Error('deny cmd');
if (safeJoin('/data', 'img/a.png') !== '/data/img/a.png') throw new Error('join');
if (safeJoin('/data', '../etc/passwd') !== '') throw new Error('dotdot');
if (safeJoin('/data', '/etc/passwd') !== '') throw new Error('abs');
if (renderText('Hello {{name}}', 'Ann') !== 'Hello Ann') throw new Error('render');
if (renderText('{{name}}', '<b>x</b>') !== '<b>x</b>') throw new Error('text');
`,
        solution: `function buildArgv(cmd, arg) {
  if (cmd !== 'convert' && cmd !== 'identify') return [];
  return [cmd, arg];
}

function safeJoin(root, userPath) {
  if (userPath.startsWith('/') || userPath.split('/').includes('..')) return '';
  return root + '/' + userPath;
}

function renderText(template, name) {
  return template.split('{{name}}').join(name);
}
`,
      },
    },
    {
      id: 'recall-injection',
      kind: 'recall',
      title: '遮蔽回忆：为什么不要 shell=True？',
      prompt: '合上讲解后回答：',
      checklist: ['参数数组如何隔开数据和指令', '模板预览为什么不能执行用户表达式'],
    },
    {
      id: 'transfer-report',
      kind: 'transfer',
      title: '迁移：自定义报表标题',
      scenario: '运营想在报表标题里写“本周 {{count}} 单”。有人提议直接用完整模板引擎渲染用户标题。',
      prompt: '更安全的做法是？',
      options: [
        {
          id: 'opt-plain-or-allow',
          label: '标题按纯文本输出；若必须替换，只允许预先定义的占位符',
          feedback: '对。不要把用户标题编译成可执行模板。',
        },
        {
          id: 'opt-full-engine',
          label: '打开完整模板引擎，方便运营写循环和表达式',
          feedback: '这会把内容编辑变成代码执行面。',
        },
      ],
      answer: 'opt-plain-or-allow',
    },
  ],
  review: {
    prompt: '复习三类注入：',
    checklist: ['不拼接 shell', '路径监禁', '模板不求值'],
    questions: [
      {
        id: 'q-blacklist',
        prompt: '为什么过滤几个特殊字符不能作为命令注入的主防线？',
        options: [
          {
            id: 'a-parser',
            label: 'shell 解析规则复杂，遗漏或编码差异仍可能让输入变成指令',
            feedback: '正确。主防线是不经过 shell。',
          },
          {
            id: 'a-filter-enough',
            label: '只要删掉分号，任何系统调用都安全',
            feedback: '这不能覆盖全部解析情况。',
          },
        ],
        answer: 'a-parser',
      },
    ],
  },
  evidence: {
    task: '指出危险 Diff，并跑通允许名单与路径检查测试。',
    checklist: ['拒绝未知命令', '拒绝上级目录路径'],
  },
  sources: ['owasp-top-10', 'python-docs'],
  updatedAt: '2026-12-17',
};

export default lesson;
