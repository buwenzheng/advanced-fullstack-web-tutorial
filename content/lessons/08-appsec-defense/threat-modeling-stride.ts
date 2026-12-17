import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'threat-modeling-stride',
  scenario:
    '团队直接开工写“头像 URL 抓取 + 订单详情”。上线后才发现：外部 URL 能打到内网，订单接口只认登录不认归属，管理后台还把调试堆栈回给浏览器。这些风险在画数据流时就能看见，却被推迟到事故之后。',
  objectives: [
    {
      text: '用数据流和信任边界做轻量威胁建模，按 STRIDE 找出伪造、篡改、越权和信息泄露',
      evidence: '给一条跨边界数据流标出 STRIDE 风险与对应控制',
    },
  ],
  activities: [
    {
      id: 'predict-skip-model',
      kind: 'predict',
      title: '先猜一猜：功能写完再补安全检查够不够？',
      prompt: '订单详情、头像抓取、管理后台共用同一套接口，但设计时没画信任边界。最可能漏掉什么？',
      options: [
        {
          id: 'opt-cross-boundary',
          label: '跨边界的身份、授权和外部输入会被当成内部可信数据',
          feedback: '对。威胁建模要先标出数据从哪里进来、谁能改。',
        },
        {
          id: 'opt-later-waf',
          label: '只要最后加一层 WAF，设计阶段不用看数据流',
          feedback: 'WAF 挡不住错误的授权模型和内网出站。',
        },
      ],
      answer: 'opt-cross-boundary',
    },
    {
      id: 'explain-stride',
      kind: 'explain',
      title: '机制拆解：信任边界与 STRIDE',
      blocks: [
        {
          type: 'text',
          text: '先画用户、浏览器、API、数据库、第三方。凡是数据离开一个信任域进入另一个，就是边界。STRIDE 分别对应：身份被伪造、数据被篡改、行为无法抵赖、信息泄露、服务被耗尽、权限被提升。建模不是写攻击步骤，而是给每条跨边界流配上认证、完整性、审计、最小暴露、限流和授权。',
        },
        {
          type: 'flow',
          caption: '一次头像抓取如何跨越多条边界',
          nodes: [
            '浏览器提交外部 URL',
            'API 跨越用户信任边界接收输入',
            '服务器向外部或内网发起请求',
            '结果写回对象存储并返回页面',
          ],
        },
        {
          type: 'compare',
          left: {
            title: '建模时要问',
            items: ['谁能伪造这份请求', '谁能读到不该看的字段', '失败时会不会拖垮服务'],
          },
          right: {
            title: '不要停在口号',
            items: ['只写“注意安全”', '把前端隐藏按钮当授权', '上线后再补一张威胁表'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：威胁建模的产出是控制措施和验收用例，不是攻击手册。高风险项必须能对应到具体代码位置和回归测试。',
        },
      ],
    },
    {
      id: 'audit-stride-plan',
      kind: 'audit',
      title: '审校：上线前威胁清单',
      prompt: '按“小团队、含外部 URL 抓取和订单详情”判定。',
      proposalTitle: '安全只靠上线前扫一遍依赖',
      constraints: ['必须覆盖订单归属', '外部 URL 不能打内网', '生产错误不能回堆栈'],
      items: [
        {
          id: 'item-owner-check',
          title: '订单详情按会话用户做归属检查',
          proposal: '把越权写成回归用例。',
          verdict: 'keep',
          feedback: '这是权限提升和信息泄露的直接控制。',
        },
        {
          id: 'item-reject-scan-only',
          title: '只跑依赖扫描，不画数据流',
          proposal: '省掉建模时间。',
          verdict: 'reject',
          feedback: '扫描看不到业务授权和 SSRF 边界。',
          recommendedFix: '至少给跨边界流补 STRIDE 表和控制。',
        },
        {
          id: 'item-simplify-tool',
          title: '先用一页表格，不引入重型建模平台',
          proposal: '列出资产、边界、风险和控制即可。',
          verdict: 'simplify',
          feedback: '小团队先把表格用起来，比空转工具更重要。',
        },
      ],
    },
    {
      id: 'code-stride-map',
      kind: 'code',
      title: '动手：给风险配控制',
      prompt:
        '实现 `control_for(threat)` / `controlFor(threat)`。映射：`spoofing` -> `authenticate`，`tampering` -> `integrity-check`，`repudiation` -> `audit-log`，`info-disclosure` -> `least-exposure`，`denial` -> `rate-limit`，`elevation` -> `server-authz`。未知威胁返回空字符串。',
      hints: ['用字典映射。', '未知键不要返回默认放行。'],
      python: {
        starter: `def control_for(threat):
    return "ok"
`,
        tests: `assert control_for("spoofing") == "authenticate"
assert control_for("elevation") == "server-authz"
assert control_for("info-disclosure") == "least-exposure"
assert control_for("unknown") == ""
`,
        solution: `def control_for(threat):
    mapping = {
        "spoofing": "authenticate",
        "tampering": "integrity-check",
        "repudiation": "audit-log",
        "info-disclosure": "least-exposure",
        "denial": "rate-limit",
        "elevation": "server-authz",
    }
    return mapping.get(threat, "")
`,
      },
      js: {
        starter: `function controlFor(threat) {
  return 'ok';
}
`,
        tests: `if (controlFor('spoofing') !== 'authenticate') throw new Error('spoof');
if (controlFor('elevation') !== 'server-authz') throw new Error('elev');
if (controlFor('info-disclosure') !== 'least-exposure') throw new Error('info');
if (controlFor('unknown') !== '') throw new Error('unknown');
`,
        solution: `function controlFor(threat) {
  const mapping = {
    spoofing: 'authenticate',
    tampering: 'integrity-check',
    repudiation: 'audit-log',
    'info-disclosure': 'least-exposure',
    denial: 'rate-limit',
    elevation: 'server-authz',
  };
  return mapping[threat] || '';
}
`,
      },
    },
    {
      id: 'recall-stride',
      kind: 'recall',
      title: '遮蔽回忆：边界在哪里？',
      prompt: '合上讲解后回答：',
      checklist: ['什么叫信任边界', 'Elevation 对应哪类控制'],
    },
    {
      id: 'transfer-admin',
      kind: 'transfer',
      title: '迁移：管理后台新接口',
      scenario: '新增“导出全部用户邮箱”接口，只在管理菜单里显示。',
      prompt: '建模时应优先补哪条控制？',
      options: [
        {
          id: 'opt-admin-authz',
          label: '服务端校验管理员角色，并审计谁导出了哪些字段',
          feedback: '对。菜单隐藏不能代替授权和审计。',
        },
        {
          id: 'opt-menu-only',
          label: '普通用户看不到菜单就足够',
          feedback: '接口仍可被直接调用。',
        },
      ],
      answer: 'opt-admin-authz',
    },
  ],
  review: {
    prompt: '复习威胁建模：',
    checklist: ['先画边界', '风险对应控制'],
    questions: [
      {
        id: 'q-stride-purpose',
        prompt: 'STRIDE 在本课中的用途是？',
        options: [
          {
            id: 'a-classify',
            label: '把跨边界风险分类，并落到认证、授权、限流等控制',
            feedback: '正确。',
          },
          {
            id: 'a-exploit-list',
            label: '整理一份可直接复用的攻击步骤清单',
            feedback: '本课目标是防御设计，不是攻击操作。',
          },
        ],
        answer: 'a-classify',
      },
    ],
  },
  evidence: {
    task: '完成威胁清单审校，并跑通控制映射测试。',
    checklist: ['保留订单归属检查', '未知威胁不返回放行'],
  },
  sources: ['owasp-top-10', 'owasp-api-top-10'],
  updatedAt: '2026-12-17',
};

export default lesson;
