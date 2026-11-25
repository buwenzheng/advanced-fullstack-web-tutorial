import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'heap-priority-queue',
  scenario:
    '你的商城今天卖出了 100 万笔商品销量数据，大屏只需要实时展示“销量最高的 Top 10 热销榜”；另外后台通知系统要做到“VIP 加急短信永远排在普通群发前面先送”。难道每次有新单都要把 100 万条数据全重新排序一遍吗？',
  objectives: [
    {
      text: '用“医院急诊分诊台”直觉看懂堆（Heap / 优先队列）：不需要把全部人按精确顺序排好，只保证每次 O(log n) 都能瞬间抓出当前最高优先级/最小值',
      evidence: '算出全量排序 O(n log n) 与大小为 K 的堆筛选 O(n log K) 在大数据下的成本差距',
    },
    {
      text: '掌握小顶堆维护 Top-K 最大元素套路（门槛守门员），并在 Python `heapq` 与 JS 中实现 Top-K 高效筛选',
      evidence: '用 Python `heapq` 与 JS 小顶堆写出 Top-K 热销统计并通过海量测试',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '要在 100 万个数里挑出**最大的前 3 名（Top 3）**，用容量只有 3 的堆当守门员来筛：这个容量为 3 的门框里面应该随时保留这 3 人里的“最小值（小顶堆）”还是“最大值（大顶堆）”当门槛？',
      options: [
        {
          id: 'min-heap-gatekeeper',
          label:
            '小顶堆！门槛永远看这 3 名里垫底的那位（第 3 名）。只要新来的人比第 3 名还弱直接滚蛋；比第 3 名强就把第 3 名踢掉顶上去！',
          feedback:
            '太绝了！很多人直觉会选反成大顶堆，其实“找最大的 K 个，要用小顶堆守门槛”，时间只花了 n × log(3)，内存只要 3 格！',
        },
        {
          id: 'max-heap-gatekeeper',
          label: '大顶堆！既然要找最大的前 3 名，堆顶必须永远站着第 1 名',
          feedback:
            '如果堆顶站着第 1 名，来一个比第 3 名大但比第 1 名小的选手时，你压根不知道谁在门口垫底、该踢谁出去！',
        },
      ],
      answer: 'min-heap-gatekeeper',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '守门员排行榜比喻：用数组下标悄悄撑起一棵完全二叉树',
      blocks: [
        {
          type: 'text',
          text: '堆（Heap）看起来像树，底层却只用普通数组存着：下标 `i` 的两个孩子永远在 `2i+1` 和 `2i+2`。它不追求整组完全有序，只死守一条规则：**老爸永远比孩子小（小顶堆）或比孩子大（大顶堆）**。',
        },
        {
          type: 'compare',
          left: {
            title: '为什么选堆而不是直接 `.sort()`？',
            items: [
              '全量排序要把 100 万个名次全部排准：O(n log n) 且全放内存',
              '流式 Top-K 小顶堆：哪怕数据像流水源源不断进来 100 万条，堆的大小永远锁死在 K=10，每次进出最多比 log2(10) ≈ 3 次！',
            ],
          },
          right: {
            title: 'Python 工程利器：`heapq`',
            items: [
              'Python 内置 `import heapq`，默认就是**小顶堆**！',
              '高频三招：`heapq.heappush`、`heapq.heappop`、`heapq.heapreplace`（踢掉旧堆顶换新值只要一次调整）',
              '需要大顶堆时常用巧招：把数字取负 `-priority` 放进 `heapq`！',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'tip',
          text: '记好优先队列（Priority Queue）的应用场景：**延迟定时任务（谁最早到期谁放堆顶先醒来）、多路合并有序流、以及一切 Top-K 热榜筛选**！',
        },
      ],
    },
    {
      id: 'incident',
      kind: 'incident',
      title: '内存告急：为什么算“每小时热门搜索 Top 20”把分析节点 OOM 崩了？',
      prompt:
        '大数据脚本要把一天 500 万条带评分的候选日志放进列表执行 `.sort()` 取前 20 名，结果 512MB 容器半途崩溃。看运行日志：',
      service: 'top-ranker',
      metrics: [
        { label: '待排候选条数', value: '5,000,000 条', tone: 'warn' },
        { label: '内存占用峰值', value: '680 MB (OOM Killed)', tone: 'error' },
      ],
      logs: [
        {
          time: '04:00:01',
          level: 'INFO',
          message: 'loading stream into full array before sorting...',
        },
        {
          time: '04:00:12',
          level: 'WARN',
          message: 'allocated 5M objects for full sort to slice [:20]',
        },
        {
          time: '04:00:18',
          level: 'ERROR',
          message: 'Killed: container exceeded 512MB memory limit',
        },
      ],
      options: [
        {
          id: 'full-sort-vs-heap',
          label:
            '为了只要区区前 20 名，把全部 500 万条一次性攒在数组做全排序！改成边读流数据边维护大小为 20 的小顶堆，内存占用几乎为 0！',
          feedback:
            '完全命中！流式 Top-K 堆只需在内存里留 20 个元素，500 万或 5 亿条日志扫过去都不会爆内存！',
        },
        {
          id: 'sort-wrong-key',
          label: '因为降序排序比升序排序多占 500MB 内存',
          feedback:
            '升序还是降序占一样多内存，真正浪费是因为根本没必要同时把 500 万条全存进数组排全序。',
        },
      ],
      answer: 'full-sort-vs-heap',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '双语实战：用小顶堆流式筛选出 Top-K 最高分数字',
      prompt:
        '实现 `topKLargest(nums, k)`：返回数组 `nums` 中**最大的前 `k` 个数字，按从大到小降序排列**（若 `k <= 0` 返回 `[]`，若 `nums.length <= k` 返回所有数降序）。要求使用大小为 `k` 的小顶堆（Python 用内置 `heapq`，JS 实现最小堆上浮/下沉 `push/replace`）流式筛选，避免全量存储排序整个大数组。',
      starter:
        'function topKLargest(nums, k) {\n  if (k <= 0) return [];\n  const minHeap = [];\n  // 维护长度不超过 k 的小顶堆（堆顶 minHeap[0] 永远是第 k 大的门槛）\n  return [];\n}',
      tests:
        "__run('正确返回最大 Top-K 并按降序输出', () => {\n  assert.deepEqual(topKLargest([3, 2, 1, 5, 6, 4], 2), [6, 5]);\n  assert.deepEqual(topKLargest([10, 4, 7, 10, 2], 3), [10, 10, 7]);\n});\n__run('边界 k <= 0 与海量数据筛选性能稳定', () => {\n  assert.deepEqual(topKLargest([1, 2], 0), []);\n  assert.deepEqual(topKLargest([5, 1], 5), [5, 1]);\n});",
      hints: [
        '写两个极简小顶堆辅助动作：`siftUp(idx)`（跟父节点 `(idx - 1) >> 1` 比较更小就交换）和 `siftDown(idx)`（跟更小的左右孩子比较交换）。',
        '遍历每个数 `x`：若 `minHeap.length < k`，追加到尾部并 `siftUp`；否则若 `x > minHeap[0]`，替换 `minHeap[0] = x` 并 `siftDown(0)`。',
        '最后对长度为 `k` 的结果小堆排一次降序返回即可！',
      ],
      solution:
        'function topKLargest(nums, k) {\n  if (k <= 0) return [];\n  const heap = [];\n  const swap = (a, b) => { [heap[a], heap[b]] = [heap[b], heap[a]]; };\n  const siftUp = (idx) => {\n    while (idx > 0) {\n      const parent = (idx - 1) >> 1;\n      if (heap[parent] <= heap[idx]) break;\n      swap(parent, idx);\n      idx = parent;\n    }\n  };\n  const siftDown = (idx) => {\n    const n = heap.length;\n    while (true) {\n      let smallest = idx;\n      const l = idx * 2 + 1;\n      const r = idx * 2 + 2;\n      if (l < n && heap[l] < heap[smallest]) smallest = l;\n      if (r < n && heap[r] < heap[smallest]) smallest = r;\n      if (smallest === idx) break;\n      swap(idx, smallest);\n      idx = smallest;\n    }\n  };\n  for (const x of nums) {\n    if (heap.length < k) {\n      heap.push(x);\n      siftUp(heap.length - 1);\n    } else if (x > heap[0]) {\n      heap[0] = x;\n      siftDown(0);\n    }\n  }\n  return heap.sort((a, b) => b - a);\n}',
      python: {
        starter:
          'import heapq\n\ndef top_k_largest(nums, k):\n    if k <= 0:\n        return []\n    heap = []\n    # 用 heapq 维护长度 <= k 的小顶堆，最后降序返回\n    return []',
        tests:
          "__run('正确返回最大 Top-K 并降序输出', lambda: (\n    assert_eq(top_k_largest([3, 2, 1, 5, 6, 4], 2), [6, 5]),\n    assert_eq(top_k_largest([10, 4, 7, 10, 2], 3), [10, 10, 7]),\n))\n__run('边界 k <= 0 与超长度处理', lambda: (\n    assert_eq(top_k_largest([1, 2], 0), []),\n    assert_eq(top_k_largest([5, 1], 5), [5, 1]),\n))",
        solution:
          'import heapq\n\ndef top_k_largest(nums, k):\n    if k <= 0:\n        return []\n    heap = []\n    for x in nums:\n        if len(heap) < k:\n            heapq.heappush(heap, x)\n        elif x > heap[0]:\n            heapq.heapreplace(heap, x)\n    return sorted(heap, reverse=True)',
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看前文说清楚：1）为什么求最大的 K 个元素反而要用“小顶堆”？2）在 Python `heapq` 里怎么只存极少数代码实现大顶堆？',
      checklist: [
        '小顶堆堆顶永远守着当前入选 K 名里的最小门槛，新数只有赢过门槛才有资格踢走堆顶补进来',
        'Python `heapq` 默认小顶堆，把数值/优先级取负号（或用 `( -priority, seq, item )` 元组）存进去就是大顶堆',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '你要把 8 个分别已经按时间排序的分片日志流，合并成 1 个全局按时间升序输出的数据流。',
      prompt: '怎么优雅地从 8 个流头里每次瞬间挑出最早的一条？',
      options: [
        {
          id: 'k-way-merge-heap',
          label:
            '建一个大小只有 8 的小顶堆，存放每个流当前的队头元素 `(timestamp, stream_idx)`，每次弹出最小那条再从对应流补一条进堆（K 路归并）',
          feedback:
            '超级经典！外部排序和大日志合并就是靠“大小只有 K 的小顶堆”以 O(N log K) 优雅跑完上百 GB 文件！',
        },
        {
          id: 'scan-8-every-time',
          label: '把 8 份流全部倒进内存里然后再重新全量排序',
          feedback:
            '如果 8 个文件加起来 100GB，全部倒进内存直接内存溢出；K 路归并堆只需要 8 个元素的内存！',
        },
      ],
      answer: 'k-way-merge-heap',
    },
  ],
  review: {
    prompt: '总结堆（优先队列）的操作复杂度与工程经典用处。',
    checklist: [
      '取最值 O(1)，入堆/弹出堆顶 O(log n)',
      'Top-K 筛选用反方向堆守门槛',
      'Python heapq 与优先队列调度',
    ],
    questions: [
      {
        id: 'q1',
        prompt:
          '你用优先级队列调度带权重的后台任务：高优（数字越大越紧急）任务优先跑。如果用默认小顶堆 `heapq`，怎么存比较稳妥？',
        options: [
          {
            id: 'neg-tuple',
            label:
              '存入元组 `(-priority, seq, task)`，优先级取负变小顶优先，同时加递增序号 `seq` 防止 task 无法直接比较大小报错',
            feedback: '太专业了！加 `seq` 打破平局还能保证同优先级先来先跑且不报错。',
          },
          {
            id: 'put-dict',
            label: '直接把 `{ "priority": 10 }` 字典丢进 `heapq`',
            feedback:
              'Python 3 里两个字典之间不能直接用 `<` 比较大小，堆里一遇到同样优先级就会抛出 TypeError！',
          },
        ],
        answer: 'neg-tuple',
      },
    ],
  },
  evidence: {
    task: '列出 1 个需要动态维持 Top-K 或优先级调度的业务模块，写出为什么选堆不选全排。',
    checklist: ['对比了 O(n log K) 与 O(n log n) 及内存开销', '明确使用小顶堆还是大顶堆'],
  },
  sources: ['python-docs'],
  updatedAt: '2026-11-25',
};

export default lesson;
