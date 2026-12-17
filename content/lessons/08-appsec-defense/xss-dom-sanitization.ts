import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'xss-dom-sanitization',
  scenario:
    '评论区把用户内容直接写入 `innerHTML`。有人提交带脚本的文本后，其他读者打开页面就会执行这段脚本，会话 Cookie 若可被脚本读取就会被偷走。搜索页还把查询词原样拼进 HTML。',
  objectives: [
    {
      text: '按输出上下文做编码，默认不用 innerHTML 插入不可信内容，并用 CSP 降低漏网脚本的影响',
      evidence: '实现 HTML 文本编码，并判断哪些插入方式需要拒绝',
    },
  ],
  activities: [
    {
      id: 'predict-innerhtml',
      kind: 'predict',
      title: '先猜一猜：评论写进 innerHTML 会怎样？',
      prompt: '评论内容来自其他用户。前端执行 `el.innerHTML = comment`。',
      options: [
        {
          id: 'opt-script-run',
          label: '评论里的标记可能被当成 HTML/脚本执行，影响其他读者',
          feedback: '对。不可信内容默认应当按文本插入。',
        },
        {
          id: 'opt-react-auto',
          label: '只要项目用了前端框架，innerHTML 也一定会被自动消毒',
          feedback: '框架默认文本绑定较安全，但显式 innerHTML 仍会按 HTML 解析。',
        },
      ],
      answer: 'opt-script-run',
    },
    {
      id: 'explain-xss',
      kind: 'explain',
      title: '机制拆解：存储型、反射型与 DOM 型',
      blocks: [
        {
          type: 'text',
          text: '存储型 XSS 把恶意内容写入数据库，别人打开即中招。反射型把请求参数立刻回显到页面。DOM 型不经过服务端模板，而是前端把地址栏或接口数据写入危险 DOM API。修复原则：按上下文编码；文本用 textContent；富文本必须经严格允许名单消毒；CSP 限制脚本来源，作为纵深防御。',
        },
        {
          type: 'compare',
          left: {
            title: '更安全的输出',
            items: [
              'textContent / 框架默认文本绑定',
              'HTML 上下文编码 <>&',
              'CSP 禁止随意内联脚本',
            ],
          },
          right: {
            title: '高风险输出',
            items: ['innerHTML 插入评论', 'javascript: 链接', '把消毒交给黑名单替换 script'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：输入校验不能代替输出编码。HttpOnly Cookie 降低被脚本直接读取的风险，但不能代替消灭 XSS。本课只讲编码与 CSP 修复，不提供可复用攻击载荷清单。',
        },
      ],
    },
    {
      id: 'sim-xss',
      kind: 'simulator',
      title: '推演：关闭与开启输出防护',
      simulator: 'security-sandbox',
      presetId: 'sec-parameterized',
      failureMode: 'sec-exploit-demo',
      prompt: '在安全实验室切换 XSS 面板，观察未转义输出与开启防护后的差异。',
      explorationGoal: '确认修复点是输出编码和安全 DOM API，而不是只靠前端提示。',
    },
    {
      id: 'code-escape',
      kind: 'code',
      title: '动手：HTML 文本编码',
      prompt:
        '实现 `escape_html(text)` / `escapeHtml(text)`：依次替换 `&` `<` `>` `"` `\'` 为 `&amp;` `&lt;` `&gt;` `&quot;` `&#39;`。再实现 `safe_href(url)` / `safeHref(url)`：仅当以 `https://` 或 `/` 开头时原样返回，否则返回 `#`。',
      hints: ['必须先替换 &，否则后续实体会被再次转义。', '拒绝 javascript: 这类危险协议。'],
      python: {
        starter: `def escape_html(text):
    return text


def safe_href(url):
    return url
`,
        tests: `assert escape_html("<b>A&B</b>") == "&lt;b&gt;A&amp;B&lt;/b&gt;"
assert escape_html("O'Reilly") == "O&#39;Reilly"
assert safe_href("https://docs.example/a") == "https://docs.example/a"
assert safe_href("/learn") == "/learn"
assert safe_href("javascript:alert(1)") == "#"
`,
        solution: `def escape_html(text):
    return (
        text.replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace('"', "&quot;")
        .replace("'", "&#39;")
    )


def safe_href(url):
    if url.startswith("https://") or url.startswith("/"):
        return url
    return "#"
`,
      },
      js: {
        starter: `function escapeHtml(text) {
  return text;
}

function safeHref(url) {
  return url;
}
`,
        tests: `if (escapeHtml('<b>A&B</b>') !== '&lt;b&gt;A&amp;B&lt;/b&gt;') throw new Error('escape');
if (escapeHtml("O'Reilly") !== 'O&#39;Reilly') throw new Error('quote');
if (safeHref('https://docs.example/a') !== 'https://docs.example/a') throw new Error('https');
if (safeHref('/learn') !== '/learn') throw new Error('rel');
if (safeHref('javascript:alert(1)') !== '#') throw new Error('js');
`,
        solution: `function escapeHtml(text) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function safeHref(url) {
  if (url.startsWith('https://') || url.startsWith('/')) return url;
  return '#';
}
`,
      },
    },
    {
      id: 'recall-xss',
      kind: 'recall',
      title: '遮蔽回忆：为什么 textContent 更安全？',
      prompt: '合上讲解后回答：',
      checklist: ['三种 XSS 的差别', 'CSP 是主防线还是纵深防御'],
    },
    {
      id: 'transfer-markdown',
      kind: 'transfer',
      title: '迁移：用户 Markdown 预览',
      scenario: '产品要求评论支持加粗。有人把 Markdown 转成 HTML 后直接 innerHTML。',
      prompt: '正确处理是？',
      options: [
        {
          id: 'opt-sanitize',
          label: '转换后经允许名单消毒，只保留安全标签，并配合 CSP',
          feedback: '对。富文本必须消毒，不能直接当可信 HTML。',
        },
        {
          id: 'opt-md-safe',
          label: 'Markdown 本身安全，转换结果可以不消毒',
          feedback: 'Markdown 常允许原始 HTML，转换结果仍不可信。',
        },
      ],
      answer: 'opt-sanitize',
    },
  ],
  review: {
    prompt: '复习 XSS 防御：',
    checklist: ['输出编码', '安全链接协议'],
    questions: [
      {
        id: 'q-input-only',
        prompt: '为什么只在提交时过滤 script 单词不够？',
        options: [
          {
            id: 'a-context',
            label: '危险取决于输出上下文，过滤容易漏，且可能误伤正常文本',
            feedback: '正确。',
          },
          {
            id: 'a-enough',
            label: '只要去掉 script，任何 HTML 插入都安全',
            feedback: '事件属性和其他标签同样危险。',
          },
        ],
        answer: 'a-context',
      },
    ],
  },
  evidence: {
    task: '跑通 HTML 编码与链接允许名单测试。',
    checklist: ['尖括号被编码', '非 https 与站内路径的链接被拒绝'],
  },
  sources: ['owasp-top-10', 'mdn-http'],
  updatedAt: '2026-12-17',
};

export default lesson;
