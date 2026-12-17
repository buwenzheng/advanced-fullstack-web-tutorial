import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'realtime-sse-websocket',
  scenario:
    '你在给团队的 AI 对话系统做实时打字机输出。前任开发为了图“全双工高大上”直接上了 WebSocket，结果公司客户内网代理大量拦截 WS 握手，且上线后发现任何第三方网站都能借用用户 Cookie 连入 WebSocket 窃听消息（CSWSH）。等你改用 `fetch()` 接 SSE 流式输出时，又因为直接写了 `JSON.parse(chunk)`，在网络稍微抖动、一个 JSON 事件被 TCP 拆成两个包时当场报错卡死。',
  objectives: [
    {
      text: '分清短/长轮询、SSE（Server-Sent Events）与 WebSocket 在通信方向、HTTP 穿透与断线重连上的选型边界',
      evidence:
        '在实时通信 Audit 中为 AI 推流、低频通知与多人协作白板匹配克制方案并拦截高危 URL Token 鉴权',
    },
    {
      text: '掌握流式分包增量解析与 WebSocket 跨站劫持（CSWSH）防御：处理半包粘包缓冲与握手 Origin 白名单',
      evidence:
        '用 Python 3 与 JS 实现能扛住半包切断、粘包、多行 data 与心跳注释的 SSE 解析器，并在 Diff 中抓出缺失 Origin 校验的 WS 漏洞',
    },
  ],
  activities: [
    {
      id: 'predict-ai-sse',
      kind: 'predict',
      title: '先猜一猜：AI 打字机几乎清一色用 SSE 而不是 WebSocket，图啥？',
      prompt:
        '用户发一条 Prompt 给后端，后端模型连续吐出 300 个词元片段推给浏览器。为什么 OpenAI、Anthropic 等主流大模型 API 和现代 AI 应用几乎都首选 **SSE（`text/event-stream`）** 而不是 WebSocket？',
      options: [
        {
          id: 'opt-sse-http-fit',
          label:
            'AI 推流本质是“一次请求 -> 服务端单向持续推送”，SSE 就是标准 HTTP 响应，天然复用 HTTPS、Authorization 头、CDN 代理与 AbortController 取消',
          feedback:
            '完全正确！单向服务端推流不需要全双工双向通道，用标准 HTTP 流式响应还能避开很多企业防火墙对 WebSocket 协议升级的拦截。',
        },
        {
          id: 'opt-ws-no-text',
          label: '因为 WebSocket 只能传二进制音频视频，不能传输 UTF-8 JSON 字符串',
          feedback:
            'WebSocket 既支持文本帧也支持二进制帧；它被弃用是因为单向推流强上全双工协议与有状态连接管理纯属杀鸡用牛刀。',
        },
        {
          id: 'opt-polling-better',
          label: '因为每隔 50ms 轮询一次数据库比 SSE 延迟更低且更省带宽',
          feedback:
            '高频短轮询会发出大量无意义的空请求头和重复建连，不仅白烧后端 CPU，打字机手感也会一顿一顿的。',
        },
      ],
      answer: 'opt-sse-http-fit',
    },
    {
      id: 'explain-realtime-sse-ws',
      kind: 'explain',
      title: '机制拆解：单向传送带（SSE）vs 双向对讲机（WS），以及半包缓冲真相',
      blocks: [
        {
          type: 'text',
          text: '把三种实时通信比作点餐通信：**轮询（Polling）** 是顾客每隔几秒喊一嗓子“菜好了吗？”（短轮询）或干脆拨通电话一直不挂直到出菜（长轮询）；**SSE（Server-Sent Events）** 就像点完单后，后厨顺着一条**单向传送带**，每炒好一小份（如模型吐出一个词）就放个托盘推到你桌前，托盘之间靠**空行 `\\n\\n`** 隔开；而 **WebSocket** 则是通过 HTTP `101 Switching Protocols` 升级出一台**全双工对讲机**，前厅后厨随时都能同时互相插话。',
        },
        {
          type: 'flow',
          caption: 'SSE（text/event-stream）增量流解析为什么必须带持久化 Buffer？',
          nodes: [
            '网络层到达任意长度 chunk（可能把一条 JSON 从中间腰斩！）',
            '用流式解码器转成文本并拼接到未消费 buffer',
            '循环查找完整的帧结束符 "\\n\\n"（支持 \\r\\n\\r\\n）',
            '逐行提取 event / id / data，跳过 ":" 开头的心跳注释行',
            '尾部没凑齐 "\\n\\n" 的半截数据留在 buffer，等下一个 chunk 到达拼合',
          ],
        },
        {
          type: 'text',
          text: '写前端 SSE 客户端还有两个关键工程细节：**第一**，浏览器自带的 `new EventSource(url)` 只支持 `GET` 且不能带自定义 `Authorization` 请求头，所以带超长对话历史的 AI 接口普遍改用 `fetch(url, { method: "POST", headers, body, signal })` 读取 `response.body.getReader()` 手动喂给增量 SSE 解析器；**第二**，如果使用 WebSocket 传敏感信息，千万牢记**浏览器对 WebSocket 不会触发 CORS 阻断**——只要用户已登录，恶意网站照样能自动带着同站 Cookie 连上你的 WS 服务端，因此必须在握手阶段严格校验 `Origin` 白名单！',
        },
        {
          type: 'compare',
          left: {
            title: 'SSE（HTTP 流式响应）',
            items: [
              '服务端 -> 客户端单向流（AI 打字机、实时日志、股票行情首选）',
              '纯 HTTP/1.1 或 HTTP/2 传输，穿透企业代理与 WAF 最省心',
              'fetch() 流支持 POST 请求体、Bearer 鉴权头与 AbortController 随停随断',
            ],
          },
          right: {
            title: 'WebSocket（全双工长连接）',
            items: [
              '客户端 <-> 服务端高频双向低延迟通信（协作白板、联机游戏、语音信令）',
              '支持原生二进制帧，省去重复 HTTP 头开销',
              '代价：需维护有状态连接、心跳保活、跨实例广播与严格的握手 Origin 校验',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式红线：1）**绝不要假定一个 TCP/ReadableStream chunk 就是一条完整的 SSE 消息或完整 JSON**！本机 localhost 因为环回包大常常“凑巧不拆包”，一上公网遇到半包或粘包就会立刻抛 SyntaxError 中断对话；2）**WebSocket 鉴权严禁把长期 Token 塞在 URL `?token=xxx` 里**（会被 Nginx 访问日志和网关监控明文记录），靠 Cookie 鉴权时也绝不能漏掉 `Origin` 白名单校验（防 CSWSH 跨站劫持）；3）如果业务只是几分钟才推一次通知，别为了虚荣硬维护几万条持久长连接。',
        },
      ],
    },
    {
      id: 'diff-ws-origin-cswsh',
      kind: 'diff',
      title: '30 秒 PR Diff 排雷：抓出 WebSocket 与 SSE 代码里的隐藏安全洞',
      prompt:
        '团队刚合入了一版包含 AI SSE 流式响应与站内实时 WebSocket 通知的 PR。找出下面 Diff 中存在高危跨站劫持隐患的片段：',
      prTitle: 'feat(realtime): add SSE chat headers and WS notification gateway',
      hunks: [
        {
          id: 'hunk-sse-response-headers',
          file: 'src/server/chatStream.ts',
          header: '@@ -15,6 +15,9 @@ export function initSseResponse(res: ServerResponse) {',
          lines: [
            {
              op: 'ctx',
              text: "  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');",
            },
            { op: 'add', text: "  res.setHeader('Cache-Control', 'no-cache, no-transform');" },
            { op: 'add', text: "  res.setHeader('X-Accel-Buffering', 'no');" },
          ],
          feedback:
            '这组 SSE 响应头设置得很专业：`no-transform` 和 `X-Accel-Buffering: no` 能阻止 Nginx 或中间代理攒包缓冲，确保 token 逐字实时吐出。',
        },
        {
          id: 'hunk-ws-missing-origin',
          file: 'src/server/wsServer.ts',
          header: '@@ -28,7 +28,10 @@ wss.on("connection", (socket, req) => {',
          lines: [
            { op: 'ctx', text: '  // 从同站 HttpOnly Cookie 解析当前登录用户' },
            { op: 'add', text: '  const session = parseAuthCookie(req.headers.cookie);' },
            { op: 'add', text: '  if (!session) return socket.close(1008, "Unauthorized");' },
            { op: 'add', text: '  registerUserSocket(session.userId, socket);' },
          ],
          feedback:
            '抓到致命漏洞（CSWSH 跨站 WebSocket 劫持）！浏览器连接 WebSocket 时会自动带上你的同站 Cookie，但浏览器同源策略**不会拦截**恶意第三方网站发起 WS 建连。必须第一时间校验 `req.headers.origin` 是否严格匹配你的前端域名白名单，否则黑客网页就能冒充用户连入窃听实时消息！',
        },
        {
          id: 'hunk-fetch-abort',
          file: 'src/client/aiStream.ts',
          header:
            '@@ -42,5 +42,7 @@ export async function readChatStream(prompt: string, signal: AbortSignal) {',
          lines: [
            {
              op: 'ctx',
              text: "  const res = await fetch('/api/chat', { method: 'POST', body: JSON.stringify({ prompt }), signal });",
            },
            {
              op: 'add',
              text: '  if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);',
            },
          ],
          feedback: '这里正确传递了 `AbortSignal` 并检查了响应体状态，无安全缺陷。',
        },
      ],
      buggyHunk: 'hunk-ws-missing-origin',
    },
    {
      id: 'audit-realtime-arch',
      kind: 'audit',
      title: '架构判断 Audit：审查团队协作产品实时通信技术选型',
      prompt: '根据以下三类业务需求与安全约束，对四项设计方案做裁决（保留 / 精简 / 驳回）：',
      proposalTitle: '全栈协作助手 V2 实时通信协议评审',
      constraints: [
        'AI 问答打字机单次发送较长上下文 JSON Body 并要求携带 Bearer Token',
        '多人在线白板需要 60fps 双向同步画笔坐标',
        '后台导出报表耗时约 2 分钟，完成后给页面右下角弹个完成提示即可',
      ],
      items: [
        {
          id: 'item-keep-sse-post',
          title:
            'AI 打字机：采用 fetch(POST) + ReadableStream 消费服务端 text/event-stream SSE 响应',
          proposal:
            '绕开原生 EventSource 不能发 POST Body 和自定义 Header 的局限，流结束后自动释放 HTTP 连接。',
          verdict: 'keep',
          feedback:
            '完全正确！这正是现代 AI 应用流式输出的标准工业实践，兼顾安全鉴权头、长请求体与代理穿透。',
        },
        {
          id: 'item-keep-ws-board',
          title: '协同白板：采用 wss:// WebSocket 全双工连接 + 握手 Origin 白名单 + 心跳超时清理',
          proposal:
            '画笔广播要求双向毫秒级低延迟，服务端握手验证 Origin 白名单与一次性 Ticket 后建连。',
          verdict: 'keep',
          feedback:
            '用在该用的地方！双向高频低延迟正是 WebSocket 不可替代的场景，且把 Origin 白名单防线补齐了。',
        },
        {
          id: 'item-simplify-export-ws',
          title: '报表导出提醒：为这一个 2 分钟推一次的低频功能专门自建一套独立 WebSocket 广播集群',
          proposal: '所有用户打开后台不管导不导出都先建立并维持一条 WebSocket 长连接等着。',
          verdict: 'simplify',
          feedback:
            '典型的过度设计，应精简！为一个低频异步导出提醒长期维持上万条闲置连接太浪费内存，触发导出后轮询状态接口（或按需短暂轮询/复用单条通知流）即可。',
          recommendedFix: '仅在用户点击“导出”后每 3-5 秒轻量轮询任务状态，完成后即停。',
        },
        {
          id: 'item-reject-query-jwt',
          title:
            'WS 快捷鉴权：直接把用户长期有效 JWT 拼在连接 URL `wss://app.com/ws?token=eyJ...` 中',
          proposal:
            '浏览器的 WebSocket API 没法直接设 Authorization 头，所以把长期 JWT 放 URL 查询参数最省事。',
          verdict: 'reject',
          feedback:
            '坚决驳回！URL 会被 Nginx/CDN 访问日志、代理服务器和浏览器监控工具全量明文落盘，导致长期凭据泄漏；应先通过 HTTPS 接口换取 10 秒有效且单次作废的短 Ticket，或采用同源 Cookie 配合严格 Origin 校验。',
        },
      ],
    },
    {
      id: 'code-sse-parser',
      kind: 'code',
      title: '动手编写：抗半包与粘包的增量 SSE 流解析器（Python / JS 双轨）',
      prompt:
        '请实现 `SseStreamParser` 类的 `feed(chunk)` 方法，模拟真实网络接收分片流（先将 `\\r\\n` 规范化为 `\\n`，保留跨分片未完整结束的文本）：1）每条完整 SSE 事件以空行 `\\n\\n` 结束，未收齐的尾段必须暂存等待下一次 `feed`；2）忽略空行及以冒号 `:` 开头的注释/心跳行（若整帧没有任何 `data:` 行则不触发事件）；3）解析 `event:`（默认 `"message"`）、`id:`（默认 `None`/`null`）与 `data:`（按 SSE 规范若冒号后紧跟一个空格则只去掉这一个空格，同一事件内多行 `data:` 用 `"\\n"` 拼接）；4）返回本批完成解析的事件列表 `[{ event, data, id }]`。',
      hints: [
        '提示 1：把新到达的 chunk 拼进内部 self.buffer（this.buffer）后，先做 .replace("\\r\\n", "\\n")，再用 while 循环每次拆出第一组 "\\n\\n" 前的帧文本。',
        '提示 2：切分每行字段时只按第一个 ":" 拆分（Python 用 line.split(":", 1)，JS 用 indexOf(":")）；千万不要对 data 值用 trim()，否则会误删模型输出的正常前导空格，只判断 value.startswith(" ") 时切掉第 1 个空格即可！',
        '提示 3：如果一个 chunk 只有 ": keep-alive\\n\\n"，data_lines 为空，跳过不要 emit 事件。',
      ],
      python: {
        starter: `class SseStreamParser:
    def __init__(self) -> None:
        self.buffer = ""

    def feed(self, chunk: str) -> list[dict[str, str | None]]:
        # TODO: 增量拼接缓冲区，按 \\n\\n 切分完整 SSE 事件并解析 event / id / data
        return []
`,
        tests: `parser = SseStreamParser()

# 1. 半包断在 JSON 与空行中间，必须缓冲直到空行凑齐
assert parser.feed('event: delta\\ndata: {"t":"你') == []
assert parser.feed('好"}\\n') == []
ev1 = parser.feed("\\n")
assert ev1 == [{"event": "delta", "data": '{"t":"你好"}', "id": None}], f"got {ev1}"

# 2. 粘包混合：心跳注释 + 多行 data + [DONE]
sticky = ": keep-alive\\n\\nid: 42\\ndata:  leading space\\ndata: line2\\n\\ndata: [DONE]\\n\\n"
ev2 = parser.feed(sticky)
assert ev2 == [
    {"event": "message", "data": " leading space\\nline2", "id": "42"},
    {"event": "message", "data": "[DONE]", "id": None},
], f"got {ev2}"

# 3. CRLF 跨分片换行拆开（\\r 在前，\\n 在后）
assert parser.feed("data: crlf-ok\\r\\n\\r") == []
ev3 = parser.feed("\\n")
assert ev3 == [{"event": "message", "data": "crlf-ok", "id": None}], f"got {ev3}"

# 4. 纯注释帧不能输出事件
assert parser.feed(": ping\\n\\n") == []
`,
        solution: `class SseStreamParser:
    def __init__(self) -> None:
        self.buffer = ""

    def feed(self, chunk: str) -> list[dict[str, str | None]]:
        if not chunk:
            return []
        self.buffer = (self.buffer + chunk).replace("\\r\\n", "\\n")
        events: list[dict[str, str | None]] = []
        while "\\n\\n" in self.buffer:
            raw_frame, self.buffer = self.buffer.split("\\n\\n", 1)
            parsed = self._parse_frame(raw_frame)
            if parsed is not None:
                events.append(parsed)
        return events

    def _parse_frame(self, raw_frame: str) -> dict[str, str | None] | None:
        event_name = "message"
        event_id: str | None = None
        data_lines: list[str] = []
        for line in raw_frame.split("\\n"):
            if not line or line.startswith(":"):
                continue
            if ":" in line:
                field, value = line.split(":", 1)
                if value.startswith(" "):
                    value = value[1:]
            else:
                field, value = line, ""
            if field == "event":
                event_name = value
            elif field == "id":
                event_id = value
            elif field == "data":
                data_lines.append(value)
        if not data_lines:
            return None
        return {"event": event_name, "data": "\\n".join(data_lines), "id": event_id}
`,
      },
      js: {
        starter: `class SseStreamParser {
  constructor() {
    this.buffer = '';
  }

  feed(chunk) {
    // TODO: 增量拼接缓冲区，按 \\n\\n 切分完整 SSE 事件并解析 event / id / data
    return [];
  }
}
`,
        tests: `const parser = new SseStreamParser();

// 1. 半包断在 JSON 与空行中间
if (parser.feed('event: delta\\ndata: {"t":"你').length !== 0) {
  throw new Error('Must buffer incomplete frame');
}
if (parser.feed('好"}\\n').length !== 0) {
  throw new Error('Must wait for blank line separator');
}
const ev1 = parser.feed('\\n');
if (
  JSON.stringify(ev1) !==
  JSON.stringify([{ event: 'delta', data: '{"t":"你好"}', id: null }])
) {
  throw new Error('ev1 mismatch: ' + JSON.stringify(ev1));
}

// 2. 粘包混合：心跳注释 + 多行 data + [DONE]
const sticky = ': keep-alive\\n\\nid: 42\\ndata:  leading space\\ndata: line2\\n\\ndata: [DONE]\\n\\n';
const ev2 = parser.feed(sticky);
const expected2 = [
  { event: 'message', data: ' leading space\\nline2', id: '42' },
  { event: 'message', data: '[DONE]', id: null },
];
if (JSON.stringify(ev2) !== JSON.stringify(expected2)) {
  throw new Error('ev2 mismatch: ' + JSON.stringify(ev2));
}

// 3. CRLF 跨分片拆分
if (parser.feed('data: crlf-ok\\r\\n\\r').length !== 0) {
  throw new Error('Must buffer split CRLF');
}
const ev3 = parser.feed('\\n');
if (JSON.stringify(ev3) !== JSON.stringify([{ event: 'message', data: 'crlf-ok', id: null }])) {
  throw new Error('ev3 mismatch: ' + JSON.stringify(ev3));
}

// 4. 纯注释帧不可触发事件
if (parser.feed(': ping\\n\\n').length !== 0) {
  throw new Error('Comment-only frame must be ignored');
}
`,
        solution: `class SseStreamParser {
  constructor() {
    this.buffer = '';
  }

  feed(chunk) {
    if (!chunk) return [];
    this.buffer = (this.buffer + chunk).replace(/\\r\\n/g, '\\n');
    const events = [];
    let sepIdx = this.buffer.indexOf('\\n\\n');
    while (sepIdx !== -1) {
      const rawFrame = this.buffer.slice(0, sepIdx);
      this.buffer = this.buffer.slice(sepIdx + 2);
      const parsed = this._parseFrame(rawFrame);
      if (parsed) events.push(parsed);
      sepIdx = this.buffer.indexOf('\\n\\n');
    }
    return events;
  }

  _parseFrame(rawFrame) {
    let eventName = 'message';
    let eventId = null;
    const dataLines = [];
    for (const line of rawFrame.split('\\n')) {
      if (!line || line.startsWith(':')) continue;
      const colonIdx = line.indexOf(':');
      const field = colonIdx === -1 ? line : line.slice(0, colonIdx);
      let value = colonIdx === -1 ? '' : line.slice(colonIdx + 1);
      if (value.startsWith(' ')) value = value.slice(1);
      if (field === 'event') {
        eventName = value;
      } else if (field === 'id') {
        eventId = value;
      } else if (field === 'data') {
        dataLines.push(value);
      }
    }
    if (dataLines.length === 0) return null;
    return { event: eventName, data: dataLines.join('\\n'), id: eventId };
  }
}
`,
      },
    },
    {
      id: 'recall-realtime',
      kind: 'recall',
      title: '遮蔽回忆：不用参考答案复述实时流与安全要点',
      prompt: '开启顶部「遮蔽讲解」开关，对照下面三个问题自我检测：',
      checklist: [
        '短轮询、长轮询、SSE 与 WebSocket 各自的连接模型和适用边界是什么？为什么 AI 推流首选 SSE？',
        '为什么在流式传输里绝对不能写 `JSON.parse(chunk)`？`SseStreamParser` 的缓冲区是怎么消除半包与粘包崩溃的？',
        '为什么用 Cookie 鉴权的 WebSocket 服务端必须在握手时核验 `Origin` 白名单（防 CSWSH）？',
      ],
    },
    {
      id: 'transfer-stream-cancel',
      kind: 'transfer',
      title: '跨情境迁移：用户中途切走对话，如何止损还在狂吐字的大模型流？',
      scenario:
        '你的 AI 聊天界面使用 `fetch()` 消费后端的 SSE 流式接口。当模型刚回答到一半时，用户点「停止生成」或切换到了另一个会话窗口。团队发现两件事：一是后端大模型仍在后台白白跑完剩下几千 Token 产生账单；二是旧流偶尔还会把文字 append 到新会话末尾。',
      prompt: '下面哪套前后端联动改造能同时根治“钱白烧”与“串台渲染”？',
      options: [
        {
          id: 'opt-abort-plus-disconnect',
          label:
            '前端用 `AbortController.abort()` 立即掐断请求（加会话版本号隔离），后端监听请求连接断开事件（如 `req.on("close")`）同步中止上游 LLM 流生成',
          feedback:
            '完全命中全栈闭环！前端立即断流避免界面串台，后端捕获断开信号后第一时间 cancel 上游推理，直接省下真金白银的 Token 算力成本。',
        },
        {
          id: 'opt-css-hide',
          label: '只需要在前端切换界面时把旧流的消息用 CSS `display: none` 藏起来即可',
          feedback:
            '前端隐藏 DOM 既阻止不了下游持续烧服务器/LLM Token，也无法消除回调里不小心改写全局状态的隐患。',
        },
      ],
      answer: 'opt-abort-plus-disconnect',
    },
  ],
  review: {
    prompt: '离开本课前确认实时通信的两项核心直觉：',
    checklist: [
      '单向推流（AI 生成、进度通知）首选 SSE，高频双向交互再选 WebSocket',
      '网络流按缓冲边界 `\\n\\n` 解析，WS 握手必验 Origin 且禁把长期 Token 放 URL',
    ],
    questions: [
      {
        id: 'q-eventsource-vs-fetch',
        prompt:
          '在需要向后端传递大段上下文 JSON Body 和 `Authorization: Bearer` 头部的 AI 对话场景中，为何常使用 `fetch()` 读取流而不是原生 `new EventSource()`？',
        options: [
          {
            id: 'a-post-headers',
            label:
              '浏览器原生 EventSource 只支持 GET 请求且不支持自定义请求头，而 fetch 支持 POST Body 与任意安全头',
            feedback:
              '精准！虽然仍沿用服务端吐出的 `text/event-stream` 格式，但请求发起端换成了更灵活的 `fetch` + `ReadableStream`。',
          },
          {
            id: 'a-es-no-utf8',
            label: '因为原生 EventSource 不支持中文 UTF-8 字符解码',
            feedback:
              'EventSource 完全支持 UTF-8，核心局限在于只允许 GET 且无法自定义 Authorization 请求头。',
          },
        ],
        answer: 'a-post-headers',
      },
      {
        id: 'q-sse-space',
        prompt:
          '依据 SSE 协议规范，服务端推送一行 `data:  hello`（冒号后有两个空格）时，解析后的 `data` 字符串应该是什么？',
        options: [
          {
            id: 'a-one-space',
            label: '" hello"（只剥离紧跟在冒号后的那 1 个分隔空格，保留第二个真实内容空格）',
            feedback:
              '非常细心！AI 流式输出的英文词前常带一个真实空格（如 `" world"`），若粗暴调用 `.trim()` 会把正常单词粘连在一起！',
          },
          {
            id: 'a-trim-all',
            label: '"hello"（把前后所有空格全部 trim 掉）',
            feedback:
              '全删掉空格会导致 LLM 流式逐词拼接时出现 `"HelloWorld"` 粘连 Bug，协议只剥离紧接冒号的一个空格。',
          },
        ],
        answer: 'a-one-space',
      },
    ],
  },
  evidence: {
    task: '跑通 Python 3 与 JS 双轨 `SseStreamParser` 全部半包/粘包测试，并完成 WS 越权 Diff 与实时通信架构 Audit。',
    checklist: [
      'SseStreamParser 正确处理跨 chunk 断行、多行 data、心跳注释与单个分隔空格',
      '能在 PR 中瞬间识别漏掉 Origin 白名单校验的 WebSocket 劫持隐患',
    ],
  },
  sources: ['mdn-sse-ws', 'mdn-fetch-abort', 'owasp-top-10'],
  updatedAt: '2026-12-17',
};

export default lesson;
