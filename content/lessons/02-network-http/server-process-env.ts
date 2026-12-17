import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'server-process-env',
  scenario:
    '你在咖啡馆开发一个全栈小工具，为了方便手机预览把服务监听地址从 `127.0.0.1:8080` 改成了 `0.0.0.0:8080`。没想到同 Wi-Fi 下有人直接扫到了你的未鉴权 `/debug/env` 接口；更糟的是，上线后同事为了“省事”写了一句 `JWT_SECRET = process.env.JWT_SECRET || "dev-secret"` 并把 `.env.prod` 打进了 Docker 镜像。',
  objectives: [
    {
      text: '理解后端常驻监听进程模型，分清 127.0.0.1 回环地址与 0.0.0.0 全网卡监听的暴露边界',
      evidence: '完成公网调试事故排查，并说明同机 Nginx 反代与 Docker 容器内绑定地址的差异',
    },
    {
      text: '掌握运行期环境变量（env）安全注入与 Fail-Fast 校验，杜绝密钥入镜像、进前端包或静默回退',
      evidence: '通过 AI 部署方案 Audit 审校，并用双语代码实现监听分类与启动配置门禁检查',
    },
  ],
  activities: [
    {
      id: 'predict-listen-host',
      kind: 'predict',
      title: '先猜一猜：把本地服务改监听 0.0.0.0 后，咖啡馆同 Wi-Fi 的人能连上吗？',
      prompt:
        '你的笔记本电脑连着公共 Wi-Fi，本地跑着一个带免登录重置接口 `/debug/reset` 的后端服务。你把监听地址从 `127.0.0.1:8080` 改成了 `0.0.0.0:8080`，电脑系统防火墙刚好放行了该端口。此时同局域网的其他设备会怎样？',
      options: [
        {
          id: 'opt-only-local',
          label: '0.0.0.0 表示“无 IP”，比 127.0.0.1 更隐蔽，别人绝对连不到',
          feedback:
            '恰好相反！0.0.0.0 在网络编程里不是“没有 IP”，而是 INADDR_ANY——代表把当前机器的所有网卡全部绑上这个端口！',
        },
        {
          id: 'opt-exposed-lan',
          label:
            '同 Wi-Fi 的任意设备只要知道你的局域网 IP（如 192.168.1.23:8080）就能直接请求该服务',
          feedback:
            '完全正确！0.0.0.0 会同时监听回环网卡、Wi-Fi 无线网卡乃至云主机公网网卡。若服务直接暴露在不可信网络且无鉴权，等于把后厨门朝大街敞开。',
        },
        {
          id: 'opt-need-dns',
          label: '只要没给它绑定域名，其他机器用 IP 也无法建立 TCP 连接',
          feedback:
            '域名只是方便记忆的别名，TCP 连接底层只认 IP 和端口。局域网扫描器几秒钟就能扫出开放端口。',
        },
      ],
      answer: 'opt-exposed-lan',
    },
    {
      id: 'explain-server-process-env',
      kind: 'explain',
      title: '机制拆解：24 小时营业的后厨进程、门窗监听面与保险箱密码注入',
      blocks: [
        {
          type: 'text',
          text: '普通脚本（如 `node build.js` 或终端执行 `ls`）像一次性外卖员：干完活立刻退出进程。而后端服务器是一个 **24 小时常驻守护进程（Daemon）**：它向操作系统申请霸占一个 `IP:Port` 套接字（若端口已被占就会报 `EADDRINUSE`），进入事件循环或工作池持续等待连接，直到收到 `SIGTERM` 停机信号才优雅排空现有请求后关闭。',
        },
        {
          type: 'text',
          text: '进程开在哪扇窗户迎接请求，由绑定地址决定：**`127.0.0.1`（Loopback 回环）**只打开本机内部传菜口——只有同一台机器（或同一网络命名空间）的进程能连上；**`0.0.0.0`** 则把本机所有网卡（回环 + 局域网 + 公网网卡）统统打开。至于数据库密码、签名密钥等敏感配置，绝对不能写死在代码、前端包或 Docker 镜像里，必须在进程启动瞬间由运行环境通过 **`process.env` / `os.environ`** 动态注入内存。',
        },
        {
          type: 'flow',
          caption: '后端进程安全启动与运行期配置校验流转',
          nodes: [
            '运行平台在启动瞬间注入 env 到进程内存（不落代码仓库）',
            'Fail-Fast 检查：校验 PORT、DATABASE_URL 与密钥强度',
            '缺失或弱密钥立刻报错退出（禁止静默回退默认值）',
            '按部署拓扑绑定 127.0.0.1（本机反代）或 0.0.0.0（容器隔离网）',
            '监听 SIGTERM 优雅下线，日志统一对密钥脱敏',
          ],
        },
        {
          type: 'code',
          lang: 'js',
          caption: '正确姿势：启动即校验必填密钥（Fail-Fast），绝不设危险默认值或打印全量 env',
          code: `const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? '127.0.0.1';
const jwtSecret = process.env.JWT_SECRET;

if (!jwtSecret || jwtSecret.length < 16) {
  console.error('[boot] Fatal: JWT_SECRET missing or too short');
  process.exit(1);
}

// 仅输出非敏感拓扑信息，严禁 console.log(process.env)
server.listen(port, host, () => {
  console.log(\`[boot] API listening on http://\${host}:\${port}\`);
});`,
        },
        {
          type: 'compare',
          left: {
            title: '127.0.0.1（仅本机回环可达）',
            items: [
              '天然隔绝同局域网与公网扫描，攻击面最小',
              '适合本地调试及“同机 Nginx 反向代理 -> 后端”架构',
              '踩坑注意：在 Docker 容器内绑 127.0.0.1 会让宿主机 -p 端口映射连不进来',
            ],
          },
          right: {
            title: '0.0.0.0（监听主机全部网卡）',
            items: [
              '容器化场景必需：Docker 宿主机流量经容器 eth0 网卡进入，需监听 0.0.0.0',
              '直面云主机公网或咖啡馆 Wi-Fi 时暴露所有调试端口与数据库端口',
              '生产使用必须配合安全组白名单、反代网关与强制鉴权',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式红线：1）**绝不写 `process.env.JWT_SECRET || "dev-secret"`**——线上一旦漏配环境变量，程序不会报错反而悄悄用公开默认值签发令牌，等同于全站无门锁；2）**绝不给服务端密钥加 `VITE_` / `NEXT_PUBLIC_` 前缀或把 `.env.prod` 打进 Docker 镜像**——前端构建变量会直接明文编译进浏览器 JS 源码；3）**绝不 `console.log(process.env)`**，防止日志收集系统明文留存数据库密码。',
        },
      ],
    },
    {
      id: 'incident-bind-env',
      kind: 'incident',
      title: '线上事故排查：云主机部署次日数据库凭据遭窃取',
      prompt:
        '值班告警显示生产数据库出现了来自未知公网 IP 的登录请求，同时管理员后台被匿名账号操作。结合监控与进程日志定位核心根因：',
      service: 'billing-api-vm-01',
      metrics: [
        { label: '调试端口监听', value: '0.0.0.0:9000', tone: 'error' },
        { label: '云防火墙入站', value: 'TCP 9000 -> 0.0.0.0/0', tone: 'error' },
        { label: 'JWT_SECRET', value: '未注入（使用回退值）', tone: 'warn' },
      ],
      logs: [
        {
          time: '02:14:01',
          level: 'INFO',
          message: 'API worker bound to 127.0.0.1:8080 behind local Nginx',
        },
        {
          time: '02:14:02',
          level: 'WARN',
          message: "JWT_SECRET missing in env, fallback to 'dev-secret-change-me'",
        },
        {
          time: '02:14:03',
          level: 'INFO',
          message: 'Debug metrics server listening on http://0.0.0.0:9000',
        },
        {
          time: '02:17:44',
          level: 'ERROR',
          message:
            'GET /debug/env 200 OK from 203.0.113.88 (returned 18 env vars incl. DATABASE_URL)',
        },
        {
          time: '02:18:19',
          level: 'ERROR',
          message: 'Forged admin session accepted from 203.0.113.88 using fallback secret',
        },
      ],
      options: [
        {
          id: 'opt-root-cause',
          label:
            '调试服务绑在 0.0.0.0:9000 且开启了 /debug/env 导致凭据外泄，同时 JWT_SECRET 静默回退默认密钥让攻击者可直接伪造管理员令牌',
          feedback:
            '一针见血！修复需要四步并举：立刻轮换泄露的数据库密码与密钥、关闭 /debug/env 并将内部端口收敛为 127.0.0.1、删除静默默认密钥改为缺失即 Fail-Fast 退出、收紧安全组。',
        },
        {
          id: 'opt-change-port',
          label: '9000 端口太常见，只要把调试端口改成冷门的 49152 继续监听 0.0.0.0 就安全了',
          feedback:
            '“靠端口号隐蔽（Security by Obscurity）”毫无作用，全网扫描器扫完 65535 个端口只需几分钟。',
        },
        {
          id: 'opt-restart-8080',
          label: '重启 127.0.0.1:8080 的主 API 进程即可踢掉攻击者',
          feedback:
            '数据库密码已经通过 /debug/env 泄密，且代码中仍保留着默认回退密钥，不轮换密钥和修复代码漏洞，重启后几秒钟还会被重新攻破。',
        },
      ],
      answer: 'opt-root-cause',
    },
    {
      id: 'audit-process-env',
      kind: 'audit',
      title: '部署架构 Audit：审查全栈项目的运行期监听与配置方案',
      prompt: '请根据生产部署约束，逐条审核这份方案并决定保留、精简或驳回：',
      proposalTitle: '单机云主机全栈应用上线配置与进程监听方案 V1',
      constraints: [
        '同一台云主机上已运行本机 Nginx 监听 443 并负责 TLS 卸载与反向代理',
        'Docker 镜像会推送到团队共享仓库，必须支持一套镜像依次部署测试与生产环境',
        '前端使用 Vite 打包静态文件，后端提供 HTTP JSON API',
      ],
      items: [
        {
          id: 'item-keep-loopback',
          title:
            '同机反代监听边界：后端进程在宿主机直接绑定 127.0.0.1:3000，仅由本机 Nginx 转发外部流量',
          proposal: '禁止外网绕过 Nginx TLS 和限流直连后端 3000 端口。',
          verdict: 'keep',
          feedback:
            '合理保留！同机部署下 Nginx 与后端走回环网卡通信既最低延迟，又从网络层彻底封死了外网直接探测后端端口的通道。',
        },
        {
          id: 'item-reject-image-vite',
          title:
            '便捷密钥打包：把包含数据库密码的 .env.prod COPY 进 Docker 镜像，并设 VITE_ADMIN_API_KEY 供前端调管理接口',
          proposal: '镜像自带生产配置开箱即跑，前端打包读取 VITE_ 变量省去额外鉴权。',
          verdict: 'reject',
          feedback:
            '坚决驳回两处致命泄漏！Docker 镜像只读层会把密钥永久固化并暴露给任何有权拉取镜像的人；VITE_ 前缀变量会被打包成公开浏览器 JS，打开 F12 即可直接读出管理员密钥。',
          recommendedFix:
            '密钥必须在容器运行瞬间通过平台 Secret/EnvironmentFile 注入，前端永远只持用户自己的短期会话而非管理员共享密钥。',
        },
        {
          id: 'item-reject-fallback',
          title:
            '防崩溃兜底与日志排障：写 JWT_SECRET = process.env.JWT_SECRET || "default-key"，启动时 console.log(process.env)',
          proposal: '避免漏填变量导致服务起不来，同时启动日志一眼核对全部环境值。',
          verdict: 'reject',
          feedback:
            '坚决驳回！静默回退公开密钥会让攻击者直接伪造全站登录凭证；打印全量 process.env 会把密码明文写入集中日志系统。',
          recommendedFix:
            '启动时对核心密钥执行 Fail-Fast 长度校验（缺少直接 exit(1)），日志只打印脱敏状态如 JWT_SECRET: [configured]。',
        },
        {
          id: 'item-keep-sigterm',
          title:
            '进程生命周期与注入：宿主机用 chmod 600 的 EnvironmentFile 运行期注入配置，进程捕获 SIGTERM 排空请求后退出',
          proposal: '代码与配置彻底解耦，同一镜像通过不同运行时 env 在测试与生产环境复用。',
          verdict: 'keep',
          feedback: '完全符合 Twelve-Factor 原则与最小权限安全基线！',
        },
      ],
    },
    {
      id: 'code-env-guard',
      kind: 'code',
      title: '动手实现：监听地址暴露分类器与启动期环境变量安全门禁（Python / JS）',
      prompt:
        '请实现两个生产启动检查函数：1）`classify_listen_host(host)` / `classifyListenHost(host)`：若去除首尾空格后为 `"127.0.0.1"` 或 `"localhost"` 返回 `"loopback"`；若为 `"0.0.0.0"` 返回 `"all-interfaces"`；若为空返回 `"invalid"`；其余非空地址返回 `"specific-ip"`。2）`validate_startup_config(env, is_prod)` / `validateStartupConfig(env, isProd)`：返回按字母序排列的违规错误码列表（全部合规返回空列表 `[]`）：`PORT` 不是 1..65535 的纯数字整数加 `"INVALID_PORT"`；`DATABASE_URL` 缺失或空加 `"MISSING_DATABASE_URL"`；`JWT_SECRET` 缺失或空加 `"MISSING_JWT_SECRET"`；若 `is_prod` 为真且 `JWT_SECRET` 长度小于 16 或小写后属于 `{"dev-secret", "changeme", "default-secret"}` 加 `"WEAK_JWT_SECRET"`；若存在任何以 `"VITE_"` 或 `"NEXT_PUBLIC_"` 开头且键名包含 `"SECRET"`、`"PASSWORD"` 或 `"DATABASE_URL"` 的变量加 `"PUBLIC_CLIENT_SECRET_LEAK"`。',
      hints: [
        '校验 PORT 时不要直接 int("3000abc")，先检查是否为纯数字字符串（如 Python `.isdigit()` 且无符号，JS `/^[0-9]+$/`），再验证范围 1 <= port <= 65535。',
        '注意 MISSING_JWT_SECRET 与 WEAK_JWT_SECRET 互斥：只有当 JWT_SECRET 非空且处于 is_prod 生产模式下才继续检查长度和弱密码黑名单。',
        '检查前端公开前缀泄漏时，遍历 env 全部键名（忽略值是否为空或先判断非空值均可，这里约定存在该危险键且值非空即触发），记得最后对错误列表去重并排序（sorted / .sort()）。',
      ],
      python: {
        starter: `def classify_listen_host(host: str) -> str:
    # TODO: 返回 "loopback" | "all-interfaces" | "specific-ip" | "invalid"
    return "invalid"


def validate_startup_config(env: dict[str, str], is_prod: bool) -> list[str]:
    # TODO: 校验 PORT、DATABASE_URL、JWT_SECRET 及 VITE_/NEXT_PUBLIC_ 敏感变量泄漏，返回排序后的错误码列表
    return []
`,
        tests: `assert classify_listen_host("127.0.0.1") == "loopback"
assert classify_listen_host(" localhost ") == "loopback"
assert classify_listen_host("0.0.0.0") == "all-interfaces"
assert classify_listen_host("") == "invalid"
assert classify_listen_host("10.0.0.12") == "specific-ip"

good_prod = {
    "PORT": "3000",
    "DATABASE_URL": "postgres://app@db.internal:5432/prod",
    "JWT_SECRET": "9f82a1c4b7e0d3f5a6c9e1234567890a",
}
assert validate_startup_config(good_prod, True) == []

bad_prod = {
    "PORT": "99999",
    "DATABASE_URL": "   ",
    "JWT_SECRET": "dev-secret",
    "VITE_DB_PASSWORD": "super-secret-password",
}
assert validate_startup_config(bad_prod, True) == [
    "INVALID_PORT",
    "MISSING_DATABASE_URL",
    "PUBLIC_CLIENT_SECRET_LEAK",
    "WEAK_JWT_SECRET",
]

dev_ok = {
    "PORT": "8080",
    "DATABASE_URL": "sqlite:///dev.db",
    "JWT_SECRET": "dev-secret",
}
assert validate_startup_config(dev_ok, False) == []

missing_secret = {"PORT": "8080", "DATABASE_URL": "sqlite:///dev.db"}
assert validate_startup_config(missing_secret, True) == ["MISSING_JWT_SECRET"]
`,
        solution: `def classify_listen_host(host: str) -> str:
    clean = host.strip()
    if not clean:
        return "invalid"
    if clean in ("127.0.0.1", "localhost"):
        return "loopback"
    if clean == "0.0.0.0":
        return "all-interfaces"
    return "specific-ip"


def validate_startup_config(env: dict[str, str], is_prod: bool) -> list[str]:
    errors: set[str] = set()
    weak_secrets = {"dev-secret", "changeme", "default-secret"}

    port_raw = env.get("PORT", "").strip()
    if not port_raw.isdigit() or not (1 <= int(port_raw) <= 65535):
        errors.add("INVALID_PORT")

    if not env.get("DATABASE_URL", "").strip():
        errors.add("MISSING_DATABASE_URL")

    jwt_secret = env.get("JWT_SECRET", "").strip()
    if not jwt_secret:
        errors.add("MISSING_JWT_SECRET")
    elif is_prod and (len(jwt_secret) < 16 or jwt_secret.lower() in weak_secrets):
        errors.add("WEAK_JWT_SECRET")

    for key, val in env.items():
        if not str(val).strip():
            continue
        upper = key.upper()
        is_client_public = upper.startswith("VITE_") or upper.startswith("NEXT_PUBLIC_")
        has_secret_marker = any(m in upper for m in ("SECRET", "PASSWORD", "DATABASE_URL"))
        if is_client_public and has_secret_marker:
            errors.add("PUBLIC_CLIENT_SECRET_LEAK")

    return sorted(errors)
`,
      },
      js: {
        starter: `function classifyListenHost(host) {
  // TODO: 返回 "loopback" | "all-interfaces" | "specific-ip" | "invalid"
  return 'invalid';
}

function validateStartupConfig(env, isProd) {
  // TODO: 校验 PORT、DATABASE_URL、JWT_SECRET 及 VITE_/NEXT_PUBLIC_ 敏感变量泄漏，返回排序后的错误码数组
  return [];
}
`,
        tests: `if (classifyListenHost('127.0.0.1') !== 'loopback') throw new Error('127.0.0.1 failed');
if (classifyListenHost(' localhost ') !== 'loopback') throw new Error('localhost failed');
if (classifyListenHost('0.0.0.0') !== 'all-interfaces') throw new Error('0.0.0.0 failed');
if (classifyListenHost('') !== 'invalid') throw new Error('empty host failed');
if (classifyListenHost('10.0.0.12') !== 'specific-ip') throw new Error('specific-ip failed');

const goodProd = {
  PORT: '3000',
  DATABASE_URL: 'postgres://app@db.internal:5432/prod',
  JWT_SECRET: '9f82a1c4b7e0d3f5a6c9e1234567890a',
};
if (JSON.stringify(validateStartupConfig(goodProd, true)) !== '[]') {
  throw new Error('good prod config should pass');
}

const badProd = {
  PORT: '99999',
  DATABASE_URL: '   ',
  JWT_SECRET: 'dev-secret',
  VITE_DB_PASSWORD: 'super-secret-password',
};
const expectedBad = JSON.stringify([
  'INVALID_PORT',
  'MISSING_DATABASE_URL',
  'PUBLIC_CLIENT_SECRET_LEAK',
  'WEAK_JWT_SECRET',
]);
if (JSON.stringify(validateStartupConfig(badProd, true)) !== expectedBad) {
  throw new Error('bad prod config mismatch');
}

const devOk = { PORT: '8080', DATABASE_URL: 'sqlite:///dev.db', JWT_SECRET: 'dev-secret' };
if (JSON.stringify(validateStartupConfig(devOk, false)) !== '[]') {
  throw new Error('dev config should allow short secret');
}

const missingSecret = { PORT: '8080', DATABASE_URL: 'sqlite:///dev.db' };
if (JSON.stringify(validateStartupConfig(missingSecret, true)) !== '["MISSING_JWT_SECRET"]') {
  throw new Error('missing secret mismatch');
}
`,
        solution: `function classifyListenHost(host) {
  const clean = typeof host === 'string' ? host.trim() : '';
  if (!clean) return 'invalid';
  if (clean === '127.0.0.1' || clean === 'localhost') return 'loopback';
  if (clean === '0.0.0.0') return 'all-interfaces';
  return 'specific-ip';
}

function validateStartupConfig(env, isProd) {
  const errors = new Set();
  const weakSecrets = new Set(['dev-secret', 'changeme', 'default-secret']);

  const portRaw = String(env.PORT ?? '').trim();
  const portNum = /^[0-9]+$/.test(portRaw) ? Number(portRaw) : NaN;
  if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
    errors.add('INVALID_PORT');
  }

  if (!String(env.DATABASE_URL ?? '').trim()) {
    errors.add('MISSING_DATABASE_URL');
  }

  const jwtSecret = String(env.JWT_SECRET ?? '').trim();
  if (!jwtSecret) {
    errors.add('MISSING_JWT_SECRET');
  } else if (isProd && (jwtSecret.length < 16 || weakSecrets.has(jwtSecret.toLowerCase()))) {
    errors.add('WEAK_JWT_SECRET');
  }

  for (const [key, val] of Object.entries(env)) {
    if (!String(val ?? '').trim()) continue;
    const upper = key.toUpperCase();
    const isClientPublic = upper.startsWith('VITE_') || upper.startsWith('NEXT_PUBLIC_');
    const hasSecretMarker = ['SECRET', 'PASSWORD', 'DATABASE_URL'].some((m) => upper.includes(m));
    if (isClientPublic && hasSecretMarker) {
      errors.add('PUBLIC_CLIENT_SECRET_LEAK');
    }
  }

  return Array.from(errors).sort();
}
`,
      },
    },
    {
      id: 'recall-process-env',
      kind: 'recall',
      title: '遮蔽回忆：不用参考笔记说清 3 个服务器进程与配置原则',
      prompt: '关闭上方讲解，检查自己能否清晰解释这三条问题：',
      checklist: [
        '127.0.0.1 与 0.0.0.0 在监听范围上的核心差别是什么？不同部署拓扑下各怎么选？',
        '为什么数据库密码必须运行时通过 env 注入，绝不能进 Docker 镜像或带 VITE_ 前缀？',
        '为什么生产代码中出现 JWT_SECRET || "dev-secret" 与打印 process.env 属于高危隐患？',
      ],
    },
    {
      id: 'transfer-docker-bind',
      kind: 'transfer',
      title: '跨情境迁移：代码原封不动搬进 Docker 后为何“宿主机连不上”？',
      scenario:
        '你在本地裸跑服务时写死 `server.listen(3000, "127.0.0.1")` 一切正常。将它打包成 Docker 镜像后运行 `docker run -p 8080:3000 my-api`，容器内日志清楚打印 `Listening on 127.0.0.1:3000`，但在宿主机执行 `curl http://127.0.0.1:8080` 却报 `Connection reset / Empty reply`！',
      prompt: '造成这一现象的根本原因与规范改法是什么？',
      options: [
        {
          id: 'opt-container-ns',
          label:
            '容器有独立的网络命名空间，127.0.0.1 只接受容器自己内部流量；宿主机端口映射经过容器虚拟网卡 eth0 进来，容器内应监听 0.0.0.0:3000 并靠宿主机映射/反代限制访问面',
          feedback:
            '非常透彻！同机反代时用 127.0.0.1 保护端口不被外网直连；而在容器内部时，容器与宿主机之间隔了一道虚拟网桥，容器进程必须绑 0.0.0.0 才能接住 `-p 127.0.0.1:8080:3000` 或反代转过来的连接。',
        },
        {
          id: 'opt-port-mismatch',
          label: 'Docker 的 -p 参数要求宿主机端口和容器端口必须完全相同（只能写 -p 3000:3000）',
          feedback:
            'Docker 完全支持不同端口映射（如 8080 -> 3000），真正挡住连接的是容器内绑定了 127.0.0.1。',
        },
        {
          id: 'opt-copy-env',
          label: '因为没把 .env 文件 COPY 进容器镜像才导致端口不通',
          feedback:
            'TCP 建连失败是由监听网卡范围（127.0.0.1 vs 0.0.0.0）引起的，与是否 COPY .env 无关。',
        },
      ],
      answer: 'opt-container-ns',
    },
  ],
  review: {
    prompt: '离开本课前快速核对两点进程与配置安全边界：',
    checklist: [
      '根据同机反代（127.0.0.1）还是容器端口映射（0.0.0.0）精准选择监听地址',
      '坚持运行期环境注入密钥、启动 Fail-Fast 校验与日志脱敏',
    ],
    questions: [
      {
        id: 'q-secret-injection',
        prompt:
          '在需要把同一套后端代码先后部署到测试与生产环境时，如何传入生产数据库密码 `DATABASE_URL` 最稳妥？',
        options: [
          {
            id: 'a-runtime-env',
            label:
              '构建产物保持纯净无密钥，在进程启动时由宿主权限文件（chmod 600）或平台 Secrets Manager 注入 env',
            feedback: '完全正确！构建物与配置彻底解耦，既便于环境复用又防镜像与仓库泄密。',
          },
          {
            id: 'a-git-branch',
            label: '专门开一个 prod-secrets 分支把 .env.prod 提交进去，构建生产包时切过去打包',
            feedback: 'Git 历史与构建包都会永久残留明文密码，极易造成供应链与仓库泄漏事故。',
          },
        ],
        answer: 'a-runtime-env',
      },
      {
        id: 'q-fallback-secret',
        prompt: '下面哪段启动读取签发密钥的写法埋藏着严重线上安全隐患？',
        options: [
          {
            id: 'a-fallback',
            label: 'const SECRET = process.env.JWT_SECRET || "dev-secret-123";',
            feedback:
              '精准抓出隐患！一旦生产部署少传了环境变量，服务不仅不告警，还会拿公开默认字符串签发全站身份令牌。',
          },
          {
            id: 'a-failfast',
            label: 'if (!process.env.JWT_SECRET) { process.exit(1); }',
            feedback: 'Fail-Fast 在缺失关键密钥时立即终止启动，是安全的工程防御。',
          },
        ],
        answer: 'a-fallback',
      },
    ],
  },
  evidence: {
    task: '定位 `billing-api-vm-01` 泄密事故根因、完成上线配置 Audit 审查，并跑通 Python 3 与 JS 启动配置安全门禁全部断言。',
    checklist: [
      '能讲清同机 Nginx（127.0.0.1）与 Docker 容器内（0.0.0.0）绑定差异',
      '双语配置门禁代码全部断言通过',
    ],
  },
  sources: ['mit-missing-semester', 'docker-docs', 'owasp-top-10'],
  updatedAt: '2026-12-17',
};

export default lesson;
