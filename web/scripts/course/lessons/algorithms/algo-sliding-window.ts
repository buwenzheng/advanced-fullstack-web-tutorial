import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'algo-sliding-window',
  scenario:
    '风控服务要找出用户连续交易里“总金额不超过额度”的最长一段。暴力枚举所有区间在百万级流水上跑了几分钟。你需要一个线性时间的做法。',
  objectives: [
    { text: '写出“右端扩张、约束破坏时持续收缩左端”的循环，并让窗口时刻合法', evidence: '计数编程题测试全部通过' },
    { text: '判断何时可以用滑动窗口，何时不行', evidence: '迁移题选出正确的约束状态' },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先做预测',
      prompt: '数组是 [2, 1, 5, 1, 3, 2]，要找总和不超过 7 的最长连续窗口。窗口总和超过 7 时，下一步怎么做？',
      options: [
        { id: 'shrink-loop', label: '加入右端元素；只要总和超限，就反复移出左端；再更新最大长度。', feedback: '预测命中了关键动作。接下来观察边界不满足时，左端如何移动。' },
        { id: 'shrink-once', label: '加入右端元素；如果超限就移出一个左端元素；再更新最大长度。', feedback: '先记住这个判断点：窗口不是只移一次，必须持续移出左端，直到重新满足约束。' },
        { id: 'reset', label: '加入右端元素；如果超限就清空窗口，从下一个元素重新开始。', feedback: '清空会丢掉仍然合法的后缀。看轨迹时留意：左端只需移动到恢复合法为止。' },
      ],
      answer: 'shrink-loop',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '一条核心模型',
      blocks: [
        { type: 'text', text: '窗口 [left, right] 始终保持一个**不变量**：窗口内的状态满足约束。右端每次前进一格，可能破坏不变量；左端负责把它修复回来。' },
        { type: 'flow', caption: '每一轮循环的顺序', nodes: ['右端加入', '检查约束', '循环收缩左端', '更新答案'] },
        {
          type: 'code',
          lang: 'js',
          caption: '模板：左右指针各最多走 n 步，总体 O(n)',
          code: 'let left = 0;\nfor (let right = 0; right < nums.length; right++) {\n  add(nums[right]);\n  while (broken()) remove(nums[left++]);\n  best = Math.max(best, right - left + 1);\n}',
        },
        { type: 'callout', tone: 'boundary', text: '前提是“收缩一定让约束更容易满足”。数组含负数时，移出左端可能让总和变大，这个模板就不成立。' },
        { type: 'callout', tone: 'tip', text: '只求最大长度时，有一种“超限只移一次”的不收缩写法也能得到正确长度，但中间窗口不一定合法。只要答案依赖窗口本身合法（计数、输出窗口内容），就必须用 while。' },
      ],
    },
    {
      id: 'trace',
      kind: 'trace',
      title: '看一个窗口如何恢复合法',
      prompt: '每次只显示一步。关注右端加入什么、左端是否需要移动，以及当前最好长度。',
      frame: [2, 1, 5, 1, 3, 2],
      steps: [
        { title: 'right = 0', body: '加入 2，和为 2。窗口合法，最佳长度 1。', highlight: [0, 0] },
        { title: 'right = 1', body: '加入 1，和为 3。最佳长度 2。', highlight: [0, 1] },
        { title: 'right = 2', body: '加入 5，和变成 8，超过 7；移出左端 2，和回到 6。最佳长度仍为 2。', highlight: [1, 2] },
        { title: 'right = 3', body: '加入 1，和为 7，得到长度为 3 的合法窗口。最佳长度 3。', highlight: [1, 3] },
        { title: 'right = 4', body: '加入 3，和变成 10；连续移出 1 和 5，和回到 4。注意这里收缩了两次。', highlight: [3, 4] },
        { title: 'right = 5', body: '加入 2，窗口 [1, 3, 2] 和为 6，合法。最佳长度仍为 3。', highlight: [3, 5] },
      ],
    },
    {
      id: 'debug',
      kind: 'choice',
      mode: 'debug',
      title: '找出错误实现',
      prompt: '需求变了：统计“和不超过 limit 的连续子数组个数”。以 right 结尾的合法子数组有 right - left + 1 个。下面的实现在 [1, 1, 1, 10]、上限 2 时返回 7，正确答案是 5。问题出在哪？',
      code: 'for (let right = 0; right < nums.length; right++) {\n  sum += nums[right];\n  if (sum > limit) sum -= nums[left++];\n  count += right - left + 1;\n}',
      options: [
        { id: 'if-not-while', label: '用 if 只收缩一次；加入 10 后窗口仍然超限，却被计入了个数。', feedback: '正确。right = 3 时和为 12，只移出一个 1 后仍是 11，窗口 [1, 1, 10] 不合法却贡献了 2 个。计数依赖窗口时刻合法，必须用 while。' },
        { id: 'count-order', label: '应该先累加 count，再加入右端元素。', feedback: '先累加会用上一轮的窗口计数，漏掉以 right 结尾的子数组。顺序没错，问题在收缩次数。' },
        { id: 'formula', label: 'right - left + 1 应该改成 right - left。', feedback: '窗口 [left, right] 含 right - left + 1 个以 right 结尾的子数组，公式没错；错在窗口本身不合法。' },
      ],
      answer: 'if-not-while',
    },
    {
      id: 'implement',
      kind: 'code',
      runtime: 'js',
      title: '动手实现',
      prompt: '实现 countWithin(nums, limit)：nums 为非负整数数组，返回总和不超过 limit 的连续子数组个数。要求 O(n)。',
      starter: 'function countWithin(nums, limit) {\n  let count = 0;\n  // 在这里实现滑动窗口\n  return count;\n}',
      tests:
        "__run('示例', () => assert.equal(countWithin([2, 1, 5, 1, 3, 2], 7), 13));\n__run('需要连续收缩', () => assert.equal(countWithin([1, 1, 1, 10], 2), 5));\n__run('单个元素超限', () => assert.equal(countWithin([9], 3), 0));\n__run('空数组', () => assert.equal(countWithin([], 3), 0));\n__run('全部合法', () => assert.equal(countWithin([1, 2, 3], 10), 6));",
      hints: [
        '维护 left 和 sum 两个变量；right 由 for 循环推进。',
        '加入 nums[right] 后，用 while (sum > limit) 反复移出 nums[left]。',
        '窗口合法后，以 right 结尾的合法子数组有 right - left + 1 个；窗口被收缩成空时这个值为 0。',
      ],
      solution:
        'function countWithin(nums, limit) {\n  let count = 0;\n  let left = 0;\n  let sum = 0;\n  for (let right = 0; right < nums.length; right++) {\n    sum += nums[right];\n    while (sum > limit) sum -= nums[left++];\n    count += right - left + 1;\n  }\n  return count;\n}',
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt: '不看上面的内容，写出这条规则：右边界怎样扩张？什么时候、移动多少次左边界？这个模板的前提是什么？',
      checklist: ['右端每轮加入一个元素', '约束被破坏时用循环收缩左端，直到恢复合法', '在窗口合法后更新答案', '前提：收缩会让约束更容易满足（例如元素非负）'],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '迁移到字符串',
      scenario: '求最长不含重复字符的子串，例如 "abcabcbb" 的答案是 3。',
      prompt: '右端遇到重复字符时，怎样推进左边界才不会漏解？',
      options: [
        { id: 'last-seen', label: '记录每个字符最近出现的位置；重复时把左边界推进到上次位置之后（且不后退）。', feedback: '迁移正确：约束从“和不超限”变成“窗口内无重复”，状态从 sum 变成最近位置表，骨架不变。' },
        { id: 'restart', label: '遇到重复字符就清空窗口，从重复字符之后重新开始。', feedback: '"abba" 中遇到第二个 b 时，正确做法只是把左端移到第一个 b 之后，而不是丢掉整个窗口。' },
        { id: 'sort', label: '先对字符串排序，再统计相邻不重复的长度。', feedback: '排序破坏了“连续子串”的位置关系。滑动窗口依赖原始顺序。' },
      ],
      answer: 'last-seen',
    },
  ],
  review: {
    prompt: '说出滑动窗口的循环顺序和它成立的前提，并举一个不能用它的例子。',
    checklist: ['右端加入 → 循环收缩 → 更新答案', '收缩必须单调地修复约束', '含负数的“和不超过 K”不能直接套用'],
    questions: [
      {
        id: 'pick-pattern',
        prompt: '数组含负数，要求“和恰好为 K 的最长子数组”。最合适的做法是？',
        options: [
          { id: 'prefix-hash', label: '前缀和 + 哈希表记录每个前缀和最早出现的位置', feedback: '正确。负数让窗口收缩不再单调，前缀和把区间和变成两个前缀之差。' },
          { id: 'window', label: '滑动窗口，超过 K 就收缩左端', feedback: '有负数时收缩可能让和变大，窗口失去单调性。' },
          { id: 'binary', label: '先排序再二分', feedback: '排序破坏子数组的连续性。' },
        ],
        answer: 'prefix-hash',
      },
      {
        id: 'complexity',
        prompt: '为什么含内层 while 的滑动窗口仍然是 O(n)？',
        options: [
          { id: 'amortized', label: '左右指针都只前进不后退，各自最多移动 n 次', feedback: '正确。这是均摊分析：总移动次数有上界 2n。' },
          { id: 'rare', label: '因为 while 很少执行', feedback: '“很少”不是证明。关键是左指针总移动次数有上界。' },
          { id: 'not', label: '其实是 O(n²)', feedback: '嵌套循环不等于平方复杂度，要看内层总共执行多少次。' },
        ],
        answer: 'amortized',
      },
    ],
  },
  evidence: {
    task: '在你的项目或练习仓库中，用滑动窗口解决一个真实问题（如限流统计、日志中最长无错误区间），并写出测试。',
    checklist: ['包含需要连续收缩的测试用例', '注释中写明约束的单调性前提'],
  },
  sources: ['clrs'],
  updatedAt: '2026-11-25',
};

export default lesson;
