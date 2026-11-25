import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'bigo-complexity',
  scenario:
    '你在接口里写了一个“帮每位用户统计他名下有多少条评论”的逻辑：外面 `for` 遍历 1 万个用户，里面套一个 `for` 扫 10 万条评论。本地只有 5 个测试用户时秒开，一上线界面转圈 18 秒直接 504 超时！',
  objectives: [
    {
      text: '不靠高深数学公式，用“翻超市货架次数”看懂 O(1)、O(log n)、O(n) 和 O(n²) 的真实体感差距',
      evidence: '在数据结构模拟器对比线性查找与哈希直达的步数差异',
    },
    {
      text: '学会识别隐藏在 API 调用（如循环里用 `in list` / `.includes()`）里的嵌套 O(n²)，并改成 O(n) 一次遍历完成',
      evidence: '用 Python/JS 把双层嵌套查找改写为先建计数映射的一次遍历函数',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '假设电脑 1 秒能做 1 千万次简单比对。如果数据量 `n = 10 万`，一段 `O(n)` 算法（跑 10 万次）只需 0.01 秒；那么同样数据量下，两层循环 `O(n²)`（`10 万 × 10 万`）大概要跑多久？',
      options: [
        {
          id: '1000-seconds',
          label: '大约 100 亿次操作，单核直接卡死 1,000 秒（十几分钟）！',
          feedback:
            '算得非常直观！n 从 10 涨到 10 万只大了 1 万倍，但 n² 会直接膨胀 1 亿倍！这就是为什么“本机测试好好的，一上线就卡死”。',
        },
        {
          id: '2-seconds',
          label: '顶多慢一两倍，大概 0.02 秒左右',
          feedback:
            '这是 2n，不是 n²！嵌套循环是把问题规模自己乘以自己，10 万 × 10 万 = 100 亿次，接口当场超时。',
        },
      ],
      answer: '1000-seconds',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '超市找商品比喻：复杂度算的不是“秒”，是数据翻倍后步骤怎么涨',
      blocks: [
        {
          type: 'text',
          text: '**时间复杂度（Big-O）** 其实就是回答一个接地气的问题：“当用户量翻 100 倍时，你的代码要多干多少活？” 至于**空间复杂度**，就是额外多占了多少桌面内存。',
        },
        {
          type: 'compare',
          left: {
            title: '常见速度梯队（从快到慢）',
            items: [
              'O(1) 常数：按门牌号一次直达（dict 取值 / 数组按下标取第 5 格）',
              'O(log n) 对数：字典对半翻，100 万页最多 20 次（二分查找 / 数据库索引）',
              'O(n) 线性：整张单子从头到尾顺一遍（单层循环）',
            ],
          },
          right: {
            title: '新手最易误踩的慢写法（O(n²) 陷阱）',
            items: [
              '两层 for 循环硬配对比较',
              '看起来只有 1 层 for，但里面写了 `if x in big_list:` 或 `arr.includes(x)`！（列表查找本身就是隐藏的 O(n)！）',
              '解法常靠“以空间换时间”：先用 Set / dict 把目标铺平，再 O(1) 查',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'tip',
          text: '记一个救命判断线：数据规模 `n = 10 万` 时，`O(n)` 和 `O(n log n)` 毫秒级搞定；`O(n²)` 绝对会在后端接口里打超时！',
        },
      ],
    },
    {
      id: 'sim',
      kind: 'simulator',
      simulator: 'dsa-visualizer',
      title: '交互推演：对比“逐格扫 O(n)”与“哈希/二分降维打击”',
      prompt:
        '点击模式 1 和模式 2，观察当数据量放大到上万或上百万时，查找步骤如何从上万次降到 1～20 次。',
      explorationGoal: '切换视图并观察为什么把 list 换成 set / dict 能消除隐式嵌套。',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '动手提速：把 O(n²) 统计函数优化成 O(n + m)',
      prompt:
        '给出用户列表 `users`（如 `["u1", "u2"]`）和全量评论列表 `comments`（每条是 `{ userId, text }`）。请实现 `countUserComments(users, comments)` 返回每个用户的评论数映射 `{ u1: 2, u2: 0 }`。要求只遍历一次 `comments` 建计数表、再遍历一次 `users` 输出结果（O(n + m) 复杂度，禁止双层嵌套循环）。',
      starter:
        'function countUserComments(users, comments) {\n  // 先用 Map 一次统计 comments，再组装 users 计数\n  return {};\n}',
      tests:
        "__run('准确统计各用户评论数含 0 条记录', () => {\n  const res = countUserComments(['u1', 'u2', 'u3'], [\n    { userId: 'u1', text: 'a' },\n    { userId: 'u2', text: 'b' },\n    { userId: 'u1', text: 'c' },\n  ]);\n  assert.deepEqual(res, { u1: 2, u2: 1, u3: 0 });\n});\n__run('5 万条评论也能瞬间完成（验证线性复杂度）', () => {\n  const users = Array.from({ length: 5000 }, (_, i) => `u${i}`);\n  const comments = Array.from({ length: 50000 }, (_, i) => ({ userId: `u${i % 5000}`, text: 'hi' }));\n  const t0 = Date.now();\n  const res = countUserComments(users, comments);\n  assert.equal(res.u0, 10);\n  assert.equal(Date.now() - t0 < 500, true);\n});",
      hints: [
        '先准备一个对象或 `Map`：`const counts = new Map();`，遍历 `comments` 把每个 `c.userId` 出现次数 `+1`。',
        '再遍历 `users`，对每个 `uid` 取 `counts.get(uid) ?? 0`。',
      ],
      solution:
        'function countUserComments(users, comments) {\n  const counts = new Map();\n  for (const c of comments) {\n    counts.set(c.userId, (counts.get(c.userId) ?? 0) + 1);\n  }\n  const out = {};\n  for (const uid of users) {\n    out[uid] = counts.get(uid) ?? 0;\n  }\n  return out;\n}',
      python: {
        starter:
          'def count_user_comments(users, comments):\n    # 用 dict 一次遍历统计 comments，再生成所有 users 的计数\n    return {}',
        tests:
          "import time\n\ndef _t1():\n    res = count_user_comments(['u1', 'u2', 'u3'], [\n        {'userId': 'u1', 'text': 'a'},\n        {'userId': 'u2', 'text': 'b'},\n        {'userId': 'u1', 'text': 'c'},\n    ])\n    assert_eq(res, {'u1': 2, 'u2': 1, 'u3': 0})\n\ndef _t2():\n    users = [f'u{i}' for i in range(5000)]\n    comments = [{'userId': f'u{i % 5000}', 'text': 'hi'} for i in range(50000)]\n    t0 = time.monotonic()\n    res = count_user_comments(users, comments)\n    assert_eq(res['u0'], 10)\n    assert time.monotonic() - t0 < 0.8\n\n__run('准确统计各用户评论数含 0 条', _t1)\n__run('5 万条评论线性时间快速完成', _t2)",
        solution:
          "def count_user_comments(users, comments):\n    counts = {}\n    for c in comments:\n        uid = c['userId']\n        counts[uid] = counts.get(uid, 0) + 1\n    return {uid: counts.get(uid, 0) for uid in users}",
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看前文用大白话回答：1）为什么表面只有 1 层 `for` 循环，有时依然是 `O(n²)` 慢代码？2）常用什么“以空间换时间”技巧消掉内层扫描？',
      checklist: [
        '循环体内部如果调用了列表的 `in` / `.includes()` / `.indexOf()` / `.pop(0)`，每次都在后台重扫整个数组，叠加外层变成 O(n²)',
        '先遍历一次把列表放进哈希表（Python `dict`/`set`，JS `Map`/`Set`），把内层查询从 O(n) 降成 O(1)',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '你的推荐接口要从 5 万件商品里剔除用户已经买过的 2 千件商品（`bought_ids` 目前是一个数组/list）。',
      prompt: '怎样写过滤代码才不会在每次推荐时卡顿？',
      options: [
        {
          id: 'convert-to-set',
          label:
            '先把 `bought_ids` 转成 `set`（或 JS `Set`），再去过滤 5 万件商品，把整体复杂度从 5万×2千 降到 5万+2千',
          feedback:
            '举一反三满分！只多花一行 `bought_set = set(bought_ids)`，就把 1 亿次比较压到 5 万次，线上延迟立降几个数量级。',
        },
        {
          id: 'nested-in-list',
          label: '直接写 `[p for p in products if p.id not in bought_ids]`，只有一行代码一定很快',
          feedback: 'Python 的 `not in list` 是隐藏的 O(n) 线性遍历，一行写法照样会跑 1 亿次！',
        },
      ],
      answer: 'convert-to-set',
    },
  ],
  review: {
    prompt: '回顾如何用复杂度眼光抓出后端与数据处理里的性能瓶颈。',
    checklist: [
      '识别嵌套循环与隐式 list 查找',
      '区分 O(1)/O(log n)/O(n)/O(n²) 量级差距',
      '善用哈希表以空间换时间',
    ],
    questions: [
      {
        id: 'q1',
        prompt: '下面哪项操作的时间复杂度通常是 `O(1)`，几乎不随数据量变大而变慢？',
        options: [
          {
            id: 'dict-get',
            label: '在有 100 万个键的 Python `dict` / JS `Map` 中按 key 取值',
            feedback: '对！哈希映射直接算出桶位，跟 10 条数据一样快。',
          },
          {
            id: 'list-insert-head',
            label: '往有 100 万个元素的数组/列表最开头第 0 位插入一个新元素（`insert(0, x)`）',
            feedback: '往数组最开头插东西，后面 100 万个元素全都得往后挪一格，是 O(n)！',
          },
        ],
        answer: 'dict-get',
      },
    ],
  },
  evidence: {
    task: '用自己的话写出 1 条你曾见过（或以后绝不想写）的 O(n²) 慢写法以及优化办法。',
    checklist: ['指出了内层隐式遍历的来源', '给出了改为 Set/dict 预处理后的复杂度'],
  },
  sources: ['python-docs'],
  updatedAt: '2026-11-25',
};

export default lesson;
