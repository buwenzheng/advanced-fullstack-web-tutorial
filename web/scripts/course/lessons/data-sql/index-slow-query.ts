import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'index-slow-query',
  scenario:
    '开发期数据库只有 20 条测试数据时，接口 5 毫秒飞快返回；上线半年订单涨到 200 万行后，打开“我的订单”页面突然要转圈 8 秒，数据库 CPU 直接飙红到 100%。',
  objectives: [
    {
      text: '用“新华字典目录”理解 B-Tree 索引如何把 200 万次逐页翻书变成 3 步定位',
      evidence: '在查询计划模拟器对比全表扫描与索引扫描的扫描行数差异',
    },
    {
      text: '理解复合索引的最左前缀原则，以及什么时候“有索引数据库也不用”',
      evidence: '通过慢查询排查和联合索引列顺序迁移题',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '我们给订单表建了一个联合索引 `(tenant_id, created_at)`。现在有个人写了 `WHERE created_at >= "2026-11-01"`（条件里**没有写** `tenant_id`），数据库能用这个索引快速定位吗？',
      options: [
        {
          id: 'prefix-miss',
          label:
            '用不上！就像只知道字在第几页偏旁顺序、却不知道拼音首字母，跳过了最左列只能全表扫描',
          feedback:
            '太对了！联合索引 `(a, b)` 是先按 `a` 排好序，再在相同 `a` 里按 `b` 排序；跳过 `a` 直接找 `b`，全局根本不有序。',
        },
        {
          id: 'auto-uses',
          label: '能用上，只要条件里的列出现在索引括号里就行',
          feedback:
            '这就是著名的“最左前缀陷阱”！跳过第一列直接查第二列，B-Tree 索引无法帮你缩小范围。',
        },
      ],
      answer: 'prefix-miss',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '新华字典比喻：B-Tree 索引与执行计划（EXPLAIN）',
      blocks: [
        {
          type: 'text',
          text: '没有索引时，数据库找一条记录就像从第 1 页翻到第 200 万页（**Seq Scan 全表扫描**）；建了索引，就像在书前面加了一本按序排好的**拼音目录（Index Scan）**。',
        },
        {
          type: 'compare',
          left: {
            title: '索引什么时候最神速？',
            items: [
              '精确查某个人/某条订单：WHERE user_id = 7',
              '联合索引把“等值过滤列”放左边、“时间范围/排序列”放右边',
              '200 万行里只命中几百行（选择度高）',
            ],
          },
          right: {
            title: '为什么建了索引有时也不用？',
            items: [
              '查询条件跳过了最左前缀第一列',
              '对索引列做了函数计算（如 YEAR(created_at) = 2026）',
              '查询结果占全表 30% 以上，目录来回跳着翻（回表）反而不如从头扫到尾快',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'tip',
          text: '别靠猜！想知道一条 SQL 到底走没走索引，在前面加个 `EXPLAIN` 关键字让数据库把计划吐出来看一眼最靠谱。',
        },
      ],
    },
    {
      id: 'sim',
      kind: 'simulator',
      simulator: 'query-plan',
      title: '交互模拟器：看看 200 万行表怎么选执行计划',
      prompt: '切换不同的查询条件和索引配置，观察预计扫描行数、回表次数与数据库最终选的计划。',
      explorationGoal: '对比“命中前缀”、“跳过前缀”和“命中 45% 大租户”三种情况下执行计划的变化。',
    },
    {
      id: 'incident',
      kind: 'incident',
      title: '慢查询报警：为什么加了索引接口还是 6 秒？',
      prompt:
        '小李说他明明给 `created_at` 建了索引，但昨晚报表查询依然全表扫描卡了 6 秒。看慢查询日志和 EXPLAIN 输出找元凶：',
      service: 'analytics-db',
      metrics: [
        { label: '查询耗时', value: '6.4s', tone: 'error' },
        { label: '扫描行数', value: '2,000,000 行', tone: 'error' },
      ],
      logs: [
        {
          time: '22:01:00',
          level: 'INFO',
          message: 'SQL: SELECT * FROM orders WHERE DATE(created_at) = "2026-11-25"',
        },
        {
          time: '22:01:06',
          level: 'WARN',
          message:
            'EXPLAIN: Seq Scan on orders (index on created_at NOT used due to function wrap)',
        },
        {
          time: '22:01:07',
          level: 'ERROR',
          message: 'slow query threshold exceeded: duration=6412ms rows_scanned=2000000',
        },
      ],
      options: [
        {
          id: 'fn-breaks-index',
          label:
            '在 WHERE 里对索引列套了函数 DATE(created_at)，数据库没法直接拿去翻目录！应改成范围查询 >= 和 <',
          feedback:
            '精准破案！索引里存的是原值 created_at，套上函数 DATE(...) 就得逐行算完才知道等不等于。改成 `created_at >= "2026-11-25" AND created_at < "2026-11-26"` 就能秒走索引。',
        },
        {
          id: 'need-more-ram',
          label: '只是服务器内存不够，跟 SQL 写法无关。',
          feedback: 'EXPLAIN 已经明说 `Seq Scan（全表扫描）` 是因为列上包了函数导致索引失效。',
        },
      ],
      answer: 'fn-breaks-index',
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt: '不看前文，说出导致数据库索引失效（不得不全表扫描）的 3 个常见原因。',
      checklist: [
        '联合索引跳过了最左前缀第一列',
        '在索引列上套用函数或加减运算（如 DATE(col) = ...）',
        '符合条件的行数占比太大，优化器认为直接全表顺序扫比来回回表更省成本',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景设计复合索引',
      scenario:
        '你的“消息通知列表”最常跑的查询是：`WHERE user_id = ? AND is_read = false ORDER BY created_at DESC LIMIT 20`。',
      prompt: '如果要建一个联合索引提速，下面哪个列顺序最好？',
      options: [
        {
          id: 'user-read-created',
          label:
            '(user_id, is_read, created_at)：先把某人的未读消息框成连续一小段，再按时间倒序拿 20 条',
          feedback:
            '完美！等值条件列（user_id, is_read）放前面缩小区间，排序列（created_at）放最后直接顺着拿前 20 条，连额外排序都省了。',
        },
        {
          id: 'created-user-read',
          label: '(created_at, user_id, is_read)：按时间放最前面',
          feedback:
            '时间放最前且是倒序范围扫描，会把所有人的最新消息混在一起，依然要扫掉大量无关用户的数据。',
        },
      ],
      answer: 'user-read-created',
    },
  ],
  review: {
    prompt: '用大白话解释索引如何加速查询，以及设计联合索引的“等值在前、范围/排序在后”原则。',
    checklist: [
      '索引是有序目录，避免全表翻书',
      '遵循最左前缀，不在列上套函数',
      '高选择度等值列放前，范围或 ORDER BY 列放后',
    ],
    questions: [
      {
        id: 'q1',
        prompt: '为什么也不能给一张表的每一列都盲目建上七八个索引？',
        options: [
          {
            id: 'write-overhead',
            label:
              '每次 INSERT/UPDATE/DELETE 时数据库都要同步更新所有索引目录，索引越多写入越慢且占磁盘',
            feedback: '正确。索引是用空间和写入速度换取读取速度，只给高频核心查询建。',
          },
          {
            id: 'limit-3',
            label: '数据库限制每张表最多只能建 3 个索引',
            feedback: '数据库没有这么低的硬限制，真正需要权衡的是写入放大和磁盘占用。',
          },
        ],
        answer: 'write-overhead',
      },
    ],
  },
  evidence: {
    task: '为你自己设计的业务表列出 1–2 条最高频的查询 SQL，并写出对应的索引列顺序。',
    checklist: ['等值条件列排在联合索引前面', '确认查询列上没有套用破坏索引的函数'],
  },
  sources: ['postgres-explain'],
  updatedAt: '2026-11-25',
};

export default lesson;
