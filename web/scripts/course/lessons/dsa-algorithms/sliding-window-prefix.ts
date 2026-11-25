import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'sliding-window-prefix',
  scenario:
    '你要写一个 API 限流器：“同一个用户最近 60 秒内最多请求 5 次”，还要算“连续 7 天里访问量最高的一周总和”。每来一个新请求都要回头加一遍过去 60 秒或过去 7 天的数，数据一大就卡得要命！',
  objectives: [
    {
      text: '掌握定长/变长“滑动窗口”思维：右边进 1 个、左边滑出 1 个，用 O(1) 增量更新替代整段重算',
      evidence: '在算法模拟器观察时间窗口限流队列怎么踢掉过期时间戳',
    },
    {
      text: '掌握“前缀和（Prefix Sum）”技巧：提前算好累计和数组后，查询任意区间 `[l, r]` 总和只需一步相减 O(1)',
      evidence: '用 Python/JS 实现滑动窗口限流器及连续子区间最大和并通过测试',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '某段接口统计每天流量 `[10, 20, 30, 40, 50]`，要算从第 `l` 天到第 `r` 天的总流量，总共要响应运营点击的 10 万次任意 `[l, r]` 区间查询。哪种做法比每次 `sum(arr[l:r+1])` 快上千倍？',
      options: [
        {
          id: 'prefix-sum-o1',
          label:
            '先花一次遍历算出累计前缀和 `prefix = [0, 10, 30, 60, 100, 150]`，之后每次查询直接返回 `prefix[r + 1] - prefix[l]`（O(1) 秒出！）',
          feedback:
            '太聪明了！就像存银行每天累加余额本，想算 10 号到 25 号一共赚了多少，拿 25 号累计减去 9 号累计一秒算完！',
        },
        {
          id: 'sort-array',
          label: '把每天流量从小到大排一下序再切片',
          feedback: '排了序就把原本的“日期先后顺序”全弄没了，算不出连续某几天的总流量。',
        },
      ],
      answer: 'prefix-sum-o1',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '毛毛虫爬行比喻：头伸一格、尾缩一格，窗口永远不回头扫',
      blocks: [
        {
          type: 'text',
          text: '**滑动窗口（Sliding Window）** 和 **前缀和（Prefix Sum）** 是处理“连续区间 / 时间段”问题的绝代双骄：',
        },
        {
          type: 'compare',
          left: {
            title: '滑动窗口（连续子串/时间限流）',
            items: [
              '像在尺子上套一个可伸缩的框：`right` 往右扩进新元素；一旦超出长度/时间/条件，`left` 往右缩踢出旧元素',
              '虽然看着有 `while` 套在 `for` 里，但 `left` 和 `right` 各自**只往前走不回头**，总操作次数严格 <= 2n，即均摊 **O(n)**！',
            ],
          },
          right: {
            title: '前缀和数组（静态区间快速汇总）',
            items: [
              '`prefix[i]` 记录前 `i` 个元素的总和（`prefix[0] = 0`）',
              '区间 `[l, r]` 闭区间和 = `prefix[r + 1] - prefix[l]`',
              '配上前几课学的哈希表，还能 O(n) 秒杀“有多少个连续子数组和恰好等于 K”',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'tip',
          text: '顺便看穿限流器坑：**固定窗口限流**（整分钟 00:59 连发 10 次、01:01 又连发 10 次）会在跨分钟边界承受双倍突发压力；**滑动窗口限流**永远盯紧 `[now - 60, now]`，彻底消灭边界突刺！',
        },
      ],
    },
    {
      id: 'sim',
      kind: 'simulator',
      simulator: 'dsa-visualizer',
      title: '推演实验：观察滑动窗口怎样实时淘汰过期时间戳',
      prompt: '点击视图 3（滑动窗口限流），观察新请求到来时左边界怎样把超过 60s 的老时间戳滑出去。',
      explorationGoal: '确认每个时间戳最多进一次队、出一次队，均摊开销仅 O(1)。',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '双语实战：写出滑动窗口请求限流检查器与区间最大和',
      prompt:
        '实现两个高频实用函数：1）`maxWindowSum(nums, k)`：用定长滑动窗口算出长度为 `k` 的连续子数组最大和（`k <= 0` 或 `nums.length < k` 返回 `0`）；2）`allowSlidingRequest(timestamps, nowSec, windowSec, limit)`：入参 `timestamps` 是按升序存放历史已放行时间戳的数组（队列），先移除所有 `<= nowSec - windowSec` 的过期时间，若剩余个数 `< limit` 则把 `nowSec` 放入并返回 `true`，否则拒绝返回 `false`（直接复用同一个窗口思想！）。',
      starter:
        'function maxWindowSum(nums, k) {\n  if (k <= 0 || nums.length < k) return 0;\n  // 先算前 k 个和，再每次加新右端减旧左端\n  return 0;\n}\n\nfunction allowSlidingRequest(timestamps, nowSec, windowSec, limit) {\n  // 剔除 <= nowSec - windowSec 的过期请求，判断长度 < limit 是否放行\n  return false;\n}',
      tests:
        "__run('maxWindowSum 增量滑动计算连续 k 个最大和', () => {\n  assert.equal(maxWindowSum([2, 1, 5, 1, 3, 2], 3), 9);\n  assert.equal(maxWindowSum([1, 2], 3), 0);\n});\n__run('allowSlidingRequest 在最近 windowSec 窗口内严格限流并在过期后恢复', () => {\n  const q = [];\n  assert.equal(allowSlidingRequest(q, 10, 60, 2), true);\n  assert.equal(allowSlidingRequest(q, 20, 60, 2), true);\n  assert.equal(allowSlidingRequest(q, 50, 60, 2), false);\n  assert.equal(allowSlidingRequest(q, 70, 60, 2), true);\n});",
      hints: [
        '`maxWindowSum`：先求前 `k` 个之和记为 `win` 与 `best = win`；然后 `for (i = k; i < nums.length; i++)` 执行 `win += nums[i] - nums[i - k]; best = Math.max(best, win);`。',
        '`allowSlidingRequest`：`while (timestamps.length && timestamps[0] <= nowSec - windowSec) timestamps.shift();`（Python 里推荐传入 `deque` 用 `popleft()`！）；再判 `< limit` 则 push `nowSec` 并返回 `true`。',
      ],
      solution:
        'function maxWindowSum(nums, k) {\n  if (k <= 0 || nums.length < k) return 0;\n  let win = 0;\n  for (let i = 0; i < k; i += 1) win += nums[i];\n  let best = win;\n  for (let i = k; i < nums.length; i += 1) {\n    win += nums[i] - nums[i - k];\n    if (win > best) best = win;\n  }\n  return best;\n}\n\nfunction allowSlidingRequest(timestamps, nowSec, windowSec, limit) {\n  while (timestamps.length > 0 && timestamps[0] <= nowSec - windowSec) {\n    timestamps.shift();\n  }\n  if (timestamps.length >= limit) return false;\n  timestamps.push(nowSec);\n  return true;\n}',
      python: {
        starter:
          'from collections import deque\n\ndef max_window_sum(nums, k):\n    if k <= 0 or len(nums) < k:\n        return 0\n    # 先算前 k 个和，再一进一出增量滑动更新最大值\n    return 0\n\ndef allow_sliding_request(timestamps_deque, now_sec, window_sec, limit):\n    # 移除队头所有 <= now_sec - window_sec 的过期元素，检查 len < limit\n    return False',
        tests:
          "from collections import deque\n\ndef _t1():\n    assert_eq(max_window_sum([2, 1, 5, 1, 3, 2], 3), 9)\n    assert_eq(max_window_sum([1, 2], 3), 0)\n\ndef _t2():\n    q = deque()\n    assert_eq(allow_sliding_request(q, 10, 60, 2), True)\n    assert_eq(allow_sliding_request(q, 20, 60, 2), True)\n    assert_eq(allow_sliding_request(q, 50, 60, 2), False)\n    assert_eq(allow_sliding_request(q, 70, 60, 2), True)\n\n__run('max_window_sum 线性滑动算出最大连续和', _t1)\n__run('allow_sliding_request 滑动窗口精确限流并过期恢复', _t2)",
        solution:
          'def max_window_sum(nums, k):\n    if k <= 0 or len(nums) < k:\n        return 0\n    win = sum(nums[:k])\n    best = win\n    for i in range(k, len(nums)):\n        win += nums[i] - nums[i - k]\n        if win > best:\n            best = win\n    return best\n\ndef allow_sliding_request(timestamps_deque, now_sec, window_sec, limit):\n    while timestamps_deque and timestamps_deque[0] <= now_sec - window_sec:\n        timestamps_deque.popleft()\n    if len(timestamps_deque) >= limit:\n        return False\n    timestamps_deque.append(now_sec)\n    return True',
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看笔记回答：1）为什么滑动窗口看起来有双层循环，整体却仍是 O(n)？2）前缀和数组最适合哪一类需求？',
      checklist: [
        '左指针和右指针在整个过程中单调向右推进、从不后退，所有元素最多各进出一次，总共只跑 O(n)',
        '前缀和专门解决“频繁询问数组某个连续区间 [l, r] 总和/均值”，预处理 O(n)，单次查询 O(1)',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario: '你要找出一串操作日志字符串 `"abcabcbb"` 中“最长的不含重复字符的连续子串长度”。',
      prompt: '怎样只扫描一趟算出最长无重复子串长度？',
      options: [
        {
          id: 'var-sliding-window',
          label:
            '用变长滑动窗口 + Set/字典记字符最后位置：右指针扩大遇到重复字符时，左指针不断向右缩直到踢出冲突字符为止，一路记录最大长度',
          feedback: '经典必会题拿下！变长滑动窗口就是这样把 O(n³) 暴力枚举子串压成 O(n) 的。',
        },
        {
          id: 'enumerate-all',
          label: '枚举所有起止下标 `(i, j)` 再分别放进 Set 检查有没有重复',
          feedback: '枚举全部子串加判断需要 O(n²) 甚至 O(n³)，长文本直接卡爆。',
        },
      ],
      answer: 'var-sliding-window',
    },
  ],
  review: {
    prompt: '回顾定长/变长滑动窗口与前缀和的核心技巧。',
    checklist: [
      '增量加减维护固定窗口',
      '单调右移左指针维护可变窗口',
      '前缀和 O(1) 回答连续区间求和',
    ],
    questions: [
      {
        id: 'q1',
        prompt:
          '你后面学 RAG 文档切片时的 `step = size - overlap`（带重叠推进切块），跟哪一种算法直觉最接近？',
        options: [
          {
            id: 'overlap-window',
            label: '固定宽度的滑动窗口以固定步长向前滑动并保留尾部重叠语境',
            feedback: '正是如此！很多工程设计说白了都是经典基础算法换了件业务逻辑外衣。',
          },
          {
            id: 'binary-tree',
            label: '二叉树后序遍历',
            feedback: '切块是在线性文本上推窗口往前挪。',
          },
        ],
        answer: 'overlap-window',
      },
    ],
  },
  evidence: {
    task: '写下用 `prefix` 前缀和数组算区间 `[2, 5]` 闭区间之和的索引公式。',
    checklist: [
      '明确写出了 prefix[0] = 0 作为长度 n+1 的起点哨兵',
      '写出 prefix[6] - prefix[2]（即 prefix[r + 1] - prefix[l]）',
    ],
  },
  sources: ['python-docs', 'google-sre'],
  updatedAt: '2026-11-25',
};

export default lesson;
