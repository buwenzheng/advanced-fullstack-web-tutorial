import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'server-process-port',
  scenario:
    '你在本机启动后端写着 `app.listen(3000, "127.0.0.1")`，自己电脑访问好好的；结果放到云服务器上之后，别人死活连不上！同时同事发现你把数据库密码直接提交到了 GitHub 仓库里。',
  objectives: [
    {
      text: '懂得以“写字楼房间号”理解 IP 和端口（Port），区分 127.0.0.1 与 0.0.0.0',
      evidence: '准确排查服务器监听地址导致外部连不上的问题',
    },
    {
      text: '掌握为什么密码/密钥必须放在 .env 环境变量中，且绝不提交 .env',
      evidence: '写出从环境变量安全读取必需配置并启动前校验的函数',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt: '后端程序监听在 `127.0.0.1:3000` 和 `0.0.0.0:3000`，放到云服务器上有什么区别？',
      options: [
        {
          id: 'loopback-only',
          label: '127.0.0.1 只允许这台服务器自己访问自己，外部手机/浏览器全都会被拒之门外！',
          feedback:
            '直觉很棒！127.0.0.1 叫回环地址（只听本机内部呼喊），要让外网访问通常得监听 0.0.0.0（所有网卡）。',
        },
        {
          id: 'same',
          label: '没区别，都是 3000 端口就能连',
          feedback:
            '端口一样但监听的“门牌范围”不同：127.0.0.1 锁死了只接受本机内部请求，外部流量进不来。',
        },
      ],
      answer: 'loopback-only',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '进程、写字楼门牌（IP + 端口）和 .env 保险箱',
      blocks: [
        {
          type: 'text',
          text: '前端代码一般是打开网页才跑一下；后端是一个**常驻进程（死循环等消息的工人）**，一旦 `listen(3000)`，操作系统就把 `3000` 号信箱交给了它。',
        },
        {
          type: 'compare',
          left: {
            title: 'IP 与端口 = 大楼地址 + 房间号',
            items: [
              'IP 是大楼（服务器电脑），Port 端口是房间号（0–65535）',
              '同一台电脑可以同时跑前端 5173 房和后端 3000 房',
              '127.0.0.1 = 只开内线电话；0.0.0.0 = 内外线都接',
            ],
          },
          right: {
            title: '环境变量（.env）怎么用',
            items: [
              '把 DB_PASSWORD、API_KEY 写进本地 .env，不写死在代码里',
              '代码启动时从 process.env 读取；缺了关键变量直接报错退出',
              '.gitignore 必须加上 .env，仓库只放一份不含真密码的 .env.example',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'warning',
          text: '如果两个程序抢同一个端口（比如 3000 已被占用），第二个程序会直接报 `EADDRINUSE` 启动失败——就像一间房不能同时住两家公司。',
        },
      ],
    },
    {
      id: 'incident',
      kind: 'incident',
      title: '上线第一天：本机能跑，容器里死活连不上',
      prompt:
        '小白把后端打包跑在了云服务器容器里，程序日志明明写着启动成功，但外网请求全部显示 `Connection Refused`。看日志定位原因：',
      service: 'api-container',
      metrics: [
        { label: '容器内 curl localhost:3000', value: '200 OK', tone: 'ok' },
        { label: '外网请求 :3000', value: 'Connection Refused', tone: 'error' },
      ],
      logs: [
        { time: '08:00:01', level: 'INFO', message: 'Server listening on http://127.0.0.1:3000' },
        { time: '08:00:05', level: 'INFO', message: 'local healthcheck passed' },
        {
          time: '08:01:12',
          level: 'ERROR',
          message: 'external gateway -> container:3000 ECONNREFUSED',
        },
      ],
      options: [
        {
          id: 'bound-localhost',
          label: '服务绑定在了 127.0.0.1，只听自己内部回环网卡，没监听 0.0.0.0',
          feedback:
            '秒定位！这是新手部署 Node/Python 后端最常见的问题，把 host 改成 0.0.0.0 就能收外部转发流量了。',
        },
        {
          id: 'port-occupied',
          label: '3000 端口被占用了（EADDRINUSE）',
          feedback: '如果端口被占用，连启动都不会成功，容器内部 curl 也不会 200 OK。',
        },
      ],
      answer: 'bound-localhost',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '写一个启动配置读取器（Fail-fast 校验）',
      prompt:
        '实现 `loadConfig(env)`：从传入的 `env` 对象读取配置：1）`PORT` 默认 `3000`，必须是 `1..65535` 的整数；2）`JWT_SECRET` 和 `DB_URL` 为必填非空字符串；3）若缺必填项或端口非法，直接抛出带有具体缺失字段名的 `Error`（避免服务带着空密码带病运行）。',
      starter:
        'function loadConfig(env) {\n  // 校验并解析 PORT、JWT_SECRET、DB_URL\n  return { port: 3000, jwtSecret: "", dbUrl: "" };\n}',
      tests:
        "__run('完整配置正常解析且 PORT 默认 3000', () => {\n  const cfg = loadConfig({ JWT_SECRET: 's1', DB_URL: 'postgres://db' });\n  assert.deepEqual(cfg, { port: 3000, jwtSecret: 's1', dbUrl: 'postgres://db' });\n});\n__run('自定义合法 PORT 转成数字', () => {\n  const cfg = loadConfig({ PORT: '8080', JWT_SECRET: 's1', DB_URL: 'postgres://db' });\n  assert.equal(cfg.port, 8080);\n});\n__run('缺少 JWT_SECRET 或端口非法时抛错', () => {\n  assert.throws(() => loadConfig({ DB_URL: 'postgres://db' }), /JWT_SECRET/);\n  assert.throws(() => loadConfig({ PORT: '99999', JWT_SECRET: 's1', DB_URL: 'db' }), /PORT/);\n});",
      hints: [
        '先检查 !env.JWT_SECRET?.trim() 抛 Error("缺少环境变量 JWT_SECRET")，同样检查 DB_URL。',
        'PORT 如果传入了，用 Number(env.PORT) 检查 Number.isInteger(port) && port >= 1 && port <= 65535。',
      ],
      solution:
        "function loadConfig(env) {\n  const jwtSecret = env.JWT_SECRET ? String(env.JWT_SECRET).trim() : '';\n  if (!jwtSecret) throw new Error('缺少环境变量 JWT_SECRET');\n  const dbUrl = env.DB_URL ? String(env.DB_URL).trim() : '';\n  if (!dbUrl) throw new Error('缺少环境变量 DB_URL');\n  const rawPort = env.PORT === undefined || env.PORT === '' ? '3000' : String(env.PORT);\n  const port = Number(rawPort);\n  if (!Number.isInteger(port) || port < 1 || port > 65535) {\n    throw new Error('非法环境变量 PORT');\n  }\n  return { port, jwtSecret, dbUrl };\n}",
      python: {
        starter:
          'def load_config(env):\n    # 校验并解析 PORT、JWT_SECRET、DB_URL\n    return {"port": 3000, "jwt_secret": "", "db_url": ""}',
        tests:
          "def _test_missing():\n    try:\n        load_config({'DB_URL': 'postgres://db'})\n        assert False, 'expected ValueError for JWT_SECRET'\n    except ValueError as err:\n        assert 'JWT_SECRET' in str(err)\n    try:\n        load_config({'PORT': '99999', 'JWT_SECRET': 's1', 'DB_URL': 'db'})\n        assert False, 'expected ValueError for PORT'\n    except ValueError as err:\n        assert 'PORT' in str(err)\n\n__run('完整配置正常解析且 PORT 默认 3000', lambda: assert_eq(load_config({'JWT_SECRET': 's1', 'DB_URL': 'postgres://db'}), {'port': 3000, 'jwt_secret': 's1', 'db_url': 'postgres://db'}))\n__run('自定义合法 PORT 转成数字', lambda: assert_eq(load_config({'PORT': '8080', 'JWT_SECRET': 's1', 'DB_URL': 'postgres://db'})['port'], 8080))\n__run('缺少 JWT_SECRET 或端口非法时抛 ValueError', _test_missing)",
        solution:
          "def load_config(env):\n    jwt_secret = str(env.get('JWT_SECRET') or '').strip()\n    if not jwt_secret:\n        raise ValueError('缺少环境变量 JWT_SECRET')\n    db_url = str(env.get('DB_URL') or '').strip()\n    if not db_url:\n        raise ValueError('缺少环境变量 DB_URL')\n    raw_port = str(env.get('PORT') or '3000').strip()\n    try:\n        port = int(raw_port)\n    except ValueError as exc:\n        raise ValueError('非法环境变量 PORT') from exc\n    if port < 1 or port > 65535:\n        raise ValueError('非法环境变量 PORT')\n    return {'port': port, 'jwt_secret': jwt_secret, 'db_url': db_url}",
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看前文，解释：1）127.0.0.1 和 0.0.0.0 的区别；2）为什么不把数据库密码直接写进代码，且 `.env` 不能提交到 Git。',
      checklist: [
        '127.0.0.1 只接受本机自己发出的请求；0.0.0.0 监听服务器上全部网卡，外部请求才能进来',
        '密码写进代码或提交 Git 后，任何人拿到仓库历史都能窃取数据库和第三方账号',
        '启动时读环境变量并在缺失时立即报错退出（Fail-fast），仓库只提交 .env.example 模板',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '你手滑把真实 `.env` 提交并推送到了一个公开 GitHub 仓库，3 分钟后才删掉文件并又推了一次新提交。',
      prompt: '这样做安全了吗？正确的止血步骤是什么？',
      options: [
        {
          id: 'rotate-keys',
          label:
            '不安全！Git 历史里永远留着那次提交，而且扫描爬虫秒级抓取；必须立刻轮换作废旧密码和 API_KEY！',
          feedback:
            '完全正确！密钥一旦推送过公开仓，删文件毫无用处，第一动作永远是去平台作废重建新密钥。',
        },
        {
          id: 'git-rm-enough',
          label: '只要最新一次 commit 里没有 .env 就安全了',
          feedback: 'Git 保留所有历史 commit，任何人点一下 History 就能直接看到原文。',
        },
      ],
      answer: 'rotate-keys',
    },
  ],
  review: {
    prompt: '简述监听 127.0.0.1 vs 0.0.0.0 的差异，以及环境变量管理的三条铁律。',
    checklist: [
      '127.0.0.1 仅本机，0.0.0.0 可收外网转发',
      '.env 进 .gitignore',
      '密钥泄露必须作废轮换',
    ],
    questions: [
      {
        id: 'q1',
        prompt:
          '启动后端时控制台报 `Error: listen EADDRINUSE: address already in use :::3000`，通常意味着什么？',
        options: [
          {
            id: 'port-busy',
            label: '3000 端口已经被另一个进程占用了，需要关掉旧进程或换个端口',
            feedback: '正确。同一台机器同一个端口同时只能绑定一个服务进程。',
          },
          {
            id: 'bad-password',
            label: '数据库密码填错了',
            feedback: 'EADDRINUSE 字面意思是 Address In Use（端口地址已被占用）。',
          },
        ],
        answer: 'port-busy',
      },
    ],
  },
  evidence: {
    task: '为你自己练习的后端目录写一份不含真实密码的 `.env.example` 模板清单并记录。',
    checklist: ['包含 PORT、数据库连接、密钥等必需变量名', '确认 .gitignore 已屏蔽 .env'],
  },
  sources: ['mdn-http'],
  updatedAt: '2026-11-25',
};

export default lesson;
