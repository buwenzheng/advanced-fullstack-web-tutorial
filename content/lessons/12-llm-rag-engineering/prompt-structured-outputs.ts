import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'prompt-structured-outputs',
  scenario:
    '前端按 JSON 解析模型输出。模型有时在对象前后加解释文字，有时少了必填字段，解析直接崩溃。提示词写了“请返回 JSON”，但没有 Schema，也没有失败后的校验与重试。',
  objectives: [
    {
      text: '用角色约束、示例和 JSON Schema 把模型输出锁成可校验结构，并在半截 JSON 时拒绝入库',
      evidence: '校验字段完整性，缺失时触发修复重试而不是静默当成功',
    },
  ],
  activities: [
    {
      id: 'predict-half-json',
      kind: 'predict',
      title: '先猜一猜：提示词写了“返回 JSON”就能直接 JSON.parse 吗？',
      prompt: '模型回答以“好的，结果如下：”开头，后面才是对象。',
      options: [
        {
          id: 'opt-validate',
          label: '不能。输出仍不可信，必须按 Schema 校验，失败就修复或重试',
          feedback: '对。自然语言承诺不是契约。',
        },
        {
          id: 'opt-parse-ok',
          label: '能。只要提示里出现 JSON 三个字，输出就一定是纯对象',
          feedback: '模型经常夹带说明文字或漏字段。',
        },
      ],
      answer: 'opt-validate',
    },
    {
      id: 'explain-schema',
      kind: 'explain',
      title: '机制拆解：结构化输出与失败闭环',
      blocks: [
        {
          type: 'text',
          text: 'System 提示固定角色和禁止事项；Few-shot 给出合格样例；需要推理时再开 CoT，但最终仍要交回约定结构。更稳的做法是声明 JSON Schema，由接口或后处理强制字段类型。业务层只接受通过校验的对象；失败则带着错误信息有限次重试，而不是把原文塞进数据库。',
        },
        {
          type: 'compare',
          left: {
            title: '可入库',
            items: ['Schema 声明必填字段', '解析失败进入重试', '多余字段按白名单丢弃'],
          },
          right: {
            title: '易崩溃',
            items: ['只靠“请输出 JSON”', '半截文本直接 parse', '校验失败仍当成功'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：重试次数必须有上限，避免账单和延迟失控。Schema 校验不能代替业务授权检查。',
        },
      ],
    },
    {
      id: 'code-schema',
      kind: 'code',
      title: '动手：校验结构化结果',
      prompt:
        '实现 `accept_payload(obj)` / `acceptPayload(obj)`：当 `obj` 是对象且含非空字符串 `intent`、数字 `confidence`、且 `confidence` 在 0 到 1 之间时返回 True，否则 False。',
      hints: ['缺字段直接失败。', '不要把字符串数字当成合格 confidence。'],
      python: {
        starter: `def accept_payload(obj):
    return True
`,
        tests: `assert accept_payload({"intent": "refund", "confidence": 0.8}) is True
assert accept_payload({"intent": "refund"}) is False
assert accept_payload({"intent": "", "confidence": 0.8}) is False
assert accept_payload({"intent": "refund", "confidence": 1.2}) is False
assert accept_payload("refund") is False
`,
        solution: `def accept_payload(obj):
    if not isinstance(obj, dict):
        return False
    intent = obj.get("intent")
    confidence = obj.get("confidence")
    return (
        isinstance(intent, str)
        and intent != ""
        and isinstance(confidence, (int, float))
        and not isinstance(confidence, bool)
        and 0 <= confidence <= 1
    )
`,
      },
      js: {
        starter: `function acceptPayload(obj) {
  return true;
}
`,
        tests: `if (acceptPayload({ intent: 'refund', confidence: 0.8 }) !== true) throw new Error('ok');
if (acceptPayload({ intent: 'refund' }) !== false) throw new Error('missing');
if (acceptPayload({ intent: '', confidence: 0.8 }) !== false) throw new Error('empty');
if (acceptPayload({ intent: 'refund', confidence: 1.2 }) !== false) throw new Error('range');
if (acceptPayload('refund') !== false) throw new Error('type');
`,
        solution: `function acceptPayload(obj) {
  if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) return false;
  return (
    typeof obj.intent === 'string' &&
    obj.intent.length > 0 &&
    typeof obj.confidence === 'number' &&
    obj.confidence >= 0 &&
    obj.confidence <= 1
  );
}
`,
      },
    },
    {
      id: 'recall-schema',
      kind: 'recall',
      title: '遮蔽回忆：为什么提示词不能代替 Schema？',
      prompt: '合上讲解后回答：',
      checklist: ['半截 JSON 应如何处理', '重试为什么要有上限'],
    },
    {
      id: 'transfer-form',
      kind: 'transfer',
      title: '迁移：把客服意图写进工单',
      scenario: '模型偶尔返回 `{intent: "cancel"}`，缺少 `orderId`。',
      prompt: '正确处理是？',
      options: [
        {
          id: 'opt-reject-retry',
          label: '校验失败，带错误信息有限次重试，仍失败就转人工',
          feedback: '对。缺关键字段不能建工单。',
        },
        {
          id: 'opt-save-raw',
          label: '先把原文存进工单，字段以后再补',
          feedback: '下游会把不完整结构当成功状态。',
        },
      ],
      answer: 'opt-reject-retry',
    },
  ],
  review: {
    prompt: '复习结构化输出：',
    checklist: ['Schema', '失败重试'],
    questions: [
      {
        id: 'q-cot-final',
        prompt: '需要思维链时，业务层最终应消费什么？',
        options: [
          {
            id: 'a-validated',
            label: '通过 Schema 校验的结构化结果，而不是整段推理原文',
            feedback: '正确。推理过程可以内部使用，入库仍要契约。',
          },
          {
            id: 'a-raw-cot',
            label: '把完整思维链原文直接写入订单表',
            feedback: '原文既不稳定，也难校验。',
          },
        ],
        answer: 'a-validated',
      },
    ],
  },
  evidence: {
    task: '跑通结构化结果校验测试。',
    checklist: ['缺字段拒绝', 'confidence 越界拒绝'],
  },
  sources: ['anthropic-agents', 'python-docs'],
  updatedAt: '2026-12-17',
};

export default lesson;
