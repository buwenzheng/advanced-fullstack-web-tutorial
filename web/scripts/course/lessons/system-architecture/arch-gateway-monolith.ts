import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'arch-gateway-monolith',
  scenario:
    '一位 3 人创业小团队看了大厂博客，还没几个用户就一口气把一个网站拆成了“用户、订单、商品、通知、评论、搜索” 6 个微服务 + 6 个数据库！结果改个简单字段要同时提 4 个仓库 PR、联调启动要开 6 个终端，线上查个报错链路找半天！',
  objectives: [
    {
      text: '破除“微服务一定比单体高级”的迷信：先理解“模块化单体（Modular Monolith）”为什么是中小团队与绝大多数全栈产品的最优起点',
      evidence:
        '列出拆分微服务必须额外背负的五大复杂度成本（网络延迟、跨服务事务、部署编排、链路追踪、契约版本兼容）',
    },
    {
      text: '看懂 API 网关（Gateway）与 BFF（Backend For Frontend）如何把“认证、限流、日志、路由分发”统一收敛在大门口，不再每个业务接口复制粘贴一遍',
      evidence: '用 Python/JS 实现带路径前缀分发、鉴权与超时边界的统一 API 网关中间件',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '什么时候**真应该考虑**把某个特定模块从“模块化单体”拆成独立部署的服务，而不是因为“听起来很厉害”？',
      options: [
        {
          id: 'clear-pain-point',
          label:
            '当只有它有截然不同的资源需求/扩缩容节奏或技术栈（比如核心网页用 Node/FastAPI 轻跑，而视频转码或重型 Python AI 推理吃满 GPU 单独扩容）',
          feedback:
            '极其清醒！按“独立扩容压力、隔离故障爆炸半径、跨语言/团队边界清晰”痛点拆分才是工程演化，而不是炫技。',
        },
        {
          id: 'from-day-one',
          label: '只要项目超过 3 个页面，就应该把每个数据库表都拆成 1 个独立微服务',
          feedback:
            '把本来一个本地函数调用 + 一次 SQL JOIN 变成十次跨网络 RPC，只会让开发效率跌入谷底、Bug 翻倍！',
        },
      ],
      answer: 'clear-pain-point',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '一栋分区清晰的大楼（模块化单体）vs 十座隔海小岛（微服务）',
      blocks: [
        {
          type: 'text',
          text: '把“内部文件夹乱成一锅粥的意大利面单体（Big Ball of Mud）”误认为单体全部缺点，是很多教程的锅。其实在**模块化单体（Modular Monolith）**里：按业务域分好目录、模块间只通过明确函数/服务接口通信（不互相乱查对方表），既有微服务的整洁边界，又零网络开销！',
        },
        {
          type: 'compare',
          left: {
            title: '模块化单体（先走通这条路！）',
            items: [
              '代码按 modules/orders、modules/users 清晰隔离边界',
              '跨模块调用直接内存纳秒级、自带单机数据库 ACID 事务',
              '一个 Git 仓库、一键启动全部单测与 Docker 发布，随时水平扩容 N 份实例',
            ],
          },
          right: {
            title: 'API 网关 + 按痛点拆出独立服务',
            items: [
              'API 网关统一站在门外干四件通用杂活：HTTPS、JWT 验票、限流 429、生成 Trace ID',
              '前端觉得“首页要拼 5 个接口太慢” → 加个 BFF 聚合层一把组装好返回',
              '把极吃 GPU 的 AI/PDF 转码服务拆成独立 Worker/微服务',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'tip',
          text: '顺便看清：**水平复制 5 份同样的“模块化单体”跑在负载均衡后面，本身就能扛很高的并发！** 没必要在团队很小的时候急着拆分十个需要跨网 RPC 的分布式系统。',
        },
      ],
    },
    {
      id: 'incident',
      kind: 'incident',
      title: '微服务过早拆分惨案：发一个字段需要同时协调 4 个服务改版本上线',
      prompt:
        '某 4 人小团队强行拆出了 5 个微服务，上线一个简单“在订单列表展示买家VIP等级”需求却连续报 500 故障回滚了三次。看事故复盘：',
      service: 'order-bff',
      metrics: [
        { label: '单次详情页内部 RPC 次数', value: '14 次网络调用', tone: 'error' },
        { label: '发布耦合仓库数', value: '4 个同步上线', tone: 'warn' },
      ],
      logs: [
        {
          time: '16:40:00',
          level: 'INFO',
          message: 'order-svc calling user-vip-svc -> timeout 1200ms',
        },
        {
          time: '16:40:01',
          level: 'WARN',
          message: 'N+1 network RPC cascade across 20 orders in list',
        },
        {
          time: '16:40:02',
          level: 'ERROR',
          message: 'schema mismatch between order-svc v2 and vip-svc v1',
        },
      ],
      options: [
        {
          id: 'premature-microservices',
          label:
            '原本一条本地 SQL JOIN 就能 5ms 搞定的事被硬拆成 14 次跨网 N+1 RPC，外加多服务接口版本不兼容！该合并回清晰分层的模块化单体或加 BFF/批量聚合接口',
          feedback:
            '说到了骨子里！很多人学系统设计却跳过了“先做好边界清晰的单体与网关”这一步，白白背上了分布式全部痛点却没享受到任何好处。',
        },
        {
          id: 'should-add-10-more',
          label: '因为 5 个微服务还是太少了，再拆出 5 个就能自动解决版本冲突',
          feedback: '再多拆只会让跨网 N+1 调用和版本协调复杂度指数级恶化！',
        },
      ],
      answer: 'premature-microservices',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '双语实战：实现统一 API 网关路由分发与横切鉴权中间件',
      prompt:
        '实现 `dispatchGateway(req, routes)`：`req` 为 `{ path, headers }`，`routes` 为路由表数组 `[{ prefix, upstream, requireAuth }]`（按配置前缀匹配，优先匹配最长前缀；若没匹配返回 `{ status: 404, error: "ROUTE_NOT_FOUND" }`）。网关统一执行：1）若命中路由的 `requireAuth === true` 且 `headers["x-user-id"]` 缺失或为空，网关直接拦截返回 `{ status: 401, error: "UNAUTHORIZED" }`（下游微/模块服务根本不用重复写登录检查！）；2）否则放行并附上透传的 `traceId` 返回 `{ status: 200, upstream, forwardedPath, userId }`（`forwardedPath` 去掉 `prefix`，若正好相等保留 `"/"`）。',
      starter:
        'function dispatchGateway(req, routes) {\n  // 1) 按最长 prefix 匹配路由；2) 统一 check requireAuth；3) 生成 strippedPath 返回放行结果\n  return { status: 404, error: "ROUTE_NOT_FOUND" };\n}',
      tests:
        "__run('前缀最长匹配正确转发并剥离前缀', () => {\n  const routes = [\n    { prefix: '/api', upstream: 'core-svc', requireAuth: false },\n    { prefix: '/api/ai', upstream: 'llm-svc', requireAuth: true },\n  ];\n  assert.deepEqual(\n    dispatchGateway({ path: '/api/ai/chat', headers: { 'x-user-id': 'u9' } }, routes),\n    { status: 200, upstream: 'llm-svc', forwardedPath: '/chat', userId: 'u9' },\n  );\n  assert.deepEqual(\n    dispatchGateway({ path: '/api/health', headers: {} }, routes),\n    { status: 200, upstream: 'core-svc', forwardedPath: '/health', userId: null },\n  );\n});\n__run('需要认证的路由缺 x-user-id 在网关层直接 401 拦截，未匹配 404', () => {\n  const routes = [{ prefix: '/api/orders', upstream: 'order-svc', requireAuth: true }];\n  assert.equal(dispatchGateway({ path: '/api/orders', headers: {} }, routes).status, 401);\n  assert.equal(dispatchGateway({ path: '/unknown', headers: {} }, routes).status, 404);\n});",
      hints: [
        '注意路径前缀边界匹配：不能让 `/api` 错误或混匹配 `/api-v2`，安全判定 `req.path === r.prefix || req.path.startsWith(r.prefix + "/")`（当然如果 `r.prefix === "/"` 例外），匹配后挑 `prefix` 最长那条！',
        '剥离前缀：`const rest = req.path.slice(matched.prefix.length) || "/";`。',
      ],
      solution:
        'function dispatchGateway(req, routes) {\n  const matches = routes.filter((r) => req.path === r.prefix || req.path.startsWith(`${r.prefix}/`));\n  if (matches.length === 0) return { status: 404, error: "ROUTE_NOT_FOUND" };\n  matches.sort((a, b) => b.prefix.length - a.prefix.length);\n  const target = matches[0];\n  const rawUser = req.headers?.["x-user-id"];\n  const userId = typeof rawUser === "string" && rawUser.trim() ? rawUser.trim() : null;\n  if (target.requireAuth && !userId) {\n    return { status: 401, error: "UNAUTHORIZED" };\n  }\n  const forwardedPath = req.path.slice(target.prefix.length) || "/";\n  return { status: 200, upstream: target.upstream, forwardedPath, userId };\n}',
      python: {
        starter:
          'def dispatch_gateway(req, routes):\n    # 按最长 prefix 匹配、统一检查 requireAuth 与 x-user-id，并计算剥离前缀的 forwardedPath\n    return {"status": 404, "error": "ROUTE_NOT_FOUND"}',
        tests:
          "def _t1():\n    routes = [\n        {'prefix': '/api', 'upstream': 'core-svc', 'requireAuth': False},\n        {'prefix': '/api/ai', 'upstream': 'llm-svc', 'requireAuth': True},\n    ]\n    assert_eq(\n        dispatch_gateway({'path': '/api/ai/chat', 'headers': {'x-user-id': 'u9'}}, routes),\n        {'status': 200, 'upstream': 'llm-svc', 'forwardedPath': '/chat', 'userId': 'u9'},\n    )\n    assert_eq(\n        dispatch_gateway({'path': '/api/health', 'headers': {}}, routes),\n        {'status': 200, 'upstream': 'core-svc', 'forwardedPath': '/health', 'userId': None},\n    )\n\ndef _t2():\n    routes = [{'prefix': '/api/orders', 'upstream': 'order-svc', 'requireAuth': True}]\n    assert_eq(dispatch_gateway({'path': '/api/orders', 'headers': {}}, routes)['status'], 401)\n    assert_eq(dispatch_gateway({'path': '/unknown', 'headers': {}}, routes)['status'], 404)\n\n__run('最长前缀精确匹配分发与路径改写', _t1)\n__run('网关统一 401 拦未登录与 404 未命中', _t2)",
        solution:
          "def dispatch_gateway(req, routes):\n    path = req.get('path', '')\n    matches = [r for r in routes if path == r['prefix'] or path.startswith(r['prefix'] + '/')]\n    if not matches:\n        return {'status': 404, 'error': 'ROUTE_NOT_FOUND'}\n    target = max(matches, key=lambda r: len(r['prefix']))\n    headers = req.get('headers') or {}\n    raw_user = headers.get('x-user-id')\n    user_id = raw_user.strip() if isinstance(raw_user, str) and raw_user.strip() else None\n    if target.get('requireAuth') and not user_id:\n        return {'status': 401, 'error': 'UNAUTHORIZED'}\n    forwarded_path = path[len(target['prefix']):] or '/'\n    return {'status': 200, 'upstream': target['upstream'], 'forwardedPath': forwarded_path, 'userId': user_id}",
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看前文说清楚：1）什么叫“模块化单体”，为什么它跟“乱成一团的代码”不是一回事？2）API 网关帮后端服务统一省掉了哪几件重复劳动？',
      checklist: [
        '模块化单体把各业务领域代码和表访问严格按边界隔离在一个工程部署包内，零跨网 RPC 和分布式事务包袱，但未来想拆时顺着接口就能平滑拆走',
        'API 网关统一收敛路由分发、HTTPS 终止、JWT 鉴权、限流 429 与 Trace ID 注入，下游业务只需专注业务逻辑',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '你要搭建一个带用户/订单/文档管理的网站，同时里面有一个需要跑 PyTorch / 大向量模型的 Python 异步解析模块，极其吃内存与 GPU。',
      prompt: '最合理务实的架构划分方式是？',
      options: [
        {
          id: 'monolith-plus-ai-worker',
          label:
            '核心常规 CRUD 业务全部留在 1 个清晰分层的模块化单体里（可水平多开几份）；仅把重 GPU/大模型向量计算拆成 1 个独立服务或异步 Worker，前面挂 Nginx/网关统一转发',
          feedback:
            '架构大师的选择！只把真正有异构算力和独立伸缩诉求的重模块拆出来，其余业务稳稳留在简单的模块化单体里，兼具好开发和高性能！',
        },
        {
          id: '15-microservices',
          label: '为了严谨，把登录、注册、修改头像、商品查询、标签管理全部各拆 1 个微服务',
          feedback: '15 个微服务光维护联调环境和接口兼容就能消耗掉小团队全部精力。',
        },
      ],
      answer: 'monolith-plus-ai-worker',
    },
  ],
  review: {
    prompt: '回顾从单体演进到网关和按需拆分微服务的架构原则。',
    checklist: [
      '小团队起步首选清晰分层的模块化单体',
      '网关统一认证、限流、日志注入',
      '按真实瓶颈/异构算力拆分而非盲目跟风',
    ],
    questions: [
      {
        id: 'q1',
        prompt:
          '在前端和底层多套后端服务之间加一层专门服务于界面的 **BFF（Backend For Frontend）**，最大的价值是什么？',
        options: [
          {
            id: 'aggregate-tailor',
            label:
              '把本来需要前端连发 5 次串行请求的散碎接口在服务端合并裁剪成 1 次最贴合页面展示的返回，减少移动端弱网来回耗时并屏蔽内部服务变动',
            feedback: '完美概括了 BFF 的精髓！前端再也不用自己在浏览器里手写 5 层嵌套组装数据了。',
          },
          {
            id: 'replace-db',
            label: 'BFF 可以完全取代数据库，不用再落盘任何数据',
            feedback: 'BFF 是接口聚合适配层，数据持久还是靠后端业务和数据库。',
          },
        ],
        answer: 'aggregate-tailor',
      },
    ],
  },
  evidence: {
    task: '用 4 行话描述你“全栈 AI 知识库项目”的系统架构分工（网关、模块化主服务、异步 AI Worker 与数据存储各自干什么）。',
    checklist: ['明确网关收敛了哪些横切关注点', '说明了主业务和重 AI 任务如何边界解耦'],
  },
  sources: ['fowler-arch', 'google-sre'],
  updatedAt: '2026-11-25',
};

export default lesson;
