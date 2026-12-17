import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'char-encoding-base64',
  scenario:
    '你通过 `fetch()` 导出一份含中文用户名和 Emoji 的报表，打开竟变成 `"å¼ ä¸‰"` 这种外星天书；接着你想把用户上传的小图标转成文本放进 JSON 发给后端，随手调用浏览器内置的 `btoa("张三")` 直接抛出 `InvalidCharacterError` 崩溃——而且你在控制台发现 `"🚀".length` 居然等于 `2` 而不是 `1`！',
  objectives: [
    {
      text: '分清 Unicode 码点、UTF-8 变长字节编码与 JS UTF-16 码元长度的区别，看透乱码（Mojibake）成因',
      evidence:
        '在 Python 3 与 JS 中实现精准 UTF-8 字节统计，并在 PR Diff 中抓出直接对中文调用 btoa() 的编码缺陷',
    },
    {
      text: '掌握 Base64 / Base64URL 的 6-bit 打包原理、约 33% 体积膨胀及“仅作传输编码、绝非加密”的安全边界',
      evidence: '用双语手写 UTF-8 到无填充 Base64URL 的双向编解码器并通过全部边界用例测试',
    },
  ],
  activities: [
    {
      id: 'predict-encoding-base64',
      kind: 'predict',
      title: '先猜一猜：把“你好”转成 Base64 后就安全加密了吗？',
      prompt:
        '一位前端同事把用户的中文隐私备注 `"你好"` 转成 `"5L2g5aW9"` 后写进前端请求和 URL 参数里，在评审时说：“这样黑客抓包就看不懂中文了”。下面哪句判断完全符合计算机事实？',
      options: [
        {
          id: 'opt-base64-not-encryption',
          label:
            'Base64 只是公开可逆的 64 字符映射编码，没有任何密钥保护，且会让传输体积膨胀约 33%',
          feedback:
            '完全正确！任何人拿到 `"5L2g5aW9"` 用 1 行解码就能零门槛还原 `"你好"`，它只是为了让二进制安全穿过纯文本通道。',
        },
        {
          id: 'opt-base64-light-crypto',
          label: 'Base64 属于轻量对称加密，只有知道字符表顺序才能解出来',
          feedback:
            '错！Base64 字符表是全球公开统一标准，没有任何秘密可言，把编码当加密是全栈安全里的经典大忌。',
        },
        {
          id: 'opt-base64-compress',
          label: 'Base64 把字符串变成短字母组合，能帮 JSON 接口顺便压缩体积',
          feedback:
            '恰恰相反！它把每 3 个字节（24 bit）拆成 4 个 6-bit 字符，数据体积会固定膨胀约 1/3。',
        },
      ],
      answer: 'opt-base64-not-encryption',
    },
    {
      id: 'explain-encoding-layers',
      kind: 'explain',
      title: '机制拆解：身份证号（Unicode）、打包快递（UTF-8）与文本外壳（Base64）',
      blocks: [
        {
          type: 'text',
          text: '几乎所有乱码与字符串长度迷惑，都源于把**“字符编号”**和**“字节打包方式”**混成了一件事。把全球文字想象成一套登记簿：**Unicode 码点（Code Point）**是每个符号唯一的身份证号（例如 `A` 是 `U+0041`，`中` 是 `U+4E2D`，`🚀` 是 `U+1F680`）；而 **ASCII / UTF-8 / UTF-16** 才是真正在内存和网络线上跑的**字节打包规则**：',
        },
        {
          type: 'list',
          ordered: false,
          items: [
            '**ASCII（1 字节）**：最早只给英文与标点留了 `0~127` 共 128 个位置，根本装不下中文。',
            '**UTF-8（1~4 字节变长编码，Web 事实标准）**：英文仍占 1 字节（完全兼容 ASCII），常见汉字占 3 字节，Emoji 占 4 字节。之所以叫变长，是为了英文不浪费空间、万国字符又能全部存下。',
            '**JS 内存里的 UTF-16 陷阱**：JavaScript 字符串底层按 16 位（2 字节）码元计量，普通汉字算 1 个 `.length`，但像 `🚀`（`U+1F680`）超过 `U+FFFF` 得拆成一对代理项（Surrogate Pair），于是 `"🚀".length === 2`，而实际转 UTF-8 占 4 字节！',
            '**乱码（Mojibake）真相**：发送方按 **UTF-8** 发出 3 字节（如 `"张"` = `E5 BC A0`），接收方却错按 **Latin-1** 或 **GBK** 规则拆字节，立刻拼出 `"å¼ "` 之类莫名字符。',
          ],
        },
        {
          type: 'flow',
          caption: '文本 -> UTF-8 字节 -> Base64URL 的完整双向变换链路',
          nodes: [
            'Unicode 字符 ("你好🚀")',
            'UTF-8 编码 -> 变长字节流 (3 + 3 + 4 = 10 字节)',
            '每 3 字节 (24 bit) 切 4 组 6 bit 查表映射为 A-Z a-z 0-9 - _',
            '接收端先按 Base64URL 解回原始字节，再按 UTF-8 还原字符',
          ],
        },
        {
          type: 'code',
          lang: 'js',
          caption: '一眼看清 JS 里码元长度、码点个数与 UTF-8 真实字节数的差异',
          code: `const text = '你好🚀';
console.log(text.length);                         // 4  (UTF-16 码元：2 个汉字 + 2 个代理码元)
console.log(Array.from(text).length);             // 3  (真实 Unicode 字符码点数)
console.log(new TextEncoder().encode(text).length); // 10 (UTF-8 网络传输/数据库存储字节数: 3+3+4)`,
        },
        {
          type: 'compare',
          left: {
            title: 'UTF-8 + Base64URL 正规用途',
            items: [
              '全链路统一声明 UTF-8（HTTP 头 `charset=utf-8`、DB 编码 `utf8mb4`）',
              'Base64URL 把 `+ /` 换成 `- _` 并去掉末尾 `=`，安全放进 URL / JWT 令牌分段',
              '把极小二进制图元或哈希摘要嵌进 JSON 等纯文本结构',
            ],
          },
          right: {
            title: '工程常见踩坑与反模式',
            items: [
              '以为 Base64 能保密（拿到密文 `atob` / 解码 1 毫秒裸奔还原）',
              '把几十 MB 图片/PDF 转 Base64 塞进 JSON（体积 +33%，序列化卡爆内存）',
              '按 JS `.length` 或粗暴按前 N 个字节切片导致汉字被从中间劈成 `` 残缺字符',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：1）**Base64 零保密性**：哪怕长得很像乱码，它连最弱的加密都不算，绝不能拿来隐藏密钥或敏感用户 ID；2）**不要拿 Base64 传输大文件**：大图片或附件直接用 `multipart/form-data` 二进制上传或对象存储预签名直传，避免白白多付 33% 带宽与 JSON 解析内存压力；3）**浏览器老古董 `btoa()` 只吃 Latin-1（0~255 单字节）**：直接传中文进 `btoa("张三")` 会直接抛异常炸页面，必须先经过 `TextEncoder` 转为 UTF-8 字节！',
        },
      ],
    },
    {
      id: 'diff-encoding-bug',
      kind: 'diff',
      title: 'PR Diff 排雷：为什么中文用户一登录就报错？',
      prompt:
        '后端和前端约定把用户显示名摘要放到一个 URL 安全的 Base64 头部字段里。上线后英文名全员正常，一遇到中文昵称 `"张三"` 就直接在浏览器抛异常崩溃。找出存在编码漏洞的 Diff 片段：',
      prTitle: 'feat(profile): attach encoded display name badge in header',
      hunks: [
        {
          id: 'hunk-csv-header',
          file: 'src/export/csv.ts',
          header: '@@ -10,4 +10,6 @@ export function buildCsvResponse(rows: string[][]) {',
          lines: [
            { op: 'ctx', text: '  const body = rows.map((r) => r.join(",")).join("\\n");' },
            {
              op: 'add',
              text: '  return new Response(body, { headers: { "Content-Type": "text/csv; charset=utf-8" } });',
            },
          ],
          feedback: '这里显式指定了 `charset=utf-8`，正是防止 Excel 或浏览器误判编码的正确做法。',
        },
        {
          id: 'hunk-btoa-utf8',
          file: 'src/utils/token-header.ts',
          header: '@@ -3,5 +3,6 @@ export function encodeDisplayBadge(displayName: string) {',
          lines: [
            { op: 'ctx', text: '  // 将用户昵称编码后放入 X-Display-Badge 请求头' },
            {
              op: 'add',
              text: '  return btoa(displayName).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/, "");',
            },
          ],
          feedback:
            '精准抓住真凶！浏览器内置 `btoa()` 仅接受码点 <= 255（Latin-1）的字符串，直接传中文 `"张三"`（码点 > 255）会立刻抛出 `InvalidCharacterError` 崩溃！必须先用 `new TextEncoder().encode(displayName)` 转为 UTF-8 字节再做 Base64URL 编码。',
        },
        {
          id: 'hunk-codepoint-slice',
          file: 'src/utils/truncate.ts',
          header: '@@ -14,4 +14,6 @@ export function safePreview(text: string, limit: number) {',
          lines: [
            { op: 'ctx', text: '  const chars = Array.from(text);' },
            { op: 'add', text: '  return chars.slice(0, limit).join("");' },
          ],
          feedback:
            '`Array.from(text)` 会按完整 Unicode 码点拆开，不会把 4 字节 Emoji 代理对从中间撕断，代码没有问题。',
        },
      ],
      buggyHunk: 'hunk-btoa-utf8',
    },
    {
      id: 'code-utf8-base64',
      kind: 'code',
      title: '动手编写：UTF-8 字节计数与无填充 Base64URL 双向编解码器（Python / JS 双轨）',
      prompt:
        '在 Python 3 与纯 ES JavaScript（不依赖 `btoa`/`atob`）中实现三个核心函数：1）`utf8_byte_length(text)` / `utf8ByteLength(text)` 返回字符串在 UTF-8 下的精确字节数；2）`encode_base64url(text)` / `encodeBase64Url(text)` 将字符串转 UTF-8 字节并编码为 URL 安全且**去掉末尾 `=` 填充**的 Base64URL 字符串（字母表最后两位为 `-` 和 `_`）；3）`decode_base64url(token)` / `decodeBase64Url(token)` 将 Base64URL 还原为原始 Unicode 字符串（遇到非法字符或残缺编码应抛出异常）。',
      hints: [
        'JavaScript 中用 `new TextEncoder().encode(text)` 得到 UTF-8 字节数组（`Uint8Array`），不要用 `text.length`！',
        'Base64 编码原理：每次取 3 个字节拼成 24 bit（不足 3 字节补 0），按高到低每 6 bit 查表 `ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_`；若本组只有 1 字节只输出前 2 个字符，有 2 字节输出前 3 个字符，全 3 字节输出 4 个字符（天然无 `=`）。',
        'Python 可直接用标准库 `base64.urlsafe_b64encode(text.encode("utf-8")).decode("ascii").rstrip("=")`；解码时补回 `(-len(token)) % 4` 个 `"="` 再用 `urlsafe_b64decode` 并按 `"utf-8"` 解码。',
      ],
      python: {
        starter: `import base64


def utf8_byte_length(text: str) -> int:
    # TODO: 返回 text 在 UTF-8 编码下的精确字节数
    return len(text)


def encode_base64url(text: str) -> str:
    # TODO: UTF-8 编码后转为去掉 '=' 填充的 Base64URL 字符串
    return ""


def decode_base64url(token: str) -> str:
    # TODO: 将 Base64URL 还原为原始 UTF-8 字符串
    return ""
`,
        tests: `assert utf8_byte_length("hello") == 5
assert utf8_byte_length("你好🚀") == 10, "3 + 3 + 4 bytes in UTF-8"
assert utf8_byte_length("") == 0

assert encode_base64url("hello") == "aGVsbG8"
assert encode_base64url("你好🚀") == "5L2g5aW98J-agA"
assert encode_base64url("subjects?_d=1") == "c3ViamVjdHM_X2Q9MQ"
assert encode_base64url("") == ""

for sample in ["", "hello", "你好🚀", "subjects?_d=1", "Line1\\nLine2 — αβγ"]:
    encoded = encode_base64url(sample)
    assert "+" not in encoded and "/" not in encoded and "=" not in encoded
    assert decode_base64url(encoded) == sample
`,
        solution: `import base64


def utf8_byte_length(text: str) -> int:
    return len(text.encode("utf-8"))


def encode_base64url(text: str) -> str:
    raw = text.encode("utf-8")
    return base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")


def decode_base64url(token: str) -> str:
    if not token:
        return ""
    if any(
        ch not in "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
        for ch in token
    ):
        raise ValueError("Invalid base64url character")
    padding = "=" * ((-len(token)) % 4)
    raw = base64.urlsafe_b64decode(token + padding)
    return raw.decode("utf-8")
`,
      },
      js: {
        starter: `function utf8ByteLength(text) {
  // TODO: 返回 text 在 UTF-8 编码下的精确字节数（注意 emoji 和中文）
  return text.length;
}

function encodeBase64Url(text) {
  // TODO: UTF-8 编码后转为无 '=' 填充的 Base64URL 字符串
  return '';
}

function decodeBase64Url(token) {
  // TODO: 将 Base64URL 解码还原为原始 UTF-8 字符串
  return '';
}
`,
        tests: `if (utf8ByteLength('hello') !== 5) throw new Error('ASCII length mismatch');
if (utf8ByteLength('你好🚀') !== 10) throw new Error('UTF-8 byte length of 你好🚀 must be 10');
if (utf8ByteLength('') !== 0) throw new Error('empty string must be 0 bytes');

if (encodeBase64Url('hello') !== 'aGVsbG8') throw new Error('hello encode mismatch');
if (encodeBase64Url('你好🚀') !== '5L2g5aW98J-agA') throw new Error('emoji encode mismatch');
if (encodeBase64Url('subjects?_d=1') !== 'c3ViamVjdHM_X2Q9MQ') {
  throw new Error('url-safe char encode mismatch');
}
if (encodeBase64Url('') !== '') throw new Error('empty encode mismatch');

for (const sample of ['', 'hello', '你好🚀', 'subjects?_d=1', 'Line1\\nLine2 — αβγ']) {
  const encoded = encodeBase64Url(sample);
  if (encoded.includes('+') || encoded.includes('/') || encoded.includes('=')) {
    throw new Error('Base64URL must not contain +, / or =');
  }
  if (decodeBase64Url(encoded) !== sample) {
    throw new Error('Roundtrip failed for: ' + sample);
  }
}
`,
        solution: `const B64URL_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function utf8ByteLength(text) {
  return new TextEncoder().encode(text).length;
}

function encodeBase64Url(text) {
  const bytes = new TextEncoder().encode(text);
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const hasB1 = i + 1 < bytes.length;
    const hasB2 = i + 2 < bytes.length;
    const b1 = hasB1 ? bytes[i + 1] : 0;
    const b2 = hasB2 ? bytes[i + 2] : 0;
    const triple = (b0 << 16) | (b1 << 8) | b2;
    out += B64URL_ALPHABET[(triple >> 18) & 63];
    out += B64URL_ALPHABET[(triple >> 12) & 63];
    if (hasB1) out += B64URL_ALPHABET[(triple >> 6) & 63];
    if (hasB2) out += B64URL_ALPHABET[triple & 63];
  }
  return out;
}

function decodeBase64Url(token) {
  if (token === '') return '';
  if (token.length % 4 === 1) {
    throw new Error('Invalid Base64URL length');
  }
  const lookup = new Map();
  for (let i = 0; i < B64URL_ALPHABET.length; i += 1) {
    lookup.set(B64URL_ALPHABET[i], i);
  }
  const outBytes = [];
  for (let i = 0; i < token.length; i += 4) {
    const c0 = lookup.get(token[i]);
    const c1 = lookup.get(token[i + 1]);
    if (c0 === undefined || c1 === undefined) {
      throw new Error('Invalid Base64URL character');
    }
    const hasC2 = i + 2 < token.length;
    const hasC3 = i + 3 < token.length;
    const c2 = hasC2 ? lookup.get(token[i + 2]) : 0;
    const c3 = hasC3 ? lookup.get(token[i + 3]) : 0;
    if (c2 === undefined || c3 === undefined) {
      throw new Error('Invalid Base64URL character');
    }
    const triple = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
    outBytes.push((triple >> 16) & 255);
    if (hasC2) outBytes.push((triple >> 8) & 255);
    if (hasC3) outBytes.push(triple & 255);
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(outBytes));
}
`,
      },
    },
    {
      id: 'recall-encoding',
      kind: 'recall',
      title: '遮蔽回忆：不用参考材料讲清字符、字节与 Base64 关系',
      prompt: '关闭讲解展示，核验以下三个直觉问题是否已经融会贯通：',
      checklist: [
        'Unicode 码点、UTF-8 和 JS 字符串 `.length` 分别按什么单位计数？为什么 `"🚀".length` 是 2 而 UTF-8 是 4？',
        '乱码（Mojibake）是如何产生的？拿到乱码数据时应排查哪两端的编码声明？',
        'Base64 为什么把体积放大约 33%？Base64URL 改了哪几个字符，为什么依然绝对不是加密？',
      ],
    },
    {
      id: 'transfer-safe-truncate',
      kind: 'transfer',
      title: '跨情境迁移：数据库列限制 30 UTF-8 字节，如何安全截断用户昵称？',
      scenario:
        '你的后端数据库有一个字段规定最多存储 **30 个 UTF-8 字节**。前端传来的用户昵称可能包含英文、汉字和 Emoji。同事写了两种截断方法：`A` 是用 JS `name.slice(0, 30)`；`B` 是先转成 `Uint8Array` 后直接硬切前 30 个字节 `bytes.slice(0, 30)` 再解码存库。',
      prompt: '为什么 `A` 和 `B` 都会翻车？正确的安全截断策略是什么？',
      options: [
        {
          id: 'opt-codepoint-budget',
          label:
            'A 按字符数切会让 30 个汉字占到 90 字节写库溢出，B 按字节硬切会把多字节汉字从中间腰斩成乱码 ；必须按完整码点逐个累加 UTF-8 字节数，超过 30 前整字停下',
          feedback:
            '无懈可击！逐个完整字符（code point）检查加上它的 UTF-8 字节后是否超过上限 30，既保证绝对不超字节限制，又保证绝对不切碎任何一个汉字或 Emoji。',
        },
        {
          id: 'opt-base64-cut',
          label: '先把昵称编码成 Base64 再用 slice(0, 30) 截取前 30 位存数据库',
          feedback: '截断不完整的 Base64 末尾照样会在解码时还原出残缺的 UTF-8 字节变成乱码！',
        },
        {
          id: 'opt-only-a-right',
          label: 'A 是对的，因为所有数据库字段限制的 30 指的都是 JS 字符串 length',
          feedback:
            '在 UTF-8 字节计数约束（如某些协议头、固定长度消息体或旧版字节配额）下，30 字节只能放下 10 个汉字而不是 30 个。',
        },
      ],
      answer: 'opt-codepoint-budget',
    },
  ],
  review: {
    prompt: '离开本课前锁定两条编码与表示原则：',
    checklist: [
      '分清字符个数（码点）、JS UTF-16 码元（.length）与 UTF-8 存储字节数',
      '记住 Base64 是明文可见的二进制文本外壳（体积 +33%），毫无保密作用',
    ],
    questions: [
      {
        id: 'q-base64-expansion',
        prompt: '在前端用 JSON 内嵌一张 3MB 的 PNG 原图 Base64 字符串，请求体大约会变成多大？',
        options: [
          {
            id: 'a-4mb',
            label: '约 4MB（每 3 字节转为 4 个 Base64 字符，体积膨胀约 33%）',
            feedback:
              '正确！大文件再叠加上升的 JSON 解析内存占用，正是我们避免在 JSON 里直接传大 Base64 的原因。',
          },
          {
            id: 'a-1mb',
            label: '约 1.5MB，因为 Base64 是文本压缩编码',
            feedback:
              'Base64 从不做压缩，而是把 8-bit 二进制展开为 6-bit 可打印字符，体积必然变大 1/3。',
          },
        ],
        answer: 'a-4mb',
      },
      {
        id: 'q-mojibake-cause',
        prompt: '一段正常的中文文本在网页里显示成 `"ä¸­æ–‡"`，最有可能发生了什么？',
        options: [
          {
            id: 'a-wrong-decode',
            label: '后端按 UTF-8 输出字节流，而解析方按单字节 ISO-8859-1 / Latin-1 解码读取',
            feedback:
              '精准！UTF-8 下 2 个汉字共 6 个字节，被 Latin-1 当成 6 个欧洲重音字符硬解了出来；统一两端为 UTF-8 即可恢复。',
          },
          {
            id: 'a-lost-font',
            label: '这是数据在网络传输时被黑客强行加密了，已不可逆损坏',
            feedback:
              '这属于经典 Mojibake 错码解析，原始字节通常完好无损，用正确编码重读就能恢复。',
          },
        ],
        answer: 'a-wrong-decode',
      },
    ],
  },
  evidence: {
    task: '跑通 Python 3 与 JS 双语 UTF-8 字节计数 + Base64URL 编解码全部断言，并抓出 Diff 中直接使用 btoa() 的缺陷。',
    checklist: [
      'Python 与 JS `encode_base64url` / `decode_base64url` 对汉字及 Emoji 用例全通过',
      '能讲清 `"🚀".length === 2` 与 UTF-8 占 4 字节各自的原因',
      '能一眼驳回“用 Base64 给参数加密”的错误说法',
    ],
  },
  sources: ['mit-missing-semester', 'python-docs'],
  updatedAt: '2026-12-17',
};

export default lesson;
