import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'llm-output-pii-safety',
  scenario:
    '客服助手把模型返回的 HTML 直接插入页面，又把用户手机号写进日志。系统提示里还写着内部数据库口令，指望模型“不要说出去”。输出一旦被当成可信内容，XSS、注入和隐私泄露会一起出现。',
  objectives: [
    {
      text: '把模型输出当作不可信输入：编码后再渲染，脱敏后再记录，密钥永不进入提示词',
      evidence: '完成输出编码与 PII 脱敏，并指出系统提示藏密钥的风险',
    },
  ],
  activities: [
    {
      id: 'predict-output',
      kind: 'predict',
      title: '先猜一猜：模型生成的 HTML 能直接 innerHTML 吗？',
      prompt: '助手回复里夹带了看起来像标签的文本。',
      options: [
        {
          id: 'opt-untrusted',
          label: '不能。模型输出和用户输入一样不可信，必须编码或走安全 DOM API',
          feedback: '对。生成内容可能被上下文污染。',
        },
        {
          id: 'opt-model-safe',
          label: '能。模型公司保证输出不含危险标记',
          feedback: '模型不负责你的渲染安全。',
        },
      ],
      answer: 'opt-untrusted',
    },
    {
      id: 'explain-pii',
      kind: 'explain',
      title: '机制拆解：输出隔离与最小暴露',
      blocks: [
        {
          type: 'text',
          text: 'LLM05 提醒：输出进入浏览器、SQL 或 Shell 前，仍要按对应通道做编码或参数绑定。LLM02/LLM07 提醒：日志和提示词里不要出现密钥、完整证件号或未脱敏手机号。系统提示可以被间接泄露或被日志采集，不能当作保险柜。',
        },
        {
          type: 'compare',
          left: {
            title: '安全出口',
            items: ['文本节点渲染', '日志脱敏', '密钥只放服务端密钥库'],
          },
          right: {
            title: '高风险出口',
            items: [
              '把模型 HTML 当可信模板',
              '完整对话原文进分析日志',
              'System Prompt 写数据库口令',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：本课只讲输出编码、脱敏和密钥隔离，不提供越狱或提示注入操作步骤。前端过滤不能代替服务端鉴权和输出编码。',
        },
      ],
    },
    {
      id: 'sim-output',
      kind: 'simulator',
      title: '推演：未转义输出与开启防护',
      simulator: 'security-sandbox',
      presetId: 'sec-parameterized',
      failureMode: 'sec-exploit-demo',
      prompt: '在安全实验室观察未防护输出与开启防护后的差异，确认修复点在编码和隔离。',
      explorationGoal: '确认模型或用户内容进入页面前必须走安全输出路径。',
    },
    {
      id: 'code-redact',
      kind: 'code',
      title: '动手：输出编码与脱敏',
      prompt:
        '实现 `escape_html(text)` / `escapeHtml`：把 `& < >` 分别换成 `&amp; &lt; &gt;`。实现 `redact_phone(text)` / `redactPhone`：把连续 11 位数字替换成 `***********`。',
      hints: ['先替换 &，再替换尖括号。', '脱敏发生在写日志之前。'],
      python: {
        starter: `def escape_html(text):
    return text


def redact_phone(text):
    return text
`,
        tests: `assert escape_html("A&B<C>") == "A&amp;B&lt;C&gt;"
assert redact_phone("call 13800138000 now") == "call *********** now"
assert redact_phone("no phone") == "no phone"
`,
        solution: `def escape_html(text):
    return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def redact_phone(text):
    out = []
    i = 0
    while i < len(text):
        if text[i].isdigit():
            j = i
            while j < len(text) and text[j].isdigit():
                j += 1
            chunk = text[i:j]
            out.append("***********" if len(chunk) == 11 else chunk)
            i = j
        else:
            out.append(text[i])
            i += 1
    return "".join(out)
`,
      },
      js: {
        starter: `function escapeHtml(text) {
  return text;
}

function redactPhone(text) {
  return text;
}
`,
        tests: `if (escapeHtml('A&B<C>') !== 'A&amp;B&lt;C&gt;') throw new Error('escape');
if (redactPhone('call 13800138000 now') !== 'call *********** now') throw new Error('phone');
if (redactPhone('no phone') !== 'no phone') throw new Error('plain');
`,
        solution: `function escapeHtml(text) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function redactPhone(text) {
  return text.replace(/\\d{11}/g, '***********');
}
`,
      },
    },
    {
      id: 'recall-pii',
      kind: 'recall',
      title: '遮蔽回忆：为什么系统提示不能藏密钥？',
      prompt: '合上讲解后回答：',
      checklist: ['模型输出为什么仍要编码', 'PII 应在哪一层脱敏'],
    },
    {
      id: 'transfer-log',
      kind: 'transfer',
      title: '迁移：把完整对话送给分析平台',
      scenario: '对话里可能有地址和验证码。',
      prompt: '更安全的默认是？',
      options: [
        {
          id: 'opt-redact-log',
          label: '先脱敏再记录，并限制可访问日志的角色',
          feedback: '对。可观测性不能变成隐私副本。',
        },
        {
          id: 'opt-raw-log',
          label: '为了排障完整，原样保存全部对话和系统提示',
          feedback: '这会把密钥和 PII 扩散到更多系统。',
        },
      ],
      answer: 'opt-redact-log',
    },
  ],
  review: {
    prompt: '复习输出安全：',
    checklist: ['编码', '脱敏', '密钥隔离'],
    questions: [
      {
        id: 'q-secret-prompt',
        prompt: '为什么不要把生产密钥写进 System Prompt？',
        options: [
          {
            id: 'a-leak-path',
            label: '提示词可能出现在日志、报错或模型输出里',
            feedback: '正确。',
          },
          {
            id: 'a-model-needs',
            label: '模型必须看到真实口令才能调用内部接口',
            feedback: '内部调用应由服务端持有密钥，而不是让模型转发口令。',
          },
        ],
        answer: 'a-leak-path',
      },
    ],
  },
  evidence: {
    task: '完成安全实验室观察，并跑通编码与脱敏测试。',
    checklist: ['尖括号被编码', '11 位号码被脱敏'],
  },
  sources: ['owasp-llm-top-10', 'owasp-top-10', 'wcag-a11y'],
  updatedAt: '2026-12-17',
};

export default lesson;
