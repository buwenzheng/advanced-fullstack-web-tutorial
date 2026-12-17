import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'webhook-hmac-replay',
  scenario:
    '支付成功回调地址是公开 URL。有人直接 POST `{"orderId":"ord-9","status":"paid"}`，订单被标成已支付。后来加上了签名，却没有时间戳和事件 ID：同一份合法回调被原样重放，库存又被扣了一次。',
  objectives: [
    {
      text: '用 HMAC 校验回调来源，并用时间戳窗口与事件 ID 防止重放和重复入账',
      evidence: '实现验签、过期拒绝和同一 eventId 只处理一次',
    },
  ],
  activities: [
    {
      id: 'predict-fake-callback',
      kind: 'predict',
      title: '先猜一猜：没有签名的支付回调能信吗？',
      prompt: '回调 URL 可被外网访问。攻击者直接 POST “支付成功”。服务端若只看 JSON 字段，会怎样？',
      options: [
        {
          id: 'opt-trust-body',
          label: '任何人都能伪造支付成功，订单和发货会被错误推进',
          feedback: '对。回调必须先验签，再处理业务。',
        },
        {
          id: 'opt-https-enough',
          label: '只要回调走 HTTPS，请求就一定来自支付公司',
          feedback: 'HTTPS 保护传输，不证明发送方身份。',
        },
      ],
      answer: 'opt-trust-body',
    },
    {
      id: 'explain-hmac',
      kind: 'explain',
      title: '机制拆解：签名、时间窗与幂等事件',
      blocks: [
        {
          type: 'text',
          text: '支付方用双方事先约定的密钥，对“时间戳 + 原始请求体”计算 HMAC。服务端用同一密钥重算并恒定时间比较。只验签还不够：截获的合法报文可以过一会儿再发。所以要限制时间戳窗口，并把 eventId 记入已处理集合。业务更新也必须幂等，重复通知不能再扣一次库存。',
        },
        {
          type: 'compare',
          left: {
            title: '必须校验',
            items: ['HMAC 是否匹配', '时间戳是否在允许窗口', 'eventId 是否已处理过'],
          },
          right: {
            title: '不能单独依赖',
            items: ['来源 IP 看起来像支付公司', 'JSON 里写了 paid', '回调路径比较隐蔽'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：签名必须覆盖原始字节，不能先验 JSON 再重组。比较签名用恒定时间函数。本课只讲验签与防重放，不提供伪造或重放攻击步骤。',
        },
      ],
    },
    {
      id: 'code-webhook-verify',
      kind: 'code',
      title: '动手：验签、时间窗与事件去重',
      prompt:
        '实现 `accept_webhook(secret, body, signature, timestamp, now, event_id, seen)` / `acceptWebhook(...)`。规则：`abs(now - timestamp) > 300` 返回 False；用教学用的简化签名 `hex(secret + ":" + timestamp + ":" + body)` 的字符码拼接（见测试中的 `sign`）比对；签名不符返回 False；`event_id` 已在 `seen` 中返回 False；通过后把 event_id 加入 seen 并返回 True。Python 的 `seen` 是 set，JS 是 Set。',
      hints: [
        '先检查时间窗，再比对签名。',
        '通过后才写入 seen，失败请求不要污染去重集合也可以，但测试要求成功后写入。',
      ],
      python: {
        starter: `def sign(secret, timestamp, body):
    raw = f"{secret}:{timestamp}:{body}"
    return "".join(f"{ord(ch):02x}" for ch in raw)


def accept_webhook(secret, body, signature, timestamp, now, event_id, seen):
    return True
`,
        tests: `seen = set()
body = '{"orderId":"ord-9"}'
sig = sign("s3cret", 1000, body)
assert accept_webhook("s3cret", body, sig, 1000, 1100, "evt-1", seen) is True
assert "evt-1" in seen
assert accept_webhook("s3cret", body, sig, 1000, 1100, "evt-1", seen) is False
assert accept_webhook("s3cret", body, "00", 1000, 1100, "evt-2", seen) is False
assert accept_webhook("s3cret", body, sig, 1000, 1401, "evt-3", seen) is False
`,
        solution: `def sign(secret, timestamp, body):
    raw = f"{secret}:{timestamp}:{body}"
    return "".join(f"{ord(ch):02x}" for ch in raw)


def accept_webhook(secret, body, signature, timestamp, now, event_id, seen):
    if abs(now - timestamp) > 300:
        return False
    expected = sign(secret, timestamp, body)
    if expected != signature:
        return False
    if event_id in seen:
        return False
    seen.add(event_id)
    return True
`,
      },
      js: {
        starter: `function sign(secret, timestamp, body) {
  const raw = secret + ':' + timestamp + ':' + body;
  return [...raw].map((ch) => ch.charCodeAt(0).toString(16).padStart(2, '0')).join('');
}

function acceptWebhook(secret, body, signature, timestamp, now, eventId, seen) {
  return true;
}
`,
        tests: `const seen = new Set();
const body = '{"orderId":"ord-9"}';
const sig = sign('s3cret', 1000, body);
if (acceptWebhook('s3cret', body, sig, 1000, 1100, 'evt-1', seen) !== true) throw new Error('ok');
if (!seen.has('evt-1')) throw new Error('seen');
if (acceptWebhook('s3cret', body, sig, 1000, 1100, 'evt-1', seen) !== false) throw new Error('replay');
if (acceptWebhook('s3cret', body, '00', 1000, 1100, 'evt-2', seen) !== false) throw new Error('sig');
if (acceptWebhook('s3cret', body, sig, 1000, 1401, 'evt-3', seen) !== false) throw new Error('window');
`,
        solution: `function sign(secret, timestamp, body) {
  const raw = secret + ':' + timestamp + ':' + body;
  return [...raw].map((ch) => ch.charCodeAt(0).toString(16).padStart(2, '0')).join('');
}

function acceptWebhook(secret, body, signature, timestamp, now, eventId, seen) {
  if (Math.abs(now - timestamp) > 300) return false;
  if (sign(secret, timestamp, body) !== signature) return false;
  if (seen.has(eventId)) return false;
  seen.add(eventId);
  return true;
}
`,
      },
    },
    {
      id: 'recall-webhook',
      kind: 'recall',
      title: '遮蔽回忆：验签之后还要做什么？',
      prompt: '合上讲解后回答：',
      checklist: ['为什么签名要覆盖原始请求体', '时间窗和 eventId 各自防什么'],
    },
    {
      id: 'transfer-retry',
      kind: 'transfer',
      title: '迁移：支付方因超时重试通知',
      scenario: '你的接口其实已经入账成功，但响应超时。支付方用同一 eventId 再发一次合法签名回调。',
      prompt: '正确处理是？',
      options: [
        {
          id: 'opt-idempotent-ack',
          label: '验签通过后发现 eventId 已处理，返回成功确认，不再重复扣库存',
          feedback: '对。重试是常态，业务必须幂等。',
        },
        {
          id: 'opt-process-again',
          label: '每次合法回调都再执行一遍发货',
          feedback: '超时重试会把一次支付变成多次履约。',
        },
      ],
      answer: 'opt-idempotent-ack',
    },
  ],
  review: {
    prompt: '复习回调安全：',
    checklist: ['先验签', '再防重放与重复入账'],
    questions: [
      {
        id: 'q-raw-body',
        prompt: '为什么不能先 `JSON.parse` 再按字段重新序列化后验签？',
        options: [
          {
            id: 'a-canonical',
            label: '字段顺序和空格变化会让重算签名对不上原始字节',
            feedback: '正确。必须对原始请求体验签。',
          },
          {
            id: 'a-json-unsigned',
            label: 'JSON 内容本身无法参与任何签名算法',
            feedback: '可以签，但必须签原始字节。',
          },
        ],
        answer: 'a-canonical',
      },
    ],
  },
  evidence: {
    task: '跑通回调校验测试。',
    checklist: ['错误签名被拒绝', '同一 eventId 第二次返回失败'],
  },
  sources: ['owasp-api-top-10', 'python-docs'],
  updatedAt: '2026-12-17',
};

export default lesson;
