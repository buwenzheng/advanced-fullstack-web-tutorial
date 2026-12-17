import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'ssrf-internal-network',
  scenario:
    '头像功能允许用户填写任意图片 URL，服务器去抓取后再存起来。有人填了内网地址和云主机元数据地址，服务器用自己的内网身份去请求，把本不该暴露的管理接口响应存进了对象存储。',
  objectives: [
    {
      text: '把服务端出站请求限制在允许的协议、主机和解析后的公网地址，禁止访问内网与元数据',
      evidence: '实现 URL 允许名单，并在解析后拒绝私网、回环和链路本地地址',
    },
  ],
  activities: [
    {
      id: 'predict-ssrf',
      kind: 'predict',
      title: '先猜一猜：服务器去抓用户给的 URL 有什么额外风险？',
      prompt: '浏览器自己通常打不到内网管理口。改由后端代为请求后，风险变成什么？',
      options: [
        {
          id: 'opt-server-reach',
          label: '服务器可能访问内网、本机和云元数据，相当于把内部网络暴露给外部输入',
          feedback: '对。SSRF 的关键是“用服务器的网络位置替用户发请求”。',
        },
        {
          id: 'opt-browser-same',
          label: '后端抓取和浏览器打开完全一样，不会多出内网风险',
          feedback: '后端通常能到达浏览器到不了的内部地址。',
        },
      ],
      answer: 'opt-server-reach',
    },
    {
      id: 'explain-ssrf',
      kind: 'explain',
      title: '机制拆解：出站允许名单与解析后检查',
      blocks: [
        {
          type: 'text',
          text: 'SSRF 出现在服务端根据用户输入发起请求的功能里：抓头像、Webhook 调试、文档预览。防御要限制协议为 https，主机走允许名单，DNS 解析后再检查 IP 是否属于回环、私网、链路本地或元数据地址，并禁止跟随跳转到这些目标。黑名单挡不住解析变化和跳转，所以要以允许名单和解析后复核为主。',
        },
        {
          type: 'compare',
          left: {
            title: '安全出站',
            items: ['只允许 https', '主机允许名单', '解析后的 IP 必须是预期公网地址'],
          },
          right: {
            title: '危险出站',
            items: ['任意 URL', '只检查字符串里有没有 localhost', '自动跟随跳转到内网'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：不要把云元数据、Redis、管理口暴露给出站抓取器。本课只讲允许名单和地址分类修复，不提供绕过黑名单或探测内网的步骤。',
        },
      ],
    },
    {
      id: 'code-ssrf-guard',
      kind: 'code',
      title: '动手：协议、主机与解析地址检查',
      prompt:
        '实现 `allow_fetch(url, resolved_ip, allowed_hosts)` / `allowFetch`。规则：url 必须以 `https://` 开头；取出主机名（`https://` 之后、下一个 `/` 之前）；主机必须在 allowed_hosts 中；resolved_ip 若以 `127.`、`10.`、`192.168.`、`169.254.` 开头，或等于 `::1`，则拒绝。全部通过返回 True。',
      hints: ['先检查协议和主机，再检查解析后的 IP。', '元数据地址属于链路本地，必须拒绝。'],
      python: {
        starter: `def allow_fetch(url, resolved_ip, allowed_hosts):
    return True
`,
        tests: `hosts = ["cdn.example"]
assert allow_fetch("https://cdn.example/a.png", "1.1.1.1", hosts) is True
assert allow_fetch("http://cdn.example/a.png", "1.1.1.1", hosts) is False
assert allow_fetch("https://evil.example/a.png", "1.1.1.1", hosts) is False
assert allow_fetch("https://cdn.example/a.png", "127.0.0.1", hosts) is False
assert allow_fetch("https://cdn.example/a.png", "169.254.169.254", hosts) is False
assert allow_fetch("https://cdn.example/a.png", "10.0.0.8", hosts) is False
`,
        solution: `def allow_fetch(url, resolved_ip, allowed_hosts):
    if not url.startswith("https://"):
        return False
    rest = url[len("https://"):]
    host = rest.split("/", 1)[0]
    if host not in allowed_hosts:
        return False
    blocked_prefixes = ("127.", "10.", "192.168.", "169.254.")
    if resolved_ip == "::1" or resolved_ip.startswith(blocked_prefixes):
        return False
    return True
`,
      },
      js: {
        starter: `function allowFetch(url, resolvedIp, allowedHosts) {
  return true;
}
`,
        tests: `const hosts = ['cdn.example'];
if (allowFetch('https://cdn.example/a.png', '1.1.1.1', hosts) !== true) throw new Error('ok');
if (allowFetch('http://cdn.example/a.png', '1.1.1.1', hosts) !== false) throw new Error('http');
if (allowFetch('https://evil.example/a.png', '1.1.1.1', hosts) !== false) throw new Error('host');
if (allowFetch('https://cdn.example/a.png', '127.0.0.1', hosts) !== false) throw new Error('loop');
if (allowFetch('https://cdn.example/a.png', '169.254.169.254', hosts) !== false) throw new Error('meta');
if (allowFetch('https://cdn.example/a.png', '10.0.0.8', hosts) !== false) throw new Error('priv');
`,
        solution: `function allowFetch(url, resolvedIp, allowedHosts) {
  if (!url.startsWith('https://')) return false;
  const host = url.slice('https://'.length).split('/')[0];
  if (!allowedHosts.includes(host)) return false;
  if (resolvedIp === '::1') return false;
  if (['127.', '10.', '192.168.', '169.254.'].some((p) => resolvedIp.startsWith(p))) return false;
  return true;
}
`,
      },
    },
    {
      id: 'recall-ssrf',
      kind: 'recall',
      title: '遮蔽回忆：为什么要看解析后的 IP？',
      prompt: '合上讲解后回答：',
      checklist: ['只检查 URL 字符串为什么不够', '跳转为什么也要再检查一次'],
    },
    {
      id: 'transfer-webhook-debug',
      kind: 'transfer',
      title: '迁移：Webhook 调试按钮',
      scenario: '后台提供“向我填写的 URL 发送测试事件”。运维图方便，允许填任意地址。',
      prompt: '上线前必须补上的控制是？',
      options: [
        {
          id: 'opt-same-ssrf',
          label: '同样做出站允许名单、解析后地址检查和禁止跳转到内网',
          feedback: '对。任何服务端代发请求都是 SSRF 面。',
        },
        {
          id: 'opt-admin-only-url',
          label: '只要接口需要管理员登录，就可以请求任意内网地址',
          feedback: '管理员账号被盗或误用时，内网仍会被打到。',
        },
      ],
      answer: 'opt-same-ssrf',
    },
  ],
  review: {
    prompt: '复习 SSRF 防御：',
    checklist: ['允许名单', '解析后复核'],
    questions: [
      {
        id: 'q-blacklist-localhost',
        prompt: '为什么只拦截 URL 里出现 localhost 不够？',
        options: [
          {
            id: 'a-resolve',
            label: '主机名解析结果和跳转目标仍可能落到内网或元数据地址',
            feedback: '正确。必须以解析后的地址为准。',
          },
          {
            id: 'a-localhost-only',
            label: '内网风险只存在于 localhost 这一个名字',
            feedback: '私网和链路本地地址同样危险。',
          },
        ],
        answer: 'a-resolve',
      },
    ],
  },
  evidence: {
    task: '跑通出站允许名单测试。',
    checklist: ['拒绝 http 与未知主机', '拒绝回环、私网和元数据地址'],
  },
  sources: ['owasp-api-top-10', 'owasp-top-10'],
  updatedAt: '2026-12-17',
};

export default lesson;
