import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'heap-priority-queue',
  scenario:
    '运维同学想在监控面板上实时展示“过去一小时最慢的 10 个请求”。你写了个定时任务：把这一小时 500 万条访问日志全部读进列表，`sorted(logs, key=lambda r: r["ms"], reverse=True)[:10]`。本地 1 万条测试数据一秒就出结果；上线当晚，任务每次都要吃掉 6 GB 内存、跑 40 秒，最后和同一台机器上的 API 进程一起被 OOMKilled。更尴尬的是：为了 10 条结果，你给 500 万条数据排了个完整的序。',
  objectives: [
    {
      text: '理解二叉堆“只保证堆顶最小、不保证整体有序”的偏序结构，掌握数组下标 `2i+1 / 2i+2 / (i-1)//2` 上的上浮与下沉',
      evidence:
        '独立用 Python 3 / JS 手写 MinHeap 的 push / pop，并通过 2000 个随机数的堆排序一致性断言',
    },
    {
      text: '用容量为 K 的最小堆流式维护 Top-K，把内存从 O(n) 降到 O(K)、时间降到 O(n log K)，并避开元组比较的平局陷阱',
      evidence: '实现 top_k_slowest，在故障诊断与 Diff 中识别全量排序 OOM 与 `(ms, dict)` 平局崩溃',
    },
  ],
  activities: [
    {
      id: 'predict-topk-heap',
      kind: 'predict',
      title: '先猜一猜：从源源不断的日志流里留住最慢的 10 条，该用哪种堆？',
      prompt:
        '日志一条条流过来，总量 500 万条，你只想始终保留“耗时最大的 10 条”，内存里最多放 10 条左右。应该怎么做？',
      options: [
        {
          id: 'opt-max-heap-all',
          label: '把所有日志放进一个最大堆，最后弹出 10 次',
          feedback:
            '结果是对的，但最大堆要装下全部 500 万条，内存还是 O(n)。堆顶最大只是让“取最大”变快，没有解决“全都存着”的问题。',
        },
        {
          id: 'opt-min-heap-k',
          label:
            '维护一个最多 10 个元素的最小堆：堆顶是这 10 条里最快的“守门员”，新日志比守门员慢就把它替换掉',
          feedback:
            '完全正确！最小堆的堆顶就是进入 Top-10 的门槛。新元素只需和堆顶比一次：比门槛小直接丢弃，比门槛大就替换堆顶再下沉，单次 O(log K)，内存始终只有 K 条。',
        },
        {
          id: 'opt-sort-each',
          label: '每来一条就把它加进列表再整体排序，截取前 10 条',
          feedback: '每条都排一次序是 O(n · n log n) 级别的灾难，比一次性全量排序还慢。',
        },
      ],
      answer: 'opt-min-heap-k',
    },
    {
      id: 'explain-heap',
      kind: 'explain',
      title: '机制拆解：一座只管“谁在塔尖”的金字塔',
      blocks: [
        {
          type: 'text',
          text: '把最小堆想成一座金字塔擂台：规则只有一条——**每个人都不比自己脚下的两个人大**。所以塔尖一定是全场最小的，但第二层、第三层之间谁大谁小并不讲究。正因为只维护这一点点秩序，插入和弹出都只要 O(log n)，比维持整体有序（排序）便宜得多。',
        },
        {
          type: 'text',
          text: '金字塔其实就存在一个普通数组里，不需要指针：下标 `i` 的两个孩子在 `2i+1` 和 `2i+2`，父亲在 `(i-1)//2`。**push（上浮）**：新元素放到数组末尾，只要比父亲小就和父亲交换，一路往上爬。**pop（下沉）**：取走塔尖，把数组最后一个元素搬到塔尖，然后只要比较小的那个孩子大，就和它交换，一路往下沉。',
        },
        {
          type: 'flow',
          caption: '容量 K 的最小堆流式求 Top-K（最大的 K 个）',
          nodes: [
            '堆未满 K 个：直接 push',
            '堆已满：新元素 ≤ 堆顶（门槛）→ 丢弃',
            '新元素 > 堆顶 → heapreplace：替换堆顶并下沉',
            '流结束：堆里恰好是最大的 K 个，最后再对这 K 个排序输出',
          ],
        },
        {
          type: 'code',
          lang: 'py',
          caption: 'Python heapq 是最小堆；元组比较遇到平局会继续比下一个字段',
          code: 'import heapq\n\nheap = []\nheapq.heappush(heap, (950, 0, "/b"))  # (耗时, 序号, 路径)\nheapq.heappush(heap, (950, 1, "/d"))  # 耗时相同 → 比较序号，不会去比较后面的 dict/str\nfastest = heap[0]                      # 堆顶：当前最小（门槛）\nheapq.heapreplace(heap, (980, 2, "/x"))  # 弹出堆顶并放入新元素，一次下沉',
        },
        {
          type: 'compare',
          left: {
            title: '容量 K 的堆（Top-K / 调度器）',
            items: [
              '时间 O(n log K)，内存 O(K)，适合无限日志流',
              '定时任务调度：按到期时间建最小堆，堆顶就是最早该执行的任务',
              'Dijkstra 最短路、合并 K 个有序文件都靠它（阶段 5）',
            ],
          },
          right: {
            title: '全量排序 / 每次扫描',
            items: [
              '全量 sorted：O(n log n) 时间 + O(n) 内存，只为前几名',
              '每秒扫描全部任务找最早到期：O(n) 每次，任务一多 CPU 就满',
              '当 K 接近 n（例如要前 90%）时，直接排序反而更简单',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：1）**堆不是有序数组**：别直接遍历 `heap` 列表当成已排序结果，输出前要再排一次或依次弹出；2）堆不支持高效“按值查找 / 删除中间元素”，取消定时任务通常用“懒删除”（打标记，弹到堆顶时跳过）；3）Python `heapq` 只有最小堆，要最大堆就存负数；4）元组里放不可比较的对象（dict）时，平局会直接抛 `TypeError`，一定要插入自增序号作为第二个字段。',
        },
      ],
    },
    {
      id: 'sim-min-heap',
      kind: 'simulator',
      title: '推演：最小堆上浮，对照退化成无序数组',
      simulator: 'dsa-visualizer',
      presetId: 'dsa-heap',
      failureMode: 'dsa-heap-linear',
      prompt:
        '在常态最小堆中点击 push(0)，观察 0 如何上浮到堆顶；再切到故障注入重复操作，看数组失去堆序后堆顶不再是最小值。',
      explorationGoal: '确认堆只保证堆顶最值，上浮/下沉才能维持这个不变量。',
    },
    {
      id: 'incident-full-sort-oom',
      kind: 'incident',
      title: '故障诊断：“最慢 10 个请求”定时任务拖垮了整台机器',
      prompt: '结合指标与日志，选出最准确的根因与修复方向：',
      service: 'slow-log-report（每 5 分钟一次的 cron 任务）',
      metrics: [
        { label: '单次输入日志条数', value: '5,000,000', tone: 'warn' },
        { label: '任务峰值内存', value: '6.1 GB', tone: 'error' },
        { label: '单次耗时', value: '41 s', tone: 'error' },
        { label: '实际需要的结果条数', value: '10', tone: 'ok' },
        { label: '同机 API 进程', value: 'OOMKilled ×3', tone: 'error' },
      ],
      logs: [
        {
          time: '21:00:00',
          level: 'INFO',
          message: 'load_all_logs(): reading 5,000,000 rows into list',
        },
        { time: '21:00:19', level: 'INFO', message: 'sorted(logs, key=ms, reverse=True) started' },
        { time: '21:00:38', level: 'WARN', message: 'memory pressure: rss=6.1GB, swap in use' },
        { time: '21:00:40', level: 'ERROR', message: 'oom-kill: api-server (pid 1187) killed' },
        {
          time: '21:00:41',
          level: 'INFO',
          message: 'top10 ready (kept 10 of 5,000,000 sorted rows)',
        },
      ],
      options: [
        {
          id: 'opt-disk',
          label: '日志文件读取太慢，换 SSD 就好了',
          feedback: '读取 19 秒确实不快，但真正让机器崩溃的是把 500 万条全塞进内存再完整排序。',
        },
        {
          id: 'opt-heap-stream',
          label:
            '为了 10 条结果把 500 万条全部载入内存并完整排序；应改为逐行流式读取，用容量 10 的最小堆维护 Top-10',
          feedback:
            '完全正确！流式读取 + 容量 K 的最小堆，内存从 6 GB 降到只存 10 条，时间从 O(n log n) 降到 O(n log 10)，近似线性扫一遍。Python 里还可以直接用 `heapq.nlargest(10, stream, key=...)`。',
        },
        {
          id: 'opt-cron-less',
          label: '把定时任务从 5 分钟一次改成 1 小时一次',
          feedback: '频率降低只是让崩溃变少，每次运行仍然要 6 GB 内存，照样会杀掉同机进程。',
        },
      ],
      answer: 'opt-heap-stream',
    },
    {
      id: 'diff-heap-tie',
      kind: 'diff',
      title: '30 秒 PR Diff 排雷：Top-K 上线后偶发 TypeError',
      prompt:
        "AI 把定时任务改成了堆版本 Top-K，压测都过了。上线第二天凌晨偶发崩溃：`TypeError: '<' not supported between instances of 'dict' and 'dict'`。找出导致崩溃的片段：",
      prTitle: 'perf(report): stream top-k slow requests with heapq',
      hunks: [
        {
          id: 'hunk-guard',
          file: 'report/topk.py',
          header: '@@ -3,4 +3,7 @@ import heapq',
          lines: [
            { op: 'ctx', text: 'def top_k_slowest(stream, k):' },
            { op: 'add', text: '    if k <= 0:' },
            { op: 'add', text: '        return []' },
            { op: 'add', text: '    heap = []' },
          ],
          feedback: 'k ≤ 0 时提前返回空列表，防止后面对空堆取 heap[0]，这是正确的边界保护。',
        },
        {
          id: 'hunk-push',
          file: 'report/topk.py',
          header: '@@ -8,5 +8,7 @@ def top_k_slowest(stream, k):',
          lines: [
            { op: 'ctx', text: '    for log in stream:' },
            { op: 'add', text: '        heapq.heappush(heap, (log["ms"], log))' },
          ],
          feedback:
            '抓到了！当两条日志耗时相同（例如都是 950ms），元组会继续比较第二个字段——两个 dict 无法比较大小，直接抛 TypeError。压测数据耗时恰好各不相同所以没暴露。修复：放入自增序号 `(log["ms"], seq, log)`，平局时比序号就不会碰到 dict。',
        },
        {
          id: 'hunk-trim',
          file: 'report/topk.py',
          header: '@@ -11,4 +11,6 @@ def top_k_slowest(stream, k):',
          lines: [
            { op: 'add', text: '        if len(heap) > k:' },
            {
              op: 'add',
              text: '            heapq.heappop(heap)  # 踢掉当前最快的那条，堆里只留最慢的 k 条',
            },
          ],
          feedback: '超过 k 个就弹出堆顶（最小耗时），保证堆的大小始终不超过 k，这里逻辑正确。',
        },
      ],
      buggyHunk: 'hunk-push',
    },
    {
      id: 'code-heap-topk',
      kind: 'code',
      title: '动手编写：手写最小堆 + 流式 Top-K 最慢请求（Python / JS）',
      prompt:
        '实现两个部分：1）`MinHeap`：用数组 `data` 存储，`push(x)` 上浮、`pop()` 弹出并返回最小值（空堆返回 `None` / `null`）、`peek()` 查看堆顶（空堆同样返回空值）、`size()`。任意时刻都要满足父节点 ≤ 子节点。JS 版构造函数接收可选比较函数 `less(a, b)`，默认按数字大小比较。2）`top_k_slowest(records, k)` / `topKSlowest(records, k)`：`records` 是 `{path, ms}` 列表，返回耗时最大的 k 个请求的 `path`，按耗时从大到小排列；耗时相同则先出现的排前面；`k <= 0` 返回空列表。请用容量为 k 的堆实现，不要全量排序。',
      hints: [
        '上浮：新元素放在末尾，下标 i 的父亲是 (i - 1) // 2，比父亲小就交换，直到到达根或不再更小。',
        '下沉：把最后一个元素搬到根，比较左右孩子 2i+1 / 2i+2，和更小的那个交换，直到没有更小的孩子。',
        'Top-K 的堆顶应该是“最弱”的元素：耗时更小更弱；耗时相同时，出现得更晚的更弱。Python 可以用 `(ms, -idx, path)` 作为堆元素。',
      ],
      python: {
        starter: `import heapq


class MinHeap:
    def __init__(self) -> None:
        self.data: list[int] = []

    def push(self, x: int) -> None:
        # TODO: 放到末尾后上浮，维持父节点 <= 子节点
        self.data.append(x)

    def pop(self) -> int | None:
        # TODO: 取走根，把末尾元素搬到根后下沉；空堆返回 None
        return None

    def peek(self) -> int | None:
        return self.data[0] if self.data else None

    def size(self) -> int:
        return len(self.data)


def top_k_slowest(records: list[dict], k: int) -> list[str]:
    # TODO: 用容量为 k 的最小堆流式维护最慢的 k 条（下面是错误的“取前 k 条”写法）
    return [r["path"] for r in records[:k]]
`,
        tests: `import random

h = MinHeap()
for x in [5, 3, 8, 1, 9, 2, 7]:
    h.push(x)
assert h.peek() == 1, "堆顶必须是最小值"
assert h.size() == 7
for i in range(len(h.data)):
    for c in (2 * i + 1, 2 * i + 2):
        if c < len(h.data):
            assert h.data[i] <= h.data[c], "堆序被破坏：父节点必须 <= 子节点"
assert [h.pop() for _ in range(7)] == [1, 2, 3, 5, 7, 8, 9]
assert h.pop() is None and h.peek() is None, "空堆 pop / peek 应返回 None"

rng = random.Random(42)
nums = [rng.randint(-1000, 1000) for _ in range(2000)]
h2 = MinHeap()
for x in nums:
    h2.push(x)
assert [h2.pop() for _ in range(len(nums))] == sorted(nums), "依次弹出应得到升序序列"

logs = [
    {"path": "/a", "ms": 120},
    {"path": "/b", "ms": 950},
    {"path": "/c", "ms": 430},
    {"path": "/d", "ms": 950},
    {"path": "/e", "ms": 80},
    {"path": "/f", "ms": 610},
]
assert top_k_slowest(logs, 3) == ["/b", "/d", "/f"]
assert top_k_slowest(logs, 0) == []
assert top_k_slowest(logs, 10) == ["/b", "/d", "/f", "/c", "/a", "/e"]
assert top_k_slowest([{"path": "/x", "ms": 5}, {"path": "/y", "ms": 5}], 1) == ["/x"], "平局时先出现的优先"
stream = [{"path": "/p" + str(i), "ms": (i * 37) % 1000} for i in range(50000)]
assert top_k_slowest(stream, 2) == ["/p27", "/p1027"]
`,
        solution: `import heapq


class MinHeap:
    def __init__(self) -> None:
        self.data: list[int] = []

    def push(self, x: int) -> None:
        self.data.append(x)
        i = len(self.data) - 1
        while i > 0:
            parent = (i - 1) // 2
            if self.data[parent] <= self.data[i]:
                break
            self.data[parent], self.data[i] = self.data[i], self.data[parent]
            i = parent

    def pop(self) -> int | None:
        if not self.data:
            return None
        top = self.data[0]
        last = self.data.pop()
        if self.data:
            self.data[0] = last
            n = len(self.data)
            i = 0
            while True:
                left, right = 2 * i + 1, 2 * i + 2
                smallest = i
                if left < n and self.data[left] < self.data[smallest]:
                    smallest = left
                if right < n and self.data[right] < self.data[smallest]:
                    smallest = right
                if smallest == i:
                    break
                self.data[i], self.data[smallest] = self.data[smallest], self.data[i]
                i = smallest
        return top

    def peek(self) -> int | None:
        return self.data[0] if self.data else None

    def size(self) -> int:
        return len(self.data)


def top_k_slowest(records: list[dict], k: int) -> list[str]:
    if k <= 0:
        return []
    heap: list[tuple[int, int, str]] = []
    for idx, rec in enumerate(records):
        item = (rec["ms"], -idx, rec["path"])
        if len(heap) < k:
            heapq.heappush(heap, item)
        elif item[:2] > heap[0][:2]:
            heapq.heapreplace(heap, item)
    heap.sort(key=lambda t: (-t[0], -t[1]))
    return [t[2] for t in heap]
`,
      },
      js: {
        starter: `class MinHeap {
  constructor(less = (a, b) => a < b) {
    this.less = less;
    this.data = [];
  }

  push(x) {
    // TODO: 放到末尾后上浮，维持父节点不大于子节点
    this.data.push(x);
  }

  pop() {
    // TODO: 取走根，把末尾元素搬到根后下沉；空堆返回 null
    return null;
  }

  peek() {
    return this.data.length > 0 ? this.data[0] : null;
  }

  size() {
    return this.data.length;
  }
}

function topKSlowest(records, k) {
  // TODO: 用容量为 k 的最小堆流式维护最慢的 k 条（下面是错误的“取前 k 条”写法）
  return records.slice(0, k).map((r) => r.path);
}
`,
        tests: `function assertEq(actual, expected, msg) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(msg + ' | expected ' + JSON.stringify(expected) + ' got ' + JSON.stringify(actual));
  }
}

const h = new MinHeap();
for (const x of [5, 3, 8, 1, 9, 2, 7]) h.push(x);
assertEq(h.peek(), 1, '堆顶必须是最小值');
assertEq(h.size(), 7, 'size 应为 7');
for (let i = 0; i < h.data.length; i += 1) {
  for (const c of [2 * i + 1, 2 * i + 2]) {
    if (c < h.data.length && h.data[i] > h.data[c]) throw new Error('堆序被破坏：父节点必须不大于子节点');
  }
}
const popped = [];
for (let i = 0; i < 7; i += 1) popped.push(h.pop());
assertEq(popped, [1, 2, 3, 5, 7, 8, 9], '依次弹出应为升序');
assertEq([h.pop(), h.peek()], [null, null], '空堆 pop / peek 应返回 null');

let seed = 42;
const nextRand = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return (seed % 2001) - 1000;
};
const nums = [];
for (let i = 0; i < 2000; i += 1) nums.push(nextRand());
const h2 = new MinHeap();
for (const x of nums) h2.push(x);
const drained = [];
while (h2.size() > 0) drained.push(h2.pop());
assertEq(drained, [...nums].sort((a, b) => a - b), '2000 个随机数依次弹出应得到升序');

const logs = [
  { path: '/a', ms: 120 },
  { path: '/b', ms: 950 },
  { path: '/c', ms: 430 },
  { path: '/d', ms: 950 },
  { path: '/e', ms: 80 },
  { path: '/f', ms: 610 },
];
assertEq(topKSlowest(logs, 3), ['/b', '/d', '/f'], 'Top-3');
assertEq(topKSlowest(logs, 0), [], 'k 为 0');
assertEq(topKSlowest(logs, 10), ['/b', '/d', '/f', '/c', '/a', '/e'], 'k 大于长度');
assertEq(topKSlowest([{ path: '/x', ms: 5 }, { path: '/y', ms: 5 }], 1), ['/x'], '平局时先出现的优先');
const stream = [];
for (let i = 0; i < 50000; i += 1) stream.push({ path: '/p' + i, ms: (i * 37) % 1000 });
assertEq(topKSlowest(stream, 2), ['/p27', '/p1027'], '5 万条流式 Top-2');
`,
        solution: `class MinHeap {
  constructor(less = (a, b) => a < b) {
    this.less = less;
    this.data = [];
  }

  push(x) {
    const d = this.data;
    d.push(x);
    let i = d.length - 1;
    while (i > 0) {
      const parent = Math.floor((i - 1) / 2);
      if (!this.less(d[i], d[parent])) break;
      [d[i], d[parent]] = [d[parent], d[i]];
      i = parent;
    }
  }

  pop() {
    const d = this.data;
    if (d.length === 0) return null;
    const top = d[0];
    const last = d.pop();
    if (d.length > 0) {
      d[0] = last;
      let i = 0;
      for (;;) {
        const left = 2 * i + 1;
        const right = 2 * i + 2;
        let smallest = i;
        if (left < d.length && this.less(d[left], d[smallest])) smallest = left;
        if (right < d.length && this.less(d[right], d[smallest])) smallest = right;
        if (smallest === i) break;
        [d[i], d[smallest]] = [d[smallest], d[i]];
        i = smallest;
      }
    }
    return top;
  }

  peek() {
    return this.data.length > 0 ? this.data[0] : null;
  }

  size() {
    return this.data.length;
  }
}

function topKSlowest(records, k) {
  if (k <= 0) return [];
  const weaker = (a, b) => a.ms < b.ms || (a.ms === b.ms && a.idx > b.idx);
  const heap = new MinHeap(weaker);
  records.forEach((rec, idx) => {
    const item = { ms: rec.ms, idx, path: rec.path };
    if (heap.size() < k) {
      heap.push(item);
    } else if (weaker(heap.peek(), item)) {
      heap.pop();
      heap.push(item);
    }
  });
  const out = [];
  while (heap.size() > 0) out.push(heap.pop().path);
  return out.reverse();
}
`,
      },
    },
    {
      id: 'recall-heap',
      kind: 'recall',
      title: '遮蔽回忆：不看代码讲清堆的三条规则',
      prompt: '合上讲解，口头回答：',
      checklist: [
        '下标 i 的父亲和两个孩子分别在数组的哪个位置？',
        'push 为什么只需要上浮、pop 为什么要把最后一个元素搬到根再下沉？',
        '求“最大的 K 个”为什么用最小堆而不是最大堆？堆顶在这里扮演什么角色？',
        '`heapq` 放元组时为什么要插入自增序号？',
      ],
    },
    {
      id: 'transfer-scheduler',
      kind: 'transfer',
      title: '跨情境迁移：定时提醒服务',
      scenario:
        '你在做一个“到点提醒”服务，内存里有 20 万个待触发的提醒，每个都有到期时间。现在的实现是：每秒遍历全部 20 万个提醒，找出已到期的执行。CPU 长期 70%，而且用户还能随时取消提醒。',
      prompt: '最合适的改造方向是？',
      options: [
        {
          id: 'opt-min-heap-lazy',
          label:
            '按到期时间建最小堆：每秒只看堆顶，到期就弹出执行，直到堆顶未到期；取消时只打“已取消”标记，弹到时跳过',
          feedback:
            '完全正确！每秒只处理真正到期的那几个，单次弹出 O(log n)。取消用懒删除，避免在堆中间查找删除。真实系统里的定时器（时间轮、优先队列）都是这个思路。',
        },
        {
          id: 'opt-sorted-list',
          label: '维护一个按到期时间排好序的数组，新提醒用 insert 插入正确位置',
          feedback:
            '查最早到期很快，但每次在数组中间插入都要搬移后面所有元素，是 O(n)；20 万个提醒频繁新增时依然很慢。',
        },
        {
          id: 'opt-more-cpu',
          label: '改成每 10 秒遍历一次，降低 CPU',
          feedback:
            'CPU 是降了，但提醒最多会晚 10 秒触发，用户体验变差，而且问题规模一大照样扛不住。',
        },
      ],
      answer: 'opt-min-heap-lazy',
    },
  ],
  review: {
    prompt: '总结二叉堆与优先队列的要点：',
    checklist: [
      '堆只保证堆顶最值，不保证整体有序；push / pop 都是 O(log n)',
      '求最大的 K 个用容量 K 的最小堆，堆顶就是入选门槛；时间 O(n log K)、内存 O(K)',
      '元组入堆要加自增序号防平局比较不可比较对象；取消元素用懒删除',
    ],
    questions: [
      {
        id: 'q-heap-index',
        prompt: '用数组存储的二叉堆中，下标 5 的元素的父节点下标是多少？',
        options: [
          {
            id: 'a-two',
            label: '2，因为 (5 - 1) // 2 = 2',
            feedback: '正确！下标 2 的两个孩子正是 5 和 6。',
          },
          {
            id: 'a-ten',
            label: '10，因为 5 × 2 = 10',
            feedback:
              '那是往下找孩子的方向（2i+1 = 11、2i+2 = 12），而且算法也不对；找父亲要用 (i - 1) // 2。',
          },
        ],
        answer: 'a-two',
      },
      {
        id: 'q-heap-not-sorted',
        prompt:
          '同事把 `heapq` 维护的列表 `heap` 直接 `return heap` 作为“按耗时排好序的 Top-K”。会怎样？',
        options: [
          {
            id: 'a-not-sorted',
            label: '只有 heap[0] 保证是最小的，其余元素顺序不确定，面板上的排名会是乱的',
            feedback: '正确！堆是偏序结构，输出前要对这 K 个元素再排一次序，或依次弹出。',
          },
          {
            id: 'a-sorted',
            label: '没问题，heapq 内部始终保持列表升序',
            feedback: 'heapq 只维护“父 ≤ 子”，例如 [1, 5, 2, 9, 6] 就是合法的堆但并不有序。',
          },
        ],
        answer: 'a-not-sorted',
      },
    ],
  },
  evidence: {
    task: '跑通 Python 3 与 JS 双轨 MinHeap + Top-K 测试，并写下把全量排序改成流式堆后内存与时间复杂度的前后对比。',
    checklist: [
      'MinHeap 堆序检查、2000 个随机数弹出升序、空堆返回空值全部通过',
      'top_k_slowest 平局顺序、k=0、k 大于长度、5 万条流式输入全部通过',
      '能解释 `(ms, dict)` 入堆为何会在平局时抛 TypeError',
    ],
  },
  sources: ['python-docs', 'system-design-primer'],
  updatedAt: '2026-12-17',
};

export default lesson;
