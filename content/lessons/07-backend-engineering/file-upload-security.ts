import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'file-upload-security',
  scenario:
    '头像上传走后端内存：用户传 200MB 文件，进程 RSS 暴涨。保存时又直接用原始文件名 `../../etc/passwd` 拼路径。扩展名写成 `.png`，内容却不是图片。下载接口按用户传入路径读文件，目录边界形同虚设。',
  objectives: [
    {
      text: '把上传改成限制大小、校验类型、随机文件名和目录前缀锁定的防御流程',
      evidence: '实现安全文件名与路径归一化检查，拒绝逃逸目录的输入',
    },
  ],
  activities: [
    {
      id: 'predict-filename',
      kind: 'predict',
      title: '先猜一猜：直接使用原始文件名保存会怎样？',
      prompt: '服务端执行 `save_dir + "/" + user_filename`。用户文件名包含上级目录片段时，风险是？',
      options: [
        {
          id: 'opt-escape',
          label: '写入路径可能逃出上传目录，覆盖不该被改的文件',
          feedback: '对。必须丢弃原始路径，只保留安全扩展名并使用服务端生成的名字。',
        },
        {
          id: 'opt-os-block',
          label: '操作系统会自动把任何文件名限制在上传目录',
          feedback: '路径拼接不会自动做目录监禁。',
        },
      ],
      answer: 'opt-escape',
    },
    {
      id: 'explain-upload',
      kind: 'explain',
      title: '机制拆解：直传、类型校验与路径监禁',
      blocks: [
        {
          type: 'text',
          text: '大文件不应进应用内存，优先预签名直传到对象存储。无论哪条路径，都要限制大小、检查魔数而不是只看扩展名、用随机 ID 命名，并把最终路径 resolve 后确认仍位于允许前缀下。下载同样不能信任用户给的相对路径。',
        },
        {
          type: 'compare',
          left: {
            title: '安全上传',
            items: ['大小与类型白名单', '服务端生成对象键', '存储桶与执行权限分离'],
          },
          right: {
            title: '危险上传',
            items: ['信任原始文件名', '只看 Content-Type 或扩展名', '上传目录可被 Web 直接执行'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：上传目录禁止执行权限。图片处理要防解压炸弹和超大像素。本课只讨论防御与校验，不提供绕过上传检查的操作步骤。',
        },
      ],
    },
    {
      id: 'code-safe-path',
      kind: 'code',
      title: '动手：安全对象名与路径监禁',
      prompt:
        '实现 `safe_object_key(original_name, allowed_ext)` / `safeObjectKey(originalName, allowedExt)`：只取最后一个扩展名，转小写；若不在允许名单则返回空字符串。成功时返回 `upload/` + 固定前缀 `file` + 扩展名，例如 `upload/file.png`。再实现 `is_within_root(root, candidate)` / `isWithinRoot(root, candidate)`：把两者按 `/` 归一化后，判断 candidate 是否等于 root 或位于 root 之下。简化：输入只含 `/` 与 `..`/`.` 片段，不含盘符。',
      hints: [
        '扩展名用最后一次 `.` 之后的部分。',
        '归一化时丢掉空段和 `.`，遇到 `..` 弹出上一段。',
      ],
      python: {
        starter: `def safe_object_key(original_name: str, allowed_ext: list[str]) -> str:
    return original_name


def is_within_root(root: str, candidate: str) -> bool:
    return True
`,
        tests: `assert safe_object_key("Avatar.PNG", ["png", "jpg"]) == "upload/file.png"
assert safe_object_key("notes.exe", ["png", "jpg"]) == ""
assert safe_object_key("../../x.png", ["png"]) == "upload/file.png"

def norm_ok():
    assert is_within_root("/data/uploads", "/data/uploads/file.png") is True
    assert is_within_root("/data/uploads", "/data/uploads/../secret.txt") is False
    assert is_within_root("/data/uploads", "/data/uploads") is True
norm_ok()
`,
        solution: `def safe_object_key(original_name: str, allowed_ext: list[str]) -> str:
    if "." not in original_name:
        return ""
    ext = original_name.rsplit(".", 1)[-1].lower()
    if ext not in allowed_ext:
        return ""
    return f"upload/file.{ext}"


def _normalize(path: str) -> str:
    parts: list[str] = []
    for seg in path.split("/"):
        if seg in ("", "."):
            continue
        if seg == "..":
            if parts:
                parts.pop()
            continue
        parts.append(seg)
    return "/" + "/".join(parts)


def is_within_root(root: str, candidate: str) -> bool:
    root_n = _normalize(root)
    cand_n = _normalize(candidate)
    return cand_n == root_n or cand_n.startswith(root_n + "/")
`,
      },
      js: {
        starter: `function safeObjectKey(originalName, allowedExt) {
  return originalName;
}

function isWithinRoot(root, candidate) {
  return true;
}
`,
        tests: `if (safeObjectKey('Avatar.PNG', ['png', 'jpg']) !== 'upload/file.png') throw new Error('png');
if (safeObjectKey('notes.exe', ['png', 'jpg']) !== '') throw new Error('exe');
if (safeObjectKey('../../x.png', ['png']) !== 'upload/file.png') throw new Error('basename ext');
if (isWithinRoot('/data/uploads', '/data/uploads/file.png') !== true) throw new Error('inside');
if (isWithinRoot('/data/uploads', '/data/uploads/../secret.txt') !== false) throw new Error('escape');
if (isWithinRoot('/data/uploads', '/data/uploads') !== true) throw new Error('root');
`,
        solution: `function safeObjectKey(originalName, allowedExt) {
  const idx = originalName.lastIndexOf('.');
  if (idx < 0) return '';
  const ext = originalName.slice(idx + 1).toLowerCase();
  if (!allowedExt.includes(ext)) return '';
  return 'upload/file.' + ext;
}

function normalize(path) {
  const parts = [];
  for (const seg of path.split('/')) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') {
      parts.pop();
      continue;
    }
    parts.push(seg);
  }
  return '/' + parts.join('/');
}

function isWithinRoot(root, candidate) {
  const rootN = normalize(root);
  const candN = normalize(candidate);
  return candN === rootN || candN.startsWith(rootN + '/');
}
`,
      },
    },
    {
      id: 'recall-upload',
      kind: 'recall',
      title: '遮蔽回忆：上传防御的四道闸',
      prompt: '合上讲解后回答：',
      checklist: ['为什么不能信任原始文件名', '路径 resolve 之后还要检查什么'],
    },
    {
      id: 'transfer-avatar',
      kind: 'transfer',
      title: '迁移：大文件头像上传',
      scenario: '用户可能上传几十 MB 的原图。应用实例内存只有 512MB。',
      prompt: '更合适的架构是？',
      options: [
        {
          id: 'opt-presign',
          label: '后端只发短时预签名，文件直传对象存储，再异步校验类型与尺寸',
          feedback: '对。避免大文件穿过应用内存。',
        },
        {
          id: 'opt-buffer-all',
          label: '继续把整个文件读进 API 进程内存再转发',
          feedback: '并发几个大文件就会把实例打满。',
        },
      ],
      answer: 'opt-presign',
    },
  ],
  review: {
    prompt: '复习上传安全：',
    checklist: ['随机名 + 目录监禁', '大小与类型限制'],
    questions: [
      {
        id: 'q-ext-only',
        prompt: '为什么只检查扩展名不够？',
        options: [
          {
            id: 'a-content',
            label: '扩展名可伪造，还要结合大小、魔数和存储隔离',
            feedback: '正确。',
          },
          {
            id: 'a-enough',
            label: '扩展名由操作系统保证，无法伪造',
            feedback: '客户端完全可以改扩展名。',
          },
        ],
        answer: 'a-content',
      },
    ],
  },
  evidence: {
    task: '跑通对象名与路径监禁测试。',
    checklist: ['拒绝不允许的扩展名', '上级目录逃逸返回 false'],
  },
  sources: ['owasp-top-10', 'owasp-api-top-10'],
  updatedAt: '2026-12-17',
};

export default lesson;
