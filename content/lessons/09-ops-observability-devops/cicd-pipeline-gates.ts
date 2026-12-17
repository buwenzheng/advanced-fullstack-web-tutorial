import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'cicd-pipeline-gates',
  scenario:
    '发布靠某位同事在笔记本上手工打包。测试红了仍能上传生产。预发和生产用不同机器现编一次，结果行为不一致。密钥还写进了流水线日志。',
  objectives: [
    {
      text: '把检查做成不可绕过的合并与发布门禁，并坚持一次构建、多环境使用同一不可变制品',
      evidence: '实现流水线放行条件，并拒绝在日志中输出密钥',
    },
  ],
  activities: [
    {
      id: 'predict-rebuild',
      kind: 'predict',
      title: '先猜一猜：每个环境重新构建一次有什么问题？',
      prompt: '预发用提交 A 构建通过。生产发布时又在另一台机器重新构建，依赖镜像标签是 latest。',
      options: [
        {
          id: 'opt-not-same',
          label: '生产跑的可能已不是预发验证过的那份制品',
          feedback: '对。应构建一次，后续环境只晋升同一制品。',
        },
        {
          id: 'opt-rebuild-safer',
          label: '重新构建一定更安全，因为会拿到更新的依赖',
          feedback: '这会破坏可重复性，也可能引入未验证变化。',
        },
      ],
      answer: 'opt-not-same',
    },
    {
      id: 'explain-cicd',
      kind: 'explain',
      title: '机制拆解：门禁、制品与密钥注入',
      blocks: [
        {
          type: 'text',
          text: 'CI 在合并前跑测试、类型检查和安全扫描，失败就不能进入主干。CD 把通过的提交打成不可变制品，用版本号或摘要标识。预发和生产部署同一制品，配置与密钥按环境注入，而不是打进包里。流水线日志要脱敏。任何“紧急跳过检查”都必须可审计，不能变成日常通道。',
        },
        {
          type: 'compare',
          left: {
            title: '可靠流水线',
            items: ['失败即阻断', '一次构建多环境晋升', '密钥不进仓库和日志'],
          },
          right: {
            title: '脆弱发布',
            items: ['手写服务器拉最新代码', '红灯仍可部署', '每个环境现场重编'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：门禁不是装饰。删断言、关扫描或允许手工覆盖失败结果，都会让流水线失去保护作用。',
        },
      ],
    },
    {
      id: 'code-pipeline',
      kind: 'code',
      title: '动手：门禁与日志脱敏',
      prompt:
        '实现 `pipeline_allows(checks)` / `pipelineAllows(checks)`：`checks` 含 `tests`、`typecheck`、`scan` 三个布尔值，全部为 True 才返回 True。实现 `redact_log(line, secrets)` / `redactLog`：把 line 中出现的每个 secret 子串替换为 `[redacted]`。',
      hints: ['缺一项失败就不能放行。', '按给定 secrets 列表逐个替换。'],
      python: {
        starter: `def pipeline_allows(checks):
    return True


def redact_log(line, secrets):
    return line
`,
        tests: `assert pipeline_allows({"tests": True, "typecheck": True, "scan": True}) is True
assert pipeline_allows({"tests": True, "typecheck": False, "scan": True}) is False
assert redact_log("token=abcd1234 done", ["abcd1234"]) == "token=[redacted] done"
assert redact_log("ok", ["abcd1234"]) == "ok"
`,
        solution: `def pipeline_allows(checks):
    return bool(checks.get("tests") and checks.get("typecheck") and checks.get("scan"))


def redact_log(line, secrets):
    out = line
    for secret in secrets:
        if secret:
            out = out.replace(secret, "[redacted]")
    return out
`,
      },
      js: {
        starter: `function pipelineAllows(checks) {
  return true;
}

function redactLog(line, secrets) {
  return line;
}
`,
        tests: `if (pipelineAllows({ tests: true, typecheck: true, scan: true }) !== true) throw new Error('ok');
if (pipelineAllows({ tests: true, typecheck: false, scan: true }) !== false) throw new Error('fail');
if (redactLog('token=abcd1234 done', ['abcd1234']) !== 'token=[redacted] done') throw new Error('redact');
if (redactLog('ok', ['abcd1234']) !== 'ok') throw new Error('plain');
`,
        solution: `function pipelineAllows(checks) {
  return Boolean(checks.tests && checks.typecheck && checks.scan);
}

function redactLog(line, secrets) {
  let out = line;
  for (const secret of secrets) {
    if (secret) out = out.split(secret).join('[redacted]');
  }
  return out;
}
`,
      },
    },
    {
      id: 'audit-release',
      kind: 'audit',
      title: '审校：发布流程提案',
      prompt: '按“小团队、已有自动化测试”判定。',
      proposalTitle: '为了赶发布，允许失败后手工点继续',
      constraints: ['生产必须可追溯到提交', '检查失败不能静默放行', '密钥不能出现在日志'],
      items: [
        {
          id: 'item-same-artifact',
          title: '预发验证通过后晋升同一制品到生产',
          proposal: '用摘要标识版本。',
          verdict: 'keep',
          feedback: '这保证验证对象和生产对象一致。',
        },
        {
          id: 'item-reject-skip',
          title: '测试失败时默认允许管理员一键跳过',
          proposal: '减少等待。',
          verdict: 'reject',
          feedback: '日常跳过会让门禁失效。',
          recommendedFix: '例外必须单独审批并留审计。',
        },
        {
          id: 'item-simplify-matrix',
          title: '先保证主干门禁，不一次铺开过多环境矩阵',
          proposal: '先让合并和预发稳定。',
          verdict: 'simplify',
          feedback: '先把关键路径做硬，再扩展环境。',
        },
      ],
    },
    {
      id: 'recall-cicd',
      kind: 'recall',
      title: '遮蔽回忆：什么叫不可变制品？',
      prompt: '合上讲解后回答：',
      checklist: ['为什么生产不应重新构建', '密钥应该在哪一步注入'],
    },
    {
      id: 'transfer-hotfix',
      kind: 'transfer',
      title: '迁移：线上热修',
      scenario: '生产故障，有人提议直接 SSH 上机器改文件，不走流水线。',
      prompt: '更稳妥的做法是？',
      options: [
        {
          id: 'opt-hotfix-pipeline',
          label: '仍走缩短后的流水线产出新制品，并保留回滚点',
          feedback: '对。手工改机器会让现场状态不可追溯。',
        },
        {
          id: 'opt-ssh-edit',
          label: '先在生产机直接改文件，回头再补提交',
          feedback: '现场漂移会让下次发布覆盖热修或无法复现。',
        },
      ],
      answer: 'opt-hotfix-pipeline',
    },
  ],
  review: {
    prompt: '复习 CI/CD：',
    checklist: ['失败阻断', '同一制品晋升'],
    questions: [
      {
        id: 'q-latest-tag',
        prompt: '生产部署使用浮动的 latest 标签，主要问题是？',
        options: [
          {
            id: 'a-mutable',
            label: '同一标签可能指向不同内容，无法确认线上究竟跑的是哪次构建',
            feedback: '正确。应使用不可变版本或摘要。',
          },
          {
            id: 'a-latest-best',
            label: 'latest 总能自动保持最安全',
            feedback: '浮动标签破坏可追溯性。',
          },
        ],
        answer: 'a-mutable',
      },
    ],
  },
  evidence: {
    task: '跑通门禁与日志脱敏测试，并完成发布审校。',
    checklist: ['缺一项检查即拒绝', '日志中的密钥被替换'],
  },
  sources: ['mit-missing-semester', 'docker-docs'],
  updatedAt: '2026-12-17',
};

export default lesson;
