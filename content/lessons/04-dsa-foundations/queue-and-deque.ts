import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'queue-and-deque',
  scenario:
    '你给图床写了个缩略图后台 Worker：上传接口把任务塞进进程内的 `tasks = []`，Worker 每次 `tasks.pop(0)`（JS 里是 `tasks.shift()`）取队头处理。平时风平浪静；双十一晚上 8 点活动开始，10 分钟涌进 180 万张图。队列没有上限，内存一路涨到 3.9 GB 被 `OOMKilled`；更诡异的是重启前 CPU 一直 100%，可每秒处理的图反而越来越少——因为每次从头部取一个元素，后面上百万个元素都要整体往前挪一格。等 Worker 终于处理到某张图时，用户早在 40 分钟前就关掉了页面。',
  objectives: [
    {
      text: '讲清无界队列为什么会把下游变慢转成内存爆炸，并用固定容量的环形缓冲区实现“满了就拒绝”的背压（Backpressure）',
      evidence:
        '独立用 Python 3 / JS 实现 O(1) 入队出队、满容返回 False 的 RingQueue，并通过绕圈复用槽位测试',
    },
    {
      text: '区分 `list.pop(0)` / `array.shift()` 的 O(n) 搬移代价与双端队列（deque）的 O(1) 两端操作，并用单调 deque 求滑动窗口最大值',
      evidence:
        '在 Diff 中找出漏掉“过期下标出队”的滑窗 Bug，并在 10 万规模输入上用 O(n) 解法通过断言',
    },
  ],
  activities: [
    {
      id: 'predict-pop-front',
      kind: 'predict',
      title: '先猜一猜：从 100 万长度的列表头部取 1 个元素要多久？',
      prompt:
        'Python 里 `tasks` 是一个装了 1,000,000 个任务的普通 list。执行一次 `tasks.pop(0)` 和执行一次 `tasks.pop()`（从尾部取）相比，代价差多少？',
      options: [
        {
          id: 'opt-same',
          label: '一样快，都是 O(1)：list 只是把“第一个”的标记往后挪一下',
          feedback:
            '这是最常见的误解。Python list 和 JS Array 底层是一段连续内存，下标 0 必须永远指向第一个元素。删掉头部后，剩下 999,999 个元素都要整体往前搬一格。',
        },
        {
          id: 'opt-front-on',
          label: '`pop(0)` 是 O(n)：要把后面 999,999 个元素整体前移；`pop()` 是 O(1)',
          feedback:
            '完全正确！单次搬移看着只有几毫秒，但 Worker 每取一个任务都搬一次，处理 n 个任务总共就是 O(n²)。队列越长越慢，越慢越积压，形成恶性循环。',
        },
        {
          id: 'opt-front-log',
          label: '`pop(0)` 是 O(log n)：底层会用二分查找定位第一个元素',
          feedback:
            '取第一个元素本身不需要查找，下标 0 一步就到。真正的代价来自“删掉后要把后面所有元素往前搬”，这是线性的。',
        },
      ],
      answer: 'opt-front-on',
    },
    {
      id: 'explain-queue-deque',
      kind: 'explain',
      title: '机制拆解：旋转寿司传送带与两头都能进出的“双端通道”',
      blocks: [
        {
          type: 'text',
          text: '**队列（Queue）**就是银行取号：先来的先办（FIFO，First In First Out）。问题不在“排队”这个规则，而在你用什么容器实现它。用普通数组实现时，取走队头相当于让整条队伍每个人都往前走一步，人越多越慢。',
        },
        {
          type: 'text',
          text: '**环形缓冲区（Ring Buffer）**像旋转寿司的传送带：盘子位置是固定的 N 个，`head` 指着下一个要被取走的盘子，新盘子放在 `(head + count) % N` 的空位上。取走一个盘子只需要把 `head` 往前转一格，谁都不用搬家，入队出队都是 O(1)。更重要的是，传送带只有 N 个位置——**满了就明确告诉上游“放不下了”**，这就是背压。',
        },
        {
          type: 'flow',
          caption: '有界环形队列的入队 / 出队指针流转',
          nodes: [
            'offer(x)：count == N ? 返回 False（背压）',
            '否则写入 buf[(head + count) % N]，count += 1',
            'poll()：count == 0 ? 返回 None',
            '否则取 buf[head]，head = (head + 1) % N，count -= 1',
          ],
        },
        {
          type: 'text',
          text: '**双端队列（deque）**是两头都能 O(1) 进出的通道，Python 用 `collections.deque`，JS 没有内置，可以用“数组 + 头尾两个下标”模拟。它的经典用法是**单调队列求滑动窗口最大值**：deque 里只存下标，且对应的值从队头到队尾单调递减。新元素进来时，把队尾所有比它小的“没希望的候选”弹掉；队头下标一旦滑出窗口就从队头弹掉。这样队头永远是当前窗口的最大值，每个下标最多进出一次，总共 O(n)。',
        },
        {
          type: 'code',
          lang: 'py',
          caption: 'Python：用 deque 替换 list.pop(0)',
          code: 'from collections import deque\n\ntasks = deque(maxlen=None)  # 注意：maxlen 满了会静默丢弃最旧元素，不是背压！\ntasks.append("job-1")       # 队尾入队 O(1)\njob = tasks.popleft()       # 队头出队 O(1)',
        },
        {
          type: 'compare',
          left: {
            title: '有界队列 + 背压（推荐）',
            items: [
              '内存上限可预测：最多 N 个任务',
              '满了立刻拒绝（返回 429 / 提示稍后重试 / 降级），上游能感知压力',
              '排队时间有上限，不会处理用户早已放弃的过期任务',
            ],
          },
          right: {
            title: '无界队列（常见翻车）',
            items: [
              '下游一慢，积压就变成内存爆炸，最后 OOM 连已排队的任务一起丢',
              '`pop(0)` / `shift()` 让出队变 O(n)，越积压越慢',
              '`deque(maxlen=N)` 满了静默丢最旧任务，丢了也没人知道',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：1）**别用无界队列“掩盖”下游变慢**——队列只能削峰，不能填谷，持续入大于出时，任何队列迟早会满，问题必须靠背压、限流或扩容解决；2）进程内队列重启即丢，跨进程或需要持久化的任务请用 Redis Stream / RabbitMQ / SQS 等真正的消息队列（阶段 7 会讲死信队列）；3）队列只有几十个元素时 `list.pop(0)` 完全没问题，别为了微优化牺牲可读性。',
        },
      ],
    },
    {
      id: 'sim-bounded-queue',
      kind: 'simulator',
      title: '推演：有界环形队列背压，对照无界头删',
      simulator: 'dsa-visualizer',
      presetId: 'dsa-queue',
      failureMode: 'dsa-queue-unbounded',
      prompt:
        '先在「常态：有界环形队列」入队直到容量满并观察拒绝；再切到故障注入，连续出队，记下 shift() 搬移次数和无界积压提示。',
      explorationGoal:
        '亲眼看到队列满时必须背压拒绝，以及无界队列用 pop(0)/shift() 出队会越积压越慢。',
    },
    {
      id: 'incident-unbounded-worker',
      kind: 'incident',
      title: '故障诊断：缩略图 Worker 越忙越慢，最后被 OOMKilled',
      prompt: '根据下面的监控指标和日志，判断这次事故的根本原因是什么？',
      service: 'thumbnail-worker（单进程，Python 3.12）',
      metrics: [
        { label: '队列长度 len(tasks)', value: '1,820,000 且持续上涨', tone: 'error' },
        { label: '进程内存 RSS', value: '3.9 GB → OOMKilled', tone: 'error' },
        { label: '每秒处理图片数', value: '从 85/s 降到 6/s', tone: 'error' },
        { label: '任务平均排队时间', value: '41 分钟', tone: 'warn' },
        { label: '下游对象存储延迟', value: 'P99 120ms（正常）', tone: 'ok' },
      ],
      logs: [
        { time: '20:00:03', level: 'INFO', message: 'promo started, upload QPS 3000' },
        {
          time: '20:02:41',
          level: 'WARN',
          message: 'tasks backlog=410000, enqueue never rejected',
        },
        {
          time: '20:05:10',
          level: 'WARN',
          message: 'py-spy top: 93% CPU in list.pop(0) <worker.py:58>',
        },
        {
          time: '20:08:22',
          level: 'WARN',
          message: 'processing job uploaded 38min ago, user session expired',
        },
        {
          time: '20:10:57',
          level: 'ERROR',
          message: 'Killed process 2231 (python) total-vm:4.1GB, OOM',
        },
        { time: '20:10:58', level: 'ERROR', message: '1,820,000 pending jobs lost on restart' },
      ],
      options: [
        {
          id: 'opt-storage-slow',
          label: '下游对象存储太慢，拖垮了 Worker',
          feedback:
            '对象存储 P99 只有 120ms，指标显示正常。真正吃掉 CPU 的是 `list.pop(0)`，而不是网络等待。',
        },
        {
          id: 'opt-unbounded-popfront',
          label:
            '无界队列从不拒绝入队导致内存失控，同时 `list.pop(0)` 的 O(n) 搬移让出队越来越慢，形成恶性循环',
          feedback:
            '完全正确！两个问题互相放大：积压越多，每次 pop(0) 搬得越多，处理越慢，积压更多。修复方向：换成有界环形队列或 deque，满了返回 429 让上游重试，并给任务设过期时间。',
        },
        {
          id: 'opt-need-more-ram',
          label: '机器内存太小，升级到 16 GB 就能解决',
          feedback:
            '加内存只是把 OOM 推迟几分钟。只要入队速度持续大于出队速度，无界队列迟早吃光任何内存，而且排队 40 分钟的任务处理完也没人要了。',
        },
      ],
      answer: 'opt-unbounded-popfront',
    },
    {
      id: 'diff-sliding-window',
      kind: 'diff',
      title: '30 秒 PR Diff 排雷：滑动窗口最大值为什么偶尔偏大？',
      prompt:
        'AI 写了一个“最近 k 秒内的最大 QPS”统计函数，用单调 deque 求滑动窗口最大值。压测时发现：流量回落后，面板上的“窗口最大值”仍然长时间停留在很久以前的峰值。找出有缺陷的片段：',
      prTitle: 'feat(metrics): sliding window max qps with monotonic deque',
      hunks: [
        {
          id: 'hunk-expire',
          file: 'metrics/window.py',
          header: '@@ -8,6 +8,8 @@ def max_sliding_window(nums, k):',
          lines: [
            { op: 'ctx', text: '    for i, x in enumerate(nums):' },
            { op: 'add', text: '        if dq and dq[0] < i - k - 1:' },
            { op: 'add', text: '            dq.popleft()' },
          ],
          feedback:
            '抓到了！窗口是 [i-k+1, i]，下标 ≤ i-k 就已经滑出窗口，条件应为 `dq[0] <= i - k`。这里写成 `< i - k - 1`，过期两格的旧峰值仍留在队头，于是面板一直显示早已过去的最大值。',
        },
        {
          id: 'hunk-monotonic',
          file: 'metrics/window.py',
          header: '@@ -11,6 +11,8 @@ def max_sliding_window(nums, k):',
          lines: [
            { op: 'add', text: '        while dq and nums[dq[-1]] <= x:' },
            { op: 'add', text: '            dq.pop()' },
            { op: 'add', text: '        dq.append(i)' },
          ],
          feedback:
            '这段维护单调递减是对的：队尾比新值小（或相等）的旧下标既更老又更小，永远不可能再成为最大值，可以放心弹掉。',
        },
        {
          id: 'hunk-collect',
          file: 'metrics/window.py',
          header: '@@ -15,5 +15,7 @@ def max_sliding_window(nums, k):',
          lines: [
            { op: 'add', text: '        if i >= k - 1:' },
            { op: 'add', text: '            out.append(nums[dq[0]])' },
          ],
          feedback: '窗口首次填满（i = k-1）后才开始输出，队头就是当前窗口最大值，这里没问题。',
        },
      ],
      buggyHunk: 'hunk-expire',
    },
    {
      id: 'code-ring-deque',
      kind: 'code',
      title: '动手编写：有界环形队列 + 单调 deque 滑窗最大值（Python / JS）',
      prompt:
        '实现两个部分：1）`RingQueue(capacity)`：底层数组长度固定为 capacity；`offer(x)` 满容返回 `False`（背压），否则入队返回 `True`；`poll()` 空队列返回 `None`（JS 为 `null`），否则返回最早入队的元素；`size()` 返回当前元素个数。多次绕圈后仍要保持先进先出。2）`max_sliding_window(nums, k)` / `maxSlidingWindow(nums, k)`：返回每个长度为 k 的窗口的最大值；`k <= 0` 或 `k > len(nums)` 时返回空列表。要求 O(n)，测试包含 10 万规模输入。',
      hints: [
        '环形队列只需 head 和 count 两个变量：写入位置是 `(head + count) % capacity`，出队后 `head = (head + 1) % capacity`。',
        '滑窗 deque 只存下标：先把滑出窗口的队头下标（`<= i - k`）弹掉，再把队尾值 `<= x` 的下标弹掉，最后把 i 放进队尾。',
        'JS 没有内置 deque，不要用 `shift()`：可以开一个数组，用 front / back 两个整数下标表示队头和队尾。',
      ],
      python: {
        starter: `from collections import deque


class RingQueue:
    def __init__(self, capacity: int) -> None:
        self.capacity = capacity
        self.buf: list[object] = [None] * capacity
        self.head = 0
        self.count = 0

    def offer(self, item: object) -> bool:
        # TODO: 满容返回 False（背压）；否则写入 (head + count) % capacity 槽位
        return False

    def poll(self) -> object:
        # TODO: 空队列返回 None；否则取出 head 槽位并让 head 环形前移
        return None

    def size(self) -> int:
        return self.count


def max_sliding_window(nums: list[int], k: int) -> list[int]:
    # TODO: deque 存下标并保持对应值单调递减，O(n) 求每个窗口最大值
    return []
`,
        tests: `q = RingQueue(3)
assert q.offer("a") and q.offer("b") and q.offer("c")
assert q.offer("d") is False, "满容必须返回 False 触发背压，而不是无限增长"
assert q.size() == 3
assert q.poll() == "a"
assert q.offer("d") is True, "出队腾出空位后应能复用环形槽位"
assert [q.poll(), q.poll(), q.poll()] == ["b", "c", "d"]
assert q.poll() is None, "空队列 poll 应返回 None"
assert q.size() == 0
for r in range(5):
    for j in range(3):
        assert q.offer(r * 10 + j)
    assert [q.poll() for _ in range(3)] == [r * 10, r * 10 + 1, r * 10 + 2], "绕圈后仍需保持 FIFO"
assert len(q.buf) == 3, "环形缓冲区底层数组长度必须固定为 capacity"

assert max_sliding_window([1, 3, -1, -3, 5, 3, 6, 7], 3) == [3, 3, 5, 5, 6, 7]
assert max_sliding_window([9, 8, 7, 6], 2) == [9, 8, 7]
assert max_sliding_window([4, 4, 4], 2) == [4, 4]
assert max_sliding_window([1, 2], 3) == []
assert max_sliding_window([5], 0) == []
big = [(i * 7919) % 100003 for i in range(100000)]
res = max_sliding_window(big, 1000)
assert len(res) == 99001
assert res[0] == max(big[:1000]) and res[-1] == max(big[-1000:])
`,
        solution: `from collections import deque


class RingQueue:
    def __init__(self, capacity: int) -> None:
        self.capacity = capacity
        self.buf: list[object] = [None] * capacity
        self.head = 0
        self.count = 0

    def offer(self, item: object) -> bool:
        if self.count == self.capacity:
            return False
        tail = (self.head + self.count) % self.capacity
        self.buf[tail] = item
        self.count += 1
        return True

    def poll(self) -> object:
        if self.count == 0:
            return None
        item = self.buf[self.head]
        self.buf[self.head] = None
        self.head = (self.head + 1) % self.capacity
        self.count -= 1
        return item

    def size(self) -> int:
        return self.count


def max_sliding_window(nums: list[int], k: int) -> list[int]:
    if k <= 0 or k > len(nums):
        return []
    dq: deque[int] = deque()
    out: list[int] = []
    for i, x in enumerate(nums):
        while dq and dq[0] <= i - k:
            dq.popleft()
        while dq and nums[dq[-1]] <= x:
            dq.pop()
        dq.append(i)
        if i >= k - 1:
            out.append(nums[dq[0]])
    return out
`,
      },
      js: {
        starter: `class RingQueue {
  constructor(capacity) {
    this.capacity = capacity;
    this.buf = new Array(capacity).fill(null);
    this.head = 0;
    this.count = 0;
  }

  offer(item) {
    // TODO: 满容返回 false（背压）；否则写入 (head + count) % capacity 槽位
    return false;
  }

  poll() {
    // TODO: 空队列返回 null；否则取出 head 槽位并让 head 环形前移
    return null;
  }

  size() {
    return this.count;
  }
}

function maxSlidingWindow(nums, k) {
  // TODO: 用数组 + front/back 下标模拟 deque，O(n) 求每个窗口最大值（不要用 shift）
  return [];
}
`,
        tests: `function assertEq(actual, expected, msg) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(msg + ' | expected ' + JSON.stringify(expected) + ' got ' + JSON.stringify(actual));
  }
}

const q = new RingQueue(3);
assertEq([q.offer('a'), q.offer('b'), q.offer('c')], [true, true, true], '前三个应入队成功');
assertEq(q.offer('d'), false, '满容必须返回 false 触发背压');
assertEq(q.size(), 3, 'size 应为 3');
assertEq(q.poll(), 'a', '应先出最早入队的 a');
assertEq(q.offer('d'), true, '出队腾出空位后应能复用环形槽位');
assertEq([q.poll(), q.poll(), q.poll()], ['b', 'c', 'd'], '绕圈后仍需 FIFO');
assertEq(q.poll(), null, '空队列 poll 应返回 null');
for (let r = 0; r < 5; r += 1) {
  for (let j = 0; j < 3; j += 1) {
    if (!q.offer(r * 10 + j)) throw new Error('第 ' + r + ' 圈入队失败');
  }
  assertEq([q.poll(), q.poll(), q.poll()], [r * 10, r * 10 + 1, r * 10 + 2], '多次绕圈需保持 FIFO');
}
assertEq(q.buf.length, 3, '底层数组长度必须固定为 capacity');

assertEq(maxSlidingWindow([1, 3, -1, -3, 5, 3, 6, 7], 3), [3, 3, 5, 5, 6, 7], '经典样例');
assertEq(maxSlidingWindow([9, 8, 7, 6], 2), [9, 8, 7], '递减序列');
assertEq(maxSlidingWindow([4, 4, 4], 2), [4, 4], '重复值');
assertEq(maxSlidingWindow([1, 2], 3), [], 'k 大于长度');
assertEq(maxSlidingWindow([5], 0), [], 'k 为 0');
const big = [];
for (let i = 0; i < 100000; i += 1) big.push((i * 7919) % 100003);
const res = maxSlidingWindow(big, 1000);
assertEq(res.length, 99001, '10 万规模输出长度');
assertEq(res[0], Math.max(...big.slice(0, 1000)), '首窗口最大值');
assertEq(res[res.length - 1], Math.max(...big.slice(-1000)), '末窗口最大值');
`,
        solution: `class RingQueue {
  constructor(capacity) {
    this.capacity = capacity;
    this.buf = new Array(capacity).fill(null);
    this.head = 0;
    this.count = 0;
  }

  offer(item) {
    if (this.count === this.capacity) return false;
    const tail = (this.head + this.count) % this.capacity;
    this.buf[tail] = item;
    this.count += 1;
    return true;
  }

  poll() {
    if (this.count === 0) return null;
    const item = this.buf[this.head];
    this.buf[this.head] = null;
    this.head = (this.head + 1) % this.capacity;
    this.count -= 1;
    return item;
  }

  size() {
    return this.count;
  }
}

function maxSlidingWindow(nums, k) {
  if (k <= 0 || k > nums.length) return [];
  const dq = new Array(nums.length);
  let front = 0;
  let back = 0;
  const out = [];
  for (let i = 0; i < nums.length; i += 1) {
    while (back > front && dq[front] <= i - k) front += 1;
    while (back > front && nums[dq[back - 1]] <= nums[i]) back -= 1;
    dq[back] = i;
    back += 1;
    if (i >= k - 1) out.push(nums[dq[front]]);
  }
  return out;
}
`,
      },
    },
    {
      id: 'recall-queue',
      kind: 'recall',
      title: '遮蔽回忆：不看讲解说清三件事',
      prompt: '合上上方讲解，用自己的话回答：',
      checklist: [
        '为什么 `list.pop(0)` / `array.shift()` 在大队列里是 O(n)，而环形队列出队是 O(1)？',
        '“满了就返回 False”比“无限往里塞”好在哪里？上游拿到 False 应该怎么做？',
        '单调 deque 求滑窗最大值时，队头和队尾分别在什么条件下弹出？',
        '`deque(maxlen=N)` 满了会发生什么？为什么它不等于背压？',
      ],
    },
    {
      id: 'transfer-backpressure',
      kind: 'transfer',
      title: '跨情境迁移：AI 对话接口的排队策略',
      scenario:
        '你的 AI 问答服务后端只能同时调用 20 路大模型接口。高峰期每秒涌入 200 个提问，同事提议：“把多出来的请求全部放进内存队列慢慢处理，用户总能等到答案。”',
      prompt: '哪种做法最符合本课的背压思想？',
      options: [
        {
          id: 'opt-unbounded',
          label: '同意：用无界队列全部接住，保证不丢任何一个请求',
          feedback:
            '入 200/s、出远小于 200/s 时，队列会无限增长；用户等 10 分钟后早已离开，你还在为他付模型费用，最后进程 OOM 连排队的请求一起丢。',
        },
        {
          id: 'opt-bounded-429',
          label:
            '设一个有界队列（如最多排 100 个）并给每个请求设等待超时；队满直接返回 429 + Retry-After，前端提示稍后重试',
          feedback:
            '完全正确！有界队列让内存和等待时间都有上限，429 把压力明确传回上游。被拒绝的用户可以马上重试或看到提示，而不是对着转圈等到超时。',
        },
        {
          id: 'opt-maxlen-drop',
          label: '用 `deque(maxlen=100)`，满了自动丢掉最早的请求',
          feedback:
            '静默丢弃最早的请求，那位等得最久的用户永远收不到答复，也收不到任何错误提示。背压的关键是“明确拒绝新请求”，而不是悄悄丢掉旧请求。',
        },
      ],
      answer: 'opt-bounded-429',
    },
  ],
  review: {
    prompt: '总结队列与双端队列的工程要点：',
    checklist: [
      '连续数组头部删除是 O(n)；队列请用环形缓冲区或 deque 做到 O(1) 出队',
      '生产环境的任务队列必须有界，满了明确拒绝并把压力传回上游',
      '单调 deque 只存下标：队头弹过期下标，队尾弹“更老又更小”的下标，总体 O(n)',
    ],
    questions: [
      {
        id: 'q-ring-index',
        prompt: '容量为 5 的环形队列，当前 head = 3、count = 4。下一个元素应写入哪个槽位？',
        options: [
          {
            id: 'a-slot-2',
            label: '槽位 2，因为 (3 + 4) % 5 = 2',
            feedback: '正确！写入位置 = (head + count) % capacity，绕过数组末尾回到开头复用空槽。',
          },
          {
            id: 'a-slot-7',
            label: '槽位 7，因为 3 + 4 = 7',
            feedback: '数组只有 0–4 五个槽位，必须取模绕回开头，这正是“环形”的含义。',
          },
          {
            id: 'a-full',
            label: '队列已满，无法写入',
            feedback: 'count = 4 < capacity = 5，还剩 1 个空位，可以写入。',
          },
        ],
        answer: 'a-slot-2',
      },
      {
        id: 'q-deque-pop-tail',
        prompt: '单调 deque 求滑窗最大值时，为什么可以放心弹掉队尾“值 ≤ 新元素”的下标？',
        options: [
          {
            id: 'a-never-max',
            label: '它们比新元素更早离开窗口、值又不比新元素大，之后任何窗口里都轮不到它们当最大值',
            feedback:
              '正确！新元素“更年轻又更强”，旧的小值从此再无出头之日，弹掉它们保证每个下标最多进出一次。',
          },
          {
            id: 'a-save-memory',
            label: '只是为了省内存，不弹也不影响结果',
            feedback: '不弹的话队头就不再保证是最大值，结果会出错，而且复杂度会退化。',
          },
        ],
        answer: 'a-never-max',
      },
    ],
  },
  evidence: {
    task: '跑通 Python 3 与 JS 双轨 RingQueue + 滑窗最大值测试，并能解释缩略图 Worker 事故中两个问题如何互相放大。',
    checklist: [
      'RingQueue 满容返回 False、绕圈复用槽位、空队列返回 None/null 全部通过',
      '10 万规模滑窗最大值在 O(n) 内通过断言',
      '能指出 `dq[0] <= i - k` 过期条件写错会导致什么现象',
    ],
  },
  sources: ['python-docs', 'system-design-primer'],
  updatedAt: '2026-12-17',
};

export default lesson;
