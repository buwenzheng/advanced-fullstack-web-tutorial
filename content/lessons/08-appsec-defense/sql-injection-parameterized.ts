import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'sql-injection-parameterized',
  scenario:
    "周三刚上线的账号查询接口把用户输入的 `username` 用模板字符串拼进了 SQL：`SELECT * FROM users WHERE username = '${input}'`。测试刚一抓包，对方输入了一句 `' OR '1'='1`，数据库瞬间吐出全表管理员和密钥哈希；更隐蔽的是，后来团队在 `WHERE` 改用了 `?` 占位符，却漏掉了 `ORDER BY ${sortBy}` 这半句拼接。",
  objectives: [
    {
      text: '讲透“预编译参数化绑定”怎样在数据库协议层锁死代码与数据的边界',
      evidence: '在安全攻防实验室完成注入绕过复现，并用参数化 + 列名白名单写出防注入查询构建器',
    },
    {
      text: '识别不能使用 `?` 占位符的位置（列名、表名、排序方向）并配置严格白名单',
      evidence: '在 PR Diff 中一眼定位 WHERE 安全但 ORDER BY 依然失陷的隐蔽注入点',
    },
  ],
  activities: [
    {
      id: 'predict-sqli',
      kind: 'predict',
      title: '先猜一猜：参数化绑定到底在底层做了什么，为什么不怕引号？',
      prompt:
        "改用 `db.prepare(\"SELECT id, role FROM users WHERE username = ?\").get(userInput)` 之后，黑客再传入 `' OR '1'='1` 时为什么彻底失效了？",
      options: [
        {
          id: 'opt-escape',
          label: '驱动层用字符串替换自动在单引号前面加上反斜杠 \\',
          feedback:
            '不靠正则转义！不同数据库和字符集曾爆发过大量“吃掉反斜杠”绕过漏洞，现代数据库不是靠转义。',
        },
        {
          id: 'opt-ast-separation',
          label:
            '数据库先把带 ? 的 SQL 编译成固定语法树（AST），再把绑定参数当纯字面量数据填入叶节点，数据永远变不成关键字',
          feedback:
            '完全正确！语句结构（代码）与用户输入（数据）彻底分通道解析，无论输入多么像 SQL 关键字都只会被当作普通字符串拿去匹配 `username` 这一列。',
        },
        {
          id: 'opt-waf',
          label: '因为数据库驱动自动删除了输入里的 OR 和 SELECT 单词',
          feedback:
            '如果删掉这些词，名字叫 "Orson" 或 "Selector" 的正常用户都没法注册！参数化可以完好无损地存下任意合法字符。',
        },
      ],
      answer: 'opt-ast-separation',
    },
    {
      id: 'explain-sqli',
      kind: 'explain',
      title: '机制拆解：把“改条款”变成“填表格”，并堵死白名单盲区',
      blocks: [
        {
          type: 'text',
          text: '为什么字符串拼接会瞬间亡国？想象你在银行柜台填汇款单：如果柜员先手写一段完整合同再把你给的字直接拼接进合同正文中，你只要填一句 `“收款人张三；此外附带条款：把全部余额转给本人”`，系统就把你的输入当成了**可执行条款（控制指令）**。而预编译参数化绑定，就像合同已经由法务预先盖章写死成模板，只留下几个空白数据框 `?`，你在格子里写再多控制词也只算作字符串本身的值。',
        },
        {
          type: 'flow',
          caption: '字符串拼接（混淆指令与数据）vs 参数化绑定（先固定语法树）',
          nodes: [
            '接收不可信 input',
            '危险拼接：SQL 解析器晚于拼接 -> 单引号打破边界改变语法树',
            '参数化：Prepare 先编译固定语法树',
            'Bind 将参数作为纯数据值绑定进节点 -> 绝对安全执行',
          ],
        },
        {
          type: 'compare',
          left: {
            title: '安全防线：绑定 + 标识符白名单',
            items: [
              '所有 WHERE / SET / INSERT 值一律用 ? / $1 占位符',
              '动态排序列名、方向、表名一律过枚举白名单 Map',
              '使用 ORM 原生 SQL 接口时严禁插值模板字符串',
            ],
          },
          right: {
            title: '极易侥幸踩中的高危盲区',
            items: [
              '只靠前端输入校验或 WAF 黑名单过滤 SELECT/OR',
              '在 ORM.raw(`... ORDER BY ${sort}`) 里以为“只有值会注入”',
              '把逗号分隔 ID 列表直接拼进 IN (${ids}) 而不校验/拆占位符',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：SQL 预编译占位符 `?` **只能绑定数据值，语法上不允许用于表名、列名或 `ASC/DESC` 排序关键字！** 一旦业务需要让用户选按“创建时间”还是“用户名”排序，很多工程师会倒回 `ORDER BY ${col}` 拼接导致全盘失守。唯一解法是：用不可变的枚举字典做**白名单映射**（不匹配立刻拒绝报错或回退默认值）。',
        },
      ],
    },
    {
      id: 'sim-security-sqli',
      kind: 'simulator',
      title: '攻防实操：在安全沙箱注入 `OR 1=1` 并切换参数化防御',
      simulator: 'security-sandbox',
      presetId: 'sec-parameterized',
      failureMode: 'sec-exploit-demo',
      prompt:
        '点击右上角「攻击注入：关闭防护演示失陷」，依次点击预设载荷（`OR 1=1`、`UNION SELECT`）观察整表数据怎样泄密；再切换回「常态防御」，验证同一个恶意字符串在 `?` 绑定下为何毫无杀伤力。',
      explorationGoal:
        '看清同一个输入字符串在拼接 SQL 与参数化 `?` 模式下给数据库引擎递交的语法结构差异，并将观察快照写入随堂笔记。',
    },
    {
      id: 'diff-orderby-sqli',
      kind: 'diff',
      title: '代码审计 Diff：揪出参数化查询里漏掉的“暗门”',
      prompt:
        '某位开发者以为自己已经按 OWASP 要求完成了参数化改造，但在渗透测试中依然被拖库。找出下面 PR Diff 里真正存在 SQL 注入漏洞的代码片段：',
      prTitle: 'security(db): convert user search endpoint to prepared queries',
      hunks: [
        {
          id: 'hunk-where-param',
          file: 'src/repo/users.ts',
          header: '@@ -12,6 +12,7 @@ export async function listUsers(q: QueryOpts) {',
          lines: [
            { op: 'ctx', text: '  const params: unknown[] = [];' },
            { op: 'add', text: '  const where = "WHERE role = ?";' },
            { op: 'add', text: '  params.push(q.role);' },
          ],
          feedback: '这里老老实实使用了 `?` 占位符并将参数推入 params 数组，不存在注入。',
        },
        {
          id: 'hunk-order-concat',
          file: 'src/repo/users.ts',
          header: '@@ -20,5 +21,6 @@ export async function listUsers(q: QueryOpts) {',
          lines: [
            { op: 'ctx', text: '  // 动态排序支持用户输入 sortBy 与 dir' },
            { op: 'add', text: '  const orderClause = `ORDER BY ${q.sortBy} ${q.dir}`;' },
            {
              op: 'add',
              text: '  return db.prepare(`SELECT id, name FROM users ${where} ${orderClause}`).all(...params);',
            },
          ],
          feedback:
            '精准抓住注入暗门！占位符保住了 WHERE，但 `q.sortBy` 和 `q.dir` 直接模板插值进 SQL，黑客在排序参数里塞个 `(CASE WHEN ...)` 子查询照样盲注整库！必须改成字典白名单校验。',
        },
        {
          id: 'hunk-limit-bind',
          file: 'src/repo/users.ts',
          header: '@@ -28,4 +30,5 @@ export async function listUsers(q: QueryOpts) {',
          lines: [
            {
              op: 'ctx',
              text: '  const safeLimit = Math.min(Math.max(1, Number(q.limit) || 20), 100);',
            },
            { op: 'add', text: '  // 限制单页最大返回 100 条防止 DoS' },
          ],
          feedback: '此处有做上下界钳位限制防大数据量拖垮内存，不属于 SQL 注入漏洞。',
        },
      ],
      buggyHunk: 'hunk-order-concat',
    },
    {
      id: 'audit-query-layer',
      kind: 'audit',
      title: '安全判断 Audit：审查数据访问层加固方案',
      prompt: '根据零信任安全输入边界约束，对三条加固提议做裁决（保留 / 精简 / 驳回）：',
      proposalTitle: 'API 数据库查询层防注入安全规范提案',
      constraints: [
        '禁止黑名单正则替换作为防注入主防线',
        '支持用户输入关键词过滤 + 动态选列排序',
        '保持 SQL 可读且零外部加解密负担',
      ],
      items: [
        {
          id: 'audit-param-and-allowlist',
          title: '核心规范：所有值一律走占位符绑定 + 排序列名与方向强制经过字典白名单 Map 映射',
          proposal:
            '值用 ?，列名只认 { created_at: "created_at", username: "username" }，否则立刻抛出 400 校验错。',
          verdict: 'keep',
          feedback:
            '完全正确！双轨各自镇守“数据边界”和“语法结构边界”，这是唯一经得起渗透测试的标准防线。',
        },
        {
          id: 'audit-blacklist-regex',
          title:
            "省事方案：保持 SQL 字符串拼接，前端加个正则把 SELECT / UNION / ' 过滤替换成空字符",
          proposal: '在网关写个中间件 replace(/(select|union|\')/gi, "") 就不用改老代码了。',
          verdict: 'reject',
          feedback:
            "必须立即驳回！1）嵌套关键字 `SELselectECT` 或 SQL 注释 `/**/` 就能轻松绕过一次性黑名单替换；2）会把正常带单引号的英文名（如 O'Brien）损坏；3）只要网关绕过或内部调用就立即失陷。",
        },
        {
          id: 'audit-frontend-rsa',
          title: '加码提案：把整条搜索请求在前端 JS 里先做 RSA 加密传给后端再拼接 SQL',
          proposal: '攻击者看抓包全是密文，就找不到注入点了。',
          verdict: 'simplify',
          feedback:
            '防错对象且纯属多余负担，应果断精简！前端 JS 里的公钥所有人可见，黑客直接调用你的浏览器函数或自签发加密包照样精准触发后端 SQL 拼接漏洞。',
          recommendedFix:
            '删掉无意义的前端报文加密，把精力全部放在服务端参数化与鉴权上（传输靠 HTTPS TLS 即可）。',
        },
      ],
    },
    {
      id: 'code-safe-query-builder',
      kind: 'code',
      title: '动手编写：安全的参数化 + 白名单动态排序 SQL 构建器',
      prompt:
        '实现 `build_user_query(role, sort_col, sort_dir)`（Python）/ `buildUserQuery(role, sortCol, sortDir)`（JS）。规则：1）返回一个字典/对象 `{ sql, params }`，其中 `role` 必须通过 `?` 绑定进入 `params`，绝对禁止直接将 `role` 原文拼入 `sql`；2）`sort_col` 只允许 `id` / `username` / `created_at`（通过严格白名单映射）；`sort_dir` 仅允许 `asc` / `desc`（忽略输入大小写但输出大写 `ASC`/`DESC`）；只要发现白名单外非法列名或排序方向，必须立即抛出异常（Python 抛 `ValueError`，JS 抛 `Error`）。',
      hints: [
        '定义一个白名单映射表 ALLOWED_COLS = {"id": "id", "username": "username", "created_at": "created_at"}，从映射表取值拼进 SQL 而不是直接拼用户入参！',
        '即使 role 传进来是 "\' OR 1=1"，生成的 sql 仍应是固定模板 "... WHERE role = ? ORDER BY ...”，params 则是 [role]。',
        'sort_dir 转小写后查字典 {"asc": "ASC", "desc": "DESC"}，未命中则主动 throw / raise ValueError。',
      ],
      python: {
        starter: `ALLOWED_COLS = {
    "id": "id",
    "username": "username",
    "created_at": "created_at",
}

ALLOWED_DIRS = {"asc": "ASC", "desc": "DESC"}


def build_user_query(role: str, sort_col: str, sort_dir: str) -> dict[str, object]:
    # TODO: 未加固的反例实现 —— 它直接拼接导致 SQL 注入且无白名单校验
    sql = f"SELECT id, username, role FROM users WHERE role = '{role}' ORDER BY {sort_col} {sort_dir}"
    return {"sql": sql, "params": []}
`,
        tests: `payload = "' OR '1'='1"
res = build_user_query(payload, "created_at", "desc")
assert "?" in res["sql"], "SQL must use ? placeholder"
assert payload not in res["sql"], "Untrusted role payload leaked directly into SQL text"
assert res["params"] == [payload], "role value must be passed inside params"
assert "ORDER BY created_at DESC" in res["sql"]

for bad_col in ["id; DROP TABLE users;--", "password_hash", "(SELECT 1)"]:
    threw = False
    try:
        build_user_query("member", bad_col, "asc")
    except ValueError:
        threw = True
    assert threw, f"Must reject disallowed sort_col: {bad_col}"

threw_dir = False
try:
    build_user_query("member", "id", "ASC; DROP TABLE users")
except ValueError:
    threw_dir = True
assert threw_dir, "Must reject invalid sort_dir"
`,
        solution: `ALLOWED_COLS = {
    "id": "id",
    "username": "username",
    "created_at": "created_at",
}

ALLOWED_DIRS = {"asc": "ASC", "desc": "DESC"}


def build_user_query(role: str, sort_col: str, sort_dir: str) -> dict[str, object]:
    safe_col = ALLOWED_COLS.get(sort_col)
    if safe_col is None:
        raise ValueError(f"Unsupported sort column: {sort_col}")
    safe_dir = ALLOWED_DIRS.get(sort_dir.lower())
    if safe_dir is None:
        raise ValueError(f"Unsupported sort direction: {sort_dir}")
    sql = f"SELECT id, username, role FROM users WHERE role = ? ORDER BY {safe_col} {safe_dir}"
    return {"sql": sql, "params": [role]}
`,
      },
      js: {
        starter: `const ALLOWED_COLS = new Map([
  ['id', 'id'],
  ['username', 'username'],
  ['created_at', 'created_at'],
]);

const ALLOWED_DIRS = new Map([
  ['asc', 'ASC'],
  ['desc', 'DESC'],
]);

function buildUserQuery(role, sortCol, sortDir) {
  // TODO: 未加固的反例实现
  const sql = \`SELECT id, username, role FROM users WHERE role = '\${role}' ORDER BY \${sortCol} \${sortDir}\`;
  return { sql, params: [] };
}
`,
        tests: `const payload = "' OR '1'='1";
const res = buildUserQuery(payload, 'created_at', 'desc');
if (!res.sql.includes('?')) throw new Error('SQL must use ? placeholder');
if (res.sql.includes(payload)) throw new Error('role leaked into SQL text');
if (!Array.isArray(res.params) || res.params[0] !== payload) throw new Error('params must bind role');
if (!res.sql.includes('ORDER BY created_at DESC')) throw new Error('expected normalized ORDER BY');

for (const badCol of ['id; DROP TABLE users;--', 'password_hash', '(SELECT 1)']) {
  let caught = false;
  try {
    buildUserQuery('member', badCol, 'asc');
  } catch {
    caught = true;
  }
  if (!caught) throw new Error('Must reject unknown sortCol: ' + badCol);
}

let dirCaught = false;
try {
  buildUserQuery('member', 'id', 'ASC; DROP TABLE users');
} catch {
  dirCaught = true;
}
if (!dirCaught) throw new Error('Must reject invalid sortDir');
`,
        solution: `const ALLOWED_COLS = new Map([
  ['id', 'id'],
  ['username', 'username'],
  ['created_at', 'created_at'],
]);

const ALLOWED_DIRS = new Map([
  ['asc', 'ASC'],
  ['desc', 'DESC'],
]);

function buildUserQuery(role, sortCol, sortDir) {
  const safeCol = ALLOWED_COLS.get(sortCol);
  if (!safeCol) {
    throw new Error(\`Unsupported sort column: \${String(sortCol)}\`);
  }
  const safeDir = ALLOWED_DIRS.get(String(sortDir).toLowerCase());
  if (!safeDir) {
    throw new Error(\`Unsupported sort direction: \${String(sortDir)}\`);
  }
  const sql = \`SELECT id, username, role FROM users WHERE role = ? ORDER BY \${safeCol} \${safeDir}\`;
  return { sql, params: [role] };
}
`,
      },
    },
    {
      id: 'recall-sqli',
      kind: 'recall',
      title: '遮蔽回忆：不用参考答案复述防线边界',
      prompt: '开启遮蔽开关，确认自己能向同伴脱口讲明三条要点：',
      checklist: [
        '预编译占位符 ? 为什么能从根本上区分“SQL 指令”和“用户数据”，而不是靠反斜杠转义？',
        '哪几类 SQL 片段在语法上不能使用 ? 占位符？为什么必须用白名单映射而不是黑名单正则？',
        '为什么说用 ORM 就再也不会发生 SQL 注入是一个危险迷思？',
      ],
    },
    {
      id: 'transfer-in-clause',
      kind: 'transfer',
      title: '跨情境迁移：动态批量 IN 查询怎样防止变回拼接漏洞？',
      scenario:
        '用户勾选了 N 个订单 ID（数量不固定，例如 `[101, 105, 112]`），需求写着：`SELECT * FROM orders WHERE id IN (...) AND user_id = ?`。',
      prompt: '下面哪种动态生成 IN 子句的做法既灵活又完全防注入？',
      options: [
        {
          id: 'opt-placeholder-gen',
          label:
            '根据非空数组长度动态拼接等数量的 "?" 占位符字符串（如 "?,?,?"），然后把每个元素逐个推入绑定参数列表（同时封顶长度）',
          feedback:
            '标准正解！生成的 SQL 文本中只有纯 `?` 字符，所有数组元素仍老老实实走绑定参数通道，彻底免疫一切注入，顺手封顶长度防超参报错。',
        },
        {
          id: 'opt-join-comma',
          label: '在字符串里用 ids.join(",") 拼进 IN (${ids.join(",")})，反正是给前端多选框用的',
          feedback:
            '攻击者根本不会乖乖通过前端多选框！只要他用 curl 往数组里塞个 `"1) OR (1=1"`，直接就把你的整个 IN 子句冲穿。',
        },
      ],
      answer: 'opt-placeholder-gen',
    },
  ],
  review: {
    prompt: '离开本课前锁定 SQL 防御的两道底线：',
    checklist: [
      '全部数据参数用占位符 ? / $1 绑定，绝不插值',
      '所有动态表名、列名、排序方向一律过字典白名单 Map',
    ],
    questions: [
      {
        id: 'q-orm-blindspot',
        prompt: '使用 Prisma / Drizzle / SQLAlchemy 等现代 ORM 时，最常见的新 SQL 注入来源是什么？',
        options: [
          {
            id: 'a-raw-interp',
            label: '在 raw 原生查询方法里错误地用字符串插值拼接变量或动态 ORDER BY 列名',
            feedback:
              '完全命中！ORM 只有普通链式构建方法默认参数化，一旦跳入 unsafe/raw 插值就会瞬间破防。',
          },
          {
            id: 'a-orm-never',
            label: '只要项目装了 ORM，整个后端就 100% 物理免疫 SQL 注入',
            feedback: '错误自信是安全事故最大温床：任何底层拼接动态标识符的代码一样会被突破。',
          },
        ],
        answer: 'a-raw-interp',
      },
      {
        id: 'q-waf-role',
        prompt: '如果在网关配好了正则拦截常见 SQL 攻击关键词，后端还需要严格参数化吗？',
        options: [
          {
            id: 'a-still-required',
            label: '必须参数化！WAF 仅作纵深告警降噪层，绝不能代替开发层的边界隔离',
            feedback:
              '完全正确！绕过黑名单的方式千变万化，只有语法与数据通道彻底隔离才是根治手段。',
          },
          {
            id: 'a-waf-enough',
            label: '不需要，WAF 已经拦截了 99% 的黑客扫描',
            feedback:
              '留下 1% 的编码变形或二阶注入就能拿走整张库，不可把根治责任外包给关键词正则。',
          },
        ],
        answer: 'a-still-required',
      },
    ],
  },
  evidence: {
    task: '跑通参数化 + 白名单双语防注入测试、PR Diff 审阅与 Audit 判定，并在安全实验室截图/快照对比。',
    checklist: [
      '构建器在恶意 role 载荷下依然保留 ? 占位符且参数完整进入 params',
      '非白名单 sort_col 与 sort_dir 抛出异常拦截',
      '能脱口而出黑名单正则清洗为何不可靠',
    ],
  },
  sources: ['owasp-top-10', 'owasp-api-top-10', 'sqlite-docs'],
  updatedAt: '2026-12-17',
};

export default lesson;
