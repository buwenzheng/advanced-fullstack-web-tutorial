import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'data-privacy-lifecycle',
  scenario:
    '用户表把手机号和身份证号明文存储。日志为了排障打印了完整证件号。用户申请删除账号后，数据库只把 `deleted` 标成 true，备份和导出文件里仍能还原身份。',
  objectives: [
    {
      text: '按最小必要收集和保存敏感数据，静态加密与日志脱敏，并区分软删除与真正的匿名化销毁',
      evidence: '实现字段脱敏和删除策略选择，避免把明文敏感值写入日志',
    },
  ],
  activities: [
    {
      id: 'predict-soft-delete',
      kind: 'predict',
      title: '先猜一猜：软删除等于用户数据消失了吗？',
      prompt: '账号删除只是把 `deleted=true`，手机号和证件号仍在原列。',
      options: [
        {
          id: 'opt-still-there',
          label: '数据仍可被查询、导出和备份恢复，隐私义务并未完成',
          feedback: '对。软删除是业务隐藏，不是销毁。',
        },
        {
          id: 'opt-flag-enough',
          label: '只要页面不展示，就等于已经彻底删除',
          feedback: '存储、备份和日志里的副本仍在。',
        },
      ],
      answer: 'opt-still-there',
    },
    {
      id: 'explain-privacy',
      kind: 'explain',
      title: '机制拆解：收集、存储、使用与销毁',
      blocks: [
        {
          type: 'text',
          text: '先问是否必须收集。必须保存的敏感字段应静态加密，密钥与数据分开管理。日志、分析导出和报错信息要脱敏。访问要授权并审计。留存到期后，按法规和产品承诺做删除或匿名化。软删除适合误删恢复窗口，窗口过后仍要真正清除或不可逆匿名化。',
        },
        {
          type: 'compare',
          left: {
            title: '更稳妥的生命周期',
            items: ['最小必要字段', '静态加密 + 日志脱敏', '到期删除或匿名化并覆盖备份策略'],
          },
          right: {
            title: '常见失误',
            items: ['先全量收集再说', '排障日志打印完整证件号', '只改删除标记就对外宣称已销毁'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：加密不能代替访问控制。能解密的服务一旦被攻破，仍要靠最小权限和审计降低损失。不要在前端或日志里回传完整敏感原文。',
        },
      ],
    },
    {
      id: 'code-mask-delete',
      kind: 'code',
      title: '动手：脱敏与删除策略',
      prompt:
        '实现 `mask_phone(phone)` / `maskPhone`：长度至少 7 时保留前 3 后 2，中间用 `*` 填满；否则返回 `***`。实现 `delete_strategy(days_since_request, legal_hold)` / `deleteStrategy`：若 legal_hold 为 True 返回 `"retain"`；否则若 days_since_request >= 30 返回 `"erase"`，否则返回 `"soft-delete"`。',
      hints: ['脱敏不要返回完整手机号。', '法律保留优先于删除。'],
      python: {
        starter: `def mask_phone(phone):
    return phone


def delete_strategy(days_since_request, legal_hold):
    return "soft-delete"
`,
        tests: `assert mask_phone("13812345678") == "138******78"
assert mask_phone("123") == "***"
assert delete_strategy(3, False) == "soft-delete"
assert delete_strategy(30, False) == "erase"
assert delete_strategy(90, True) == "retain"
`,
        solution: `def mask_phone(phone):
    if len(phone) < 7:
        return "***"
    return phone[:3] + ("*" * (len(phone) - 5)) + phone[-2:]


def delete_strategy(days_since_request, legal_hold):
    if legal_hold:
        return "retain"
    if days_since_request >= 30:
        return "erase"
    return "soft-delete"
`,
      },
      js: {
        starter: `function maskPhone(phone) {
  return phone;
}

function deleteStrategy(daysSinceRequest, legalHold) {
  return 'soft-delete';
}
`,
        tests: `if (maskPhone('13812345678') !== '138******78') throw new Error('mask');
if (maskPhone('123') !== '***') throw new Error('short');
if (deleteStrategy(3, false) !== 'soft-delete') throw new Error('soft');
if (deleteStrategy(30, false) !== 'erase') throw new Error('erase');
if (deleteStrategy(90, true) !== 'retain') throw new Error('hold');
`,
        solution: `function maskPhone(phone) {
  if (phone.length < 7) return '***';
  return phone.slice(0, 3) + '*'.repeat(phone.length - 5) + phone.slice(-2);
}

function deleteStrategy(daysSinceRequest, legalHold) {
  if (legalHold) return 'retain';
  if (daysSinceRequest >= 30) return 'erase';
  return 'soft-delete';
}
`,
      },
    },
    {
      id: 'recall-privacy',
      kind: 'recall',
      title: '遮蔽回忆：软删除和匿名化差在哪？',
      prompt: '合上讲解后回答：',
      checklist: ['为什么日志不能打完整证件号', '法律保留时为什么不能立刻销毁'],
    },
    {
      id: 'transfer-export',
      kind: 'transfer',
      title: '迁移：运营导出用户表',
      scenario: '运营要做活动名单，申请导出全部用户的手机号和邮箱。',
      prompt: '更合适的处理是？',
      options: [
        {
          id: 'opt-min-export',
          label: '按审批导出最小字段，能脱敏就脱敏，并留下审计记录',
          feedback: '对。导出是高风险数据离开生产库的动作。',
        },
        {
          id: 'opt-full-csv',
          label: '直接导出全表明文，方便以后也许用得上',
          feedback: '这违反最小必要，也会扩大泄露面。',
        },
      ],
      answer: 'opt-min-export',
    },
  ],
  review: {
    prompt: '复习隐私生命周期：',
    checklist: ['最小必要', '到期销毁'],
    questions: [
      {
        id: 'q-encrypt-access',
        prompt: '字段已经静态加密，为什么还要限制谁能解密读取？',
        options: [
          {
            id: 'a-app-decrypt',
            label: '业务服务通常能解密，权限过大时加密挡不住越权读取',
            feedback: '正确。',
          },
          {
            id: 'a-encrypt-enough',
            label: '加密后任何内部接口都可以返回原文',
            feedback: '仍要按角色和用途授权。',
          },
        ],
        answer: 'a-app-decrypt',
      },
    ],
  },
  evidence: {
    task: '跑通脱敏与删除策略测试。',
    checklist: ['手机号中间位被遮盖', '法律保留时返回 retain'],
  },
  sources: ['owasp-top-10', 'python-docs'],
  updatedAt: '2026-12-17',
};

export default lesson;
