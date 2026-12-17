import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'dp-memoization-state',
  scenario:
    '积分商城要计算“用恰好的步数凑出目标分数”的最少操作次数。贪心每次减最大面额，在面额 `[1, 3, 4]`、目标 6 时给出 `4+1+1` 共 3 步，但 `3+3` 只要 2 步。同一子问题被递归反复计算，目标稍大接口就超时。',
  objectives: [
    {
      text: '把重叠子问题收成状态，用记忆化或一维 DP 避免指数级重算',
      evidence: '双语实现最少硬币数，覆盖无法凑出与贪心反例',
    },
  ],
  activities: [
    {
      id: 'predict-greedy-coin',
      kind: 'predict',
      title: '先猜一猜：每次拿最大面额，最少步数一定对吗？',
      prompt: '面额 `[1,3,4]`，目标 6。贪心先拿 4，再拿两个 1。这个结果？',
      options: [
        {
          id: 'opt-suboptimal',
          label: '不是最优。3+3 更少；该问题要用 DP 枚举子状态',
          feedback: '对。这是经典贪心失败例子。',
        },
        {
          id: 'opt-greedy-ok',
          label: '只要有面额 1，贪心就一定最优',
          feedback: '有 1 只能保证有解，不保证步数最少。',
        },
      ],
      answer: 'opt-suboptimal',
    },
    {
      id: 'explain-dp',
      kind: 'explain',
      title: '机制拆解：状态、转移与记忆化',
      blocks: [
        {
          type: 'text',
          text: '动态规划适用于：最优解由更小子问题的最优解组成，并且这些子问题被反复用到。先定义状态，例如 `dp[x]` 表示凑出金额 x 的最少硬币数。转移是 `dp[x] = min(dp[x - coin] + 1)`。记忆化搜索是自顶向下，把算过的状态存起来；递推是自底向上填表。没有重叠子问题，DP 只会白白增加状态空间。',
        },
        {
          type: 'compare',
          left: {
            title: '适合 DP',
            items: [
              '最优值依赖更小规模同类问题',
              '子问题重叠，朴素递归会指数爆炸',
              '状态数可接受，通常多项式级',
            ],
          },
          right: {
            title: '不该硬上 DP',
            items: [
              '贪心已有证明，例如区间调度',
              '状态维度爆炸，表都建不出来',
              '问题只要求任意可行解，不必最优',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：先写清状态定义和转移，再写代码。目标金额或规模必须设上限，防止 `dp` 表随用户输入线性膨胀到内存事故。无法凑出时返回明确失败值，不要返回 0。',
        },
      ],
    },
    {
      id: 'code-coin-change',
      kind: 'code',
      title: '动手：最少硬币数',
      prompt:
        '实现 `min_coins(coins, amount)` / `minCoins(coins, amount)`。每种硬币无限枚。返回凑成 `amount` 的最少硬币数；若不可能，返回 `-1`。`amount == 0` 时返回 0。',
      hints: ['`dp[0] = 0`，其余先设为无穷大。', '对每个金额尝试所有硬币做转移。'],
      python: {
        starter: `def min_coins(coins: list[int], amount: int) -> int:
    return 0
`,
        tests: `assert min_coins([1, 3, 4], 6) == 2
assert min_coins([2], 3) == -1
assert min_coins([1, 2, 5], 0) == 0
assert min_coins([1, 2, 5], 11) == 3
`,
        solution: `def min_coins(coins: list[int], amount: int) -> int:
    inf = amount + 1
    dp = [0] + [inf] * amount
    for x in range(1, amount + 1):
        for coin in coins:
            if coin <= x:
                dp[x] = min(dp[x], dp[x - coin] + 1)
    return -1 if dp[amount] == inf else dp[amount]
`,
      },
      js: {
        starter: `function minCoins(coins, amount) {
  return 0;
}
`,
        tests: `if (minCoins([1, 3, 4], 6) !== 2) throw new Error('greedy counterexample');
if (minCoins([2], 3) !== -1) throw new Error('impossible');
if (minCoins([1, 2, 5], 0) !== 0) throw new Error('zero');
if (minCoins([1, 2, 5], 11) !== 3) throw new Error('11');
`,
        solution: `function minCoins(coins, amount) {
  const inf = amount + 1;
  const dp = Array(amount + 1).fill(inf);
  dp[0] = 0;
  for (let x = 1; x <= amount; x += 1) {
    for (const coin of coins) {
      if (coin <= x) dp[x] = Math.min(dp[x], dp[x - coin] + 1);
    }
  }
  return dp[amount] === inf ? -1 : dp[amount];
}
`,
      },
    },
    {
      id: 'recall-dp',
      kind: 'recall',
      title: '遮蔽回忆：什么时候该上 DP？',
      prompt: '合上讲解后回答：',
      checklist: ['重叠子问题是什么意思', '为什么 amount=0 与无法凑出必须区分'],
    },
    {
      id: 'transfer-score',
      kind: 'transfer',
      title: '迁移：积分兑换最少步骤',
      scenario: '兑换规则允许的步长会随活动变化，且已出现“先拿最大步长反而更慢”的投诉。',
      prompt: '计算最少步骤应采用？',
      options: [
        {
          id: 'opt-dp',
          label: '对目标分数做有上限的 DP，并在无法到达时返回失败',
          feedback: '对。步长组合变化后，贪心不再可靠。',
        },
        {
          id: 'opt-keep-greedy',
          label: '继续每次减最大步长，逻辑简单',
          feedback: '已被反例否定。',
        },
      ],
      answer: 'opt-dp',
    },
  ],
  review: {
    prompt: '复习 DP：',
    checklist: ['状态定义', '记忆化避免重算'],
    questions: [
      {
        id: 'q-memo',
        prompt: '记忆化搜索和自底向上 DP 的共同点是什么？',
        options: [
          {
            id: 'a-reuse',
            label: '都把子问题答案存起来，避免重复计算',
            feedback: '正确。',
          },
          {
            id: 'a-greedy',
            label: '都靠每步局部最优，不需要状态表',
            feedback: '那是贪心，不是 DP。',
          },
        ],
        answer: 'a-reuse',
      },
    ],
  },
  evidence: {
    task: '跑通最少硬币数测试，覆盖贪心反例与无法凑出。',
    checklist: ['[1,3,4] 凑 6 得到 2', '无法凑出返回 -1'],
  },
  sources: ['python-docs', 'system-design-primer'],
  updatedAt: '2026-12-17',
};

export default lesson;
