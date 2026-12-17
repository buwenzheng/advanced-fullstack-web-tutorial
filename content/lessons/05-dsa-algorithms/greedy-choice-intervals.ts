import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'greedy-choice-intervals',
  scenario:
    '会议室只能同时开一场会。运营按“会议时长从短到长”贪心挑选，以为能塞进最多场次。结果一场 9:00-17:00 的超长会虽然不短，却把后面所有短会都挤掉；而按结束时间挑选本可以安排更多场。贪心不是“看起来局部最优就行”，选错排序键会稳定地得到更差答案。',
  objectives: [
    {
      text: '理解贪心选择性质：每步选当前最优必须能被证明不会堵死全局更优解',
      evidence: '双语实现按结束时间选择最多不重叠区间，并用反例识别错误贪心',
    },
  ],
  activities: [
    {
      id: 'predict-short-first',
      kind: 'predict',
      title: '先猜一猜：每次挑最短会议，一定最多吗？',
      prompt: '区间 `[1,10]`、`[2,3]`、`[4,5]`。若每次选当前最短且不重叠的会，结果如何？',
      options: [
        {
          id: 'opt-not-always',
          label: '可能先拿到短会，但“最短优先”并不保证全局场次最多；应按结束时间最早来选',
          feedback: '对。本例最短优先和结束时间优先结果碰巧接近，但最短优先没有通用证明。',
        },
        {
          id: 'opt-always',
          label: '最短的会占用最少，所以一定最优',
          feedback: '局部看起来省时间，不等于全局能排更多场。',
        },
      ],
      answer: 'opt-not-always',
    },
    {
      id: 'explain-greedy',
      kind: 'explain',
      title: '机制拆解：贪心选择与反例检验',
      blocks: [
        {
          type: 'text',
          text: '贪心每一步都做当前看起来最好的决定，之后不再回头。它能用，前提是问题具有贪心选择性质和最优子结构。区间调度的经典正确贪心是：按结束时间升序，能选就选。这样每次都给后面留下最多剩余时间。若改成按时长或开始时间，都能构造反例。写贪心前先找反例，比先写代码更重要。',
        },
        {
          type: 'compare',
          left: {
            title: '可以尝试贪心',
            items: [
              '区间调度：按结束时间',
              '找零钱且币值是规范倍数时',
              '能证明“局部选择不会毁掉最优解”',
            ],
          },
          right: {
            title: '该改用 DP / 搜索',
            items: [
              '局部最优会堵死后续更大收益',
              '选择之间有复杂相互排斥，找不到安全排序键',
              '需要具体方案数量或最优值，而贪心只能给可行解',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：没有反例检验和证明，不要把“先做看起来最便宜的事”写进资金、排班或容量分配。贪心给出的是策略，不是万能优化器。',
        },
      ],
    },
    {
      id: 'code-intervals',
      kind: 'code',
      title: '动手：最多不重叠会议',
      prompt:
        '实现 `max_non_overlap(intervals)` / `maxNonOverlap(intervals)`。每个区间是 `[start, end]`，`end > start`。返回最多能选多少个互不重叠区间。端点相接算不重叠，例如 `[1,2]` 与 `[2,3]` 可同时选。',
      hints: ['按 end 升序排序。', '若当前 start >= 已选最后一个 end，就选它。'],
      python: {
        starter: `def max_non_overlap(intervals: list[list[int]]) -> int:
    return 0
`,
        tests: `assert max_non_overlap([[1, 3], [2, 4], [3, 5]]) == 2
assert max_non_overlap([[1, 2], [2, 3], [3, 4]]) == 3
assert max_non_overlap([]) == 0
assert max_non_overlap([[1, 10], [2, 3], [4, 5]]) == 2
`,
        solution: `def max_non_overlap(intervals: list[list[int]]) -> int:
    ordered = sorted(intervals, key=lambda it: it[1])
    count = 0
    end_so_far = None
    for start, end in ordered:
        if end_so_far is None or start >= end_so_far:
            count += 1
            end_so_far = end
    return count
`,
      },
      js: {
        starter: `function maxNonOverlap(intervals) {
  return 0;
}
`,
        tests: `if (maxNonOverlap([[1, 3], [2, 4], [3, 5]]) !== 2) throw new Error('two');
if (maxNonOverlap([[1, 2], [2, 3], [3, 4]]) !== 3) throw new Error('touching');
if (maxNonOverlap([]) !== 0) throw new Error('empty');
if (maxNonOverlap([[1, 10], [2, 3], [4, 5]]) !== 2) throw new Error('long first');
`,
        solution: `function maxNonOverlap(intervals) {
  const ordered = intervals.slice().sort((a, b) => a[1] - b[1]);
  let count = 0;
  let endSoFar = null;
  for (const [start, end] of ordered) {
    if (endSoFar === null || start >= endSoFar) {
      count += 1;
      endSoFar = end;
    }
  }
  return count;
}
`,
      },
    },
    {
      id: 'diff-wrong-key',
      kind: 'diff',
      title: 'Diff：找出错误的贪心排序键',
      prompt: '哪个改动会让会议室选择失去最优保证？',
      prTitle: 'feat(room): pick max meetings',
      hunks: [
        {
          id: 'hunk-end-sort',
          file: 'src/rooms/schedule.ts',
          header: '@@ -4,3 +4,4 @@ export function pick(intervals: Interval[]) {',
          lines: [
            {
              op: 'add',
              text: '  const ordered = intervals.slice().sort((a, b) => a.end - b.end);',
            },
            { op: 'ctx', text: '  return takeNonOverlap(ordered);' },
          ],
          feedback: '按结束时间排序是该问题的正确贪心键。',
        },
        {
          id: 'hunk-duration-sort',
          file: 'src/rooms/schedule.ts',
          header: '@@ -4,3 +4,4 @@ export function pick(intervals: Interval[]) {',
          lines: [
            {
              op: 'add',
              text: '  const ordered = intervals.slice().sort((a, b) => (a.end - a.start) - (b.end - b.start));',
            },
            { op: 'ctx', text: '  return takeNonOverlap(ordered);' },
          ],
          feedback: '按时长排序没有最优保证，能构造出更少场次的反例。',
        },
      ],
      buggyHunk: 'hunk-duration-sort',
    },
    {
      id: 'recall-greedy',
      kind: 'recall',
      title: '遮蔽回忆：怎样判断贪心能不能用？',
      prompt: '合上讲解后回答：',
      checklist: ['区间调度为什么按结束时间', '找不到安全选择性质时该怎么办'],
    },
    {
      id: 'transfer-coupon-greedy',
      kind: 'transfer',
      title: '迁移：优惠叠加不是无脑贪心',
      scenario: '每张券有门槛和减免，券之间互斥规则复杂。产品要求“给用户减免最大的组合”。',
      prompt: '更稳妥的做法是？',
      options: [
        {
          id: 'opt-not-greedy',
          label: '先找反例；若局部最大减免会堵死更优组合，就改用有上限的搜索或 DP',
          feedback: '对。互斥组合通常不满足简单贪心。',
        },
        {
          id: 'opt-always-biggest',
          label: '每次都选当前减免金额最大的券，一定全局最优',
          feedback: '大额券可能占用互斥名额，反而减少总减免。',
        },
      ],
      answer: 'opt-not-greedy',
    },
  ],
  review: {
    prompt: '复习贪心：',
    checklist: ['先找反例', '区间调度按结束时间'],
    questions: [
      {
        id: 'q-touch',
        prompt: '若业务规定“结束时刻不能立刻开下一场”，比较条件应如何改？',
        options: [
          {
            id: 'a-strict',
            label: '改成 start > endSoFar，端点相接不再视为可同时选',
            feedback: '正确。模型要跟业务约束一致。',
          },
          {
            id: 'a-same',
            label: '不用改，算法与业务规则无关',
            feedback: '重叠定义变了，贪心条件也要变。',
          },
        ],
        answer: 'a-strict',
      },
    ],
  },
  evidence: {
    task: '跑通最多不重叠区间测试，并指出错误排序键。',
    checklist: ['端点相接可同时选', '空输入返回 0'],
  },
  sources: ['python-docs', 'system-design-primer'],
  updatedAt: '2026-12-17',
};

export default lesson;
