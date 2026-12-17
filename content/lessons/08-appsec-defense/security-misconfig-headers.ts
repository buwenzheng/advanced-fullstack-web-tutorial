import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'security-misconfig-headers',
  scenario:
    '生产环境仍开着调试模式，500 错误把堆栈和 SQL 回给浏览器。旧的 `/debug/users` 与 `/api/v1` 测试路由没有下线。响应也缺少基本安全头，页面可被陌生站点嵌套，MIME 类型还能被浏览器猜错。',
  objectives: [
    {
      text: '关闭生产调试暴露、清理影子接口，并补齐关键安全响应头',
      evidence: '根据环境生成安全头，并拒绝把内部错误细节返回给客户端',
    },
  ],
  activities: [
    {
      id: 'predict-stack',
      kind: 'predict',
      title: '先猜一猜：生产错误回堆栈有什么问题？',
      prompt: '用户触发 500 后，页面直接显示异常栈、文件路径和 SQL。',
      options: [
        {
          id: 'opt-info-leak',
          label: '攻击面和内部结构被泄露，排障信息变成了探测手册',
          feedback: '对。生产应返回通用错误，细节只进受控日志。',
        },
        {
          id: 'opt-help-user',
          label: '堆栈能帮助最终用户自己修服务器，所以应该公开',
          feedback: '用户需要的是可理解的失败提示，不是内部实现细节。',
        },
      ],
      answer: 'opt-info-leak',
    },
    {
      id: 'explain-misconfig',
      kind: 'explain',
      title: '机制拆解：默认不安全配置与影子 API',
      blocks: [
        {
          type: 'text',
          text: '安全配置错误包括：调试开关、默认口令、过宽 CORS、目录列出、过期测试路由、详细错误。影子 API 是还在运行但无人治理的旧版本接口，常常缺少新鉴权。安全响应头则补浏览器侧默认：禁止随意嵌套、禁止 MIME 嗅探、限制来源策略。配置要按环境区分，生产默认收紧。',
        },
        {
          type: 'compare',
          left: {
            title: '生产应收紧',
            items: ['关闭调试页和详细堆栈', '下线未使用旧路由', '补齐安全响应头'],
          },
          right: {
            title: '常见疏漏',
            items: ['把开发配置原样部署', '旧 v1 仍无鉴权', '错误信息直接回客户端'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：安全头不能代替鉴权和输入校验。CORS 允许名单必须精确，不能在带凭证时使用随意反射任意 Origin。',
        },
      ],
    },
    {
      id: 'audit-prod-config',
      kind: 'audit',
      title: '审校：生产发布配置',
      prompt: '按“面向公网的生产环境”判定。',
      proposalTitle: '为了方便排障，生产继续开调试并保留旧测试路由',
      constraints: ['错误细节不能回浏览器', '旧接口必须有同等鉴权或下线', '需要基础安全头'],
      items: [
        {
          id: 'item-generic-error',
          title: '生产 500 只回通用错误码和追踪 ID',
          proposal: '堆栈写入受控日志。',
          verdict: 'keep',
          feedback: '这是最小暴露的正确做法。',
        },
        {
          id: 'item-reject-debug',
          title: '生产打开 DEBUG 并回传异常栈',
          proposal: '方便前端同事看报错。',
          verdict: 'reject',
          feedback: '会泄露路径、依赖和查询细节。',
          recommendedFix: '用追踪 ID 关联内部日志。',
        },
        {
          id: 'item-simplify-headers',
          title: '先落地一组基础安全头，而不是一次上很复杂的自定义策略',
          proposal: '至少包含 nosniff、frame-ancestors 和合适的 CSP 基线。',
          verdict: 'simplify',
          feedback: '先保证基线，再按业务收紧。',
        },
      ],
    },
    {
      id: 'code-headers',
      kind: 'code',
      title: '动手：生产错误与安全头',
      prompt:
        '实现 `public_error(env, detail)` / `publicError`：`env == "prod"` 时返回 `"internal_error"`，否则返回 detail。实现 `security_headers(env)` / `securityHeaders`：始终包含 `X-Content-Type-Options: nosniff`；生产额外包含 `Content-Security-Policy: frame-ancestors \'none\'`。返回字典/对象。',
      hints: ['生产不要把 detail 回给客户端。', '开发环境可以少一个 CSP 头，便于本地调试。'],
      python: {
        starter: `def public_error(env, detail):
    return detail


def security_headers(env):
    return {}
`,
        tests: `assert public_error("prod", "SQLSTATE boom") == "internal_error"
assert public_error("dev", "SQLSTATE boom") == "SQLSTATE boom"
prod = security_headers("prod")
assert prod["X-Content-Type-Options"] == "nosniff"
assert "frame-ancestors 'none'" in prod["Content-Security-Policy"]
dev = security_headers("dev")
assert dev["X-Content-Type-Options"] == "nosniff"
assert "Content-Security-Policy" not in dev
`,
        solution: `def public_error(env, detail):
    if env == "prod":
        return "internal_error"
    return detail


def security_headers(env):
    headers = {"X-Content-Type-Options": "nosniff"}
    if env == "prod":
        headers["Content-Security-Policy"] = "frame-ancestors 'none'"
    return headers
`,
      },
      js: {
        starter: `function publicError(env, detail) {
  return detail;
}

function securityHeaders(env) {
  return {};
}
`,
        tests: `if (publicError('prod', 'SQLSTATE boom') !== 'internal_error') throw new Error('prod');
if (publicError('dev', 'SQLSTATE boom') !== 'SQLSTATE boom') throw new Error('dev');
const prod = securityHeaders('prod');
if (prod['X-Content-Type-Options'] !== 'nosniff') throw new Error('nosniff');
if (!String(prod['Content-Security-Policy']).includes("frame-ancestors 'none'")) throw new Error('csp');
const dev = securityHeaders('dev');
if (dev['X-Content-Type-Options'] !== 'nosniff') throw new Error('dev nosniff');
if (dev['Content-Security-Policy'] !== undefined) throw new Error('dev csp');
`,
        solution: `function publicError(env, detail) {
  if (env === 'prod') return 'internal_error';
  return detail;
}

function securityHeaders(env) {
  const headers = { 'X-Content-Type-Options': 'nosniff' };
  if (env === 'prod') headers['Content-Security-Policy'] = "frame-ancestors 'none'";
  return headers;
}
`,
      },
    },
    {
      id: 'recall-misconfig',
      kind: 'recall',
      title: '遮蔽回忆：影子 API 为什么危险？',
      prompt: '合上讲解后回答：',
      checklist: ['旧路由常缺什么控制', '追踪 ID 如何替代公开堆栈'],
    },
    {
      id: 'transfer-cors',
      kind: 'transfer',
      title: '迁移：带 Cookie 的跨域接口',
      scenario:
        '有人为了省事，把 `Access-Control-Allow-Origin` 反射成请求里的任意 Origin，同时允许凭证。',
      prompt: '正确配置是？',
      options: [
        {
          id: 'opt-exact-origin',
          label: '只对精确允许名单中的 Origin 放行，并正确返回 Vary: Origin',
          feedback: '对。反射任意 Origin 等于放弃跨域边界。',
        },
        {
          id: 'opt-reflect-all',
          label: '继续反射任意 Origin，因为前端页面都是自己人写的',
          feedback: '任意网站都能变成被允许的来源。',
        },
      ],
      answer: 'opt-exact-origin',
    },
  ],
  review: {
    prompt: '复习安全配置：',
    checklist: ['生产收紧', '下线影子接口'],
    questions: [
      {
        id: 'q-header-not-enough',
        prompt: '补齐安全响应头之后，为什么还要做服务端鉴权？',
        options: [
          {
            id: 'a-headers-browser',
            label: '安全头主要约束浏览器行为，接口授权仍必须在服务端完成',
            feedback: '正确。',
          },
          {
            id: 'a-headers-replace',
            label: '有了 CSP 就可以不再检查登录和归属',
            feedback: 'CSP 不能替代授权。',
          },
        ],
        answer: 'a-headers-browser',
      },
    ],
  },
  evidence: {
    task: '完成生产配置审校，并跑通错误脱敏与安全头测试。',
    checklist: ['生产不回传堆栈细节', '生产响应包含 frame-ancestors'],
  },
  sources: ['owasp-top-10', 'owasp-api-top-10'],
  updatedAt: '2026-12-17',
};

export default lesson;
