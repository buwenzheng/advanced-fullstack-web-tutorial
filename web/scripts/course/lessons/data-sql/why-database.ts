import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'why-database',
  scenario:
    '学了前端的同学写第一个后端时，常常想偷懒：“我把数组 `JSON.stringify` 存进一个 `data.json` 文件不就持久化了吗，干嘛要学数据库？”结果刚有两个人同时点提交，整个 `data.json` 直接清空损坏了！',
  objectives: [
    {
      text: '看懂为什么 JSON 文件或内存数组扛不住并发写入、局部修改和大数据量查询',
      evidence: '通过文件覆盖事故诊断与原子持久化练习',
    },
    {
      text: '记住关系型数据库帮你解决的三大刚需：行级并发控制、约束防脏数据、索引秒查',
      evidence: '完成迁移题对比场景选型',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '两个用户在同一毫秒往 `users.json` 注册账号：程序先 `readFile` 读出 `[A]`，各自 `.push` 后再 `writeFile` 写回去。最后文件里会有几个人？',
      options: [
        {
          id: 'lost-one',
          label:
            '大概率只有 2 个人里的 1 个（后写的人直接把前一个人的数组覆盖没了），甚至文件写半截变乱码',
          feedback:
            '太准确了！文件没有“行锁”，两个人读到同一个旧数组，各自写回就会丢掉另一个人的数据。',
        },
        {
          id: 'both-saved',
          label: '操作系统会自动帮你在 JSON 数组末尾合并两条记录',
          feedback: '操作系统只管覆盖文件字节，它根本看不懂你在存 JSON 数组。',
        },
      ],
      answer: 'lost-one',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '为什么后端一定要用数据库，而不是 JSON 文件？',
      blocks: [
        {
          type: 'text',
          text: '前端的 `localStorage` 只服务你一个人；后端是一百万人同时来改同一份公共账本。用 `JSON.parse` / `writeFile` 存数据会遇到三个绝症：',
        },
        {
          type: 'compare',
          left: {
            title: '直接读写 JSON 文件的三大坑',
            items: [
              '多人同时改会把别人的改动覆写掉',
              '改 1 个用户的名字也要重写整份几百 MB 的大文件',
              '断电/进程崩溃写到一半，JSON 括号缺个角整库报废',
            ],
          },
          right: {
            title: '数据库（PostgreSQL / SQLite 等）替你扛的事',
            items: [
              '事务与锁：保证多人同时改同一份账本不会互相覆写',
              '按行读写 + 索引目录：百万行里秒级精准改某一行',
              '硬约束：金额非空、邮箱唯一，违反直接拒绝入库',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'tip',
          text: '把数据库想成一台**自带排队挂号 + 保险箱 + 目录检索**的超级 Excel 表格服务，你只要发 SQL 命令给它，安全落地全由它兜底。',
        },
      ],
    },
    {
      id: 'incident',
      kind: 'incident',
      title: '线上排障：为什么重启一次服务器所有订单都消失了？',
      prompt:
        '小王为了省事把新订单全存进了 Node 进程里的全局数组 `const orders = []`（没接数据库），某天云服务器自动重启了一下，用户投诉刚付过款的订单全没了！',
      service: 'toy-store',
      metrics: [
        { label: '重启前内存中订单数', value: '342 条', tone: 'warn' },
        { label: '重启后订单数', value: '0 条', tone: 'error' },
      ],
      logs: [
        { time: '03:00:00', level: 'INFO', message: 'received SIGTERM for host maintenance' },
        {
          time: '03:00:01',
          level: 'WARN',
          message: 'process exited; in-memory orders array discarded',
        },
        {
          time: '03:00:05',
          level: 'ERROR',
          message: 'GET /api/orders -> [] (customer paid orders missing)',
        },
      ],
      options: [
        {
          id: 'ram-volatile',
          label: '内存变量（RAM）在进程退出或重启后会瞬间清空，持久化业务必须落盘到独立数据库',
          feedback:
            '没错！前端刷新页面丢 useState，后端重启丢内存数组——只要需要跨重启保留的数据，必须写进独立数据库。',
        },
        {
          id: 'cors-lost',
          label: '重启后浏览器 CORS 拦截了数组返回。',
          feedback: '日志明确写着 `in-memory orders array discarded`，是内存随进程重启清空了。',
        },
      ],
      answer: 'ram-volatile',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '体验数据库思维：唯一键拦截与并发安全追加',
      prompt:
        '实现一个极简“迷你表引擎” `createMiniTable()`，包含 `insert(row)`：1）`row.email` 必须是唯一非空字符串，重复插入同一邮箱必须抛出 `Error("duplicate email")`；2）插入时存浅拷贝，防止外部改原对象污染表内数据；3）`findByEmail(email)` 返回匹配的副本或 `null`。',
      starter:
        'function createMiniTable() {\n  const rows = [];\n  return {\n    insert(row) {\n      // 检查唯一性与非空，存入副本\n    },\n    findByEmail(email) {\n      return null;\n    },\n  };\n}',
      tests:
        "__run('正常插入并按邮箱查到记录', () => {\n  const users = createMiniTable();\n  users.insert({ id: 1, email: 'a@b.com', name: 'Ada' });\n  assert.deepEqual(users.findByEmail('a@b.com'), { id: 1, email: 'a@b.com', name: 'Ada' });\n  assert.equal(users.findByEmail('none@b.com'), null);\n});\n__run('数据库唯一约束拦截重复邮箱', () => {\n  const users = createMiniTable();\n  users.insert({ id: 1, email: 'a@b.com', name: 'Ada' });\n  assert.throws(() => users.insert({ id: 2, email: 'a@b.com', name: 'Bob' }), /duplicate/i);\n});\n__run('外部修改原对象不会污染已存数据', () => {\n  const users = createMiniTable();\n  const draft = { id: 1, email: 'x@y.com', name: 'Old' };\n  users.insert(draft);\n  draft.name = 'Hacked';\n  assert.equal(users.findByEmail('x@y.com').name, 'Old');\n});",
      hints: [
        'insert 时先检查 !row?.email，再检查 rows.some((r) => r.email === row.email)。',
        '存入 `{ ...row }`，查询返回时也返回 `{ ...found }`（或 null）。',
      ],
      solution:
        "function createMiniTable() {\n  const rows = [];\n  return {\n    insert(row) {\n      if (!row || typeof row.email !== 'string' || !row.email.trim()) {\n        throw new Error('email is required');\n      }\n      if (rows.some((item) => item.email === row.email)) {\n        throw new Error('duplicate email');\n      }\n      rows.push({ ...row });\n    },\n    findByEmail(email) {\n      const found = rows.find((item) => item.email === email);\n      return found ? { ...found } : null;\n    },\n  };\n}",
      python: {
        starter:
          'class MiniTable:\n    def __init__(self):\n        self._rows = []\n\n    def insert(self, row):\n        # 检查唯一性与非空，存入 dict 副本\n        pass\n\n    def find_by_email(self, email):\n        return None',
        tests:
          "def _t1():\n    tbl = MiniTable()\n    tbl.insert({'id': 1, 'email': 'a@b.com', 'name': 'Ada'})\n    assert_eq(tbl.find_by_email('a@b.com'), {'id': 1, 'email': 'a@b.com', 'name': 'Ada'})\n    assert_eq(tbl.find_by_email('none@b.com'), None)\n\ndef _t2():\n    tbl = MiniTable()\n    tbl.insert({'id': 1, 'email': 'a@b.com', 'name': 'Ada'})\n    try:\n        tbl.insert({'id': 2, 'email': 'a@b.com', 'name': 'Bob'})\n        assert False, 'expected duplicate email error'\n    except ValueError as err:\n        assert 'duplicate' in str(err).lower()\n\ndef _t3():\n    tbl = MiniTable()\n    draft = {'id': 1, 'email': 'x@y.com', 'name': 'Old'}\n    tbl.insert(draft)\n    draft['name'] = 'Hacked'\n    assert_eq(tbl.find_by_email('x@y.com')['name'], 'Old')\n\n__run('正常插入并按邮箱查到记录', _t1)\n__run('数据库唯一约束拦截重复邮箱', _t2)\n__run('外部修改原字典不会污染已存数据', _t3)",
        solution:
          "class MiniTable:\n    def __init__(self):\n        self._rows = []\n\n    def insert(self, row):\n        if not isinstance(row, dict) or not isinstance(row.get('email'), str) or not row['email'].strip():\n            raise ValueError('email is required')\n        if any(item['email'] == row['email'] for item in self._rows):\n            raise ValueError('duplicate email')\n        self._rows.append(dict(row))\n\n    def find_by_email(self, email):\n        for item in self._rows:\n            if item['email'] == email:\n                return dict(item)\n        return None",
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt: '不看前文，列出用 JSON 文件或内存数组存后端数据会踩到的 3 个致命问题。',
      checklist: [
        '进程重启或容器重建，内存变量全部归零丢失',
        '多人并发读写同一个 JSON 文件会互相覆盖甚至写碎文件结构',
        '全量读写随数据增大变得极慢，也没有外键/唯一性硬约束保护',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario: '你要上线一个 2 个副本（两台服务器同时运行）的后端服务，用来承载节假日抢购活动。',
      prompt: '能不能把用户的购物车存在每台机器本地磁盘的 `cart.json` 文件里？',
      options: [
        {
          id: 'shared-db',
          label:
            '绝对不行！两台机器磁盘不共享，用户这次请求打到 A 机器、下次打到 B 机器，购物车瞬间“消失”了，必须存共享数据库或 Redis。',
          feedback:
            '完全正确！只要是跨请求、跨服务器要共享的数据，都得放在外部统一的数据库/缓存里。',
        },
        {
          id: 'disk-ok',
          label: '可以，只要文件存硬盘里就不会因为重启丢掉。',
          feedback: '硬盘虽然不会随重启清零，但 A 服务器硬盘里的文件，B 服务器根本看不见！',
        },
      ],
      answer: 'shared-db',
    },
  ],
  review: {
    prompt: '向新手朋友解释为什么后端不用 JSON 文件而要用专门的关系型数据库。',
    checklist: ['并发读写不丢覆盖', '按行修改与索引快查', '自带唯一性/外键硬约束防脏数据'],
    questions: [
      {
        id: 'q1',
        prompt: '在多台后端实例部署下，把用户数据存在每台服务器内存数组里最直接的问题是？',
        options: [
          {
            id: 'split-and-volatile',
            label: '重启就丢，而且不同服务器之间数据互相看不见',
            feedback: '正确。无状态后端实例不保存持久状态，状态统一交由数据库。',
          },
          {
            id: 'js-too-slow',
            label: 'JavaScript 数组最多只能存 1000 条记录',
            feedback: '数组可以存很多条，真正致命的是易失性（重启清空）与多实例不共享。',
          },
        ],
        answer: 'split-and-volatile',
      },
    ],
  },
  evidence: {
    task: '列出你计划做的项目里有哪些数据必须进数据库，哪些临时状态可以只放前端 React state。',
    checklist: [
      '区分浏览器临时 UI 状态与跨设备持久数据',
      '标出需要唯一约束的字段（如 email / slug）',
    ],
  },
  sources: ['postgres-docs'],
  updatedAt: '2026-11-25',
};

export default lesson;
