import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'dns-tcp-ip',
  scenario:
    '你在前端代码里写了 `await fetch("https://api.shop.example:8443/items")`。本地开发秒通，可上线后有些用户突然耗时 3 秒才连上，有时直接报 `ENOTFOUND`、`ECONNREFUSED` 或 `ETIMEDOUT`；更诡异的是，在某家公共 Wi-Fi 下明明网址一字没错，请求却连到了一个陌生 IP 的代理节点上。',
  objectives: [
    {
      text: '分清 DNS 寻址、IP 与端口定位、以及 TCP 三次握手建立可靠字节流的分层协作关系',
      evidence: '在 `network-handshake` 模拟器观察常态建连与 DNS 劫持现象，并排查混合网络报错日志',
    },
    {
      text: '建立连接复用（Keep-Alive）、三类建连错误排查以及“DNS/TCP 不提供身份验证”的安全边界直觉',
      evidence: '完成双语端点 URL 解析与底层错误归因函数，全部边界断言通过',
    },
  ],
  activities: [
    {
      id: 'predict-port-multiplex',
      kind: 'predict',
      title: '先猜一猜：一台服务器只有 1 个公网 IP，怎么同时跑网站和数据库不打架？',
      prompt:
        '你的云主机公网 IP 是 `93.184.216.34`，上面同时跑着对外的 Web 网关、Node API 进程和 PostgreSQL 数据库。当成百上千个请求连上这个 IP 时，操作系统内核靠什么区分“这个包该交给哪个进程”？',
      options: [
        {
          id: 'opt-dns-assign',
          label: '靠 DNS 在解析域名时就自动把不同请求翻译成不同子 IP',
          feedback:
            'DNS 只负责把域名翻译成机器 IP 地址（就像查到公司大楼地址），并不区分大楼内部哪个房间号。',
        },
        {
          id: 'opt-port-room',
          label: '靠目标端口号（如 443、3000、5432）：IP 找大楼，端口号找大楼里监听的房间号',
          feedback:
            '完全正确！每个监听服务都会绑定自己的端口（1–65535），操作系统内核正是按 `(IP, 端口)` 五元组把字节流精确送到对应进程。',
        },
        {
          id: 'opt-http-url',
          label: '靠 TCP 三次握手阶段先发送 HTTP URL 路径给网卡路由器',
          feedback:
            'TCP 握手时连 HTTP 报文都还没开始发；且网络路由器不看 HTTP 路径，端口才是传输层分发的钥匙。',
        },
      ],
      answer: 'opt-port-room',
    },
    {
      id: 'explain-dns-tcp-layers',
      kind: 'explain',
      title: '机制拆解：先查通讯录（DNS），再敲门对暗号（TCP 三次握手）',
      blocks: [
        {
          type: 'text',
          text: '输入一个网址后，浏览器还什么业务数据都发不出去，必须先走完两道铺路手续。第一道是 **DNS 解析（查通讯录）**：把人脑好记的域名 `api.example.com` 翻译成机器能路由的 **IP 地址**（比如 `93.184.216.34`），并按 TTL 缓存在本地。拿到了大楼地址（IP）和房间号（端口，默认 HTTP 80 / HTTPS 443）后，才进入第二道 **TCP 三次握手（敲门确认双向耳聪目明）**。',
        },
        {
          type: 'flow',
          caption: '从 `fetch()` 发起建连到收发字节流的分层流转',
          nodes: [
            '解析 URL 提取协议、主机名与端口',
            '查本地缓存 / 递归 DNS 获取目标 IP',
            'TCP 第 1 次：客户端发 SYN 敲门（耗往返起点）',
            'TCP 第 2 次：服务端回 SYN-ACK 确认收到并准备好',
            'TCP 第 3 次：客户端回 ACK 建立可靠有序字节流',
            '开始传输应用层报文（靠 Keep-Alive 复用免重复握手）',
          ],
        },
        {
          type: 'code',
          lang: 'text',
          caption: '日志里最常见的三类底层建连报错一眼区分法',
          code: `ENOTFOUND     -> DNS 阶段就查无此域名（域名拼错、内网 DNS 不通或记录失效）
ECONNREFUSED  -> IP 通且到达了主机，但目标端口没人监听（服务挂了或只绑在 127.0.0.1）
ETIMEDOUT     -> SYN 敲门包发出去石沉大海（防火墙静默丢包、跨网段路由断裂或连接队列打满）`,
        },
        {
          type: 'compare',
          left: {
            title: '高性能稳健连接策略',
            items: [
              '开启 HTTP Keep-Alive / 连接池复用已握好手的 TCP 通道',
              '显式配置建连超时与响应超时，避免请求无限挂起',
              '排查故障先分层：ping/dig 查 DNS，nc/telnet 测端口',
            ],
          },
          right: {
            title: '网络层高频踩坑与误解',
            items: [
              '每次调微服务都新建并销毁短连接（白交握手延迟与端口耗尽）',
              '以为 TCP 三次握手自带加密或防假冒（其实它是明文裸奔且不验身份）',
              '把 DNS 当实时发现机制，忽略多级 TTL 缓存导致的切换延迟',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式与安全边界：1）传统 DNS 默认走明文 UDP 53 端口，公共 Wi-Fi 或恶意路由很容易实施 **DNS 劫持**（把真域名指向假 IP）；2）**TCP 只能保证“字节按顺序不丢包送到那个 IP”，绝不能验证“那个 IP 背后真的是正牌服务器”**，身份与加密必须靠后续的 TLS 证书校验兜底；3）不要一遇到 `ETIMEDOUT` 就把超时调到 300 秒，那只会让线程池一起陪葬。',
        },
      ],
    },
    {
      id: 'sim-network-dns-tcp',
      kind: 'simulator',
      title: '交互推演：观察 DNS 寻址、TCP 三次握手与 DNS 劫持陷阱',
      simulator: 'network-handshake',
      presetId: 'net-tls-normal',
      failureMode: 'net-mitm-failure',
      prompt:
        '在模拟器中先看常态下的 `[DNS]` → `[TCP]` 建连过程；接着勾选「模拟局部网络 DNS 劫持」，同时保持「启用严格证书链校验」先关再开，观察当 DNS 把请求导向攻击者 IP `203.0.113.66` 时，TCP 握手本身会发生什么。',
      explorationGoal:
        '亲眼验证“DNS 被劫持后，TCP 三次握手依然会顺畅成功”这一事实，理解为什么运输层不能替你辨别对端真假。',
    },
    {
      id: 'incident-network-triage',
      kind: 'incident',
      title: '线上排障 Incident：新上线的账务回调任务报错频发',
      prompt: '根据监控面板与底层网络日志，选出最准确的分层定位结论：',
      service: 'billing-webhook-worker',
      metrics: [
        { label: 'DNS 查询耗时 P99', value: '420ms (无本地缓存)', tone: 'warn' },
        { label: 'TCP 握手重传率', value: '18.4%', tone: 'error' },
        { label: '连接池复用率', value: '0% (每次新建短连接)', tone: 'error' },
      ],
      logs: [
        {
          time: '14:02:11',
          level: 'WARN',
          message: 'connect ETIMEDOUT 10.24.8.19:8443 after 3000ms (SYN retries=2)',
        },
        {
          time: '14:02:15',
          level: 'ERROR',
          message: 'connect ECONNREFUSED 10.24.8.20:8443 (target process not listening yet)',
        },
        {
          time: '14:02:18',
          level: 'ERROR',
          message: 'getaddrinfo ENOTFOUND ledger.internal.svc',
        },
      ],
      options: [
        {
          id: 'opt-layered-root-cause',
          label:
            '三条日志分别对应 DNS 无记录 (ENOTFOUND)、端口未监听 (ECONNREFUSED) 与包被丢弃超时 (ETIMEDOUT)；同时 0% 连接复用把每次调用的 DNS 与握手重传延迟成倍放大',
          feedback:
            '排查非常精准！三条全发生在 HTTP 报文发送之前，必须按 DNS -> 防火墙/路由 -> 目标端口进程三层分别排查，并立刻开启连接池/Keep-Alive 复用。',
        },
        {
          id: 'opt-json-syntax',
          label: '因为请求体 JSON 字段名写错了，所以对端网关返回了这三种错误码',
          feedback:
            'JSON 解析发生在 HTTP 应用层，而这三条报错全卡在域名解析与 TCP 建连阶段，连一个 HTTP 字节都还没发出去。',
        },
        {
          id: 'opt-raise-timeout-only',
          label: '只要把超时从 3 秒改成 120 秒并关闭连接复用，ECONNREFUSED 就会自动变正常',
          feedback:
            'ECONNREFUSED 是对端明确发回 RST 拒连（房间没开门），等 120 秒依然毫秒报错；关闭连接复用只会继续雪上加霜。',
        },
      ],
      answer: 'opt-layered-root-cause',
    },
    {
      id: 'code-endpoint-diagnostics',
      kind: 'code',
      title: '动手编写：服务端请求目标解析器与网络报错归因器（Python / JS 双轨）',
      prompt:
        '在发起后端外部请求或写运维诊断工具时，常需先把 URL 规范化拆出默认端口、并对底层报错分类。请实现：1）`parse_endpoint(raw_url)` / `parseEndpoint(rawUrl)`：仅允许 `http` 与 `https` 协议，提取小写 `host` 与整数 `port`（若 URL 未显式写端口，则 `https` 补 `443`、`http` 补 `80`；若协议非法、缺少主机名或端口不在 `1..65535` 范围，必须抛出异常 `ValueError` / `Error`）；2）`classify_net_error(err_code)` / `classifyNetError(errCode)`：将 `"ENOTFOUND"` 映射为 `"dns"`、`"ECONNREFUSED"` 映射为 `"tcp-port"`、`"ETIMEDOUT"` 映射为 `"tcp-timeout"`，其余返回 `"unknown"`。',
      hints: [
        'Python 可直接用 `from urllib.parse import urlparse`，JS 可直接用内置 `new URL(rawUrl)`。',
        '注意细节陷阱：JS 里 `new URL("https://example.com:443").port` 会变成空字符串 `""`（因为匹配默认端口），所以 `port === ""` 时按协议补 80/443；另外部分引擎对 `:0` 端口不会自动报错，记得显式校验 `1 <= port <= 65535` 且为整数！',
        'classify_net_error 直接用字典/Map 查表映射，未命中默认回退 `"unknown"`。',
      ],
      python: {
        starter: `from urllib.parse import urlparse


def parse_endpoint(raw_url: str) -> dict[str, object]:
    # TODO: 仅允许 http/https，返回 {"scheme": ..., "host": ..., "port": ...}，异常时抛 ValueError
    return {"scheme": "", "host": "", "port": 0}


def classify_net_error(err_code: str) -> str:
    # TODO: 将 ENOTFOUND / ECONNREFUSED / ETIMEDOUT 归因到对应层
    return "unknown"
`,
        tests: `assert parse_endpoint("https://API.Example.COM/v1/items") == {
    "scheme": "https",
    "host": "api.example.com",
    "port": 443,
}
assert parse_endpoint("http://localhost:3000/health") == {
    "scheme": "http",
    "host": "localhost",
    "port": 3000,
}
assert parse_endpoint("http://127.0.0.1") == {
    "scheme": "http",
    "host": "127.0.0.1",
    "port": 80,
}

for bad in ["ftp://files.example.com/a", "https://", "http://example.com:0", "http://example.com:70000", "not-a-url"]:
    raised = False
    try:
        parse_endpoint(bad)
    except ValueError:
        raised = True
    assert raised, f"Expected ValueError for {bad}"

assert classify_net_error("ENOTFOUND") == "dns"
assert classify_net_error("ECONNREFUSED") == "tcp-port"
assert classify_net_error("ETIMEDOUT") == "tcp-timeout"
assert classify_net_error("ECONNRESET") == "unknown"
`,
        solution: `from urllib.parse import urlparse

ERROR_LAYER_MAP = {
    "ENOTFOUND": "dns",
    "ECONNREFUSED": "tcp-port",
    "ETIMEDOUT": "tcp-timeout",
}


def parse_endpoint(raw_url: str) -> dict[str, object]:
    if not isinstance(raw_url, str) or not raw_url.strip():
        raise ValueError("URL must be a non-empty string")

    parsed = urlparse(raw_url)
    scheme = parsed.scheme.lower()
    if scheme not in ("http", "https"):
        raise ValueError(f"Unsupported scheme: {scheme}")

    host = (parsed.hostname or "").lower()
    if not host:
        raise ValueError("Missing hostname")

    raw_port = parsed.port
    if raw_port is None:
        port = 443 if scheme == "https" else 80
    else:
        port = raw_port

    if port < 1 or port > 65535:
        raise ValueError(f"Port out of range: {port}")

    return {"scheme": scheme, "host": host, "port": port}


def classify_net_error(err_code: str) -> str:
    return ERROR_LAYER_MAP.get(err_code, "unknown")
`,
      },
      js: {
        starter: `function parseEndpoint(rawUrl) {
  // TODO: 仅允许 http/https，返回 { scheme, host, port }，异常时抛 Error
  return { scheme: '', host: '', port: 0 };
}

function classifyNetError(errCode) {
  // TODO: 将 ENOTFOUND / ECONNREFUSED / ETIMEDOUT 归因到对应层
  return 'unknown';
}
`,
        tests: `const p1 = parseEndpoint('https://API.Example.COM/v1/items');
if (p1.scheme !== 'https' || p1.host !== 'api.example.com' || p1.port !== 443) {
  throw new Error('https default port mismatch: ' + JSON.stringify(p1));
}
const p2 = parseEndpoint('http://localhost:3000/health');
if (p2.scheme !== 'http' || p2.host !== 'localhost' || p2.port !== 3000) {
  throw new Error('explicit port mismatch: ' + JSON.stringify(p2));
}
const p3 = parseEndpoint('http://127.0.0.1');
if (p3.scheme !== 'http' || p3.host !== '127.0.0.1' || p3.port !== 80) {
  throw new Error('http default port mismatch: ' + JSON.stringify(p3));
}

for (const bad of [
  'ftp://files.example.com/a',
  'https://',
  'http://example.com:0',
  'http://example.com:70000',
  'not-a-url',
]) {
  let caught = false;
  try {
    parseEndpoint(bad);
  } catch {
    caught = true;
  }
  if (!caught) throw new Error('Expected Error for invalid URL: ' + bad);
}

if (classifyNetError('ENOTFOUND') !== 'dns') throw new Error('ENOTFOUND mismatch');
if (classifyNetError('ECONNREFUSED') !== 'tcp-port') throw new Error('ECONNREFUSED mismatch');
if (classifyNetError('ETIMEDOUT') !== 'tcp-timeout') throw new Error('ETIMEDOUT mismatch');
if (classifyNetError('ECONNRESET') !== 'unknown') throw new Error('unknown mismatch');
`,
        solution: `const ERROR_LAYER_MAP = new Map([
  ['ENOTFOUND', 'dns'],
  ['ECONNREFUSED', 'tcp-port'],
  ['ETIMEDOUT', 'tcp-timeout'],
]);

function parseEndpoint(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    throw new Error('URL must be a non-empty string');
  }

  const parsed = new URL(rawUrl);
  const scheme = parsed.protocol.replace(/:$/, '').toLowerCase();
  if (scheme !== 'http' && scheme !== 'https') {
    throw new Error('Unsupported scheme: ' + scheme);
  }

  const host = parsed.hostname.toLowerCase();
  if (!host) {
    throw new Error('Missing hostname');
  }

  let port;
  if (parsed.port === '') {
    port = scheme === 'https' ? 443 : 80;
  } else {
    port = Number(parsed.port);
  }

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Port out of range');
  }

  return { scheme, host, port };
}

function classifyNetError(errCode) {
  return ERROR_LAYER_MAP.get(errCode) ?? 'unknown';
}
`,
      },
    },
    {
      id: 'recall-dns-tcp',
      kind: 'recall',
      title: '遮蔽回忆：不用参考资料讲清从域名到 TCP 连接的三步',
      prompt: '合上上方讲解，逐条确认自己能向同伴脱口复述：',
      checklist: [
        '域名、IP 地址与端口号各自承担什么寻址职责？',
        '为什么 TCP 建连需要三次握手（SYN -> SYN-ACK -> ACK）来确认双向通信？',
        '遇到 ENOTFOUND、ECONNREFUSED、ETIMEDOUT 时，第一时间分别查哪一层？',
      ],
    },
    {
      id: 'transfer-dns-hijack-illusion',
      kind: 'transfer',
      title: '跨情境迁移：只看“域名解析成功 + TCP 握手成功”能代表连上了真服务器吗？',
      scenario:
        '某内网脚本在连接支付合作方前，先用 `dns.lookup` 确认域名能解析成 IP，再用 `net.connect` 测试 443 端口 TCP 握手成功，于是就放心把纯 HTTP 明文账单传过去了。',
      prompt: '在公共网络或边界路由被入侵的场景下，这套做法为什么依然危险？',
      options: [
        {
          id: 'opt-no-auth-no-crypto',
          label:
            '明文 DNS 可被半路劫持返回假 IP，TCP 握手只验证“那台假机器能收发包”而不验真伪且全程明文；必须用 TLS 加密并严格校验证书链',
          feedback:
            '非常精准！DNS 找到 IP、TCP 连上端口，都不等于“对方就是你要找的那家公司”，身份与保密只能靠密码学与 TLS。',
        },
        {
          id: 'opt-wrong-port',
          label: '只要改用随机高位端口（比如 54321）发明文 HTTP，黑客就猜不到也不用 TLS 了',
          feedback: '网络嗅探设备能直接旁路读取所有端口上的明文数据，靠换端口藏不住任何流量。',
        },
      ],
      answer: 'opt-no-auth-no-crypto',
    },
  ],
  review: {
    prompt: '离开本课前快速核对网络寻址与连接复用常识：',
    checklist: [
      '会按 DNS (ENOTFOUND) -> 防火墙/路由 (ETIMEDOUT) -> 端口进程 (ECONNREFUSED) 分层排障',
      '记住高频调用外部接口需启用 HTTP Keep-Alive 连接复用，减少握手 RTT 与端口消耗',
    ],
    questions: [
      {
        id: 'q-econnrefused-meaning',
        prompt:
          '后端调用本地 `http://127.0.0.1:5432` 在 1 毫秒内立刻报错 `ECONNREFUSED`，这说明了什么？',
        options: [
          {
            id: 'a-port-closed',
            label: '本机链路完全通畅，但 5432 端口当前没有服务进程在监听（房间没开门）',
            feedback:
              '完全正确！操作系统内核主动回复了 RST 拒绝包，比等几十秒的静默丢包超时更容易确认是服务未启动或端口写错。',
          },
          {
            id: 'a-dns-down',
            label: '公网 DNS 服务器宕机导致无法解析 127.0.0.1',
            feedback: '127.0.0.1 本身就是 IP 地址无需 DNS 解析，报错是明确端口拒连。',
          },
        ],
        answer: 'a-port-closed',
      },
      {
        id: 'q-keepalive-benefit',
        prompt:
          '在 Node/Python 服务端高频调下游微服务时，开启连接池 / Keep-Alive 复用连接的最大好处是什么？',
        options: [
          {
            id: 'a-save-handshake',
            label: '省去每次请求重复支付 TCP 握手（与 TLS 握手）的往返延迟，并避免本地临时端口耗尽',
            feedback:
              '精准！在跨区高延迟链路上，省掉每次建连的多个 RTT 能直接把 P95 延迟砍半以上。',
          },
          {
            id: 'a-bypass-dns-forever',
            label: '开启后就算下游域名换了 IP 也永远不需要重建连接',
            feedback:
              '长连接如果长期不轮换，在后端扩缩容或切 IP 时反而需要配合合理的最大连接存活时间（MaxAge）来感知新节点。',
          },
        ],
        answer: 'a-save-handshake',
      },
    ],
  },
  evidence: {
    task: '在 `network-handshake` 模拟器验证 DNS 劫持与 TCP 建连的关系，完成故障日志分层定位与双语 URL/错误码诊断编程。',
    checklist: [
      'parse_endpoint 正确处理默认 80/443 端口并拒绝非法协议及越界端口',
      '能清晰向他人解释 DNS 劫持下为何 TCP 握手依然会显示成功',
    ],
  },
  sources: ['mdn-http', 'system-design-primer'],
  updatedAt: '2026-12-17',
};

export default lesson;
