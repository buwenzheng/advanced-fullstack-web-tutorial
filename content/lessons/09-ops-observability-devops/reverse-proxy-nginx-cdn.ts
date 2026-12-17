import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'reverse-proxy-nginx-cdn',
  scenario:
    '静态资源和 API 都直接暴露应用进程。证书续期、压缩和缓存全靠每个实例自己处理。后来加了 CDN，却把带用户 Cookie 的个性化页面也缓存了，用户 A 刷到了用户 B 的订单页。',
  objectives: [
    {
      text: '让反向代理负责 TLS 与转发，并按缓存键和 Cache-Control 区分公共资源与个性化响应',
      evidence: '判断哪些响应可以进 CDN，并找出错误缓存私有页面的配置',
    },
  ],
  activities: [
    {
      id: 'predict-cache-private',
      kind: 'predict',
      title: '先猜一猜：把登录后的订单页放进 CDN 会怎样？',
      prompt: '订单页响应没有 `private`/`no-store`，CDN 按 URL 缓存。',
      options: [
        {
          id: 'opt-cross-user',
          label: '后续用户可能拿到别人的缓存页面，造成越权泄露',
          feedback: '对。个性化响应默认不应被共享缓存。',
        },
        {
          id: 'opt-cdn-knows-user',
          label: 'CDN 会自动按登录用户隔离所有页面',
          feedback: '除非缓存键明确包含用户维度，否则默认按 URL。',
        },
      ],
      answer: 'opt-cross-user',
    },
    {
      id: 'explain-proxy',
      kind: 'explain',
      title: '机制拆解：反向代理、协商缓存与缓存投毒',
      blocks: [
        {
          type: 'text',
          text: 'Nginx 站在应用前面做 TLS 卸载、静态文件、限流和反向代理。公共静态资源可用长缓存加内容哈希文件名。HTML 和个性化 API 应 `private` 或 `no-store`。ETag/Last-Modified 用于协商缓存。缓存键若忽略关键请求头，或把不可信 Host/转发头纳入缓存，就可能出现缓存投毒或串用户。',
        },
        {
          type: 'compare',
          left: {
            title: '适合共享缓存',
            items: ['带哈希的 JS/CSS', '公开且无用户差异的静态资源', '明确的 Cache-Control'],
          },
          right: {
            title: '不要共享缓存',
            items: ['登录后的 HTML', '带 Set-Cookie 的响应', '按用户变化的 API'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：不要信任客户端随意传入的转发头来决定缓存键。TLS 在边缘终止后，到源站的链路仍要按威胁模型保护。',
        },
      ],
    },
    {
      id: 'diff-cache',
      kind: 'diff',
      title: 'Diff：找出把私有页放进共享缓存的配置',
      prompt: '找出危险 hunk。',
      prTitle: 'perf: cache more pages at the edge',
      hunks: [
        {
          id: 'hunk-hashed-asset',
          file: 'nginx.conf',
          header: '@@ -10,3 +10,4 @@ location /assets/',
          lines: [
            { op: 'ctx', text: '  # hashed filenames' },
            {
              op: 'add',
              text: '  add_header Cache-Control "public, max-age=31536000, immutable";',
            },
          ],
          feedback: '带内容哈希的静态资源适合长期公共缓存。',
        },
        {
          id: 'hunk-order-public',
          file: 'nginx.conf',
          header: '@@ -22,3 +23,4 @@ location /orders',
          lines: [
            { op: 'ctx', text: '  proxy_pass http://api;' },
            { op: 'add', text: '  add_header Cache-Control "public, max-age=600";' },
          ],
          feedback: '订单页是个性化内容，不能标成 public 共享缓存。',
        },
        {
          id: 'hunk-html-nostore',
          file: 'nginx.conf',
          header: '@@ -30,3 +32,4 @@ location /app',
          lines: [
            { op: 'ctx', text: '  proxy_pass http://web;' },
            { op: 'add', text: '  add_header Cache-Control "no-store";' },
          ],
          feedback: '应用壳和登录页禁用共享缓存是合理的。',
        },
      ],
      buggyHunk: 'hunk-order-public',
    },
    {
      id: 'code-cache-policy',
      kind: 'code',
      title: '动手：判断响应能否进共享缓存',
      prompt:
        '实现 `shared_cacheable(path, has_cookie, cache_control)` / `sharedCacheable`。若 `has_cookie` 为 True，或 `cache_control` 含 `private`/`no-store`，返回 False。仅当 path 以 `/assets/` 开头且 cache_control 含 `public` 时返回 True。其他情况 False。',
      hints: ['有 Cookie 的响应默认不要共享缓存。', '先处理拒绝条件。'],
      python: {
        starter: `def shared_cacheable(path, has_cookie, cache_control):
    return True
`,
        tests: `assert shared_cacheable("/assets/app.abc.js", False, "public, max-age=31536000") is True
assert shared_cacheable("/orders", False, "public, max-age=600") is False
assert shared_cacheable("/assets/app.abc.js", True, "public, max-age=31536000") is False
assert shared_cacheable("/assets/app.abc.js", False, "private, max-age=60") is False
`,
        solution: `def shared_cacheable(path, has_cookie, cache_control):
    if has_cookie:
        return False
    lowered = cache_control.lower()
    if "private" in lowered or "no-store" in lowered:
        return False
    return path.startswith("/assets/") and "public" in lowered
`,
      },
      js: {
        starter: `function sharedCacheable(path, hasCookie, cacheControl) {
  return true;
}
`,
        tests: `if (sharedCacheable('/assets/app.abc.js', false, 'public, max-age=31536000') !== true) throw new Error('asset');
if (sharedCacheable('/orders', false, 'public, max-age=600') !== false) throw new Error('orders');
if (sharedCacheable('/assets/app.abc.js', true, 'public, max-age=31536000') !== false) throw new Error('cookie');
if (sharedCacheable('/assets/app.abc.js', false, 'private, max-age=60') !== false) throw new Error('private');
`,
        solution: `function sharedCacheable(path, hasCookie, cacheControl) {
  if (hasCookie) return false;
  const lowered = cacheControl.toLowerCase();
  if (lowered.includes('private') || lowered.includes('no-store')) return false;
  return path.startsWith('/assets/') && lowered.includes('public');
}
`,
      },
    },
    {
      id: 'recall-cdn',
      kind: 'recall',
      title: '遮蔽回忆：缓存键为什么重要？',
      prompt: '合上讲解后回答：',
      checklist: ['哪些响应必须 no-store', '反向代理通常替应用承担什么'],
    },
    {
      id: 'transfer-host-header',
      kind: 'transfer',
      title: '迁移：按 Host 生成绝对链接',
      scenario: '源站根据请求 Host 头生成缓存页面里的绝对 URL，CDN 却没有把 Host 纳入缓存键。',
      prompt: '主要风险是？',
      options: [
        {
          id: 'opt-poison',
          label: '攻击者可用异常 Host 污染缓存，让后续用户拿到错误链接',
          feedback: '对。这是缓存投毒的典型条件。',
        },
        {
          id: 'opt-host-ignored',
          label: 'Host 头只影响日志，不会影响缓存内容',
          feedback: '若页面内容依赖 Host，忽略它就会串缓存。',
        },
      ],
      answer: 'opt-poison',
    },
  ],
  review: {
    prompt: '复习代理与 CDN：',
    checklist: ['公共与私有缓存', '缓存键'],
    questions: [
      {
        id: 'q-etag',
        prompt: 'ETag 协商缓存解决的是什么？',
        options: [
          {
            id: 'a-revalidate',
            label: '让客户端询问资源是否变化，未变则可复用本地副本',
            feedback: '正确。',
          },
          {
            id: 'a-auth',
            label: '用 ETag 代替登录鉴权',
            feedback: 'ETag 不是授权机制。',
          },
        ],
        answer: 'a-revalidate',
      },
    ],
  },
  evidence: {
    task: '指出错误的订单页缓存配置，并跑通共享缓存判断测试。',
    checklist: ['带 Cookie 的响应不可共享缓存', '非静态路径返回 false'],
  },
  sources: ['mdn-http', 'rfc-9110-http'],
  updatedAt: '2026-12-17',
};

export default lesson;
