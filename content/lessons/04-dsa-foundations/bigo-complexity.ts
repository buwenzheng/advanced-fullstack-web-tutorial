import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'bigo-complexity',
  scenario:
    '你在本地开发环境塞了 20 条假数据测查重函数 `hasDuplicate(list)`，响应只需要 0.1 毫秒。上线第一天用户导入 5 万条邮箱名单，你的 $O(n^2)$ 嵌套双循环瞬间飙到 25 亿次比较，把 Node/Python 服务 CPU 彻底冻死——更糟糕的是，攻击者专门找这类 $O(n^2)$ 慢接口用合法中小载荷就能轻松触发“算法复杂度拒绝服务（AC-DoS）”。',
  objectives: [
    {
      text: '直观分清 $O(1) < O(\\log n) < O(n) < O(n \\log n) < O(n^2)$ 在 10 万条数据量下的数量级鸿沟',
      evidence: '独立把 $O(n^2)$ 嵌套查重改写为 $O(n)$ 集合查重，并通过百万级计时/步数上界断言',
    },
  ],
  activities: [
    {
      id: 'predict-scale',
      kind: 'predict',
      title: '先猜一猜：数据量放大 100 倍，$O(n^2)$ 慢了多少倍？',
      prompt:
        '一段两层嵌套循环处理 1,000 条记录需要 2 毫秒。如果线上的真实请求增长到 100,000 条（放大 100 倍），忽略缓存抖动理论上耗时大约变成多少？',
      options: [
        {
          id: 'opt-100x',
          label: '大约 200 毫秒（同样放大 100 倍）',
          feedback: '这是 $O(n)$ 线性算法的表现！$n^2$ 的涨幅是倍率再平方！',
        },
        {
          id: 'opt-10000x',
          label: '大约 20 秒（100 的平方 = 10,000 倍）！足以触发网关超时和主线程雪崩',
          feedback:
            '完全正确！$n$ 放大 $k$ 倍，时间涨 $k^2$ 倍，这就是为什么测试用 50 条数据测不出线上崩溃。',
        },
      ],
      answer: 'opt-10000x',
    },
    {
      id: 'explain-bigo',
      kind: 'explain',
      title: '机制拆解：增长曲线斜率与算法复杂度 DoS 边界',
      blocks: [
        {
          type: 'text',
          text: 'Big-O 关注的不是这行代码跑 3 纳秒还是 5 纳秒，而是**随着数据规模 $n$ 变大，操作总步数增长的陡峭程度**。在百万数据量下，$O(n \\log n)$ 才做两千万次操作，一晃即过；而 $O(n^2)$ 需要一万亿次操作——再贵的服务器也扛不住。常见前端/后端踩坑源头是：在 `for` 循环里调用看似一行、实则底层 $O(n)$ 的 `array.includes()`、`item in list` 或 `arr.shift()`，无意中拼出隐蔽 $O(n^2)$。',
        },
        {
          type: 'compare',
          left: {
            title: '线性 / 对数级稳态写法',
            items: [
              '查重/存在性判断用 Set / Dict 做到 O(1) 均摊',
              '有序检索用二分查找 O(log n)',
              '异步队列队头出队用 deque / 游标，不用 shift()',
            ],
          },
          right: {
            title: '隐形 O(n^2) 与 ReDoS 雷区',
            items: [
              'loop 循环内部调 list.includes() / array.indexOf()',
              'for 循环内频繁对长数组执行 arr.unshift() / pop(0)',
              '嵌套量词正则如 (a+)+ 遇特定输入发生指数级回溯卡死',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：1）当 $n$ 明确封顶小于 20（例如 5 个选项按钮），O(n) 与 O(1) 差异可以忽略，此时可读性更重要，不要为了微优化把 5 个按钮硬建复杂树；2）所有面向外部用户输入的数组、查询条件与正则表达式必须在网关层封顶长度，防止恶意的“算法复杂度 DoS”。',
        },
      ],
    },
    {
      id: 'sim-complexity',
      kind: 'simulator',
      title: '对比演练：对撞双指针 O(n) 与双重循环 O(n²) 的比较次数',
      simulator: 'dsa-visualizer',
      presetId: 'dsa-two-pointers',
      failureMode: 'dsa-quadratic-scan',
      prompt:
        '先在「常态：对撞双指针 O(n)」连点「单步推进」，记下比较次数；再切到「故障注入：双重循环 O(n²)」对同一组有序数组重跑，对比平方级扫描如何迅速膨胀。',
      explorationGoal:
        '亲眼看到同一问题在 O(n) 与 O(n²) 下的比较次数差距，并理解数据规模放大后慢算法会拖死同进程请求。',
    },
    {
      id: 'code-dedupe-linear',
      kind: 'code',
      title: '动手重构：用 O(n) 消除隐蔽的 O(n^2) 公共元素求交集',
      prompt:
        '请实现 `intersect_unique(a, b)` / `intersectUnique(a, b)`，返回同时存在于数组 `a` 和 `b` 中的去重元素（升序排列）。初始示例用了嵌套遍历，遇到 30,000 长度输入测试会因为耗时或模拟操作步数过高被断言拦截！请用哈希集合优化至 $O(n + m)$（加结果排序）。',
      hints: [
        '先把较短或第一个数组放进 Set，再线性遍历第二个数组把命中元素加进结果 Set。',
        'Set 查询均摊 O(1)，避开 `x in array` / `b.includes(x)` 的线性扫描。',
      ],
      python: {
        starter: `def intersect_unique(a: list[int], b: list[int]) -> list[int]:
    # TODO: 这个朴素写法在 20,000 数据规模会退化成 O(n*m) 超慢！
    out: list[int] = []
    for x in a:
        if x in b and x not in out:
            out.append(x)
    return sorted(out)
`,
        tests: `import time
assert intersect_unique([1, 2, 2, 3], [2, 3, 4]) == [2, 3]
assert intersect_unique([], [1, 2]) == []

big_a = list(range(25000))
big_b = list(range(12500, 37500))
t0 = time.perf_counter()
res = intersect_unique(big_a, big_b)
elapsed = time.perf_counter() - t0
assert len(res) == 12500
assert elapsed < 0.2, f"Too slow ({elapsed:.3f}s) - suspected O(n^2)!"
`,
        solution: `def intersect_unique(a: list[int], b: list[int]) -> list[int]:
    set_b = set(b)
    return sorted({x for x in a if x in set_b})
`,
      },
      js: {
        starter: `function intersectUnique(a, b) {
  // TODO: 存在隐形 O(n*m) 的 includes 嵌套扫描，大数据测试将会超时或判慢！
  const out = [];
  for (const x of a) {
    if (b.includes(x) && !out.includes(x)) out.push(x);
  }
  return out.sort((x, y) => x - y);
}
`,
        tests: `if (JSON.stringify(intersectUnique([1, 2, 2, 3], [2, 3, 4])) !== '[2,3]') {
  throw new Error('Basic check failed');
}
const bigA = Array.from({ length: 25000 }, (_, i) => i);
const bigB = Array.from({ length: 25000 }, (_, i) => i + 12500);
const t0 = Date.now();
const res = intersectUnique(bigA, bigB);
const ms = Date.now() - t0;
if (res.length !== 12500) throw new Error('Wrong intersection size');
if (ms > 200) throw new Error('Too slow (' + ms + 'ms) - rewrite with Set to O(n+m)!');
`,
        solution: `function intersectUnique(a, b) {
  const setB = new Set(b);
  const matched = new Set();
  for (const x of a) {
    if (setB.has(x)) matched.add(x);
  }
  return Array.from(matched).sort((x, y) => x - y);
}
`,
      },
    },
    {
      id: 'recall-bigo',
      kind: 'recall',
      title: '遮蔽回忆：认出隐藏在库函数里的慢操作',
      prompt: '开启遮蔽开关，列举两个最常见的“看起来只有一层循环实则 $O(n^2)$”写法：',
      checklist: [
        '为什么 `for x in arr: if x in other_arr` 与 `for` 循环中调用 `arr.shift()` 都是隐形 $O(n^2)$？',
        '面对 $n \\le 10$ 与面对 $n = 100,000$ 且入参不可控的场景，算法选型边界有何不同？',
      ],
    },
    {
      id: 'transfer-dos',
      kind: 'transfer',
      title: '跨情境迁移：防止复杂度拒绝服务（AC-DoS）',
      scenario:
        '你的搜索过滤接口支持用户传入最多 5,000 个逗号分隔 ID，后端逐个做线性的 `allowedIds.includes(id)` 权限交集。',
      prompt: '攻击者用几个小并发就能让服务 100% 满载，最根本的重构加边界控制是什么？',
      options: [
        {
          id: 'opt-set-plus-limit',
          label:
            '先将 allowedIds 转为 Set（O(n) 查找降成 O(1)），同时用 Zod 校验把单次请求的 ID 列表长度硬封顶在 100',
          feedback: '完美双保险：复杂度降阶 + 入口尺寸硬约束！',
        },
        {
          id: 'opt-more-cpu',
          label: '不做任何改动，直接花 4 倍价钱买更大核数服务器',
          feedback: '平方复杂度面前加几核 CPU 依然只需要翻倍长度输入就能照样打死。',
        },
      ],
      answer: 'opt-set-plus-limit',
    },
  ],
  review: {
    prompt: '回顾 Big-O 核心工程敏感度：',
    checklist: ['认出隐含循环内线性搜索/头删操作', '在外部入口对输入规模设防防止 AC-DoS'],
    questions: [
      {
        id: 'q-complexity-order',
        prompt: '当数据量 $n = 100,000$ 时，下面哪个时间复杂度在普通服务端几乎肯定触发超时？',
        options: [
          {
            id: 'a-n2',
            label: 'O(n^2)（约 10^10 次操作）',
            feedback: '准确！100 亿次操作即便在优化过的运行时里也需要数秒到数十秒。',
          },
          {
            id: 'a-nlogn',
            label: 'O(n log n)（约 170 万次操作）',
            feedback: 'n log n 在 10 万级别通常几十毫秒即可完成。',
          },
        ],
        answer: 'a-n2',
      },
      {
        id: 'q-shift-cost',
        prompt: '为什么 Python `list.pop(0)` 和 JS `array.shift()` 不该放在大队列热点循环里？',
        options: [
          {
            id: 'a-move',
            label: '连续内存头部删走元素后，后续全部要素都必须向前搬移一格（单次 O(n)）',
            feedback: '精准！请用专门双端队列 deque 或环形索引指针替代。',
          },
          { id: 'a-gc', label: '因为会立刻触发磁盘 IO', feedback: '这是纯内存元素连续搬移代价。' },
        ],
        answer: 'a-move',
      },
    ],
  },
  evidence: {
    task: '跑通 25,000 条交集计算双语代码，证明时间显著低于 O(n^2) 阈值。',
    checklist: ['Python / JS 在 25k 数据规模均 < 0.2s 通过', '写出至少两条隐蔽 O(n^2) 代码陷阱'],
  },
  sources: ['python-docs', 'system-design-primer'],
  updatedAt: '2026-12-17',
};

export default lesson;
