import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'sql-join-groupby',
  scenario:
    '前面我们把“客户”和“订单”拆成了两张表。现在运营让你拉一张报表：“列出**每一位客户**一共下了几笔已支付订单、花了多少钱”。小白写完 SQL 一跑，却发现刚注册还没下单的客户全部从报表里人间蒸发了！',
  objectives: [
    {
      text: '分清 INNER JOIN（两边都有的才留）与 LEFT JOIN（左边的人一个都不能少）',
      evidence: '在浏览器 SQL 沙箱完成保留零订单客户的统计查询',
    },
    {
      text: '看穿 COUNT(*) 与 COUNT(o.id) 的差别，以及为什么过滤右表条件要写在 ON 而不是 WHERE',
      evidence: '通过空订单表和混合状态订单表的双重校验',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '对 `customers` 左连接 `orders`（`LEFT JOIN orders o ON o.customer_id = c.id`）并按客户分组，想让“没有订单的客户统计出 0 单”，应该用 `COUNT(*)` 还是 `COUNT(o.id)`？',
      options: [
        {
          id: 'count-col',
          label: 'COUNT(o.id)：没有订单时 o.id 是 NULL，COUNT(列名) 会自动忽略 NULL 算出 0',
          feedback:
            '太聪明了！LEFT JOIN 会保留左边客户行，右边拼满 NULL；COUNT(*) 数的是“行数”会把 0 单错数成 1 单，COUNT(o.id) 才数得出 0！',
        },
        {
          id: 'count-star',
          label: 'COUNT(*)：因为左边客户没有订单，数据库会自动给你填成 0',
          feedback:
            '相反！LEFT JOIN 强行留了一行 `[客户名, NULL, NULL]`，COUNT(*) 只管这儿有 1 行，于是把 0 单误报成 1 单。',
        },
      ],
      answer: 'count-col',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '两张表怎么拼？ON 和 WHERE 放哪差别巨大',
      blocks: [
        {
          type: 'text',
          text: '`JOIN` 把两张表按共同编号横着拼起来，`GROUP BY` 再把同一个客户的几行叠成一行算 `COUNT / SUM`。新手最容易栽在两个细节：',
        },
        {
          type: 'compare',
          left: {
            title: 'INNER JOIN vs LEFT JOIN',
            items: [
              'JOIN（内连接）：只保留下过单的客户，没下单的直接丢掉',
              'LEFT JOIN（左连接）：左表 customers 全部保留，没匹配到的右表列全填 NULL',
            ],
          },
          right: {
            title: '条件写 ON 里 vs 写 WHERE 里',
            items: [
              '写在 ON ... AND o.status = "paid"：只把已支付订单拼过来，没付钱的客户依然保留成 0 单',
              '写在 WHERE o.status = "paid"：拼完后把 NULL 行全删光，瞬间退化成内连接！',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'tip',
          text: '记住口诀：**用 LEFT JOIN 保主表，右表筛选写进 ON，计数只数 `COUNT(右表.id)`**。',
        },
      ],
    },
    {
      id: 'sql-lab',
      kind: 'sql',
      title: 'SQL 沙箱实战：保住零订单客户并统计已支付订单',
      prompt:
        "表 `customers(id, name)` 与 `orders(id, customer_id, status, amount)` 已准备好。请写查询返回所有客户的 `name`、已支付订单数 `paid_count`（`status = 'paid'`）及已支付总金额 `paid_total`（没有已支付订单时 `SUM` 返回 `NULL`），按 `c.id` 升序排列。绝对不能丢掉没下单或只有 `cancelled` 订单的客户！",
      schemaSummary: [
        { table: 'customers', columns: ['id', 'name'] },
        { table: 'orders', columns: ['id', 'customer_id', 'status', 'amount'] },
      ],
      starter:
        "SELECT c.name, COUNT(*) AS paid_count, SUM(o.amount) AS paid_total\nFROM customers c\nJOIN orders o ON o.customer_id = c.id\nWHERE o.status = 'paid'\nGROUP BY c.id, c.name\nORDER BY c.id;",
      checks: [
        {
          name: '保留无订单与仅取消订单的客户，并精确汇总已支付金额',
          ordered: true,
          seed: {
            customers: [
              { id: 1, name: 'Alice' },
              { id: 2, name: 'Bob' },
              { id: 3, name: 'Cara' },
            ],
            orders: [
              { id: 101, customer_id: 1, status: 'paid', amount: 40 },
              { id: 102, customer_id: 1, status: 'paid', amount: 60 },
              { id: 103, customer_id: 2, status: 'cancelled', amount: 90 },
            ],
          },
          expectedRows: [
            { name: 'Alice', paid_count: 2, paid_total: 100 },
            { name: 'Bob', paid_count: 0, paid_total: null },
            { name: 'Cara', paid_count: 0, paid_total: null },
          ],
        },
        {
          name: '空订单表时仍返回所有客户且统计为 0 / NULL',
          ordered: true,
          seed: {
            customers: [
              { id: 1, name: 'Alice' },
              { id: 2, name: 'Bob' },
            ],
            orders: [],
          },
          expectedRows: [
            { name: 'Alice', paid_count: 0, paid_total: null },
            { name: 'Bob', paid_count: 0, paid_total: null },
          ],
        },
      ],
      hints: [
        '先把 JOIN 改成 LEFT JOIN，并且删掉 WHERE 行。',
        "把 `AND o.status = 'paid'` 移到 `LEFT JOIN orders o ON o.customer_id = c.id AND o.status = 'paid'` 里面。",
        '把 `COUNT(*)` 改成 `COUNT(o.id)`，这样没有已支付订单的 Bob 和 Cara 就会统计出 0 而不是 1。',
      ],
      solution:
        "SELECT c.name, COUNT(o.id) AS paid_count, SUM(o.amount) AS paid_total\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id AND o.status = 'paid'\nGROUP BY c.id, c.name\nORDER BY c.id;",
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看前文，说出：1）为什么 `LEFT JOIN` 统计订单数要用 `COUNT(o.id)`；2）为什么右表过滤条件不能放 `WHERE` 里。',
      checklist: [
        'LEFT JOIN 保留左表时右表列为 NULL；COUNT(*) 会数占位的 NULL 行导致 0 单变成 1，COUNT(o.id) 会忽略 NULL',
        'WHERE 在连接完成之后再整行过滤，会把右表为空的行全删掉，使 LEFT JOIN 退化为 INNER JOIN',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '你要统计“每篇文章收到了多少条评论”，希望刚刚发布、0 条评论的新文章也出现在列表里显示 `0`。',
      prompt:
        '用 `posts p LEFT JOIN comments cm ON cm.post_id = p.id GROUP BY p.id` 后，只要再筛选出“评论数不足 3 条的冷门文章（包括 0 条）”，应该用 `WHERE` 还是 `HAVING`？',
      options: [
        {
          id: 'having-count',
          label:
            'HAVING COUNT(cm.id) < 3：因为分组聚合之后的计数过滤必须写在 GROUP BY 后面的 HAVING 里',
          feedback:
            '完全正确！WHERE 过滤的是分组前的单行，HAVING 过滤的是 GROUP BY 算出来的统计结果。',
        },
        {
          id: 'where-count',
          label: 'WHERE COUNT(cm.id) < 3',
          feedback: 'SQL 不允许在 WHERE 里直接写 COUNT/SUM 这类聚合函数，因为此时还没分组呢。',
        },
      ],
      answer: 'having-count',
    },
  ],
  review: {
    prompt: '简述 LEFT JOIN 保留主表记录时的三个配合技巧。',
    checklist: ['使用 LEFT JOIN', '右表条件放 ON 里面', '用 COUNT(右表主键) 忽略 NULL'],
    questions: [
      {
        id: 'q1',
        prompt: '下面哪条语句能正确列出“所有部门（包括 0 员工的新部门）”及其员工数量？',
        options: [
          {
            id: 'left-count-col',
            label:
              'SELECT d.name, COUNT(e.id) FROM departments d LEFT JOIN employees e ON e.dept_id = d.id GROUP BY d.id, d.name',
            feedback: '正确！既保住了 0 人部门，又不会把 NULL 错数成 1 人。',
          },
          {
            id: 'inner-count-star',
            label:
              'SELECT d.name, COUNT(*) FROM departments d JOIN employees e ON e.dept_id = d.id GROUP BY d.id, d.name',
            feedback: 'INNER JOIN 会把 0 员工的新部门直接漏掉。',
          },
        ],
        answer: 'left-count-col',
      },
    ],
  },
  evidence: {
    task: '写一条自己项目会用到的两表统计 SQL（例如每个用户有几篇笔记、每篇文章有几条点赞）。',
    checklist: ['明确使用了 LEFT JOIN 保住 0 记录条目', '使用 COUNT(右表.id) 计数'],
  },
  sources: ['postgres-docs'],
  updatedAt: '2026-11-25',
};

export default lesson;
