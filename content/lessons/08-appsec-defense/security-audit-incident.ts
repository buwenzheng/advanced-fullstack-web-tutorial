import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'security-audit-incident',
  scenario:
    '值班发现对象存储桶被公开下载，同时仓库历史里出现过数据库口令。有人第一反应是先改页面文案，再慢慢查日志。此时会话可能仍有效，密钥可能仍可用，证据也可能被覆盖。',
  objectives: [
    {
      text: '按止血顺序处理泄露：先切断访问和轮换密钥，再保留审计证据并评估影响范围',
      evidence: '根据事件类型排出正确处置顺序，并写出不可抵赖的审计字段',
    },
  ],
  activities: [
    {
      id: 'predict-first-step',
      kind: 'predict',
      title: '先猜一猜：发现密钥泄露后第一步做什么？',
      prompt: '生产数据库口令出现在公开仓库。服务仍在用这组口令。',
      options: [
        {
          id: 'opt-revoke-first',
          label: '立即轮换并作废旧密钥，同时限制可疑访问，然后再清理仓库与评估影响',
          feedback: '对。先让泄露凭证失效，才能止血。',
        },
        {
          id: 'opt-blog-first',
          label: '先写公开说明，密钥可以下周再换',
          feedback: '拖延轮换会让泄露持续有效。',
        },
      ],
      answer: 'opt-revoke-first',
    },
    {
      id: 'explain-incident',
      kind: 'explain',
      title: '机制拆解：5 步止血与审计留痕',
      blocks: [
        {
          type: 'text',
          text: '线上安全事件先确认影响面，再切断攻击路径：下线暴露入口、吊销会话、轮换密钥、收紧权限。同时保护日志和快照，避免边查边覆盖证据。然后评估哪些数据可能被访问，通知必要相关方，最后补控制和复盘。审计日志至少包含谁、何时、对什么资源、做了什么、结果如何，并防止普通管理员随意篡改。',
        },
        {
          type: 'flow',
          caption: '泄露事件的止血次序',
          nodes: [
            '确认暴露面与仍有效的凭证',
            '切断访问并轮换密钥/会话',
            '保全日志与快照',
            '评估数据影响并通知',
            '修补根因并复盘',
          ],
        },
        {
          type: 'compare',
          left: {
            title: '正确优先',
            items: ['先作废泄露凭证', '保全审计证据', '按影响范围沟通'],
          },
          right: {
            title: '常见误序',
            items: ['先改文案再轮换', '先删日志“以免泄露更多”', '只改仓库不换生产密钥'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：复盘要指向控制和检测缺口，不要写成可复用的入侵步骤。审计日志本身也要防篡改，并避免记录完整密钥和证件号。',
        },
      ],
    },
    {
      id: 'incident-bucket',
      kind: 'incident',
      title: '排障：公开桶与仍有效的下载',
      prompt: '根据指标和日志判断当前最该先做的止血动作。',
      service: 'assets-bucket',
      metrics: [
        { label: '匿名下载', value: '持续上升', tone: 'error' },
        { label: '桶策略', value: 'public-read', tone: 'error' },
        { label: '会话吊销', value: '未执行', tone: 'warn' },
      ],
      logs: [
        { time: '10:01:02', level: 'WARN', message: 'anonymous GET /exports/users.csv 200' },
        { time: '10:01:08', level: 'ERROR', message: 'bucket policy still allows public read' },
        { time: '10:02:11', level: 'INFO', message: 'oncall drafted status page copy' },
      ],
      options: [
        {
          id: 'opt-close-bucket',
          label: '立刻关闭公开读并作废相关临时链接，同时保全访问日志',
          feedback: '对。先切断仍在发生的暴露。',
        },
        {
          id: 'opt-only-copy',
          label: '先把状态页文案写完，桶策略明天再改',
          feedback: '暴露还在继续，文案不能止血。',
        },
      ],
      answer: 'opt-close-bucket',
    },
    {
      id: 'code-audit-event',
      kind: 'code',
      title: '动手：审计事件与处置顺序',
      prompt:
        '实现 `audit_event(actor, action, resource, result)` / `auditEvent`：若任一字段为空字符串，返回 None/null；否则返回包含这四个字段的对象。实现 `first_response(kind)` / `firstResponse`：`secret-leak` -> `rotate-secret`，`public-bucket` -> `block-public-access`，`account-takeover` -> `revoke-sessions`，其他返回 `triage`。',
      hints: ['空字段不能写成审计成功。', '不同事件的第一动作不同。'],
      python: {
        starter: `def audit_event(actor, action, resource, result):
    return {}


def first_response(kind):
    return "write-blog"
`,
        tests: `got = audit_event("ann", "export", "users.csv", "deny")
assert got == {"actor": "ann", "action": "export", "resource": "users.csv", "result": "deny"}
assert audit_event("", "export", "users.csv", "deny") is None
assert first_response("secret-leak") == "rotate-secret"
assert first_response("public-bucket") == "block-public-access"
assert first_response("account-takeover") == "revoke-sessions"
assert first_response("unknown") == "triage"
`,
        solution: `def audit_event(actor, action, resource, result):
    if not actor or not action or not resource or not result:
        return None
    return {"actor": actor, "action": action, "resource": resource, "result": result}


def first_response(kind):
    mapping = {
        "secret-leak": "rotate-secret",
        "public-bucket": "block-public-access",
        "account-takeover": "revoke-sessions",
    }
    return mapping.get(kind, "triage")
`,
      },
      js: {
        starter: `function auditEvent(actor, action, resource, result) {
  return {};
}

function firstResponse(kind) {
  return 'write-blog';
}
`,
        tests: `const got = auditEvent('ann', 'export', 'users.csv', 'deny');
if (JSON.stringify(got) !== JSON.stringify({ actor: 'ann', action: 'export', resource: 'users.csv', result: 'deny' })) throw new Error('audit');
if (auditEvent('', 'export', 'users.csv', 'deny') !== null) throw new Error('empty');
if (firstResponse('secret-leak') !== 'rotate-secret') throw new Error('secret');
if (firstResponse('public-bucket') !== 'block-public-access') throw new Error('bucket');
if (firstResponse('account-takeover') !== 'revoke-sessions') throw new Error('session');
if (firstResponse('unknown') !== 'triage') throw new Error('triage');
`,
        solution: `function auditEvent(actor, action, resource, result) {
  if (!actor || !action || !resource || !result) return null;
  return { actor, action, resource, result };
}

function firstResponse(kind) {
  const mapping = {
    'secret-leak': 'rotate-secret',
    'public-bucket': 'block-public-access',
    'account-takeover': 'revoke-sessions',
  };
  return mapping[kind] || 'triage';
}
`,
      },
    },
    {
      id: 'recall-incident',
      kind: 'recall',
      title: '遮蔽回忆：为什么不能先删日志？',
      prompt: '合上讲解后回答：',
      checklist: ['密钥泄露后为什么必须轮换', '审计日志至少要有哪些字段'],
    },
    {
      id: 'transfer-session',
      kind: 'transfer',
      title: '迁移：管理员账号被盗',
      scenario: '确认管理员会话被盗。攻击者可能还持有未过期 Cookie。',
      prompt: '止血阶段必须包含？',
      options: [
        {
          id: 'opt-revoke-all',
          label: '吊销该账号全部会话，轮换相关密钥，并审查其近期高风险操作',
          feedback: '对。只改密码但不吊销旧会话，旧 Cookie 仍可能可用。',
        },
        {
          id: 'opt-password-only',
          label: '只让管理员下次登录改密码，现有会话继续有效',
          feedback: '被盗会话在过期前仍能继续操作。',
        },
      ],
      answer: 'opt-revoke-all',
    },
  ],
  review: {
    prompt: '复习事件响应：',
    checklist: ['先止血', '再保全与复盘'],
    questions: [
      {
        id: 'q-git-history',
        prompt: '只从最新提交删掉密钥文件，为什么不够？',
        options: [
          {
            id: 'a-history',
            label: '历史提交和已泄露副本里密钥仍可能可用，必须轮换作废',
            feedback: '正确。',
          },
          {
            id: 'a-latest-enough',
            label: '最新代码干净就等于生产凭证已失效',
            feedback: '生产侧密钥不会因为删文件自动失效。',
          },
        ],
        answer: 'a-history',
      },
    ],
  },
  evidence: {
    task: '完成公开桶事件判断，并跑通审计与处置顺序测试。',
    checklist: ['先关闭公开访问', '密钥泄露的第一动作是轮换'],
  },
  sources: ['owasp-top-10', 'owasp-api-top-10'],
  updatedAt: '2026-12-17',
};

export default lesson;
