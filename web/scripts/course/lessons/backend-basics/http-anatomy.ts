import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'http-anatomy',
  scenario:
    '前端用 `fetch()` 调后端接口，屏幕上却突然蹦出 `401`、`403`、`404`、`500`。很多新手看到报错数字就慌，其实每个数字都在用最简洁的方式告诉你“到底是谁的锅、卡在哪一步”。',
  objectives: [
    {
      text: '看懂一条 HTTP 请求的四大件：方法、路径、请求头、请求体',
      evidence: '在 HTTP 解剖模拟器观察 6 种真实请求和返回',
    },
    {
      text: '秒分常见状态码：2xx 成功、400 传错、401 没登录、403 没权限、404 没找到、500 后端崩了',
      evidence: '通过状态码与排障判断练习',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '前端同学发了一个请求，结果控制台报错 `403 Forbidden`。这代表用户没登录，还是已经登录了但没权限？',
      options: [
        {
          id: 'logged-in-no-perm',
          label: '已经认出你是谁了（已登录），但你没资格干这件事（没权限）',
          feedback: '猜得很准！401 才是“你是谁？请先登录”，403 是“我知道你是谁，但你不准进”。',
        },
        {
          id: 'not-logged-in',
          label: '用户还没登录，Cookie 丢了',
          feedback: '“没登录/门票失效”在规范里是 401 Unauthorized；403 代表身份已知但权限不够。',
        },
        {
          id: 'server-bug',
          label: '后端代码写挂了崩溃了',
          feedback: '后端崩溃是 5xx（比如 500）；4xx 说明请求被服务器有意识地拒绝了。',
        },
      ],
      answer: 'logged-in-no-perm',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '快递包裹比喻：拆开一次 HTTP 通信',
      blocks: [
        {
          type: 'text',
          text: '把一次 HTTP 请求想成**寄快递**：信封外面写清“要干嘛（Method）+ 寄去哪（Path）+ 备注信息（Headers）”，箱子里面装“具体数据（Body）”。',
        },
        {
          type: 'compare',
          left: {
            title: '四大常见动作（Method）',
            items: [
              'GET：只看不改（查列表、查详情，通常没有 Body）',
              'POST：新建一条（注册、下单、发帖）',
              'PUT / PATCH：修改现有数据（改资料）',
              'DELETE：删掉一条（取消订单、删笔记）',
            ],
          },
          right: {
            title: '状态码一句话口诀',
            items: [
              '200 / 201：成了！（201 特指新建成功）',
              '400：你寄的表单格式不对或漏填了',
              '401：你还没登录（没带门票）',
              '403：登录了，但不能动别人的东西',
              '404：你要的地址后端压根没有',
              '500：别查前端了，后端代码自己炸了',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'tip',
          text: '以后遇到报错先看第一个数字：**4 开头多半先查前端传参/登录态/URL**，**5 开头直接打开后端控制台看报错栈**，少走 80% 弯路。',
        },
      ],
    },
    {
      id: 'sim',
      kind: 'simulator',
      simulator: 'http-anatomy',
      title: '交互模拟器：拆开 6 种真实请求和状态码',
      prompt:
        '在下拉框切换不同的前端操作，观察浏览器发出的请求行、请求头、请求体以及后端怎么回应。',
      explorationGoal: '切换观察至少 2 个不同场景（比如对比 401 和 403 的区别）。',
    },
    {
      id: 'incident',
      kind: 'incident',
      title: '联调排障：为什么后端说根本没收到 JSON？',
      prompt:
        '前端用 `fetch("/api/notes", { method: "POST", body: JSON.stringify({ title: "Hi" }) })` 发请求，后端却回 `400 Bad Request`，说 `req.body` 是空的。看日志找原因！',
      service: 'notes-api',
      metrics: [
        { label: '状态码', value: '400 Bad Request', tone: 'error' },
        { label: 'req.body', value: 'undefined', tone: 'error' },
      ],
      logs: [
        {
          time: '09:10:00',
          level: 'INFO',
          message: 'POST /api/notes content-type=text/plain;charset=UTF-8',
        },
        {
          time: '09:10:01',
          level: 'WARN',
          message: 'JSON parser skipped because Content-Type is not application/json',
        },
        { time: '09:10:01', level: 'ERROR', message: '400: title is required' },
      ],
      options: [
        {
          id: 'missing-content-type',
          label:
            '前端忘了加请求头 Content-Type: application/json，fetch 默认当纯文本发了，后端没按 JSON 解析！',
          feedback:
            '一针见血！贴快递单（Headers）非常重要，不写明 Content-Type: application/json，后端的 JSON 解析中间件就不拆箱。',
        },
        {
          id: 'use-get',
          label: '应该把 POST 改成 GET 来传 JSON body。',
          feedback:
            'GET 请求规范上不带请求体（Body），新建资源必须用 POST 并加上正确的 Content-Type 头。',
        },
      ],
      answer: 'missing-content-type',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '写一个状态码分类小助手',
      prompt:
        '实现 `classifyHttp(status, method)`：1）若 `status >= 500` 返回 `"backend-bug"`；2）若 `status === 401` 返回 `"need-login"`；3）若 `status === 403` 返回 `"no-permission"`；4）若 `status >= 400` 返回 `"client-error"`；5）若 `status >= 200 && status < 300` 返回 `"ok"`；6）其余返回 `"other"`。',
      starter: 'function classifyHttp(status) {\n  // 返回分类标签\n  return "other";\n}',
      tests:
        "__run('区分 200/201 成功态', () => {\n  assert.equal(classifyHttp(200), 'ok');\n  assert.equal(classifyHttp(201), 'ok');\n});\n__run('精确区分 401 / 403 / 400 / 404', () => {\n  assert.equal(classifyHttp(401), 'need-login');\n  assert.equal(classifyHttp(403), 'no-permission');\n  assert.equal(classifyHttp(400), 'client-error');\n  assert.equal(classifyHttp(404), 'client-error');\n});\n__run('5xx 归为后端故障', () => {\n  assert.equal(classifyHttp(500), 'backend-bug');\n  assert.equal(classifyHttp(502), 'backend-bug');\n});",
      hints: [
        '注意判断顺序：先把 401 和 403 单独判断掉，再判断 >= 400 && < 500。',
        '500 及以上直接返回 "backend-bug"。',
      ],
      solution:
        "function classifyHttp(status) {\n  if (status >= 500) return 'backend-bug';\n  if (status === 401) return 'need-login';\n  if (status === 403) return 'no-permission';\n  if (status >= 400) return 'client-error';\n  if (status >= 200 && status < 300) return 'ok';\n  return 'other';\n}",
      python: {
        starter: 'def classify_http(status):\n    # 返回分类标签\n    return "other"',
        tests:
          "__run('区分 200/201 成功态', lambda: (assert_eq(classify_http(200), 'ok'), assert_eq(classify_http(201), 'ok')))\n__run('精确区分 401 / 403 / 400 / 404', lambda: (\n    assert_eq(classify_http(401), 'need-login'),\n    assert_eq(classify_http(403), 'no-permission'),\n    assert_eq(classify_http(400), 'client-error'),\n    assert_eq(classify_http(404), 'client-error'),\n))\n__run('5xx 归为后端故障', lambda: (assert_eq(classify_http(500), 'backend-bug'), assert_eq(classify_http(502), 'backend-bug')))",
        solution:
          "def classify_http(status):\n    if status >= 500:\n        return 'backend-bug'\n    if status == 401:\n        return 'need-login'\n    if status == 403:\n        return 'no-permission'\n    if status >= 400:\n        return 'client-error'\n    if 200 <= status < 300:\n        return 'ok'\n    return 'other'",
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看前文，用大白话写出：1）401 和 403 分别是什么意思；2）发 POST JSON 时为什么一定要带 `Content-Type: application/json`。',
      checklist: [
        '401 代表还没登录/凭证失效；403 代表已登录但无权操作该资源',
        '4xx 是客户端传参或地址问题，5xx 是服务端自身出错',
        '不加 Content-Type: application/json 时 fetch 会发 text/plain，后端不知道该按 JSON 解析请求体',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '实战场景迁移',
      scenario: '你的前端页面点击“保存设置”后，Network 面板显示该请求状态码为 `502 Bad Gateway`。',
      prompt: '作为全栈开发者，你的第一步排查动作应该做什么？',
      options: [
        {
          id: 'check-server',
          label: '去看后端服务进程是不是挂了或网关连不上后端，而不是在前端反复改表单字段',
          feedback: '完全正确！502 属于 5xx，说明网关后面接的后端进程没响应或挂了。',
        },
        {
          id: 'fix-json',
          label: '把前端字段名从 camelCase 改成 snake_case 再试',
          feedback: '字段名不对一般会返回 400/422，502 是上游网关没收到后端正常响应。',
        },
      ],
      answer: 'check-server',
    },
  ],
  review: {
    prompt: '说出 400、401、403、404、500 五个状态码各自代表的意思。',
    checklist: ['400 参数错', '401 未登录', '403 无权限', '404 地址不存在', '500 后端崩了'],
    questions: [
      {
        id: 'q1',
        prompt: '后端发现用户传入的“年龄”是 `-5`，应该回什么状态码？',
        options: [
          {
            id: '400',
            label: '400 Bad Request（客户端入参不合法）',
            feedback: '正确。参数校验不通过属于客户端输入错误，返回 400/422。',
          },
          {
            id: '500',
            label: '500 Internal Server Error',
            feedback: '500 会让监控误以为后端代码崩溃了，明明是用户输入不对。',
          },
        ],
        answer: '400',
      },
    ],
  },
  evidence: {
    task: '打开浏览器 DevTools 的 Network 面板，挑一个正在用的网页，截/记下一条请求的 Method、Request Headers 和 Status Code。',
    checklist: ['区分出请求头和响应头', '能说清这个状态码代表成功、参数错还是服务端错'],
  },
  sources: ['mdn-http', 'rfc9110'],
  updatedAt: '2026-11-25',
};

export default lesson;
