import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'logs-metrics-errors',
  scenario:
    '用户截图反馈“刚才下单一直报 500 系统错误”。你赶紧打开服务器终端，满屏都是孤零零的一行 `Error: cannot read property id of undefined`——不知道是哪个用户、哪张订单、前面经过了哪几个接口，最后只能两眼一抹黑。',
  objectives: [
    {
      text: '分清日志（Logs）、指标（Metrics）和链路 ID（Trace ID / Request ID）各自解决什么排障问题',
      evidence: '通过线上故障面板定位缺失 Trace ID 与敏感信息泄露问题',
    },
    {
      text: '写出结构化 JSON 日志函数：自动带上 `requestId`、耗时、错误原因，并自动脱敏密码/Token',
      evidence: '实现结构化日志脱敏格式化函数并完成测试',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '为了排障方便，有位新人直接在接口报错时写了 `console.log("出错了！请求体是：", req.body, req.headers)`。上线一周后安全团队紧急叫停，最主要的原因是？',
      options: [
        {
          id: 'leak-secrets',
          label:
            '日志里把用户的明文密码、`Authorization` 令牌和银行卡/手机号全刷进纯文本文件里泄露了！',
          feedback:
            '答对了！排查故障绝不能以泄露用户密码和令牌为代价，结构化日志必须先做字段脱敏（Redact）。',
        },
        {
          id: 'console-too-slow',
          label: '`console.log` 打印超过 3 个参数会导致 Node 语法报错',
          feedback:
            '语法不会错，但把 `req.headers.authorization` 和 `req.body.password` 原样写进日志是非常严重的安全事故。',
        },
      ],
      answer: 'leak-secrets',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '医院病历三件套比喻：体温计（指标）、流水病历（日志）、病历号（Trace ID）',
      blocks: [
        {
          type: 'text',
          text: '线下自己跑 `console.log("here")` 还能凑合，但线上同时有 500 个人在请求，日志会穿插混在一起。想 3 分钟定位 Bug，需要“可观测性”三件套：',
        },
        {
          type: 'flow',
          caption: '一个请求进来后的排障信息流',
          nodes: [
            '1. 入口网关生成唯一 requestId',
            '2. 每个日志节点带上同一 requestId',
            '3. 响应头返回 X-Request-Id 给前端',
            '4. 异常/慢耗时累加进监控指标',
          ],
        },
        {
          type: 'compare',
          left: {
            title: '散装 console.log 的痛苦',
            items: [
              '纯文本难筛选，没法按用户或错误码搜索',
              '一并发就张冠李戴，分不清谁的日志',
              '一不小心把密码和 Bearer Token 打印出去',
            ],
          },
          right: {
            title: '生产级结构化日志规矩',
            items: [
              '一行一条 JSON：{ level, requestId, route, status, ms }',
              '对 password / token / secret 字段自动打码 "***"',
              '5xx 错误打印堆栈 + 上下文，4xx 别乱报成告警风暴',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'tip',
          text: '把 `requestId` 一起放在错误返回体 `{ error: { message, requestId } }` 里！用户把截图发给你时，你拿这个编号去日志里一搜就直达案发现场。',
        },
      ],
    },
    {
      id: 'incident',
      kind: 'incident',
      title: '线上排障：为什么错了一片却定位不到谁引起的？',
      prompt:
        '下单接口 P99 延迟突然飙到 4 秒，错误率涨到 12%，看下面这组监控指标和原始日志找出排障卡点：',
      service: 'order-api',
      metrics: [
        { label: '5xx 错误率', value: '12.4%', tone: 'error' },
        { label: 'P99 接口耗时', value: '4,120 ms', tone: 'warn' },
      ],
      logs: [
        { time: '20:11:02', level: 'INFO', message: 'calling payment...' },
        { time: '20:11:02', level: 'ERROR', message: 'timeout failed' },
        { time: '20:11:03', level: 'INFO', message: 'user=alice body={"password":"secret123"}' },
      ],
      options: [
        {
          id: 'missing-trace-and-pii',
          label:
            '日志是无格式的碎片文本（既缺 requestId 和耗时归因，又在明文打密码），没法把错和具体请求串联起来！',
          feedback:
            '精准！既缺少 `requestId` / `durationMs` / 目标依赖名称来串起一条请求，又存在明文密码泄露隐患。',
        },
        {
          id: 'metrics-missing-cpu',
          label: '只因为指标里没有展示硬盘剩余空间导致的。',
          feedback: '当务之急是日志既没带 Trace ID 也漏打了敏感密码，跟磁盘空间没关系。',
        },
      ],
      answer: 'missing-trace-and-pii',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '动手实现：带 Request ID 与自动脱敏的结构化日志生成器',
      prompt:
        '实现 `formatAccessLog({ requestId, method, path, status, durationMs, extra })`：返回一段 JSON 字符串，包含上述核心字段；同时对 `extra` 对象里 key 包含 `password`、`token`、`secret`（不区分大小写）的字段值统一替换成 `"[REDACTED]"`，不修改原 `extra` 对象。',
      starter:
        'function formatAccessLog({ requestId, method, path, status, durationMs, extra = {} }) {\n  // 脱敏 extra 并序列化 JSON 日志\n  return JSON.stringify({});\n}',
      tests:
        "__run('输出标准 JSON 且带 requestId 与耗时', () => {\n  const raw = formatAccessLog({ requestId: 'req-9', method: 'POST', path: '/api/login', status: 200, durationMs: 32, extra: { userId: 'u1' } });\n  const parsed = JSON.parse(raw);\n  assert.equal(parsed.requestId, 'req-9');\n  assert.equal(parsed.status, 200);\n  assert.equal(parsed.userId, 'u1');\n});\n__run('自动脱敏 password/token/secret 且不改动原对象', () => {\n  const extra = { password: '123', accessToken: 'abc', apiSecret: 'xyz', ip: '1.2.3.4' };\n  const parsed = JSON.parse(formatAccessLog({ requestId: 'r2', method: 'POST', path: '/x', status: 401, durationMs: 5, extra }));\n  assert.equal(parsed.password, '[REDACTED]');\n  assert.equal(parsed.accessToken, '[REDACTED]');\n  assert.equal(parsed.apiSecret, '[REDACTED]');\n  assert.equal(parsed.ip, '1.2.3.4');\n  assert.equal(extra.password, '123');\n});",
      hints: [
        '遍历 `Object.entries(extra)`，用 `/password|token|secret/i.test(key)` 判断是否需要打码。',
        '把脱敏后的键值放进一个新对象 `safeExtra`，不要原地改传入的 `extra`。',
        '最后用 `JSON.stringify({ requestId, method, path, status, durationMs, ...safeExtra })` 返回字符串。',
      ],
      solution:
        'function formatAccessLog({ requestId, method, path, status, durationMs, extra = {} }) {\n  const safeExtra = {};\n  for (const [k, v] of Object.entries(extra)) {\n    safeExtra[k] = /password|token|secret/i.test(k) ? "[REDACTED]" : v;\n  }\n  return JSON.stringify({ requestId, method, path, status, durationMs, ...safeExtra });\n}',
      python: {
        starter:
          'import json\nimport re\n\ndef format_access_log(request_id, method, path, status, duration_ms, extra=None):\n    # 对 extra 中包含 password/token/secret 的字段脱敏，返回 JSON 字符串\n    return json.dumps({})',
        tests:
          "import json\n\ndef _t1():\n    parsed = json.loads(format_access_log('req-9', 'POST', '/api/login', 200, 32, {'userId': 'u1'}))\n    assert_eq(parsed['requestId'], 'req-9')\n    assert_eq(parsed['status'], 200)\n    assert_eq(parsed['userId'], 'u1')\n\ndef _t2():\n    extra = {'password': '123', 'accessToken': 'abc', 'apiSecret': 'xyz', 'ip': '1.2.3.4'}\n    parsed = json.loads(format_access_log('r2', 'POST', '/x', 401, 5, extra))\n    assert_eq(parsed['password'], '[REDACTED]')\n    assert_eq(parsed['accessToken'], '[REDACTED]')\n    assert_eq(parsed['apiSecret'], '[REDACTED]')\n    assert_eq(parsed['ip'], '1.2.3.4')\n    assert_eq(extra['password'], '123')\n\n__run('输出标准 JSON 且带 requestId 与耗时', _t1)\n__run('自动脱敏 password/token/secret 且不改动原字典', _t2)",
        solution:
          'import json\nimport re\n\ndef format_access_log(request_id, method, path, status, duration_ms, extra=None):\n    safe_extra = {}\n    for k, v in (extra or {}).items():\n        safe_extra[k] = "[REDACTED]" if re.search(r"password|token|secret", k, re.IGNORECASE) else v\n    payload = {"requestId": request_id, "method": method, "path": path, "status": status, "durationMs": duration_ms, **safe_extra}\n    return json.dumps(payload)',
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看前文回答：1）`requestId / Trace ID` 是怎么帮前端和后端对齐同一个线上报错的？2）日志里哪两类内容绝对不能原样打印？',
      checklist: [
        '网关或入口为每次请求分配唯一 requestId，贯穿所有后端日志并放到响应头/错误返回体里',
        '前端报错截图携带 requestId 后，后端凭该编号即可秒搜到该次请求的完整上下文',
        '严禁打印明文密码、密钥/Token 以及未脱敏的敏感个人隐私信息',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '你的应用每天凌晨有 3 个用户输错了登录密码收到 `401 Unauthorized`，同时昨天半夜数据库连接池断了 5 分钟导致全站报 `500`。',
      prompt: '哪些情况应该触发半夜手机电话告警（Alert），哪些只记常规 INFO/WARN 日志？',
      options: [
        {
          id: 'alert-5xx',
          label:
            '数据库连接失败引起的 5xx 飙升发告警；普通用户自己输错密码的 401 只记常规审计日志，别半夜把人叫醒',
          feedback:
            '非常老练！告警疲劳会害死运维团队，只有真正说明系统坏了（5xx、延迟飙升）才该告警。',
        },
        {
          id: 'alert-all',
          label: '只要出现 400/401/500 一律立刻半夜发短信告警',
          feedback:
            '爬虫扫一轮或者用户手抖输错密码就会让你一晚上收几百条短信，狼来了之后真炸了反而没人看。',
        },
      ],
      answer: 'alert-5xx',
    },
  ],
  review: {
    prompt: '检视你准备上线的接口是否具备可排查能力。',
    checklist: [
      '每个请求有唯一 requestId 并透传到底',
      '日志为结构化 JSON 且带脱敏',
      '区分业务 4xx 与故障 5xx 告警级别',
    ],
    questions: [
      {
        id: 'q1',
        prompt:
          '当你要看“过去 5 分钟慢查询（超过 1 秒）的比例是不是突然涨了”时，优先看哪一类信号最快？',
        options: [
          {
            id: 'metrics',
            label: '指标（Metrics，如接口 P95/P99 耗时曲线和状态码计数）',
            feedback:
              '对！指标用来“一眼发现异常趋势和百分比”，然后再拿 Trace ID 去日志里查具体哪条请求慢。',
          },
          {
            id: 'grep-text',
            label: '用肉眼一行行翻几百万行纯文本日志算平均值',
            feedback: '大流量下肉眼翻日志算耗时根本算不过来。',
          },
        ],
        answer: 'metrics',
      },
    ],
  },
  evidence: {
    task: '为你未来的后端服务设计一条标准访问日志字段清单（含脱敏规则和错误响应里的追踪号）。',
    checklist: ['包含了 requestId、路径、状态码与耗时', '写明了脱敏拦截的关键字'],
  },
  sources: ['otel-concepts', 'owasp-top10'],
  updatedAt: '2026-11-25',
};

export default lesson;
