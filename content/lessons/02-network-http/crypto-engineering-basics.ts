import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'crypto-engineering-basics',
  scenario:
    '新来的同学把 `{ "uid": 42, "role": "user" }` 转成 Base64 字符串放进浏览器 Cookie，以为这串 `eyJ1aWQiOjQyLCJyb2xlIjoidXNlciJ9` 已经“加密保护”了用户身份；与此同时，另一位同学图快直接把用户密码用一次裸 `SHA-256` 写进数据库，还把 Webhook 验签写成了普通字符串 `==`。三天后渗透测试报告一出来，三处全红。',
  objectives: [
    {
      text: '用大白话和底层机理彻底区分编码（Base64/Hex）、哈希与带密钥摘要（SHA-256/HMAC）、对称认证加密（AES-GCM）以及非对称数字签名',
      evidence:
        '在 Python 与 JS 双轨沙箱完成 Base64 透明解包、SHA-256 雪崩摘要与恒定时间 HMAC 验签测试',
    },
    {
      text: '识破常见密码学工程反模式：把 Base64 当加密、用快哈希存用户密码、AES-GCM 复用 Nonce 及自研混淆算法',
      evidence: '在 PR Diff 排雷与安全选型 Audit 中精准驳回伪加密与无盐快哈希提案',
    },
  ],
  activities: [
    {
      id: 'predict-base64-myth',
      kind: 'predict',
      title: '先猜一猜：把 JSON 转成 Base64 放进 Cookie，黑客还能看出内容和伪造吗？',
      prompt:
        '服务端把 `{ "uid": 42, "role": "user" }` 编码成 `eyJ1aWQiOjQyLCJyb2xlIjoidXNlciJ9` 发给前端 Cookie，并把客户端发回的 Cookie 解码后直接读取 `role`。攻击者拿到自己的 Cookie 后能做什么？',
      options: [
        {
          id: 'opt-base64-readable-forgeable',
          label:
            '不需要任何密钥，1 毫秒就能原样解码出 JSON 明文，把 role 改成 admin 再编码发回去就能提权',
          feedback:
            '完全正确！Base64 只是用 64 个可见字符重新拼装二进制字节，就像把中文写成拼音，谁都能无损还原且毫无防伪能力。',
        },
        {
          id: 'opt-base64-oneway',
          label: 'Base64 属于不可逆单向加密，黑客没有服务端的映射表解不出来',
          feedback:
            'Base64 既不是加密也不是单向函数！它采用全球公开的固定 64 字符映射表，任何语言标准库或浏览器控制台一行代码就能解回原样。',
        },
        {
          id: 'opt-base64-tamper-proof',
          label: '虽然能解码看清内容，但如果手工改掉一个字母服务端解码会必然失败',
          feedback:
            '攻击者不是瞎改字符，而是先修改 JSON 成 `{"uid":42,"role":"admin"}` 再重新跑一遍 Base64 编码，生成的依然是百分百合法的 Base64！',
        },
      ],
      answer: 'opt-base64-readable-forgeable',
    },
    {
      id: 'explain-four-crypto-tools',
      kind: 'explain',
      title: '机制拆解：四类密码学工程工具的职责边界',
      blocks: [
        {
          type: 'text',
          text: '刚学全栈最容易把所有“变成乱码”的操作统称为加密。实际上工程里常用的四把工具解决四个完全不同的问题：**1. 编码（Base64 / Hex）**只是换一套字符皮肤方便传输，**零密钥、零安全性**；**2. 哈希与带密钥摘要（SHA-256 / HMAC-SHA256）**是给数据拍指纹——单向不可还原，改 1 个比特整个指纹面目全非（雪崩效应），其中 HMAC 混入了共享密钥，没有密钥的人改了消息也算不出合法指纹；**3. 对称认证加密（AES-256-GCM）**像带防撬封条的保险箱——用同一把密钥加每次不重复的随机 Nonce 锁住数据，只有同密钥能解回原文且自带篡改检验；**4. 非对称签名（Ed25519 / ECDSA / RSA）**像私章与公章——拥有者用**私钥**盖章，全网任何人可用公开的**公钥**验真，但拿公钥绝造不出私钥。',
        },
        {
          type: 'flow',
          caption: '根据业务安全目标选择正确密码学原语',
          nodes: [
            '明确目标：传输兼容 / 防篡改 / 保密还原 / 身份不可抵赖',
            '仅需兼容文本格式 -> Base64 / Hex 编码（无密钥）',
            '验证文件完整或 Webhook 防伪 -> SHA-256 / HMAC-SHA256（单向不可逆）',
            '落库加密后续需解密读取 -> AES-256-GCM（同密钥 + 唯一随机 Nonce）',
            '向外部客户端证明“确是我发的” -> 非对称私钥签名 + 公钥验签',
          ],
        },
        {
          type: 'compare',
          left: {
            title: '经得起审计的工程规范',
            items: [
              'Webhook / 令牌防伪：HMAC-SHA256 + 恒定时间比对（防时序探测）',
              '加密必带认证（AEAD）：AES-256-GCM 或 ChaCha20-Poly1305',
              '用户密码存库：专用加盐慢哈希 Argon2id / bcrypt / scrypt',
            ],
          },
          right: {
            title: '生产级致命误用',
            items: [
              '用 Base64 / URL 编码 / 简单 XOR 替代表单或 Cookie 加密',
              '复用 AES-GCM 的 12 字节 IV / Nonce（直接暴露密钥流！）',
              '直接拿快速 SHA-256 存密码，或用普通 === 比对签名字节',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '代价权衡与反模式边界：1）**绝不要用快速裸 SHA-256 存用户登录密码**！SHA-256 设计目标是算得极快，显卡每秒能试几十亿个密码，一旦拖库极易撞库暴力破解（密码必须用故意算得慢且每条独立随机盐的 Argon2id/bcrypt）；2）**绝对禁止自研加密算法或使用无认证加密（如 AES-ECB）**——无认证密文允许攻击者翻转特定字节篡改金额；3）**用普通 `===` 比对 HMAC 签名在早退时会有微秒级耗时差异（时序侧信道）**，必须用恒定时间对比函数。',
        },
      ],
    },
    {
      id: 'code-encoding-vs-hashing',
      kind: 'code',
      title: '动手编写：拆穿 Base64 透明性 vs SHA-256 / HMAC 恒定时间验签（Python / JS 双轨）',
      prompt:
        '请实现四个函数亲手对比“编码”与“密码学哈希/签名”的本质差异：1）`decode_b64_json(b64_text)` / `decodeB64Json(b64Text)`：无需任何密钥，把 Base64 编码的 UTF-8 JSON 字符串直接解码解析为字典/对象；2）`sha256_hex(text)` / `sha256Hex(text)`：返回 UTF-8 文本的小写 64 位十六进制 SHA-256 摘要（体会不可逆与雪崩效应）；3）`sign_hmac_hex(secret, message)` / `signHmacHex(secret, message)`：使用 `HMAC-SHA256` 生成 64 位小写十六进制签名；4）`verify_hmac_hex(secret, message, signature_hex)` / `verifyHmacHex(secret, message, signatureHex)`：必须校验格式合法并通过**恒定时间比较**验证签名（消息被改、密钥不对或长度/字符异常一律返回 `False` / `false`）。',
      hints: [
        'Python 轨道直接用标准库 `base64.b64decode`、`json.loads`、`hashlib.sha256`、`hmac.new(..., hashlib.sha256).hexdigest()` 与 `hmac.compare_digest` 即可。',
        'JS 轨道已在脚手架中为你准备好纯 ES 字节解码器 `base64ToBytes`（无需 `atob`/`Buffer`）；摘要与 HMAC 请直接 `await crypto.subtle.digest("SHA-256", ...)` 和 `await crypto.subtle.importKey("raw", ..., { name: "HMAC", hash: "SHA-256" }, false, ["sign"])` + `crypto.subtle.sign(...)`。',
        'JS 恒定时间比较思路：先用正则 `/^[0-9a-f]{64}$/` 检查 `signatureHex` 格式和长度，再用 `let diff = 0; for (...) diff |= expected.charCodeAt(i) ^ signatureHex.charCodeAt(i); return diff === 0;` 保证跑完所有 64 字符再出结果，不因首字符不对而提前 return。',
      ],
      python: {
        starter: `import base64
import hashlib
import hmac
import json


def decode_b64_json(b64_text: str) -> dict[str, object]:
    # TODO: 不用任何密钥直接解出 Base64 里的 JSON 对象
    return {}


def sha256_hex(text: str) -> str:
    # TODO: 返回 UTF-8 文本的 64 位小写十六进制 SHA-256 摘要
    return ""


def sign_hmac_hex(secret: str, message: str) -> str:
    # TODO: 计算 HMAC-SHA256 并返回小写十六进制摘要
    return ""


def verify_hmac_hex(secret: str, message: str, signature_hex: str) -> bool:
    # TODO: 使用恒定时间比较 verify HMAC 签名（格式非法或长度不匹配返回 False）
    return False
`,
        tests: `# 1. Base64 无需密钥即可透明解码，绝不能拿来藏秘密或防篡改
raw_token = "eyJ1aWQiOjQyLCJyb2xlIjoidXNlciJ9"
decoded = decode_b64_json(raw_token)
assert decoded == {"uid": 42, "role": "user"}, f"unexpected decode: {decoded}"

# 2. SHA-256 具备确定性与雪崩效应（仅多一个感叹号摘要彻底不同）
h1 = sha256_hex("hello")
h2 = sha256_hex("hello!")
assert len(h1) == 64 and h1 == sha256_hex("hello")
assert h1 == "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824"
assert h1 != h2

# 3. HMAC-SHA256 绑定密钥，任何篡改立即失效
secret = "webhook-prod-secret"
payload = '{"orderId":101,"amount":500}'
sig = sign_hmac_hex(secret, payload)
assert len(sig) == 64
assert verify_hmac_hex(secret, payload, sig) is True
assert verify_hmac_hex(secret, '{"orderId":101,"amount":501}', sig) is False
assert verify_hmac_hex("wrong-secret", payload, sig) is False
tampered_sig = ("0" if sig[0] != "0" else "1") + sig[1:]
assert verify_hmac_hex(secret, payload, tampered_sig) is False
assert verify_hmac_hex(secret, payload, "short") is False
`,
        solution: `import base64
import hashlib
import hmac
import json


def decode_b64_json(b64_text: str) -> dict[str, object]:
    raw_bytes = base64.b64decode(b64_text.encode("ascii"), validate=True)
    data = json.loads(raw_bytes.decode("utf-8"))
    if not isinstance(data, dict):
        raise ValueError("decoded JSON is not an object")
    return data


def sha256_hex(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def sign_hmac_hex(secret: str, message: str) -> str:
    return hmac.new(
        secret.encode("utf-8"),
        message.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def verify_hmac_hex(secret: str, message: str, signature_hex: str) -> bool:
    if not isinstance(signature_hex, str) or len(signature_hex) != 64:
        return False
    expected = sign_hmac_hex(secret, message)
    return hmac.compare_digest(expected, signature_hex)
`,
      },
      js: {
        starter: `const B64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function base64ToBytes(b64) {
  const clean = b64.replace(/=+$/, '');
  if (clean.length % 4 === 1) throw new Error('Invalid base64 length');
  const out = [];
  let buf = 0;
  let bits = 0;
  for (const ch of clean) {
    const val = B64_ALPHABET.indexOf(ch);
    if (val === -1) throw new Error('Invalid base64 char');
    buf = (buf << 6) | val;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buf >> bits) & 0xff);
    }
  }
  return new Uint8Array(out);
}

function decodeB64Json(b64Text) {
  // TODO: 不用任何密钥直接解出 Base64 里的 JSON 对象
  return null;
}

async function sha256Hex(text) {
  // TODO: 使用 crypto.subtle.digest 计算 64 位小写十六进制 SHA-256
  return '';
}

async function signHmacHex(secret, message) {
  // TODO: 使用 crypto.subtle.importKey + sign 计算 HMAC-SHA256 十六进制签名
  return '';
}

async function verifyHmacHex(secret, message, signatureHex) {
  // TODO: 校验 64 位 hex 格式并使用恒定时间 XOR 循环比对签名
  return false;
}
`,
        tests: `const decoded = decodeB64Json('eyJ1aWQiOjQyLCJyb2xlIjoidXNlciJ9');
if (!decoded || decoded.uid !== 42 || decoded.role !== 'user') {
  throw new Error('Base64 JSON decode mismatch');
}

const h1 = await sha256Hex('hello');
const h2 = await sha256Hex('hello!');
if (h1 !== '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824') {
  throw new Error('SHA-256 digest mismatch: ' + h1);
}
if (h1 === h2) {
  throw new Error('Avalanche property violated');
}

const secret = 'webhook-prod-secret';
const payload = '{"orderId":101,"amount":500}';
const sig = await signHmacHex(secret, payload);
if (sig.length !== 64) throw new Error('Expected 64-char HMAC hex');
if ((await verifyHmacHex(secret, payload, sig)) !== true) {
  throw new Error('Valid HMAC signature rejected');
}
if ((await verifyHmacHex(secret, '{"orderId":101,"amount":501}', sig)) !== false) {
  throw new Error('Tampered message accepted');
}
if ((await verifyHmacHex('wrong-secret', payload, sig)) !== false) {
  throw new Error('Wrong secret accepted');
}
const tamperedSig = (sig[0] === '0' ? '1' : '0') + sig.slice(1);
if ((await verifyHmacHex(secret, payload, tamperedSig)) !== false) {
  throw new Error('Tampered signature accepted');
}
if ((await verifyHmacHex(secret, payload, 'short')) !== false) {
  throw new Error('Short signature must return false');
}
`,
        solution: `const B64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function base64ToBytes(b64) {
  const clean = b64.replace(/=+$/, '');
  if (clean.length % 4 === 1) throw new Error('Invalid base64 length');
  const out = [];
  let buf = 0;
  let bits = 0;
  for (const ch of clean) {
    const val = B64_ALPHABET.indexOf(ch);
    if (val === -1) throw new Error('Invalid base64 char');
    buf = (buf << 6) | val;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buf >> bits) & 0xff);
    }
  }
  return new Uint8Array(out);
}

function bytesToHex(buffer) {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function decodeB64Json(b64Text) {
  const text = new TextDecoder().decode(base64ToBytes(b64Text));
  const data = JSON.parse(text);
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Decoded JSON is not an object');
  }
  return data;
}

async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return bytesToHex(digest);
}

async function signHmacHex(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return bytesToHex(sig);
}

async function verifyHmacHex(secret, message, signatureHex) {
  if (typeof signatureHex !== 'string' || !/^[0-9a-f]{64}$/.test(signatureHex)) {
    return false;
  }
  const expected = await signHmacHex(secret, message);
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) {
    diff |= expected.charCodeAt(i) ^ signatureHex.charCodeAt(i);
  }
  return diff === 0;
}
`,
      },
    },
    {
      id: 'diff-crypto-misuse',
      kind: 'diff',
      title: '30 秒 PR Diff 排雷：找出误把编码当加密的安全隐患',
      prompt:
        '审校下面这份“邀请令牌与文件校验工具” PR Diff，找出哪个代码块把没有防伪和保密能力的编码当成了加密函数：',
      prTitle: 'feat(security): add asset checksum, webhook verify, and invite token cipher',
      hunks: [
        {
          id: 'hunk-hmac-safe',
          file: 'src/security/webhook.ts',
          header:
            '@@ -10,6 +10,8 @@ export function verifySignature(expectedHex: string, gotHex: string) {',
          lines: [
            { op: 'ctx', text: '  const a = Buffer.from(expectedHex, "hex");' },
            { op: 'add', text: '  const b = Buffer.from(gotHex, "hex");' },
            { op: 'add', text: '  return a.length === b.length && timingSafeEqual(a, b);' },
          ],
          feedback: '先核对长度相等再使用 `timingSafeEqual`，是标准的防时序攻击验签写法。',
        },
        {
          id: 'hunk-fake-base64-cipher',
          file: 'src/security/invite.ts',
          header:
            '@@ -4,5 +4,6 @@ export function encryptInviteToken(email: string, role: string) {',
          lines: [
            { op: 'ctx', text: '  // 将受邀人角色加密后拼进公开激活链接' },
            { op: 'add', text: '  const payload = JSON.stringify({ email, role });' },
            { op: 'add', text: '  return Buffer.from(payload, "utf8").toString("base64url");' },
          ],
          feedback:
            '抓到致命误用！函数名叫 `encryptInviteToken`，实际只做了 `base64url` 编码——普通用户收到邮件链接后，自己就能解码改把 `role` 换成 `"admin"` 再编码回来！必须改用服务端存随机不透明 Token 或带 HMAC/AEAD 签名保护。',
        },
        {
          id: 'hunk-sha256-asset',
          file: 'src/security/checksum.ts',
          header: '@@ -1,4 +1,6 @@ export function assetFingerprint(bytes: Uint8Array) {',
          lines: [
            { op: 'ctx', text: '  // 为公开静态构建产物生成防损坏指纹' },
            { op: 'add', text: '  return createHash("sha256").update(bytes).digest("hex");' },
          ],
          feedback: '用快速 SHA-256 生成公开静态文件的内容指纹，正好是它最擅长的应用场景。',
        },
      ],
      buggyHunk: 'hunk-fake-base64-cipher',
    },
    {
      id: 'audit-crypto-design',
      kind: 'audit',
      title: '安全判断 Audit：审查业务系统的密码学选型方案',
      prompt:
        '根据“各司其职、不自研加密、选对原语”约束，审校以下三条工程提议（保留 / 精简 / 驳回）：',
      proposalTitle: '全栈账号与敏感数据加密存储改造提案',
      constraints: [
        '即使数据库整表泄露，用户登录密码也必须能抵御 GPU 离线暴力撞库',
        '用户身份证号落库后需在后台客服页解密展示，且绝不能被暗中篡改',
        '禁止手写自创加解密算法或无实际收益的多余前端混淆',
      ],
      items: [
        {
          id: 'item-keep-aes-gcm',
          title: '敏感证件号加密：后端使用 AES-256-GCM，每条加密重新随机生成 12 字节唯一 Nonce',
          proposal: '密文与 Nonce 及认证标签一并入库，密钥托管在运行环境变量并支持版本轮换。',
          verdict: 'keep',
          feedback:
            '标准正解！证件号属于需要可逆还原的敏感数据，AES-256-GCM（AEAD）同时守住机密性与防篡改完整性。',
        },
        {
          id: 'item-reject-raw-sha256-password',
          title: '密码存储图省事：用户注册密码直接计算一次无盐 `sha256(password)` 存进数据库',
          proposal: '反正 SHA-256 不可逆，而且算得特别快，登录校验不占服务器 CPU。',
          verdict: 'reject',
          feedback:
            '必须立即驳回！1）无盐导致相同密码哈希完全一致，彩虹表一眼查出常用密码；2）“算得快”在密码存储场景恰恰是重大缺陷——攻击者显卡每秒能暴力尝试数十亿次 SHA-256，必须换用加盐慢哈希 Argon2id 或 bcrypt！',
        },
        {
          id: 'item-simplify-custom-xor',
          title:
            '接口载荷防护：前端发请求前自己写“每个字符 ASCII + 7 再倒序”混淆 JSON，后端再反向解开',
          proposal: '这样黑客在浏览器抓包时看到的就不是直接可读的 JSON 了。',
          verdict: 'simplify',
          feedback:
            '典型伪安全性（Security by Obscurity），应果断精简移除！前端混淆逻辑任何人看两眼 JS 就能还原，只会增加联调故障和维护成本；传输保密交给 HTTPS TLS，防伪交给后端鉴权。',
          recommendedFix: '删掉前端自研字符混淆代码，传输走标准 HTTPS，敏感校验与防伪在后端完成。',
        },
      ],
    },
    {
      id: 'recall-crypto-pillars',
      kind: 'recall',
      title: '遮蔽回忆：脱口辨析四种密码学工具',
      prompt: '关闭上方讲解提示，检验自己能否准确答出下面三问：',
      checklist: [
        'Base64 编码、SHA-256 哈希、AES-GCM 加密与非对称签名各自有没有密钥？哪些可逆、哪些不可逆？',
        '为什么 SHA-256 非常适合校验安装包或静态文件完整性，却绝不能直接用来保存用户登录密码？',
        '为什么校验 Webhook HMAC 签名时要用恒定时间比对函数而不是直接写 sig === expected？',
      ],
    },
    {
      id: 'transfer-aes-gcm-nonce',
      kind: 'transfer',
      title: '跨情境迁移：AES-256-GCM 偷懒固定写死 Nonce 会发生什么？',
      scenario:
        '一位工程师照着规范选用 AES-256-GCM 加密多租户的第三方密钥存入数据库，但嫌多存一个 12 字节随机 Nonce 字段太麻烦，于是在代码里硬编码了一句 `const NONCE = "000000000000"` 给所有密文共用。',
      prompt: '这处“省掉一个随机数字段”的改动为什么会毁掉整套加密体系？',
      options: [
        {
          id: 'opt-nonce-reuse-breaks-aead',
          label:
            'AES-GCM 底层用密钥 + Nonce 派生密钥流做异或加密：只要用同一把密钥和相同 Nonce 加密两条不同明文，两段密文相异或就能消去密钥流直接泄漏明文差异，甚至导致认证标签被伪造',
          feedback:
            '极其深刻！在 AEAD（AES-GCM / ChaCha20-Poly1305）里，“同密钥下 Nonce 绝不重复”是生死红线，宁可随密文一起存下随机 Nonce 字节，也绝对不能硬编码常量！',
        },
        {
          id: 'opt-just-slower',
          label: '固定 Nonce 只会让加解密速度变慢一点，两段密文依然完全安全无法破解',
          feedback:
            '相反，复用 Nonce 会让 AES-GCM 的机密性与完整性保证瞬间清零，属于最高危密码学灾难之一。',
        },
      ],
      answer: 'opt-nonce-reuse-breaks-aead',
    },
  ],
  review: {
    prompt: '离开本课前最后巩固两条工程密码学底线：',
    checklist: [
      '编码无密钥（人人都可逆），防篡改用 HMAC/签名，保密还原用 AEAD（随机唯一 Nonce），密码用慢哈希',
      '恒定时间比较验签防时序侧信道，绝不自研加解密',
    ],
    questions: [
      {
        id: 'q-hmac-vs-plain-sha',
        prompt:
          '第三方支付回调（Webhook）送来一笔“订单已支付”通知，为什么服务端要用 `HMAC-SHA256(secret, body)` 验签，而不是只算 `SHA-256(body)`？',
        options: [
          {
            id: 'a-secret-binding',
            label:
              '因为普通 SHA-256 没有秘密密钥，攻击者伪造一段假通知也能自己算出对应的 SHA-256；HMAC 混入了双方共享密钥，没有密钥绝算不出合法签名',
            feedback: '完全正确！SHA-256 只能防“意外传输损坏”，HMAC 才能防“恶意伪造与篡改”。',
          },
          {
            id: 'a-sha-reversible',
            label: '因为普通 SHA-256 可以被黑客轻易逆向解回原文，而 HMAC 可以还原正文',
            feedback: 'SHA-256 和 HMAC-SHA256 都是单向不可逆摘要，核心差别在于是否绑定了秘密密钥。',
          },
        ],
        answer: 'a-secret-binding',
      },
      {
        id: 'q-asymmetric-sign-verify',
        prompt:
          '在非对称数字签名体系（如 Ed25519 或证书校验）中，哪把钥匙用来签发，哪把钥匙用来验真？',
        options: [
          {
            id: 'a-priv-signs-pub-verifies',
            label: '私钥由签发者严格保密用于生成签名；公钥公开发布给全网用于验证签名是否真实未改',
            feedback: '精准！这正是下一课 HTTPS 服务器证书证明“我确实是正牌官网”的基石。',
          },
          {
            id: 'a-pub-signs-priv-verifies',
            label: '公钥用于生成签名，私钥发给所有浏览器用户用来验证签名',
            feedback:
              '如果把私钥发给全网用户，人人都能冒充签发者盖章了！记住：私钥签名、公钥验签。',
          },
        ],
        answer: 'a-priv-signs-pub-verifies',
      },
    ],
  },
  evidence: {
    task: '在 Python 与 JS 双轨沙箱跑通 Base64 无密钥解码对比、SHA-256 摘要与恒定时间 HMAC 验签测试，并完成 Diff 排雷与密码学 Audit。',
    checklist: [
      '验证 Base64 可无密钥直接还原 JSON，而 HMAC 任何 1 字符篡改均触发拒绝',
      '能准确驳回无盐 SHA-256 存密码、Base64 充当加密、固定 Nonce 等错误设计',
    ],
  },
  sources: ['python-docs', 'owasp-top-10', 'rfc-8446-tls'],
  updatedAt: '2026-12-17',
};

export default lesson;
