import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'binary-search-bounds',
  scenario:
    '限流配置要在有序阈值表里找出“第一个 >= 当前 QPS 的档位”，你却写了 `while (lo <= hi)` 的精确匹配二分。表里没有刚好等于 183 的档位时函数返回 -1，网关误判成“没有限流配置”直接放行。同一天，容量规划又用线性扫描试 1 到 10 万的分片数，每次试探都要跑一遍压测脚本，机器一整夜都没出结果。',
  objectives: [
    {
      text: '用闭区间不变量写出左右边界二分，并把“求最小可行答案”转成对答案空间的二分',
      evidence: '双语实现 lower_bound 与最小可行容量，边界含空数组、全小、全大与重复值',
    },
  ],
  activities: [
    {
      id: 'predict-miss-exact',
      kind: 'predict',
      title: '先猜一猜：有序表里没有刚好相等的值，精确二分会怎样？',
      prompt:
        '阈值表是 `[50, 100, 200, 400]`，当前 QPS=183。若函数只在 `nums[mid] === target` 时返回下标，找不到就返回 -1，限流器最可能发生什么？',
      options: [
        {
          id: 'opt-open-gate',
          label: '返回 -1 被当成“无配置”，请求绕过限流；正确做法是找第一个 >= 183 的档位 200',
          feedback: '对。业务要的是插入位置/上界，不是“是否恰好存在”。',
        },
        {
          id: 'opt-auto-round',
          label: '二分查找会自动四舍五入到最接近的 200',
          feedback: '标准精确匹配二分不会替你取邻近档位。',
        },
      ],
      answer: 'opt-open-gate',
    },
    {
      id: 'explain-bounds',
      kind: 'explain',
      title: '机制拆解：左右边界不变量与答案二分',
      blocks: [
        {
          type: 'text',
          text: '二分不是“猜中那个数”，而是每次丢掉一半不可能区间。求第一个 `>= target` 的位置时，维护不变量：答案永远落在 `[lo, hi)`。`nums[mid] < target` 说明 mid 及左侧都太小，令 `lo = mid + 1`；否则 mid 仍可能是答案，令 `hi = mid`。循环结束时 `lo === hi`，就是插入点。答案二分则不在数组里找值，而是在“候选答案”上判断可行性：容量 1 到 sum 之间，`canShip(cap)` 一旦从假变真，分界点就是最小可行容量。',
        },
        {
          type: 'compare',
          left: {
            title: '适合二分的前提',
            items: [
              '搜索空间有序，或可行性随答案单调：能做大，更大也一定能做',
              '每次试探能在可接受成本内判断 mid 该往左还是往右丢',
              '边界用半开区间，避免 `lo <= hi` 漏掉插入点',
            ],
          },
          right: {
            title: '硬套二分会翻车',
            items: [
              '无序数组先排序再二分，却忘了原下标已经失效',
              '`mid = (lo + hi) / 2` 在极大整数上溢出；应写成 `lo + (hi - lo) // 2`',
              '可行性并不单调时，二分会收敛到错误答案',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：1）数据量只有几十且很少查询时，线性扫描更直观，不要为了“用上算法”增加 off-by-one；2）答案二分的 `ok(mid)` 必须是单调谓词，并且试探成本要计入总预算，禁止在请求路径里对每个 mid 都打一次真实下游。',
        },
      ],
    },
    {
      id: 'sim-search-space',
      kind: 'simulator',
      title: '对照：有序收缩 vs 平方扫描',
      simulator: 'dsa-visualizer',
      presetId: 'dsa-two-pointers',
      failureMode: 'dsa-quadratic-scan',
      prompt:
        '先看有序数组上每次丢掉一侧的线性比较次数，再切到双重循环。把“有序才能折半”记进笔记。',
      explorationGoal: '确认有序前提下比较次数随规模近似线性/对数增长，无序平方扫描会迅速膨胀。',
    },
    {
      id: 'code-lower-bound',
      kind: 'code',
      title: '动手：lower_bound 与最小可行运力',
      prompt:
        '实现 `lower_bound(nums, target)` / `lowerBound(nums, target)`，返回第一个 `>= target` 的下标，若不存在则返回 `len(nums)`。再实现 `min_capacity(weights, days)` / `minCapacity(weights, days)`：货物必须按原顺序在 `days` 天内运完，每天运力相同，求最小运力。`weights` 非空且均为正整数。',
      hints: [
        'lower_bound 使用半开区间 `[lo, hi)`，`hi` 初始为 `len(nums)`。',
        '运力下界是 `max(weights)`，上界是 `sum(weights)`；`ok(cap)` 用贪心按天装箱判断。',
      ],
      python: {
        starter: `def lower_bound(nums: list[int], target: int) -> int:
    # TODO: 返回第一个 >= target 的下标
    return -1


def min_capacity(weights: list[int], days: int) -> int:
    # TODO: 对答案二分，求 days 天运完的最小运力
    return 0
`,
        tests: `assert lower_bound([50, 100, 200, 400], 183) == 2
assert lower_bound([50, 100, 200, 400], 50) == 0
assert lower_bound([50, 100, 200, 400], 401) == 4
assert lower_bound([], 1) == 0
assert lower_bound([1, 1, 1], 1) == 0

assert min_capacity([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5) == 15
assert min_capacity([3, 2, 2, 4, 1, 4], 3) == 6
assert min_capacity([1, 2, 3], 3) == 3
`,
        solution: `def lower_bound(nums: list[int], target: int) -> int:
    lo, hi = 0, len(nums)
    while lo < hi:
        mid = lo + (hi - lo) // 2
        if nums[mid] < target:
            lo = mid + 1
        else:
            hi = mid
    return lo


def min_capacity(weights: list[int], days: int) -> int:
    def ok(cap: int) -> bool:
        used, load = 1, 0
        for w in weights:
            if load + w > cap:
                used += 1
                load = 0
            load += w
        return used <= days

    lo, hi = max(weights), sum(weights)
    while lo < hi:
        mid = lo + (hi - lo) // 2
        if ok(mid):
            hi = mid
        else:
            lo = mid + 1
    return lo
`,
      },
      js: {
        starter: `function lowerBound(nums, target) {
  return -1;
}

function minCapacity(weights, days) {
  return 0;
}
`,
        tests: `if (lowerBound([50, 100, 200, 400], 183) !== 2) throw new Error('bound 183');
if (lowerBound([50, 100, 200, 400], 50) !== 0) throw new Error('bound first');
if (lowerBound([50, 100, 200, 400], 401) !== 4) throw new Error('bound past end');
if (lowerBound([], 1) !== 0) throw new Error('empty');
if (lowerBound([1, 1, 1], 1) !== 0) throw new Error('dup');
if (minCapacity([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5) !== 15) throw new Error('cap 15');
if (minCapacity([3, 2, 2, 4, 1, 4], 3) !== 6) throw new Error('cap 6');
if (minCapacity([1, 2, 3], 3) !== 3) throw new Error('cap 3');
`,
        solution: `function lowerBound(nums, target) {
  let lo = 0;
  let hi = nums.length;
  while (lo < hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (nums[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function minCapacity(weights, days) {
  const ok = (cap) => {
    let used = 1;
    let load = 0;
    for (const w of weights) {
      if (load + w > cap) {
        used += 1;
        load = 0;
      }
      load += w;
    }
    return used <= days;
  };
  let lo = Math.max(...weights);
  let hi = weights.reduce((a, b) => a + b, 0);
  while (lo < hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (ok(mid)) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}
`,
      },
    },
    {
      id: 'recall-bounds',
      kind: 'recall',
      title: '遮蔽回忆：边界二分到底在维护什么？',
      prompt: '合上讲解，用自己的话回答：',
      checklist: [
        '为什么求插入点要用半开区间，而不是找到相等就返回？',
        '答案二分成立的两个前提是什么？',
      ],
    },
    {
      id: 'transfer-rate-tier',
      kind: 'transfer',
      title: '迁移：给新接口选限流档位',
      scenario: '新接口的档位表按 QPS 升序存放。运营把当前流量改成表中不存在的中间值。',
      prompt: '网关应该怎么选档？',
      options: [
        {
          id: 'opt-lower-bound',
          label: '用 lower_bound 取第一个 >= 当前 QPS 的档；若落到表尾则用最高档并告警',
          feedback: '对。找不到精确值时仍有确定的上界策略。',
        },
        {
          id: 'opt-return-neg',
          label: '精确匹配失败就返回 -1，并视为不限流',
          feedback: '这会把配置空洞变成放行漏洞。',
        },
      ],
      answer: 'opt-lower-bound',
    },
  ],
  review: {
    prompt: '隔天不看课名，回忆二分边界：',
    checklist: ['半开区间与插入点', '答案空间必须单调'],
    questions: [
      {
        id: 'q-hi-init',
        prompt: '求第一个 >= target 的下标时，`hi` 初始为什么可以等于 `len(nums)`？',
        options: [
          {
            id: 'a-insert-end',
            label: '因为所有元素都 < target 时，插入点就在末尾之后',
            feedback: '正确，返回值允许等于长度。',
          },
          {
            id: 'a-off-by-one',
            label: '只是习惯写法，最终一定要再减 1',
            feedback: '减 1 会把“全部小于”误判成最后一个元素。',
          },
        ],
        answer: 'a-insert-end',
      },
    ],
  },
  evidence: {
    task: '跑通 lower_bound 与最小运力双语测试，并写下一次限流选档策略。',
    checklist: ['边界用例全部通过', '能说明精确匹配失败时为何不能放行'],
  },
  sources: ['python-docs', 'system-design-primer'],
  updatedAt: '2026-12-17',
};

export default lesson;
