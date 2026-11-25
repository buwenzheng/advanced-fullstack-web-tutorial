import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'greedy-dp-basics',
  scenario:
    '假设一个外卖系统只有 1 元、3 元、4 元三种面额的优惠券，要刚好拼出 **6 元** 最少用几张券？如果按“贪心直觉”先挑最大的 4 元，剩下 2 元只能配两张 1 元（共 3 张）；其实拿 **两张 3 元只要 2 张**！遇到贪心会翻车的全局最优问题，就要请出动态规划（DP）！',
  objectives: [
    {
      text: '分清什么时候“眼下贪心”就够用（如按结束时间安排最多会议），什么时候局部最优会掉坑必须用动态规划（DP）全局权衡',
      evidence: '用反例判断贪心策略能否成立',
    },
    {
      text: '掌握把暴搜变成“带备忘录记忆化缓存（Memo）”→“一维/二维 DP 递推表格”的三步法，解决凑零钱与 Token/算力预算背包规划',
      evidence: '用 Python/JS 实现最少凑零钱 DP 算法并通过反贪心用例测试',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '我们要算经典“爬楼梯问题”：每次只能跨 1 阶或 2 阶，爬到第 50 阶一共有多少种走法？如果直接写傻递归 `f(n) = f(n-1) + f(n-2)` 而不缓存算过的答案，会发生什么？',
      options: [
        {
          id: 'exponential-repeat',
          label:
            '会把 `f(48)`、`f(47)`、`f(30)` 反复算几百万亿次（O(2^n) 指数爆炸），算 `n=50` 直接卡死几分钟！加上“算过的存字典里（记忆化/DP）”只需算 50 次秒出',
          feedback:
            '直击动态规划核心本质！**DP 没那么神秘，说白了就是“分步试错 + 把算过的子问题答案记在笔记上不重算”！**',
        },
        {
          id: 'only-50-calls',
          label: '一共才到第 50 阶，函数只会递归调用 50 次就结束了',
          feedback:
            '每次调 `f(n)` 会同时分叉出 `f(n-1)` 和 `f(n-2)` 两条树枝，50 层分叉就是 2 的 50 次方（超过一千万亿次调用！）！',
        },
      ],
      answer: 'exponential-repeat',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '记账本省力法比喻：贪心只看眼前最大，DP 把前面每步最优解记成表',
      blocks: [
        {
          type: 'text',
          text: '优化类问题（求“最少几张 / 最多赚多少 / 一共有几种”）通常只有两条路：**贪心（选眼前最划算的，赌后面也最好）** 和 **动态规划（把每一步的最好结果记在表格里推下一步）**。',
        },
        {
          type: 'compare',
          left: {
            title: '贪心算法（短平快，但需要先验证能行）',
            items: [
              '典型成功案例：按“会议结束越早越先选”安排会议室、找普通人民币 100/50/20/10 零钱',
              '局限：像 `[1, 3, 4]` 凑 `6`，或者“容量 10kg 背包选价值最高物品（0-1 背包）”，贪心全会算错！',
            ],
          },
          right: {
            title: '动态规划 DP 三板斧',
            items: [
              '1. 定状态：`dp[x]` 表示“达到目标 x 最少需要几步/最大赚多少”',
              '2. 找转移：`dp[x]` 可以由前一步 `dp[x - coin] + 1` 凑过来，从所有可行前驱里挑最小/最大',
              '3. 从小到大填表（自底向上），每格只算一次，O(n × m) 稳稳收工！',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'tip',
          text: 'AI 工程里的亲兄弟：在给定上下文 `max_tokens` 预算内挑选信息量最大的段落组合塞进提示词，本质上就是一个典型的 **0-1 背包动态规划问题**！',
        },
      ],
    },
    {
      id: 'incident',
      kind: 'incident',
      title: '接口超时爆炸：一个无缓存的递归把计算节点 CPU 跑满',
      prompt:
        '某促销折扣计算器用了递归拆分组合 `solve(budget)`，但没加 `@lru_cache` / `dp` 表记录中间结果。线上遇到 `budget=45` 时请求全部挂死。看堆栈：',
      service: 'promo-solver',
      metrics: [
        { label: '单次递归调用次数', value: '> 10^9 次', tone: 'error' },
        { label: '接口耗时', value: '30,000 ms (Timeout)', tone: 'error' },
      ],
      logs: [
        {
          time: '17:20:01',
          level: 'INFO',
          message: 'calling solve(amount=45) without memoization',
        },
        {
          time: '17:20:10',
          level: 'WARN',
          message: 'subproblem amount=12 recomputed 5,000,000+ times',
        },
        { time: '17:20:31', level: 'ERROR', message: 'worker killed after 30s timeout' },
      ],
      options: [
        {
          id: 'overlapping-subproblems',
          label:
            '存在海量“重叠子问题”，同一小额预算被重复递归算了几百万遍！改用 `dp` 数组自底向上填表或记忆化缓存，瞬间把计算压成几十次！',
          feedback: '完全命中！发现子问题被重复计算，是判断什么时候该上 DP/记忆化的最直接信号。',
        },
        {
          id: 'cpu-frequency-low',
          label: '只因为 Python/JS 的 `if` 语句太慢，换 C 语言照样不用缓存也能 1 毫秒跑 2^45 次',
          feedback:
            '2^45 是 35 万亿次，哪怕最快的 C 语言写纯暴力不缓存也得跑几十分钟！算法量级错了换什么语言都救不了。',
        },
      ],
      answer: 'overlapping-subproblems',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '双语实战：用动态规划写出打败贪心的“最少零钱枚数”计算器',
      prompt:
        '实现 `minCoinsDp(coins, amount)`：给定任意面额列表 `coins` 和目标金额 `amount`，计算凑成总金额所需的**最少硬币枚数**；如果凑不出来返回 `-1`；如果 `amount === 0` 返回 `0`。必须使用自底向上 DP 表 `dp[0..amount]`（确保 `[1, 3, 4]` 凑 `6` 返回正确的 `2` 而不是贪心的 `3`！）。',
      starter:
        'function minCoinsDp(coins, amount) {\n  // 初始化 dp 数组长度 amount + 1，默认 Infinity；dp[0] = 0\n  return -1;\n}',
      tests:
        "__run('在贪心会出错的反例 [1, 3, 4] 上算出全局最优 2 枚', () => {\n  assert.equal(minCoinsDp([1, 3, 4], 6), 2);\n  assert.equal(minCoinsDp([1, 2, 5], 11), 3);\n});\n__run('凑不齐返回 -1，金额 0 返回 0', () => {\n  assert.equal(minCoinsDp([2], 3), -1);\n  assert.equal(minCoinsDp([1, 5], 0), 0);\n});",
      hints: [
        '创建 `const dp = new Array(amount + 1).fill(Infinity); dp[0] = 0;`。',
        '外层从 `x = 1` 到 `amount`：遍历每枚 `c` in `coins`，若 `x - c >= 0`，更新 `dp[x] = Math.min(dp[x], dp[x - c] + 1)`。',
        '最后若 `dp[amount] === Infinity` 返回 `-1`，否则返回 `dp[amount]`。',
      ],
      solution:
        'function minCoinsDp(coins, amount) {\n  const dp = new Array(amount + 1).fill(Infinity);\n  dp[0] = 0;\n  for (let x = 1; x <= amount; x += 1) {\n    for (const c of coins) {\n      if (x - c >= 0 && dp[x - c] + 1 < dp[x]) {\n        dp[x] = dp[x - c] + 1;\n      }\n    }\n  }\n  return dp[amount] === Infinity ? -1 : dp[amount];\n}',
      python: {
        starter:
          'def min_coins_dp(coins, amount):\n    # 创建长度为 amount + 1 的 dp 表，dp[0] = 0，其余初始化为大于 amount 的无穷值\n    return -1',
        tests:
          "__run('反贪心用例 [1, 3, 4] 凑 6 正确算出最优 2 枚', lambda: (\n    assert_eq(min_coins_dp([1, 3, 4], 6), 2),\n    assert_eq(min_coins_dp([1, 2, 5], 11), 3),\n))\n__run('凑不齐返回 -1，金额 0 返回 0', lambda: (\n    assert_eq(min_coins_dp([2], 3), -1),\n    assert_eq(min_coins_dp([1, 5], 0), 0),\n))",
        solution:
          'def min_coins_dp(coins, amount):\n    inf = amount + 1\n    dp = [inf] * (amount + 1)\n    dp[0] = 0\n    for x in range(1, amount + 1):\n        for c in coins:\n            if x - c >= 0 and dp[x - c] + 1 < dp[x]:\n                dp[x] = dp[x - c] + 1\n    return -1 if dp[amount] > amount else dp[amount]',
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看前文说清楚：1）什么情况下贪心算法会错，必须改用 DP？2）写完动态规划最重要的是哪两个定义（状态和转移）？',
      checklist: [
        '当局部最划算的选择会封死后面的更优组合（例如硬币 [1,3,4] 凑 6 或物品体积价值不同的 0-1 背包）时，贪心会失效，需要 DP 全局记录比较',
        '先定义清 dp[x] 代表的明确含义（如凑成金额 x 最少枚数），再写出 dp[x] 如何由更小规模的子状态转移推导出来',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '你要把一批候选知识库切片放进只能装 2000 Token 的上下文窗口，每个切片有自己的 `tokens` 长度和 `relevanceScore` 相关分，每片要么整片拿要么不拿（不能切半片）。',
      prompt: '怎么保证在不超过 2000 Token 前提下拿到总相关分最高？',
      options: [
        {
          id: 'knapsack-dp',
          label:
            '这正是经典的 0-1 背包 DP 问题：`dp[w]` 记录预算 `w` Token 下最大得分，每处理一个新切片从大到小倒序刷新 `dp[w] = max(dp[w], dp[w - tokens] + score)`',
          feedback:
            '太赞了！你把大学课本里的“0-1 背包问题”和 AI 时代的 Prompt Token 上下文预算规划直接打通了！',
        },
        {
          id: 'always-biggest-token',
          label: '只挑占用 Token 最长的一块塞进去就行',
          feedback: '长切片可能性价比很低，用几块小而精的相关段落拼在一起往往总得分高得多。',
        },
      ],
      answer: 'knapsack-dp',
    },
  ],
  review: {
    prompt: '回顾贪心、记忆化递归与自底向上动态规划的核心区分。',
    checklist: [
      '能用反例警惕盲目贪心',
      '识别重叠子问题并缓存避免 2^n 爆炸',
      '会定义 DP 状态表与转移方程',
    ],
    questions: [
      {
        id: 'q1',
        prompt:
          '在写 Python 递归算法时，哪一行标准库装饰器可以零成本瞬间把暴力递归升级成“记忆化 DP”，避免重复算同一个子问题？',
        options: [
          {
            id: 'lru-cache',
            label:
              '`from functools import cache`（或 `@lru_cache(maxsize=None)`）自动记住相同入参的返回值',
            feedback:
              '非常地道！Python 的 `@functools.cache` 让初学者能先写直觉的记忆化搜索，然后再进一步转成循环表格。',
          },
          {
            id: 'asyncio-sleep',
            label: '在递归函数里加上 `await asyncio.sleep(0)`',
            feedback: '让步只是防堵死单线程，并不会减少指数级的重复计算总次数！',
          },
        ],
        answer: 'lru-cache',
      },
    ],
  },
  evidence: {
    task: '写下你亲手推导 `coins=[1, 3, 4]` 时，`dp[0]` 到 `dp[6]` 这 7 格里的最终数字。',
    checklist: [
      '写出 [0, 1, 2, 1, 1, 2, 2]',
      '理解 dp[6] = min(dp[5]+1, dp[3]+1, dp[2]+1) = min(3, 2, 3) = 2',
    ],
  },
  sources: ['python-docs'],
  updatedAt: '2026-11-25',
};

export default lesson;
