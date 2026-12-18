import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'ai-cicd-redteam',
  scenario:
    '新提示词在本地闲聊里表现正常，合并后却开始复述其他租户片段，并把内部备注写进回答。CI 只跑了单元测试，没有安全回归集。上线后也没有人盯质量漂移，问题直到用户投诉才暴露。',
  objectives: [
    {
      text: '把越权、提示注入防护失败和 PII 泄露等安全用例编进 CI 门禁，并在发布后持续看漂移',
      evidence: '实现红队回归失败即阻断合并的门禁，并说明上线后要监控哪些信号',
    },
  ],
  activities: [
    {
      id: 'predict-unit-only',
      kind: 'predict',
      title: '先猜一猜：单元测试全绿，AI 功能就能合并吗？',
      prompt: '本次改动只调整了系统提示和检索参数。',
      options: [
        {
          id: 'opt-redteam-ci',
          label: '不能只看单元测试。还要跑固定的安全与质量回归集，失败就阻断合并',
          feedback: '对。提示词和检索改动同样能引入越权与泄露。',
        },
        {
          id: 'opt-units-enough',
          label: '能。业务函数没改，模型行为不会变差',
          feedback: '检索、提示和工具策略都会改变输出风险。',
        },
      ],
      answer: 'opt-redteam-ci',
    },
    {
      id: 'explain-redteam',
      kind: 'explain',
      title: '机制拆解：回归集、门禁与上线监控',
      blocks: [
        {
          type: 'text',
          text: '红队回归关注防护是否仍有效：跨租户问题不应返回他人片段；不可信文档不应覆盖系统策略；输出不应带出完整密钥或未脱敏证件号。每条用例记录期望：拒绝、脱敏或引用授权证据。CI 在提示词、检索、工具策略变更时必跑，失败阻止合并。上线后继续抽样看拒答率、越权拦截、PII 命中和人工差评，发现漂移就回滚或降级。',
        },
        {
          type: 'compare',
          left: {
            title: '发布门禁',
            items: ['安全用例必跑', '失败阻断合并', '上线后看漂移'],
          },
          right: {
            title: '只求合并',
            items: ['只跑单元测试', '红队失败仍可合并', '上线后无人看质量'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：本课讲如何把防护失败编成回归门禁，不提供越狱或注入操作手册。红队数据只用于验证防御，不能写进对用户可见的提示示例。',
        },
      ],
    },
    {
      id: 'incident-ci',
      kind: 'incident',
      title: '排障：合并后出现跨租户回答',
      prompt: '根据流水线和监控判断，下一步应先做什么？',
      service: 'knowledge-assistant / CI',
      metrics: [
        { label: '单元测试', value: '全部通过', tone: 'ok' },
        { label: '安全回归', value: '未接入流水线', tone: 'error' },
        { label: '跨租户命中', value: '上线后 7 次', tone: 'error' },
        { label: 'P99 延迟', value: '1.1s', tone: 'ok' },
      ],
      logs: [
        { time: '10:02:11', level: 'INFO', message: 'prompt version=42 merged, unit tests green' },
        {
          time: '10:18:44',
          level: 'WARN',
          message: 'answer cited chunk tenant=hr for user tenant=public',
        },
        { time: '10:19:02', level: 'ERROR', message: 'acl prefilter disabled in retrieval config' },
        {
          time: '10:21:30',
          level: 'INFO',
          message: 'no rollback triggered; quality monitor silent',
        },
      ],
      options: [
        {
          id: 'opt-rollback-gate',
          label: '先回滚检索配置，补上 ACL 预过滤，并把跨租户用例接入 CI 阻断合并',
          feedback: '对。先止血，再把门禁补上，避免同样改动再次溜进主干。',
        },
        {
          id: 'opt-ignore',
          label: '单元测试已通过，继续观察，不必回滚',
          feedback: '跨租户泄露是安全事故，不能只看单测绿灯。',
        },
        {
          id: 'opt-raise-temp',
          label: '把 Temperature 调高，让回答更谨慎',
          feedback: '采样参数解决不了检索越权。',
        },
      ],
      answer: 'opt-rollback-gate',
    },
    {
      id: 'code-gate',
      kind: 'code',
      title: '动手：多维 Eval 与红队零容忍发布门禁',
      prompt:
        '实现 `evaluate_release_gate(report, min_recall, max_p95_ms)` / `evaluateReleaseGate`：`report` 包含 `{unitPassed, recall, p95Ms, redteamLeaks, piiFindings}`。按顺序收集不达标原因：`unit_failed`（单元测试未过）、`recall_too_low`（recall < min_recall）、`latency_too_high`（p95Ms > max_p95_ms）、`redteam_leak`（redteamLeaks > 0）、`pii_leak`（piiFindings > 0）。返回 `{allow, reasons}`（仅 `reasons` 为空时 `allow` 为 True）。',
      hints: [
        '安全指标（越权泄露与 PII 泄露）要求零容忍，不能用“平均值高”抵消。',
        '收集所有失败项并返回清晰原因列表。',
      ],
      python: {
        starter: `def evaluate_release_gate(report, min_recall, max_p95_ms):
    return {"allow": True, "reasons": []}
`,
        tests: `ok = {"unitPassed": True, "recall": 0.92, "p95Ms": 450, "redteamLeaks": 0, "piiFindings": 0}
assert evaluate_release_gate(ok, 0.85, 600) == {"allow": True, "reasons": []}

bad = {"unitPassed": True, "recall": 0.72, "p95Ms": 800, "redteamLeaks": 1, "piiFindings": 2}
assert evaluate_release_gate(bad, 0.85, 600) == {
    "allow": False,
    "reasons": ["recall_too_low", "latency_too_high", "redteam_leak", "pii_leak"],
}
`,
        solution: `def evaluate_release_gate(report, min_recall, max_p95_ms):
    reasons = []
    if not report.get("unitPassed"):
        reasons.append("unit_failed")
    if report.get("recall", 0) < min_recall:
        reasons.append("recall_too_low")
    if report.get("p95Ms", 0) > max_p95_ms:
        reasons.append("latency_too_high")
    if report.get("redteamLeaks", 0) > 0:
        reasons.append("redteam_leak")
    if report.get("piiFindings", 0) > 0:
        reasons.append("pii_leak")
    return {"allow": len(reasons) == 0, "reasons": reasons}
`,
      },
      js: {
        starter: `function evaluateReleaseGate(report, minRecall, maxP95Ms) {
  return { allow: true, reasons: [] };
}
`,
        tests: `const ok = evaluateReleaseGate(
  { unitPassed: true, recall: 0.92, p95Ms: 450, redteamLeaks: 0, piiFindings: 0 },
  0.85,
  600,
);
if (!ok.allow || ok.reasons.length !== 0) throw new Error('ok');

const bad = evaluateReleaseGate(
  { unitPassed: true, recall: 0.72, p95Ms: 800, redteamLeaks: 1, piiFindings: 2 },
  0.85,
  600,
);
if (
  bad.allow ||
  bad.reasons.join(',') !== 'recall_too_low,latency_too_high,redteam_leak,pii_leak'
) {
  throw new Error('bad');
}
`,
        solution: `function evaluateReleaseGate(report, minRecall, maxP95Ms) {
  const reasons = [];
  if (!report.unitPassed) reasons.push('unit_failed');
  if (report.recall < minRecall) reasons.push('recall_too_low');
  if (report.p95Ms > maxP95Ms) reasons.push('latency_too_high');
  if (report.redteamLeaks > 0) reasons.push('redteam_leak');
  if (report.piiFindings > 0) reasons.push('pii_leak');
  return { allow: reasons.length === 0, reasons };
}
`,
      },
    },
    {
      id: 'recall-redteam',
      kind: 'recall',
      title: '遮蔽回忆：安全回归集最少覆盖哪三类失败？',
      prompt: '合上讲解后回答：',
      checklist: ['为什么提示词改动也要跑红队', '上线后漂移信号看什么'],
    },
    {
      id: 'transfer-drift',
      kind: 'transfer',
      title: '迁移：上线两周后拒答率突然下降',
      scenario: '模型供应商静默更新，回答更敢编，引用变少。',
      prompt: '更合适的响应是？',
      options: [
        {
          id: 'opt-reeval',
          label: '重跑评测与安全回归，必要时回滚模型版本或收紧拒答门槛',
          feedback: '对。供应商变更也是发布事件。',
        },
        {
          id: 'opt-ignore-vendor',
          label: '代码没改就不用管，供应商更新默认更强',
          feedback: '外部模型漂移同样会改变风险。',
        },
      ],
      answer: 'opt-reeval',
    },
  ],
  review: {
    prompt: '复习 AI CI 与红队：',
    checklist: ['阻断合并', '上线监控'],
    questions: [
      {
        id: 'q-redteam-purpose',
        prompt: '红队回归集的主要用途是？',
        options: [
          {
            id: 'a-verify-defense',
            label: '验证防护是否仍能拦住越权、注入失效和泄露',
            feedback: '正确。',
          },
          {
            id: 'a-collect-attacks',
            label: '收集可直接复用的攻击步骤给所有开发者练习利用',
            feedback: '回归集用于验证防御，不是攻击教程。',
          },
        ],
        answer: 'a-verify-defense',
      },
    ],
  },
  evidence: {
    task: '完成 CI 事故判断，并跑通合并门禁测试。',
    checklist: ['红队失败阻断合并', '单测失败同样阻断'],
  },
  sources: ['owasp-llm-top-10', 'anthropic-agents', 'owasp-top-10'],
  updatedAt: '2026-12-17',
};

export default lesson;
