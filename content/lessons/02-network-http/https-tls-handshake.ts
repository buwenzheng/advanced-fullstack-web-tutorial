import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'https-tls-handshake',
  scenario:
    '你在本地或测试环境用 `fetch` / Node 后端联调 HTTPS 接口时，突然撞上报错 `SELF_SIGNED_CERT_IN_CHAIN` 或 `ERR_TLS_CERT_ALTNAME_INVALID`。为了“先让代码跑起来”，AI 顺手建议加一句 `rejectUnauthorized: false`（或 Python `verify=False`）。这段“临时开关”跟着上了生产——用户连着咖啡馆公共 Wi-Fi 登录时，中间人直接用一张假证书截走了明文密码与会话令牌，地址栏里甚至连异常警告都没有给后端留下。',
  objectives: [
    {
      text: '讲清 TLS 1.3 怎样把 CA 证书链验真、ECDHE 协商临时会话密钥与 AES-GCM 加密传输串联成安全防线',
      evidence: '在 `network-handshake` 模拟器对比开关证书校验下的 MITM 攻防结果，并记录分析快照',
    },
    {
      text: '识别关闭 TLS 校验（`rejectUnauthorized: false` / `NODE_TLS_REJECT_UNAUTHORIZED=0`）的毁灭性后果与正确替代方案',
      evidence: '在 PR Diff 排雷与企业 TLS 治理 Audit 中拦截跳过验证与老旧弱协议提案',
    },
  ],
  activities: [
    {
      id: 'predict-tls-disable-verify',
      kind: 'predict',
      title: '先猜一猜：设了 `rejectUnauthorized: false` 之后，HTTPS 到底还算不算加密了？',
      prompt:
        '服务端调用支付网关 `https://pay.partner.com` 时碰到自签证书报错，有人在客户端加了 `rejectUnauthorized: false`（或 `NODE_TLS_REJECT_UNAUTHORIZED=0`）。此时在同一个公共 Wi-Fi 下的中间人（MITM）能做到什么程度？',
      options: [
        {
          id: 'opt-url-still-https',
          label: '安全，因为请求的 URL 还是 https:// 开头，线路上的数据照样是加密的',
          feedback:
            '线路上确实是密文，但问题在于**你在跟谁加密**！攻击者拿出假证书就能顺利和你完成握手，把你的请求明文解密看光后再重新加密转给真服务器。',
        },
        {
          id: 'opt-mitm-full-decrypt',
          label:
            '虽然数据包在网线上仍是加密的，但客户端其实把密钥协商给了中间人的假证书——密码、Cookie 和 API Token 会在中间人节点被全量明文窃取甚至篡改',
          feedback:
            '完全正确！跳过证书校验就像给家里装了防盗门，却从不核对来敲门的人身份证，直接把门锁钥匙塞进强盗手里。',
        },
        {
          id: 'opt-only-cert-warning',
          label: '只会导致日志里少打印一行证书信息，只要域名拼写正确就不会被攻击',
          feedback:
            '上一课刚见过，明文 DNS 完全可能被局域网路由器劫持指向假 IP；不验证证书等于把防线亲手拆光。',
        },
      ],
      answer: 'opt-mitm-full-decrypt',
    },
    {
      id: 'explain-tls-handshake',
      kind: 'explain',
      title: '机制拆解：TLS 1.3 如何同时解决“认出真身”与“安全交钥匙”？',
      blocks: [
        {
          type: 'text',
          text: '如果两台从未见过面的机器要在不安全的公共 Wi-Fi 上说悄悄话，明文 HTTP 就像在菜市场拿大喇叭喊话，旁边路由器不仅能偷听走 Cookie 和密码，还能往网页里暗插恶意 `<script>`。**HTTPS = HTTP + TLS**。TLS 聪明地把上一课学到的两种加密各取所长：先用**非对称数字签名 + CA 信任链**确认对面确实是官方正牌服务器，并用 **ECDHE** 在公开信道协商出只有双方知道的**临时对称会话密钥**（具备前向保密），紧接着整场 HTTP 对话立刻切换为极快的 **AES-GCM 对称认证加密**。',
        },
        {
          type: 'flow',
          caption: 'TLS 1.3（1-RTT）握手与证书三连检验核心链路',
          nodes: [
            'ClientHello：发送支持的套件与客户端 ECDHE 临时公钥',
            'ServerHello：回传临时公钥 + CA 证书链 + 服务器私钥握手签名',
            '客户端三连强校验：可信 CA 链？域名 SAN 匹配？未过期未吊销？',
            '任一不符 -> 立刻熔断连接（ERR_TLS_CERT...），零数据外泄',
            '校验全部通过 -> 双方本地导出同一把临时对称会话密钥',
            '进入 AES-GCM 加密隧道收发 HTTP 请求与响应',
          ],
        },
        {
          type: 'compare',
          left: {
            title: '严格 TLS 校验的真实安全保障',
            items: [
              '机密性：Wi-Fi 旁路嗅探只能拿到不可读密文',
              '完整性：AEAD 认证标签让中间人改 1 个字节立刻失效',
              '真实性与前向保密：证书锁死域名身份，历史录包即使日后服务器私钥泄露也解不开',
            ],
          },
          right: {
            title: '自毁长城的高危配置',
            items: [
              'rejectUnauthorized: false / curl -k / requests verify=False',
              '设置全局环境变量 NODE_TLS_REJECT_UNAUTHORIZED=0（殃及整台进程全部请求！）',
              '测试环境自签证书图省事关校验，却顺手合并进生产分支',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '代价权衡与反模式边界：1）**绝不可以用“关闭证书校验”来解决测试或内网自签证书报错**！唯一安全的做法是用 `mkcert` 生成开发测试根证书，并通过 `NODE_EXTRA_CA_CERTS` 或容器信任库显式把这张测试 CA 设为可信，让代码本身全程保持严格校验；2）**HTTPS 只保“传输途中”的安全**——如果黑客自己发起合法 HTTPS 请求打你的 SQL 注入或越权接口，TLS 会尽职尽责地把攻击载荷安全加密送进你的后端。',
        },
      ],
    },
    {
      id: 'sim-tls-mitm',
      kind: 'simulator',
      title: '攻防实操：在网络握手模拟器切换 `rejectUnauthorized` 亲眼对比结局',
      simulator: 'network-handshake',
      presetId: 'net-tls-normal',
      failureMode: 'net-mitm-failure',
      prompt:
        '先在「常态 HTTPS 1.3 校验」看清证书链与加密通道；再点击「攻击：伪造证书 + 禁用校验」，观察为什么 `[APP]` 阶段 Cookie 与 Token 会被中间人明文截获；接着勾选下方「启用严格证书链校验 (`rejectUnauthorized=true`)」，观察 TLS 客户端如何在建立应用连接前果断熔断，并保存对比快照。',
      explorationGoal:
        '对比“假证书 + 关闭校验（明文泄密）”与“假证书 + 严格校验（`ERR_TLS_CERT_ALTNAME_INVALID` 熔断阻止）”在 `[TLS]` 和 `[APP]` 阶段的状态差异。',
    },
    {
      id: 'diff-tls-verify-off',
      kind: 'diff',
      title: '30 秒 PR Diff 排雷：揪出把生产 TLS 验证关掉的“临时修复”',
      prompt:
        '联调第三方测试环境时报错证书不受信任，有人提交了一个“紧急修通脚本”。找出下面 PR Diff 中破坏 TLS 信任边界的致命代码：',
      prTitle: 'fix(payment): resolve staging cert validation error in bank client',
      hunks: [
        {
          id: 'hunk-bank-timeout',
          file: 'src/clients/bank.ts',
          header: '@@ -11,6 +11,7 @@ export function createBankClient(cfg: BankConfig) {',
          lines: [
            { op: 'ctx', text: '  const controller = new AbortController();' },
            {
              op: 'add',
              text: '  const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);',
            },
          ],
          feedback: '这里为外部银行接口加上了请求超时中止控制器，防止慢连接拖垮进程，做法健康。',
        },
        {
          id: 'hunk-disable-reject-unauth',
          file: 'src/clients/bank.ts',
          header: '@@ -19,6 +20,8 @@ export function createBankClient(cfg: BankConfig) {',
          lines: [
            { op: 'ctx', text: '  // 临时解决测试网关自签名证书报错' },
            { op: 'add', text: '  const tlsAgent = new https.Agent({' },
            { op: 'add', text: '    rejectUnauthorized: false,' },
            { op: 'add', text: '  });' },
          ],
          feedback:
            '抓到高危自毁开关！将 `rejectUnauthorized: false` 写死进客户端，等于向任何能截持网络流量的中间人敞开大门，一旦发往生产网关资金凭证全量裸奔！正确修法是通过 `ca` 参数或 `NODE_EXTRA_CA_CERTS` 显式信任特定测试根证书。',
        },
        {
          id: 'hunk-custom-ca-bundle',
          file: 'src/clients/bank.ts',
          header: '@@ -29,5 +32,7 @@ export function createBankClient(cfg: BankConfig) {',
          lines: [
            { op: 'ctx', text: '  // 仅当显式注入受控私有 CA 文件时附加信任根' },
            {
              op: 'add',
              text: '  const extraCa = cfg.caFilePath ? fs.readFileSync(cfg.caFilePath) : undefined;',
            },
            { op: 'add', text: '  return { extraCa };' },
          ],
          feedback:
            '显式传入受控内部 CA 证书包同时保留严格主机名与链校验，才是正确的隔离信任边界写法。',
        },
      ],
      buggyHunk: 'hunk-disable-reject-unauth',
    },
    {
      id: 'audit-tls-trust-boundary',
      kind: 'audit',
      title: '安全判断 Audit：审查平台全站 HTTPS 与证书治理提案',
      prompt: '基于“零生产 MITM 漏洞、兼顾本地联调可操作性”的约束，审校三条架构提议：',
      proposalTitle: '全栈系统 TLS 通信与测试证书治理 V2 方案',
      constraints: [
        '绝对禁止在生产链路绕过主机名或证书链验证',
        '支持工程师在本地 localhost / Docker 安全联调 HTTPS',
        '坚持现代加密套件与前向保密基线',
      ],
      items: [
        {
          id: 'item-keep-mkcert-local',
          title:
            '本地联调规范：使用 `mkcert` 签发本地测试证书并安装本地可信根，保持代码中 TLS 校验全开',
          proposal: '容器联调时通过 `NODE_EXTRA_CA_CERTS` 挂载测试 CA，代码里零特殊开关分支。',
          verdict: 'keep',
          feedback:
            '标准最佳实践，应保留！本地照样走真实 TLS 证书验证路径，既能测通 HTTPS 又能确保“代码里根本不存在禁用校验的开关”。',
        },
        {
          id: 'item-reject-global-env-zero',
          title:
            '容器偷懒配置：在所有服务基础 Dockerfile 里统一写死 `ENV NODE_TLS_REJECT_UNAUTHORIZED=0`',
          proposal: '这样内网调微服务和外网调第三方 API 再也不会报证书错误。',
          verdict: 'reject',
          feedback:
            '必须坚决驳回！这个全局环境变量会把整个 Node 进程发出的**所有**出站 HTTPS 请求（包括调支付网关、OAuth 登录、Webhook）全部关闭证书校验，等于全局禁用 HTTPS 身份防御。',
        },
        {
          id: 'item-simplify-legacy-tls10',
          title: '老旧兼容提案：公网 HTTPS 网关同时放开 SSLv3 / TLS 1.0 与静态 RSA 密钥交换套件',
          proposal: '万一有十年前的旧爬虫连不上，网关也勉强兼容一下。',
          verdict: 'simplify',
          feedback:
            '过度兼容且引入已知降级破解风险（如 POODLE、BEAST 且静态 RSA 不支持前向保密），应精简收敛协议面。',
          recommendedFix:
            '公网入口统一收敛为 TLS 1.2 + TLS 1.3 并优先 ECDHE 前向保密套件，直接拒绝不安全的古董客户端。',
        },
      ],
    },
    {
      id: 'recall-tls-truth',
      kind: 'recall',
      title: '遮蔽回忆：不用看讲解讲透 TLS 握手与证书真相',
      prompt: '关闭上方讲解提示，检验自己能否流利复述下面三个机制：',
      checklist: [
        'TLS 1.3 握手为什么既要非对称签名 + ECDHE，又要切换到对称 AES-GCM？各自干什么？',
        '客户端验证服务端证书合法性时，必须同时核对哪三项核心条件？',
        '本地开发遇到自签证书报错时，为什么绝不能写 `rejectUnauthorized: false`，正确的安全解法是什么？',
      ],
    },
    {
      id: 'transfer-https-scope',
      kind: 'transfer',
      title: '跨情境迁移：全站挂上 HTTPS 绿锁后，后端还需要防 SQL 注入和越权吗？',
      scenario:
        '上线评审会上，有人指着浏览器地址栏里的安全锁头说：“我们已经全站启用了 TLS 1.3 和 HSTS，所有数据包都被安全加密了，后端接口没必要再花时间防 SQL 注入和越权校验了吧？”',
      prompt: '下面哪句反驳最准确地界定了 TLS 的职责范围？',
      options: [
        {
          id: 'opt-tls-transport-only',
          label:
            'TLS 只保护“客户端到服务器网络途中”不被旁路窃听篡改；攻击者自己就是合法 TLS 连接的一端，他发出的 SQL 注入或越权参数会被 HTTPS 原封不动地安全送进后端执行',
          feedback:
            '完全精准！TLS 护送的是“快递箱途中不被拆”，但如果发件人寄来的本来就是一颗定时炸弹（恶意输入），快递越安全炸弹照样在后厨准时引爆。',
        },
        {
          id: 'opt-tls-filters-sql',
          label: '只要开启严格证书校验，TLS 握手协议会自动识别并拦截请求体里的 SQL 关键字',
          feedback:
            'TLS 对应用层 HTTP 载荷内容一无所知，它把 JSON 当纯字节流整体加密搬运，应用层漏洞必须靠参数化与服务端鉴权守住。',
        },
      ],
      answer: 'opt-tls-transport-only',
    },
  ],
  review: {
    prompt: '离开本课前锁定 TLS 与信任边界的两条铁律：',
    checklist: [
      '任何环境绝不通过关闭证书校验（rejectUnauthorized: false / verify=False）绕过报错',
      '记住 HTTPS 防窃听篡改，应用层注入与越权仍需后端业务边界防线',
    ],
    questions: [
      {
        id: 'q-local-self-signed-fix',
        prompt:
          '本地开发联调测试服务器时遭遇 `SELF_SIGNED_CERT_IN_CHAIN` 报错，哪种处理既能调通又不破坏安全习惯？',
        options: [
          {
            id: 'a-trust-specific-ca',
            label:
              '保持代码证书校验全开，仅通过 `NODE_EXTRA_CA_CERTS` 或系统信任库导入该测试环境专用根证书',
            feedback:
              '完全正确！把信任范围精确锁定到这一张测试 CA，且绝不往业务代码里埋禁用校验炸弹。',
          },
          {
            id: 'a-env-zero',
            label: '直接在代码启动入口加上 `process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0"`',
            feedback:
              '这是极易流进生产环境的毁灭性反模式，整个进程的所有 HTTPS 连接都会失去中间人防御。',
          },
        ],
        answer: 'a-trust-specific-ca',
      },
      {
        id: 'q-forward-secrecy',
        prompt:
          'TLS 1.3 握手引入 ECDHE 临时密钥交换实现“前向保密（Forward Secrecy）”，它带来的核心保护是什么？',
        options: [
          {
            id: 'a-past-traffic-safe',
            label:
              '每次连接都派生独立临时会话密钥，即使未来某天服务器长期身份私钥意外泄露，攻击者也无法解密过去录下来的历史加密流量',
            feedback:
              '精准！这解释了为什么现代 TLS 淘汰了静态 RSA 密钥交换，强制采用临时密钥协商。',
          },
          {
            id: 'a-skip-ca',
            label: '开启前向保密后，浏览器就不再需要检查网站证书是不是 CA 签发的了',
            feedback:
              'ECDHE 负责协商临时会话密钥防止历史录包被事后解密；证书与签名校验依然是防中间人冒充的必经关卡。',
          },
        ],
        answer: 'a-past-traffic-safe',
      },
    ],
  },
  evidence: {
    task: '在 `network-handshake` 模拟器对比开关证书校验下的 MITM 攻防结果，并完成 TLS Diff 排雷与证书治理 Audit。',
    checklist: [
      '亲手复现“伪造证书 + rejectUnauthorized=false”导致明文截获的攻击路径',
      '能在 PR Diff 与 Audit 中识别并拦截 `NODE_TLS_REJECT_UNAUTHORIZED=0` 与弱套件',
    ],
  },
  sources: ['rfc-8446-tls', 'owasp-top-10', 'mdn-http'],
  updatedAt: '2026-12-17',
};

export default lesson;
