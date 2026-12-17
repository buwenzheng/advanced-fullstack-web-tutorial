import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'unsafe-third-party-apis',
  scenario:
    '结算页同步调用第三方风控，对方偶发 8 秒超时，本站线程全部卡住。风控返回的 JSON 缺字段时，代码直接 `data.score > 80` 抛错。领券接口没有频率限制，脚本一分钟领走全部库存。',
  objectives: [
    {
      text: '把外部 API 当不可信依赖：超时、响应校验、失败降级，并对注册领券等敏感业务流做防刷',
      evidence: '实现带超时预算的响应校验和领券限流',
    },
  ],
  activities: [
    {
      id: 'predict-hang',
      kind: 'predict',
      title: '先猜一猜：第三方一直不返回会怎样？',
      prompt: '结算请求同步等待风控，没有超时。风控连接挂起。',
      options: [
        {
          id: 'opt-thread-block',
          label: '本站工作线程/连接被占满，其他正常请求也开始排队失败',
          feedback: '对。外部调用必须有超时和隔离。',
        },
        {
          id: 'opt-wait-forever-ok',
          label: '只要对方最终会返回，一直等就最安全',
          feedback: '无限等待会把局部故障放大成本站故障。',
        },
      ],
      answer: 'opt-thread-block',
    },
    {
      id: 'explain-third-party',
      kind: 'explain',
      title: '机制拆解：不可信响应与业务流防刷',
      blocks: [
        {
          type: 'text',
          text: '第三方会超时、返回 500、缺字段或类型错误。调用方要设连接/读取超时，校验 schema，失败时走降级而不是把异常直接甩给用户。领券、注册、短信验证码属于敏感业务流：即使没有传统漏洞，缺少速率限制和库存校验也会被脚本刷穿。',
        },
        {
          type: 'compare',
          left: {
            title: '安全消费外部 API',
            items: ['超时与熔断', '响应 schema 校验', '失败降级与有限重试'],
          },
          right: {
            title: '危险消费',
            items: ['无限等待', '直接信任返回字段', '把第三方分数当成本站授权结果'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：第三方返回“用户是管理员”也不能直接提升本站权限。防刷要同时限制账号、设备和业务库存，不能只靠前端按钮禁用。',
        },
      ],
    },
    {
      id: 'code-guard-coupon',
      kind: 'code',
      title: '动手：响应校验与领券限流',
      prompt:
        '实现 `parse_risk(payload)` / `parseRisk`：仅当 payload 是对象且 `score` 为 0 到 100 的数字时返回该分数，否则返回 `None`/`null`。实现 `claim_coupon(state, user, now)` / `claimCoupon`：`state` 含 `stock`、`lastClaim`（用户到上次领取时间）。库存 <=0 返回 `"soldout"`；同一用户 10 秒内再次领取返回 `"limited"`；成功则 stock-1，记录 now，返回 `"ok"`。',
      hints: ['先校验类型再比较分数。', '限流看 now - lastClaim < 10。'],
      python: {
        starter: `def parse_risk(payload):
    return payload["score"]


def claim_coupon(state, user, now):
    state["stock"] -= 1
    return "ok"
`,
        tests: `assert parse_risk({"score": 90}) == 90
assert parse_risk({"score": "90"}) is None
assert parse_risk({}) is None
state = {"stock": 1, "lastClaim": {}}
assert claim_coupon(state, "ann", 100) == "ok"
assert state["stock"] == 0
assert claim_coupon(state, "bob", 101) == "soldout"
state = {"stock": 3, "lastClaim": {}}
assert claim_coupon(state, "ann", 100) == "ok"
assert claim_coupon(state, "ann", 105) == "limited"
assert claim_coupon(state, "ann", 111) == "ok"
`,
        solution: `def parse_risk(payload):
    if not isinstance(payload, dict):
        return None
    score = payload.get("score")
    if not isinstance(score, (int, float)) or isinstance(score, bool):
        return None
    if score < 0 or score > 100:
        return None
    return score


def claim_coupon(state, user, now):
    if state["stock"] <= 0:
        return "soldout"
    last = state["lastClaim"].get(user)
    if last is not None and now - last < 10:
        return "limited"
    state["stock"] -= 1
    state["lastClaim"][user] = now
    return "ok"
`,
      },
      js: {
        starter: `function parseRisk(payload) {
  return payload.score;
}

function claimCoupon(state, user, now) {
  state.stock -= 1;
  return 'ok';
}
`,
        tests: `if (parseRisk({ score: 90 }) !== 90) throw new Error('score');
if (parseRisk({ score: '90' }) !== null) throw new Error('type');
if (parseRisk({}) !== null) throw new Error('missing');
let state = { stock: 1, lastClaim: {} };
if (claimCoupon(state, 'ann', 100) !== 'ok') throw new Error('ok');
if (state.stock !== 0) throw new Error('stock');
if (claimCoupon(state, 'bob', 101) !== 'soldout') throw new Error('soldout');
state = { stock: 3, lastClaim: {} };
if (claimCoupon(state, 'ann', 100) !== 'ok') throw new Error('first');
if (claimCoupon(state, 'ann', 105) !== 'limited') throw new Error('limited');
if (claimCoupon(state, 'ann', 111) !== 'ok') throw new Error('again');
`,
        solution: `function parseRisk(payload) {
  if (!payload || typeof payload !== 'object') return null;
  const score = payload.score;
  if (typeof score !== 'number' || Number.isNaN(score)) return null;
  if (score < 0 || score > 100) return null;
  return score;
}

function claimCoupon(state, user, now) {
  if (state.stock <= 0) return 'soldout';
  const last = state.lastClaim[user];
  if (last !== undefined && now - last < 10) return 'limited';
  state.stock -= 1;
  state.lastClaim[user] = now;
  return 'ok';
}
`,
      },
    },
    {
      id: 'recall-third',
      kind: 'recall',
      title: '遮蔽回忆：外部 API 失败时本站该怎样？',
      prompt: '合上讲解后回答：',
      checklist: ['为什么必须校验第三方 JSON', '领券防刷至少要限制哪两件事'],
    },
    {
      id: 'transfer-sms',
      kind: 'transfer',
      title: '迁移：短信验证码接口',
      scenario: '注册页可无限点击发送验证码，短信通道按条计费。',
      prompt: '优先补上的控制是？',
      options: [
        {
          id: 'opt-sms-limit',
          label: '按手机号、设备和 IP 做发送频率限制，并设置每日上限',
          feedback: '对。这是典型的敏感业务流防刷。',
        },
        {
          id: 'opt-hide-button',
          label: '把发送按钮做成点击后 1 秒内不可见',
          feedback: '脚本不依赖按钮可见性。',
        },
      ],
      answer: 'opt-sms-limit',
    },
  ],
  review: {
    prompt: '复习外部依赖与防刷：',
    checklist: ['超时与 schema', '业务流限流'],
    questions: [
      {
        id: 'q-trust-score',
        prompt: '风控服务返回 `role: admin` 时，本站应如何处理？',
        options: [
          {
            id: 'a-ignore-authz',
            label: '只把它当风险信号，本站权限仍由自己的会话与角色系统决定',
            feedback: '正确。外部响应不能直接改本站授权。',
          },
          {
            id: 'a-trust-role',
            label: '第三方比本站更专业，应直接采用其返回的角色',
            feedback: '授权必须留在本站信任边界内。',
          },
        ],
        answer: 'a-ignore-authz',
      },
    ],
  },
  evidence: {
    task: '跑通风控解析与领券限流测试。',
    checklist: ['畸形响应返回空', '同用户短时间重复领取被限制'],
  },
  sources: ['owasp-api-top-10', 'system-design-primer'],
  updatedAt: '2026-12-17',
};

export default lesson;
