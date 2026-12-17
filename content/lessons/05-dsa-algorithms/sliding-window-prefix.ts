import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'sliding-window-prefix',
  scenario:
    '登录接口要限制“同一 IP 任意连续 60 秒内最多 20 次”。实现却把每次请求的时间戳推进数组，每次都从头扫描全部历史。流量上来后，限流检查本身变成 O(n) 热点，P99 比业务逻辑还慢。另一处报表要反复求区间和，每次都把区间重新加一遍。',
  objectives: [
    {
      text: '用滑动窗口维护连续区间，用前缀和把多次区间查询降成 O(1)',
      evidence: '双语实现窗口内最大请求数与前缀和区间查询，并通过边界测试',
    },
  ],
  activities: [
    {
      id: 'predict-rescan',
      kind: 'predict',
      title: '先猜一猜：每次都重扫历史时间戳，流量翻倍会怎样？',
      prompt:
        '窗口检查对长度为 n 的历史数组做线性扫描。QPS 升高导致 n 也升高时，限流模块耗时如何变化？',
      options: [
        {
          id: 'opt-quadratic',
          label: '单次检查 O(n)，请求次数也增加，总工作量近似按平方涨，最终自己把自己限死',
          feedback: '对。窗口算法必须让每次请求只做摊还常数或对数工作。',
        },
        {
          id: 'opt-linear-fine',
          label: '扫描很快，n 到几十万也可以忽略',
          feedback: '热点路径上的线性扫描会先于业务逻辑成为瓶颈。',
        },
      ],
      answer: 'opt-quadratic',
    },
    {
      id: 'explain-window',
      kind: 'explain',
      title: '机制拆解：窗口滑动与前缀和',
      blocks: [
        {
          type: 'text',
          text: '滑动窗口维护一个连续区间 `[left, right]`。右端纳入新事件，左端把已经滑出窗口的事件丢掉。队列或双端队列让“丢掉过期事件”不必重扫全部历史。前缀和则预处理 `prefix[i] = a[0] + ... + a[i-1]`，任意闭开区间和等于 `prefix[r] - prefix[l]`。前者适合在线流，后者适合静态数组上的多次查询。',
        },
        {
          type: 'compare',
          left: {
            title: '滑动窗口适合',
            items: [
              '连续子数组最长/最短、固定窗口计数',
              '按时间淘汰的限流：只保留窗口内事件',
              '每个元素进出窗口各一次，总体 O(n)',
            ],
          },
          right: {
            title: '前缀和适合',
            items: [
              '数组不再修改，却要回答很多次区间和',
              '预处理 O(n) 后每次查询 O(1)',
              '数组一旦更新，朴素前缀和要重算，需换树状数组等结构',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：1）窗口状态必须按租户/IP 隔离并设置最大事件数，否则单 key 的时间戳数组会变成内存泄漏；2）前缀和不能直接用于“边写边查且频繁改中间值”的在线数组。',
        },
      ],
    },
    {
      id: 'sim-window-queue',
      kind: 'simulator',
      title: '推演：窗口事件进出队列',
      simulator: 'dsa-visualizer',
      presetId: 'dsa-queue',
      failureMode: 'dsa-queue-unbounded',
      prompt:
        '观察有界队列如何拒绝继续堆积；再看无界头删如何搬移元素。对照限流窗口必须淘汰过期事件。',
      explorationGoal: '确认窗口实现要能丢掉过期事件，并且队列本身也要有上限。',
    },
    {
      id: 'code-window-prefix',
      kind: 'code',
      title: '动手：窗口峰值与区间和',
      prompt:
        '实现两个函数。1）`max_in_window(timestamps, window)` / `maxInWindow(timestamps, window)`：`timestamps` 已按非降序排列，单位秒；返回任意长度为 `window` 的左闭右开区间 `[t, t+window)` 内最多请求数。`window > 0`。2）`range_sum(prefix, left, right)` / `rangeSum(prefix, left, right)`：`prefix` 是长度为 `n+1` 的前缀和，`prefix[0]=0`，返回原数组半开区间 `[left, right)` 的和。',
      hints: [
        '右指针前进时，若 `timestamps[right] - timestamps[left] >= window` 就移动 left。',
        '区间和直接 `prefix[right] - prefix[left]`。',
      ],
      python: {
        starter: `def max_in_window(timestamps: list[int], window: int) -> int:
    return 0


def range_sum(prefix: list[int], left: int, right: int) -> int:
    return 0
`,
        tests: `assert max_in_window([1, 2, 3, 10, 11], 3) == 3
assert max_in_window([5, 5, 5], 1) == 3
assert max_in_window([], 10) == 0
prefix = [0, 2, 5, 9, 14]
assert range_sum(prefix, 1, 4) == 12
assert range_sum(prefix, 0, 0) == 0
`,
        solution: `def max_in_window(timestamps: list[int], window: int) -> int:
    left = 0
    best = 0
    for right, ts in enumerate(timestamps):
        while ts - timestamps[left] >= window:
            left += 1
        best = max(best, right - left + 1)
    return best


def range_sum(prefix: list[int], left: int, right: int) -> int:
    return prefix[right] - prefix[left]
`,
      },
      js: {
        starter: `function maxInWindow(timestamps, window) {
  return 0;
}

function rangeSum(prefix, left, right) {
  return 0;
}
`,
        tests: `if (maxInWindow([1, 2, 3, 10, 11], 3) !== 3) throw new Error('window 3');
if (maxInWindow([5, 5, 5], 1) !== 3) throw new Error('same ts');
if (maxInWindow([], 10) !== 0) throw new Error('empty');
const prefix = [0, 2, 5, 9, 14];
if (rangeSum(prefix, 1, 4) !== 12) throw new Error('range');
if (rangeSum(prefix, 0, 0) !== 0) throw new Error('empty range');
`,
        solution: `function maxInWindow(timestamps, window) {
  let left = 0;
  let best = 0;
  for (let right = 0; right < timestamps.length; right += 1) {
    while (timestamps[right] - timestamps[left] >= window) left += 1;
    best = Math.max(best, right - left + 1);
  }
  return best;
}

function rangeSum(prefix, left, right) {
  return prefix[right] - prefix[left];
}
`,
      },
    },
    {
      id: 'recall-window',
      kind: 'recall',
      title: '遮蔽回忆：窗口和前缀和各解决什么？',
      prompt: '合上讲解后回答：',
      checklist: ['为什么窗口左端只能前进不能回退？', '前缀和查询为什么是两个下标相减？'],
    },
    {
      id: 'transfer-login-limit',
      kind: 'transfer',
      title: '迁移：登录限流怎么落地？',
      scenario: '同一 IP 60 秒内最多 20 次登录失败。当前实现保存该 IP 全部历史失败时间。',
      prompt: '更合适的做法是？',
      options: [
        {
          id: 'opt-evict-window',
          label: '只保留 60 秒窗口内的时间戳，过期从队头弹出，并给单 IP 队列设上限',
          feedback: '对。窗口状态有界，检查成本也有界。',
        },
        {
          id: 'opt-full-scan',
          label: '继续保存全部历史，每次请求全量过滤 60 秒内的记录',
          feedback: '历史越长越慢，也没有内存上限。',
        },
      ],
      answer: 'opt-evict-window',
    },
  ],
  review: {
    prompt: '复习窗口与前缀和：',
    checklist: ['窗口左右指针单调前进', '前缀和适合静态多次区间查询'],
    questions: [
      {
        id: 'q-prefix-update',
        prompt: '数组中某个位置被频繁修改时，为什么不能继续只用朴素前缀和？',
        options: [
          {
            id: 'a-rebuild',
            label: '一次修改会让其后所有前缀失效，重算又回到 O(n)',
            feedback: '正确。',
          },
          {
            id: 'a-still-o1',
            label: '前缀和查询永远 O(1)，修改也可以忽略',
            feedback: '查询是 O(1)，但维护前缀的成本会爆。',
          },
        ],
        answer: 'a-rebuild',
      },
    ],
  },
  evidence: {
    task: '跑通窗口峰值和区间和测试，并写出限流窗口的淘汰策略。',
    checklist: ['窗口边界正确', '前缀和空区间返回 0'],
  },
  sources: ['python-docs', 'owasp-api-top-10'],
  updatedAt: '2026-12-17',
};

export default lesson;
