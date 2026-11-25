import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'sorting-quicksort-mergesort',
  scenario:
    '商品列表先按“下单时间从早到晚”排好序，运营又点了一下“按商品价格升序排列”，要求**价格相同的商品必须保持原来的下单先后顺序不要乱**。结果有人手写了一版普通快排，发现同样卖 99 元的两件商品先后顺序全打乱了！',
  objectives: [
    {
      text: '分清快速排序（平均快、原地少内存但不稳定）、归并排序（永远 O(n log n) 且严格稳定）以及冒泡/插入排序的适用场景',
      evidence: '识别“稳定排序”在多条件列表排序中的工程意义',
    },
    {
      text: '掌握分治思想（大列表拆半分别排好再合并），并用 Python/JS 亲手实现归并排序和按价格+原始顺序的多键稳定排',
      evidence: '独立编写归并排序递归+合并函数并通过乱序、重复元素测试',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '把一个“已经按时间排好序”的订单数组直接丢给 Python `.sort(key=lambda x: x["price"])` 或现代浏览器的 JS `.sort((a, b) => a.price - b.price)`，价格相同的订单会保持原来的时间顺序吗？',
      options: [
        {
          id: 'modern-timsort-stable',
          label:
            '会保持！Python（Timsort）与现代 ES2019+ 规范要求 `.sort()` 必须是稳定排序（Stable Sort）',
          feedback:
            '非常准确！所以实战里常用“先按次要字段排，再按主要字段稳定排”或者写成元组/多条件比较器；不过如果是老手写快排就没有稳定性保障。',
        },
        {
          id: 'always-random-shuffle',
          label: '不会，内置排序一定会把同价订单随机打乱',
          feedback:
            '现代 Python 的 Timsort 和现代 JS 规范都保证了排序稳定性（相同键的相对顺序不变）。',
        },
      ],
      answer: 'modern-timsort-stable',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '扑克牌分堆比喻：分治砍半排好再拉链合并（归并）vs 找基准左右分拨（快排）',
      blocks: [
        {
          type: 'text',
          text: '如果让你整理一万张打乱的扑克牌，全堆一起一张张插进去（O(n²)）要排到天黑；**分治算法（Divide and Conquer）** 让难度瞬间降维：',
        },
        {
          type: 'compare',
          left: {
            title: '快速排序 Quicksort（挑标兵分拨）',
            items: [
              '随便选个基准数 pivot，比它小的丢左边、比它大的丢右边，两边递归',
              '平均时间 O(n log n) 且原地交换几乎不占额外内存',
              '坑：若每次选到最小/最大值（已排好序的数组选第一个当标兵）会退化成 O(n²)，且会打乱相同值原顺序（不稳定）',
            ],
          },
          right: {
            title: '归并排序 Mergesort（对半砍再归并）',
            items: [
              '把数组对半切开，左半排好、右半排好，再用前面学过的双指针像拉链一样合起来',
              '最坏情况下依然死守 O(n log n)，而且**严格稳定**（遇到相等优先取左边的）',
              '适合外部大文件分块排序、链表排序以及要求严格稳定的场合',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'tip',
          text: '顺便长个见识：Python 的 **`sorted() / .sort()`** 用的是 **Timsort**——本质就是把“本来就局部有序的小段找出来，再拿归并合并”的天才混合算法，实际业务几乎无人手写替代它，但自己手写一次归并是吃透分治递归的最佳台阶！',
        },
      ],
    },
    {
      id: 'incident',
      kind: 'incident',
      title: '线上排障：为什么用户按“时间有序列表”传进自研快排接口后超时 15 秒？',
      prompt:
        '某数据接口用了自己手写的简化快排 `quicksort(arr)`，固定选第一个元素 `arr[0]` 做基准 `pivot`。结果收到已经按 ID 升序排列的 3 万条数据时直接栈溢出/超时。看日志定位原因：',
      service: 'sort-worker',
      metrics: [
        { label: '输入有序数组长度', value: '30,000 条', tone: 'warn' },
        { label: '递归深度', value: '30,000 层（爆栈！）', tone: 'error' },
      ],
      logs: [
        {
          time: '18:01:00',
          level: 'INFO',
          message: 'sorting pre-sorted 30k records picking pivot=arr[0]',
        },
        {
          time: '18:01:01',
          level: 'WARN',
          message: 'partition left=0 right=29999 (unbalanced split)',
        },
        {
          time: '18:01:02',
          level: 'ERROR',
          message: 'RecursionError: maximum recursion depth exceeded',
        },
      ],
      options: [
        {
          id: 'sorted-worst-case',
          label:
            '拿已排好序数组的首元素做基准，每次只能切掉 1 个元素，树深退化成 3 万层和 O(n²)！随机选基准或用归并/内置 sort 才不会退化',
          feedback:
            '满分破案！固定取首/尾作基准遇到几乎有序的数据是快排经典最坏情况，工程里用随机基准（Randomized Quicksort）或归并直接免疫！',
        },
        {
          id: 'too-many-ints',
          label: '因为 3 万个整数超过了 64 位内存上限',
          feedback: '3 万个数字才几百 KB，真正打爆调用栈的是“每次划分完全偏斜”引起的 3 万层递归！',
        },
      ],
      answer: 'sorted-worst-case',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '双语实战：亲手实现稳定归并排序（Merge Sort）',
      prompt:
        '使用分治思想实现 `mergeSortByKey(items)`：每项为 `{ id, score }` 对象。要求按 `score` **从低到高升序**排列并返回一个新数组；最关键的是：**当两个对象 `score` 相等时，必须保持原输入里的相对前后顺序（稳定排序）**，并且不可调用内置 `.sort()`。',
      starter:
        'function mergeSortByKey(items) {\n  if (items.length <= 1) return items.slice();\n  // 拆半递归并用双指针稳定合并（注意 left[i].score <= right[j].score 时优先取 left！）\n  return items;\n}',
      tests:
        "__run('正确排序且严格保持同分对象的原始相对顺序', () => {\n  const input = [\n    { id: 'first-10', score: 10 },\n    { id: 'only-5', score: 5 },\n    { id: 'second-10', score: 10 },\n    { id: 'only-20', score: 20 },\n  ];\n  const out = mergeSortByKey(input);\n  assert.deepEqual(out.map((x) => x.id), ['only-5', 'first-10', 'second-10', 'only-20']);\n});\n__run('处理空数组与逆序数组且不修改原数组', () => {\n  const raw = [{ id: 'b', score: 2 }, { id: 'a', score: 1 }];\n  assert.deepEqual(mergeSortByKey([]), []);\n  assert.deepEqual(mergeSortByKey(raw).map((x) => x.id), ['a', 'b']);\n  assert.equal(raw[0].id, 'b');\n});",
      hints: [
        '分：`const mid = Math.floor(items.length / 2); const left = mergeSortByKey(items.slice(0, mid)); const right = mergeSortByKey(items.slice(mid));`',
        '合：`while (i < left.length && j < right.length)`，关键细节：条件写 **`left[i].score <= right[j].score`**（带等号优先拿左半边！），这样相等键永远不会颠倒顺序！',
      ],
      solution:
        'function mergeSortByKey(items) {\n  if (items.length <= 1) return items.slice();\n  const mid = Math.floor(items.length / 2);\n  const left = mergeSortByKey(items.slice(0, mid));\n  const right = mergeSortByKey(items.slice(mid));\n  const merged = [];\n  let i = 0;\n  let j = 0;\n  while (i < left.length && j < right.length) {\n    if (left[i].score <= right[j].score) {\n      merged.push(left[i++]);\n    } else {\n      merged.push(right[j++]);\n    }\n  }\n  while (i < left.length) merged.push(left[i++]);\n  while (j < right.length) merged.push(right[j++]);\n  return merged;\n}',
      python: {
        starter:
          'def merge_sort_by_key(items):\n    if len(items) <= 1:\n        return list(items)\n    # 对半拆分，并用 <= 保证相同 score 时优先取左半部分实现稳定排序\n    return list(items)',
        tests:
          "__run('正确排序且严格保持同分记录原始顺序', lambda: assert_eq(\n    [x['id'] for x in merge_sort_by_key([\n        {'id': 'first-10', 'score': 10},\n        {'id': 'only-5', 'score': 5},\n        {'id': 'second-10', 'score': 10},\n        {'id': 'only-20', 'score': 20},\n    ])],\n    ['only-5', 'first-10', 'second-10', 'only-20'],\n))\n__run('处理空列表与不改动原输入', lambda: (\n    assert_eq(merge_sort_by_key([]), []),\n    assert_eq([x['id'] for x in merge_sort_by_key([{'id': 'b', 'score': 2}, {'id': 'a', 'score': 1}])], ['a', 'b']),\n))",
        solution:
          "def merge_sort_by_key(items):\n    if len(items) <= 1:\n        return list(items)\n    mid = len(items) // 2\n    left = merge_sort_by_key(items[:mid])\n    right = merge_sort_by_key(items[mid:])\n    merged = []\n    i = j = 0\n    while i < len(left) and j < len(right):\n        if left[i]['score'] <= right[j]['score']:\n            merged.append(left[i])\n            i += 1\n        else:\n            merged.append(right[j])\n            j += 1\n    merged.extend(left[i:])\n    merged.extend(right[j:])\n    return merged",
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看前文说清楚：1）什么是排序的“稳定性”，为什么多列筛选表格很看重它？2）快排什么时候会掉回 O(n²)，归并排序为什么不会？',
      checklist: [
        '稳定性指比较键相等的两条记录排序后前后相对位置保持不变；归并合并时遇到相等优先取左半边元素即可保证稳定',
        '固定取首/尾作基准的快排遇到有序输入划分完全一边倒导致退化到 O(n²) 与栈溢出；归并强行按长度对半劈开，树高死锁在 log n',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '你要把数据库查出来的商品按“销量从高到低”排，如果销量一样，再按“上架时间从新到旧”排。',
      prompt: '用 Python `sorted()` 一句话怎么写最清晰稳妥？',
      options: [
        {
          id: 'tuple-sort-key',
          label:
            '用元组作 key：`sorted(items, key=lambda x: (-x["sales"], -x["created_ts"]))`（因为元组会先比第一项再比第二项）',
          feedback:
            '地道又简洁！Python 元组比较和 `sort` 稳定性结合起来能一行写出极其清晰的多级排序。',
        },
        {
          id: 'sort-primary-first',
          label: '先按主要字段销量排一次，再用不相关顺序重新排一次销量',
          feedback:
            '如果是分两次稳定排序，顺序必须是“先排次要字段，再稳定排主要字段”才有效，直接用复合 key 更直观不易错！',
        },
      ],
      answer: 'tuple-sort-key',
    },
  ],
  review: {
    prompt: '总结分治排序家族（快排 vs 归并 vs 内置 Timsort）的关键特性。',
    checklist: [
      '理解分治递推式树深 log n × 每层 O(n) = O(n log n)',
      '理解稳定性与多条件排序',
      '避免固定首尾基准的快排退化',
    ],
    questions: [
      {
        id: 'q1',
        prompt:
          '在只有“50 条几乎快排好序的局部新元素”的小数组中，为什么 Timsort 和插入排序往往跑得比复杂快排还要快？',
        options: [
          {
            id: 'small-nearly-sorted',
            label:
              '几乎有序时插入排序很少移动元素（接近 O(n)），而且没有递归划分与额外切片的固定开销',
            feedback:
              '非常懂底层常数的回答！工业排序（Timsort/Introsort）都在小切片时主动切回插入排序收尾。',
          },
          {
            id: 'insertion-is-nlogn',
            label: '因为插入排序最坏复杂度也是 O(n log n)',
            feedback:
              '插入排序最坏是 O(n²)，只是在“小规模”或“几乎已经有序”的数据上常数极小、接近 O(n)。',
          },
        ],
        answer: 'small-nearly-sorted',
      },
    ],
  },
  evidence: {
    task: '用自己的话解释 mergeSort 合并循环里 `<=` 和 `<` 的区别（哪怕只差一个等号）。',
    checklist: [
      '指出了写成 `<` 会在相等时先把右半边拿走',
      '从而破坏原本在左半边的元素靠前位置（失去稳定性）',
    ],
  },
  sources: ['python-docs'],
  updatedAt: '2026-11-25',
};

export default lesson;
