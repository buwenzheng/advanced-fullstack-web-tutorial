import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'password-hashing-bruteforce',
  scenario:
    '用户表把密码存成 MD5。库被拖走后，常见口令瞬间被彩虹表对上。登录接口也不限次数，同一账号一分钟被试了上万次。后来改成单次 SHA-256，仍然没有盐，相同密码哈希完全一样。',
  objectives: [
    {
      text: '用加盐慢哈希保存密码，并用登录限流降低撞库和在线爆破速度',
      evidence: '实现加盐摘要、校验与失败次数锁定，而不是比较明文或裸哈希',
    },
  ],
  activities: [
    {
      id: 'predict-md5',
      kind: 'predict',
      title: '先猜一猜：MD5 存密码为什么一拖库就危险？',
      prompt: '数据库只保存 `md5(password)`。攻击者拿到哈希后，最现实的风险是？',
      options: [
        {
          id: 'opt-rainbow',
          label: '常见密码可被预计算表快速还原，相同密码的哈希也完全一样',
          feedback: '对。快哈希加无盐，拖库后离线尝试成本极低。',
        },
        {
          id: 'opt-irreversible',
          label: '哈希不可逆，所以即使是 MD5 也绝对无法还原任何密码',
          feedback: '哈希不是加密，弱密码仍可被穷举和查表。',
        },
      ],
      answer: 'opt-rainbow',
    },
    {
      id: 'explain-hashing',
      kind: 'explain',
      title: '机制拆解：盐、慢哈希与登录闸门',
      blocks: [
        {
          type: 'text',
          text: '密码存储要让“验证一次”对服务器可接受，让“猜很多次”足够慢。每个用户使用独立随机盐，避免相同密码得到相同摘要。Argon2、bcrypt、scrypt 通过内存或迭代提高成本。登录接口还要限流、失败锁定，并避免用“用户不存在”和“密码错误”的明显差异帮对方枚举账号。',
        },
        {
          type: 'compare',
          left: {
            title: '适合存密码',
            items: ['独立盐 + 慢哈希', '参数可随硬件升级', '校验用恒定时间比较'],
          },
          right: {
            title: '不适合存密码',
            items: [
              'MD5 / 单次 SHA-256',
              '可逆加密后能解密出原文',
              '前端哈希后当密码传输并原样入库',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：不要自己发明哈希算法。不要记录明文密码。本课只讲存储与限流防御，不提供撞库字典或爆破脚本。',
        },
      ],
    },
    {
      id: 'code-salted-hash',
      kind: 'code',
      title: '动手：加盐摘要与失败锁定',
      prompt:
        '实现教学用慢哈希：`hash_password(password, salt, rounds)` / `hashPassword` 把 `salt + password` 重复拼接 `rounds` 次后，返回每个字符码的十六进制拼接。`verify_password(password, salt, rounds, stored)` / `verifyPassword` 比较计算结果与 stored。再实现 `LoginGuard`：`record_failure(user)` / `recordFailure` 累加失败次数；达到 3 次后 `is_locked(user)` / `isLocked` 为 True；`record_success` 清零。',
      hints: ['哈希函数不要返回明文。', '锁定判断看失败次数是否 >= 3。'],
      python: {
        starter: `def hash_password(password, salt, rounds):
    return password


def verify_password(password, salt, rounds, stored):
    return password == stored


class LoginGuard:
    def __init__(self):
        self.fails = {}

    def record_failure(self, user):
        return None

    def record_success(self, user):
        return None

    def is_locked(self, user):
        return False
`,
        tests: `stored = hash_password("n3rd", "saltA", 3)
assert stored != "n3rd"
assert verify_password("n3rd", "saltA", 3, stored) is True
assert verify_password("wrong", "saltA", 3, stored) is False
assert hash_password("n3rd", "saltB", 3) != stored
guard = LoginGuard()
guard.record_failure("ann")
guard.record_failure("ann")
assert guard.is_locked("ann") is False
guard.record_failure("ann")
assert guard.is_locked("ann") is True
guard.record_success("ann")
assert guard.is_locked("ann") is False
`,
        solution: `def hash_password(password, salt, rounds):
    data = salt + password
    for _ in range(max(rounds, 1) - 1):
        data = data + salt + password
    return "".join(f"{ord(ch):02x}" for ch in data)


def verify_password(password, salt, rounds, stored):
    return hash_password(password, salt, rounds) == stored


class LoginGuard:
    def __init__(self):
        self.fails = {}

    def record_failure(self, user):
        self.fails[user] = self.fails.get(user, 0) + 1

    def record_success(self, user):
        self.fails[user] = 0

    def is_locked(self, user):
        return self.fails.get(user, 0) >= 3
`,
      },
      js: {
        starter: `function hashPassword(password, salt, rounds) {
  return password;
}

function verifyPassword(password, salt, rounds, stored) {
  return password === stored;
}

class LoginGuard {
  constructor() { this.fails = {}; }
  recordFailure(user) {}
  recordSuccess(user) {}
  isLocked(user) { return false; }
}
`,
        tests: `const stored = hashPassword('n3rd', 'saltA', 3);
if (stored === 'n3rd') throw new Error('plain');
if (verifyPassword('n3rd', 'saltA', 3, stored) !== true) throw new Error('ok');
if (verifyPassword('wrong', 'saltA', 3, stored) !== false) throw new Error('bad');
if (hashPassword('n3rd', 'saltB', 3) === stored) throw new Error('salt');
const guard = new LoginGuard();
guard.recordFailure('ann');
guard.recordFailure('ann');
if (guard.isLocked('ann') !== false) throw new Error('two');
guard.recordFailure('ann');
if (guard.isLocked('ann') !== true) throw new Error('lock');
guard.recordSuccess('ann');
if (guard.isLocked('ann') !== false) throw new Error('unlock');
`,
        solution: `function hashPassword(password, salt, rounds) {
  let data = salt + password;
  for (let i = 1; i < Math.max(rounds, 1); i += 1) data += salt + password;
  return [...data].map((ch) => ch.charCodeAt(0).toString(16).padStart(2, '0')).join('');
}

function verifyPassword(password, salt, rounds, stored) {
  return hashPassword(password, salt, rounds) === stored;
}

class LoginGuard {
  constructor() { this.fails = {}; }
  recordFailure(user) { this.fails[user] = (this.fails[user] || 0) + 1; }
  recordSuccess(user) { this.fails[user] = 0; }
  isLocked(user) { return (this.fails[user] || 0) >= 3; }
}
`,
      },
    },
    {
      id: 'recall-password',
      kind: 'recall',
      title: '遮蔽回忆：盐和慢哈希各防什么？',
      prompt: '合上讲解后回答：',
      checklist: ['为什么每个用户要独立盐', '在线登录为什么还要限流'],
    },
    {
      id: 'transfer-reset',
      kind: 'transfer',
      title: '迁移：找回密码邮件',
      scenario: '重置链接带用户 ID 和可预测时间戳。攻击者遍历这些链接。',
      prompt: '更稳妥的做法是？',
      options: [
        {
          id: 'opt-random-token',
          label: '使用高熵一次性令牌、短有效期，并在服务端作废已用令牌',
          feedback: '对。重置流程同样不能靠可猜测标识。',
        },
        {
          id: 'opt-md5-link',
          label: '把用户 ID 做一次 MD5 放进链接就够了',
          feedback: '可预测或可枚举的重置令牌同样危险。',
        },
      ],
      answer: 'opt-random-token',
    },
  ],
  review: {
    prompt: '复习密码存储：',
    checklist: ['加盐慢哈希', '登录限流'],
    questions: [
      {
        id: 'q-frontend-hash',
        prompt: '为什么“前端先 SHA-256 再传给后端”不能替代服务端慢哈希？',
        options: [
          {
            id: 'a-still-secret',
            label: '传上去的摘要本身就变成了可重放的口令，服务端仍须再做加盐慢哈希',
            feedback: '正确。前端哈希不能当作最终存储方案。',
          },
          {
            id: 'a-frontend-enough',
            label: '只要前端哈希过，数据库就可以存这个摘要的明文对照',
            feedback: '拖库后该摘要仍可被重放或离线比对。',
          },
        ],
        answer: 'a-still-secret',
      },
    ],
  },
  evidence: {
    task: '跑通加盐校验与三次失败锁定测试。',
    checklist: ['不同盐得到不同摘要', '成功登录后解除锁定计数'],
  },
  sources: ['owasp-top-10', 'python-docs'],
  updatedAt: '2026-12-17',
};

export default lesson;
