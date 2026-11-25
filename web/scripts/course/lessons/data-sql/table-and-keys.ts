import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'table-and-keys',
  scenario:
    '如果你在前端存数据，可能会习惯把一个用户的全部订单塞进同一个大对象 `{ name: "小明", orders: [...] }`。但搬到关系型数据库后，为什么大家都建议拆成 `users` 和 `orders` 两张表，还要搞什么“主键、外键”？',
  objectives: [
    {
      text: '看懂主键（Primary Key）与外键（Foreign Key）的作用：唯一身份证 + 防孤儿数据锁链',
      evidence: '通过建表约束测试拦截孤儿订单与空价格',
    },
    {
      text: '理解为什么“一对多”关系要把多的一方拆成独立表，而不是把数组硬塞进一格文本',
      evidence: '在迁移场景设计合理的两张表关联结构',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '如果订单表 `orders` 上的 `user_id` 列加了外键约束指向 `users(id)`。当你往 `orders` 插入一条 `user_id = 9999`（用户表里根本没有 9999 号用户）的记录时，数据库会怎么做？',
      options: [
        {
          id: 'rejects-orphan',
          label: '直接报错拒绝插入！防止出现“不知道是谁买的”孤儿订单',
          feedback:
            '猜对了！外键就像一道门禁锁，数据库自己在底层帮你保住引用完整性，就算后端代码写漏了 if 判断也插不进去。',
        },
        {
          id: 'auto-creates-user',
          label: '数据库会自动在 users 表帮你新建一个 9999 号空用户',
          feedback: '数据库不会自作主张替你捏造用户，它会老老实实报错阻止脏数据。',
        },
      ],
      answer: 'rejects-orphan',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '把数据库看成几张带“学号锁链”的 Excel 表',
      blocks: [
        {
          type: 'text',
          text: '关系型数据库的核心思想特别朴素：**一张表只管一种东西**（比如用户表管用户，订单表管订单），再用一个不会重复的编号把它们连起来。',
        },
        {
          type: 'compare',
          left: {
            title: '主键 Primary Key（身份证号）',
            items: [
              '每张表最好都有一个 id 主键',
              '绝不能重复，也绝不能为空（NULL）',
              '就算两个人同名同姓，id=1 和 id=2 永远分得清',
            ],
          },
          right: {
            title: '外键 Foreign Key + 硬约束',
            items: [
              'orders.user_id 指向 users.id，确保每笔订单都有真实主人',
              'NOT NULL：金额、标题绝不允许留空',
              'UNIQUE：邮箱/用户名全表不能重名',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'tip',
          text: '为什么不把用户的 50 个订单用逗号拼接塞在 `users` 表的同一格里？因为一旦这么干，你就没法按日期统计全站总销售额，也没法给订单单独建索引。',
        },
      ],
    },
    {
      id: 'incident',
      kind: 'incident',
      title: '脏数据现场：被删掉用户的幽灵订单',
      prompt:
        '因为早期建表没加外键和 NOT NULL 约束，运营后台删除测试账号后，订单报表开始频繁报空指针崩溃。看记录定位原因：',
      service: 'billing-report',
      metrics: [
        { label: '孤儿订单数', value: '18 笔', tone: 'error' },
        { label: '导出任务状态', value: '崩溃退出', tone: 'error' },
      ],
      logs: [
        {
          time: '16:00:01',
          level: 'INFO',
          message: 'generating invoice for order #502 user_id=77',
        },
        {
          time: '16:00:01',
          level: 'ERROR',
          message: 'user #77 not found in users table; TypeError: cannot read email of null',
        },
        {
          time: '16:00:02',
          level: 'ERROR',
          message: 'billing-report batch aborted with 18 orphan orders missing valid FK',
        },
      ],
      options: [
        {
          id: 'missing-fk',
          label:
            'orders.user_id 缺少外键约束，导致用户在被删除或从未存在时留下了无人认领的孤儿订单',
          feedback:
            '准确！加上外键约束后，要么拒绝删除还有订单的用户，要么按规则级联处理，绝不会静默留下幽灵记录。',
        },
        {
          id: 'too-many-orders',
          label: '因为订单总数超过了 500 条',
          feedback:
            '500 条对数据库微不足道，真正打崩报表的是关联的 user_id 在 users 表里找不到了。',
        },
      ],
      answer: 'missing-fk',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '用代码模拟数据库“建表约束闸门”',
      prompt:
        '实现 `validateOrderInsert(users, order)`：模拟数据库插入订单前的三大硬约束检查：1）`order.id` 非空且不与已有订单重复（此处只需检查非空正整数）；2）`order.userId` 必须在 `users`（`Set`）中存在（外键约束）；3）`order.amount` 必须是 `> 0` 的整数（非空与检查约束）。满足返回 `{ ok: true }`，否则返回 `{ ok: false, constraint: "pk" | "fk" | "check" }`。',
      starter:
        'function validateOrderInsert(userIds, order) {\n  // 检查 pk（id）、fk（userId 在 userIds Set 中）、check（amount > 0 整数）\n  return { ok: true };\n}',
      tests:
        "__run('合法订单通过三道约束', () => {\n  const users = new Set([1, 2]);\n  assert.deepEqual(validateOrderInsert(users, { id: 10, userId: 1, amount: 99 }), { ok: true });\n});\n__run('拦截空主键、不存在的用户外键、零或负金额', () => {\n  const users = new Set([1]);\n  assert.equal(validateOrderInsert(users, { id: 0, userId: 1, amount: 10 }).constraint, 'pk');\n  assert.equal(validateOrderInsert(users, { id: 11, userId: 999, amount: 10 }).constraint, 'fk');\n  assert.equal(validateOrderInsert(users, { id: 12, userId: 1, amount: -5 }).constraint, 'check');\n});",
      hints: [
        '先检查 `!Number.isInteger(order?.id) || order.id <= 0` -> 返回 `{ ok: false, constraint: "pk" }`。',
        '再检查 `!userIds.has(order.userId)` -> 返回 `{ ok: false, constraint: "fk" }`。',
        '最后检查 `!Number.isInteger(order.amount) || order.amount <= 0` -> 返回 `{ ok: false, constraint: "check" }`。',
      ],
      solution:
        "function validateOrderInsert(userIds, order) {\n  if (!order || !Number.isInteger(order.id) || order.id <= 0) {\n    return { ok: false, constraint: 'pk' };\n  }\n  if (!userIds.has(order.userId)) {\n    return { ok: false, constraint: 'fk' };\n  }\n  if (!Number.isInteger(order.amount) || order.amount <= 0) {\n    return { ok: false, constraint: 'check' };\n  }\n  return { ok: true };\n}",
      python: {
        starter:
          'def validate_order_insert(user_ids, order):\n    # 检查 pk（id）、fk（userId 在 user_ids 集合中）、check（amount > 0 整数）\n    return {"ok": True}',
        tests:
          "__run('合法订单通过三道约束', lambda: assert_eq(validate_order_insert({1, 2}, {'id': 10, 'userId': 1, 'amount': 99}), {'ok': True}))\n__run('拦截空主键、不存在的用户外键、负金额', lambda: (\n    assert_eq(validate_order_insert({1}, {'id': 0, 'userId': 1, 'amount': 10})['constraint'], 'pk'),\n    assert_eq(validate_order_insert({1}, {'id': 11, 'userId': 999, 'amount': 10})['constraint'], 'fk'),\n    assert_eq(validate_order_insert({1}, {'id': 12, 'userId': 1, 'amount': -5})['constraint'], 'check'),\n))",
        solution:
          "def validate_order_insert(user_ids, order):\n    if not isinstance(order, dict) or isinstance(order.get('id'), bool) or not isinstance(order.get('id'), int) or order['id'] <= 0:\n        return {'ok': False, 'constraint': 'pk'}\n    if order.get('userId') not in user_ids:\n        return {'ok': False, 'constraint': 'fk'}\n    amount = order.get('amount')\n    if isinstance(amount, bool) or not isinstance(amount, int) or amount <= 0:\n        return {'ok': False, 'constraint': 'check'}\n    return {'ok': True}",
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看前文，用生活大白话写出主键（Primary Key）、外键（Foreign Key）和 NOT NULL/CHECK 约束各自防什么。',
      checklist: [
        '主键保证表里每一行都有唯一且不为空的编号',
        '外键保证子表引用的父表编号真实存在，防止孤儿数据',
        'NOT NULL / CHECK 在数据库层直接拦截空值和负数等非法数据',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景设计表结构',
      scenario:
        '你要做一个课程平台：每个用户（`users`）可以写多篇学习笔记（`notes`），每篇笔记可以贴多个标签（`tags`）。',
      prompt:
        '“一篇笔记有多个标签，一个标签也能贴到多篇笔记上（多对多）”，在关系型数据库里最标准的做法是什么？',
      options: [
        {
          id: 'join-table',
          label:
            '建三张表：notes、tags，再加一张中间关联表 note_tags(note_id, tag_id) 各自用外键连起来',
          feedback:
            '完全正确！一对多用外键连两张表；多对多再加一张“桥梁关联表”连三张表，查某个标签下的所有笔记一秒搞定。',
        },
        {
          id: 'comma-string',
          label: '在 notes 表加一列 tags_text 存 "js,sql,rag" 逗号字符串',
          feedback:
            '逗号拼接不仅没法加外键校验标签是否存在，删改一个标签时还要全表做字符串替换，查询也用不上索引。',
        },
      ],
      answer: 'join-table',
    },
  ],
  review: {
    prompt: '解释主键、外键和一对多拆表的意义。',
    checklist: ['一张表管一类实体', '主键唯一标识每一行', '外键锁住跨表关联防止孤儿行'],
    questions: [
      {
        id: 'q1',
        prompt:
          '为什么很多后端团队坚持在数据库里也加上 `NOT NULL` 和外键，而不是只靠前端/应用层 `if` 判断？',
        options: [
          {
            id: 'last-line-defense',
            label: '不管多少个接口或脚本同时写库，数据库层约束是最后一道绕不过去的防线',
            feedback: '正确。代码可能有 bug 或并发绕过，数据库硬约束能把脏数据死死挡在门外。',
          },
          {
            id: 'make-ui-pretty',
            label: '能让前端 CSS 自动对齐表格',
            feedback: '数据库约束管的是数据完整性和正确性，和前端样式无关。',
          },
        ],
        answer: 'last-line-defense',
      },
    ],
  },
  evidence: {
    task: '画出或写出你项目里至少两张核心表的字段、主键和外键关联关系。',
    checklist: ['标出各自的主键 id', '标出外键指向哪张表的哪一列'],
  },
  sources: ['postgres-docs'],
  updatedAt: '2026-11-25',
};

export default lesson;
