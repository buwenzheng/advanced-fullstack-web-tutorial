import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'devsecops-sast-sca',
  scenario:
    '有人把云密钥提交进仓库，CI 仍然绿灯发布。另一个 PR 引入了已知高危依赖，也没有被拦住。安全扫描如果只是“有空再看”的报告，漏洞会稳定进入主干。',
  objectives: [
    {
      text: '把密钥扫描、SAST 和依赖 SCA 做成合并门禁，并区分阻断项与可延期项',
      evidence: '实现按严重级别决定 CI 是否失败的门禁函数',
    },
  ],
  activities: [
    {
      id: 'predict-secret-commit',
      kind: 'predict',
      title: '先猜一猜：密钥进了仓库但马上删除，还安全吗？',
      prompt: '提交里出现过访问密钥，随后一次提交删掉了该文件。',
      options: [
        {
          id: 'opt-rotate',
          label: '历史里仍可能留有密钥，必须立刻轮换作废，并阻止此类提交进入主干',
          feedback: '对。删除当前文件不等于密钥从未泄露。',
        },
        {
          id: 'opt-delete-enough',
          label: '只要最新代码里看不到，就可以当没发生',
          feedback: 'Git 历史和克隆副本都可能还保留旧内容。',
        },
      ],
      answer: 'opt-rotate',
    },
    {
      id: 'explain-devsecops',
      kind: 'explain',
      title: '机制拆解：左移扫描如何变成门禁',
      blocks: [
        {
          type: 'text',
          text: 'SAST 看自有代码里的危险模式，SCA 看第三方依赖的已知漏洞，密钥扫描阻止口令进入仓库。左移的关键不是多出一份报告，而是在 PR 上失败：高危密钥和可利用依赖不能合并。扫描会有误报，所以要有基线、例外审批和修复时限，但不能靠关闭整个扫描换绿灯。',
        },
        {
          type: 'compare',
          left: {
            title: '有效门禁',
            items: ['密钥与高危 CVE 阻断合并', '结果绑定到 PR', '例外有期限和负责人'],
          },
          right: {
            title: '无效扫描',
            items: ['只在周末人工翻报告', '失败也允许合并', '为了绿灯关掉规则'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：扫描不能替代威胁建模和代码评审。不要在日志里打印完整密钥来“证明扫到了”。发现泄露后的第一动作是轮换，而不是只改代码。',
        },
      ],
    },
    {
      id: 'code-gate',
      kind: 'code',
      title: '动手：按严重级别决定是否放行',
      prompt:
        '实现 `ci_allows_merge(findings)` / `ciAllowsMerge(findings)`。`findings` 是列表，元素为 `{kind, severity}`。若存在 `kind == "secret"` 且任意严重级别，或存在 `severity == "critical"` / `"high"` 的发现，返回 False；否则 True。空列表返回 True。',
      hints: ['密钥无论级别都应阻断。', 'medium 及以下且不是 secret 可以放行并另开修复任务。'],
      python: {
        starter: `def ci_allows_merge(findings):
    return True
`,
        tests: `assert ci_allows_merge([]) is True
assert ci_allows_merge([{"kind": "sca", "severity": "medium"}]) is True
assert ci_allows_merge([{"kind": "sast", "severity": "high"}]) is False
assert ci_allows_merge([{"kind": "secret", "severity": "low"}]) is False
assert ci_allows_merge([{"kind": "sca", "severity": "critical"}]) is False
`,
        solution: `def ci_allows_merge(findings):
    for item in findings:
        if item.get("kind") == "secret":
            return False
        if item.get("severity") in ("critical", "high"):
            return False
    return True
`,
      },
      js: {
        starter: `function ciAllowsMerge(findings) {
  return true;
}
`,
        tests: `if (ciAllowsMerge([]) !== true) throw new Error('empty');
if (ciAllowsMerge([{ kind: 'sca', severity: 'medium' }]) !== true) throw new Error('medium');
if (ciAllowsMerge([{ kind: 'sast', severity: 'high' }]) !== false) throw new Error('high');
if (ciAllowsMerge([{ kind: 'secret', severity: 'low' }]) !== false) throw new Error('secret');
if (ciAllowsMerge([{ kind: 'sca', severity: 'critical' }]) !== false) throw new Error('critical');
`,
        solution: `function ciAllowsMerge(findings) {
  return findings.every((item) => item.kind !== 'secret' && item.severity !== 'critical' && item.severity !== 'high');
}
`,
      },
    },
    {
      id: 'recall-gates',
      kind: 'recall',
      title: '遮蔽回忆：扫描报告怎样才算左移？',
      prompt: '合上讲解后回答：',
      checklist: ['SAST 和 SCA 分别看什么', '发现密钥后为什么要轮换'],
    },
    {
      id: 'transfer-false-positive',
      kind: 'transfer',
      title: '迁移：扫描误报挡住发布',
      scenario: '一条 high 告警被确认是误报，发布窗口只剩 20 分钟。',
      prompt: '正确处理是？',
      options: [
        {
          id: 'opt-expire-exception',
          label: '走有期限的例外审批并记录原因，而不是关闭整类规则',
          feedback: '对。例外要可审计，不能把门禁拆掉。',
        },
        {
          id: 'opt-disable-scan',
          label: '先在 CI 里关掉 SAST，发完再考虑打开',
          feedback: '关闭门禁会让真正的高危项一起溜进去。',
        },
      ],
      answer: 'opt-expire-exception',
    },
  ],
  review: {
    prompt: '复习 DevSecOps 门禁：',
    checklist: ['阻断高危', '例外可审计'],
    questions: [
      {
        id: 'q-sca',
        prompt: 'SCA 主要解决哪类风险？',
        options: [
          {
            id: 'a-deps',
            label: '第三方依赖中的已知漏洞和许可证风险',
            feedback: '正确。',
          },
          {
            id: 'a-runtime-only',
            label: '只检查生产服务器 CPU 是否过高',
            feedback: '那是运行监控，不是依赖成分分析。',
          },
        ],
        answer: 'a-deps',
      },
    ],
  },
  evidence: {
    task: '跑通合并门禁测试。',
    checklist: ['密钥发现阻断合并', 'medium 依赖问题不误伤本次放行规则'],
  },
  sources: ['owasp-top-10', 'mit-missing-semester'],
  updatedAt: '2026-12-17',
};

export default lesson;
