import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'binary-search-bounds',
  scenario:
    '监控日志文件有 400 万行按时间戳严格升序排列的记录。运维想查找“14:30:00 之后第一条出现的日志行号”——如果你写个 `for` 从第 1 行翻到 400 万行，太慢；写个二分查找，居然不小心卡进了死循环！',
  objectives: [
    {
      text: '掌握“红蓝边界二分法”不变式，再也不在 `left <= right`、`mid + 1` 还是 `mid` 的边界上抓瞎',
      evidence: '在算法模拟器观察二分查找如何用 20 步穿透百万行有序日志',
    },
    {
      text: '不仅会在有序数组找精确值和左边界（lower_bound），还会用“二分答案”解决求最小/最大可行阈值问题',
      evidence: '用 Python/JS 实现有序数组左边界定位函数并通过重复值与越界测试',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '在写二分查找算中间位置时，很多老语言教程提醒别写 `(left + right) / 2`，而推荐写 `left + (right - left) // 2`；另外如果遇到数组里出现多个重复的目标值 `[1, 3, 3, 3, 9]`，经典精确查找直接命中中间那个 `3` 返回下标 `2`。如果想找“**第一个** 3 在哪里”，命中后该怎么办？',
      options: [
        {
          id: 'shrink-right',
          label:
            '不能停！记录或锁定候选位置后继续往左半边缩（令 `right = mid` 缩小右边界），直到区间只剩第一个 >= target 的位置',
          feedback:
            '太精准了！这就是工程里最常用的 `lower_bound`（第一个 >= target 的位置），比只查任意一个命中位置有用十倍！',
        },
        {
          id: 'linear-back-scan',
          label: '命中下标 2 之后再一直 `i -= 1` 慢慢往回挪找第一个',
          feedback:
            '如果数组里有 100 万个重复的 3，慢慢 `i -= 1` 就退化成 O(n) 慢代码了，而收缩右边界照样保持 O(log n)！',
        },
      ],
      answer: 'shrink-right',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '翻字典对半撕比喻：锁定 `[left, right)` 左闭右开区间就再也不死循环',
      blocks: [
        {
          type: 'text',
          text: '为什么新手写二分老写出死循环？因为左右边界一会加 1 一会不加 1 搞混了！只要死守这一套统一模板：**找“第一个满足条件的位置”（`lower_bound`），区间永远定成左闭右开 `[lo=0, hi=len(arr))`**，保证不踩边界坑：',
        },
        {
          type: 'flow',
          caption: '万能二分查找左边界模板（永不死循环）',
          nodes: [
            '1. lo = 0, hi = len(arr)',
            '2. 循环 while lo < hi（相遇就出答案）',
            '3. 若 arr[mid] < target：答案一定在右边 → lo = mid + 1',
            '4. 否则 arr[mid] >= target：mid 可能是答案 → hi = mid',
          ],
        },
        {
          type: 'callout',
          tone: 'tip',
          text: '**进阶大招——二分答案（Binary Search on Answer）**：当题目问“卡车至少要装多少重量才能在 D 天内运完货”时，只要答案具有单调性（装 X 吨行，那比 X 更重一定行），就可以直接对答案范围 `[minCap, maxCap]` 做二分猜值再验证！',
        },
      ],
    },
    {
      id: 'sim',
      kind: 'simulator',
      simulator: 'dsa-visualizer',
      title: '步进透视：看 100 万行数据如何最多 20 步精准定位',
      prompt: '点击视图 2（二分查找），观察每一次砍掉一半不可能区间后的剩余范围。',
      explorationGoal:
        '理解为什么任何单调递增序列（数组下标、时间戳或单调阈值）都能被 O(log n) 折半缩窄。',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '双语实战：实现精准无死循环的左边界与出现次数统计',
      prompt:
        '实现 `lowerBound(nums, target)`：在已按升序排列的 `nums` 中用 O(log n) 二分查找返回**第一个 `>= target` 的元素下标**（若所有元素都 `< target`，返回 `nums.length`）。再基于它实现 `countTarget(nums, target)`（算出 `lowerBound(nums, target + 1) - lowerBound(nums, target)`，当元素为整数时直接 O(log n) 算出出现次数！）。',
      starter:
        'function lowerBound(nums, target) {\n  let lo = 0;\n  let hi = nums.length;\n  // while (lo < hi) ...\n  return lo;\n}\n\nfunction countTarget(nums, target) {\n  // 返回 target 在升序整数数组中的出现次数\n  return 0;\n}',
      tests:
        "__run('lowerBound 在含重复值及越界场景下准确返回首个 >= target 下标', () => {\n  assert.equal(lowerBound([1, 3, 3, 3, 9], 3), 1);\n  assert.equal(lowerBound([1, 3, 3, 3, 9], 4), 4);\n  assert.equal(lowerBound([1, 3, 3, 3, 9], 99), 5);\n  assert.equal(lowerBound([], 5), 0);\n});\n__run('countTarget O(log n) 算出出现次数', () => {\n  assert.equal(countTarget([1, 3, 3, 3, 9], 3), 3);\n  assert.equal(countTarget([1, 3, 3, 3, 9], 2), 0);\n});",
      hints: [
        '循环 `while (lo < hi)`：令 `const mid = lo + ((hi - lo) >> 1)`。',
        '如果 `nums[mid] < target`，说明 mid 和它左边都太小了，`lo = mid + 1`；否则 `hi = mid`。',
        '`countTarget` 直接返回 `lowerBound(nums, target + 1) - lowerBound(nums, target)`。',
      ],
      solution:
        'function lowerBound(nums, target) {\n  let lo = 0;\n  let hi = nums.length;\n  while (lo < hi) {\n    const mid = lo + ((hi - lo) >> 1);\n    if (nums[mid] < target) lo = mid + 1;\n    else hi = mid;\n  }\n  return lo;\n}\n\nfunction countTarget(nums, target) {\n  return lowerBound(nums, target + 1) - lowerBound(nums, target);\n}',
      python: {
        starter:
          'def lower_bound(nums, target):\n    lo, hi = 0, len(nums)\n    # 用左闭右开二分找第一个 >= target 的下标\n    return lo\n\ndef count_target(nums, target):\n    # 利用 lower_bound 算出整数 target 的出现次数\n    return 0',
        tests:
          "__run('lower_bound 准确返回首个 >= target 的下标', lambda: (\n    assert_eq(lower_bound([1, 3, 3, 3, 9], 3), 1),\n    assert_eq(lower_bound([1, 3, 3, 3, 9], 4), 4),\n    assert_eq(lower_bound([1, 3, 3, 3, 9], 99), 5),\n    assert_eq(lower_bound([], 5), 0),\n))\n__run('count_target 对数时间统计频次', lambda: (\n    assert_eq(count_target([1, 3, 3, 3, 9], 3), 3),\n    assert_eq(count_target([1, 3, 3, 3, 9], 2), 0),\n))",
        solution:
          'def lower_bound(nums, target):\n    lo, hi = 0, len(nums)\n    while lo < hi:\n        mid = lo + (hi - lo) // 2\n        if nums[mid] < target:\n            lo = mid + 1\n        else:\n            hi = mid\n    return lo\n\ndef count_target(nums, target):\n    return lower_bound(nums, target + 1) - lower_bound(nums, target)',
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看前文说出：1）为什么左闭右开二分模板里写 `hi = len(nums)` 而条件是 `while lo < hi`；2）什么叫“二分答案”？',
      checklist: [
        'hi = len(nums) 代表所有元素都小于 target 时刚好返回 len(nums)，当 lo == hi 时搜索区间只剩这一个交叉点即收敛结束，绝不死循环',
        '当直接求最优解很难但“判断某个猜测值 X 是否达标”很简单且满足单调性时，可以直接在答案区间做二分猜值',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '你的前端 Git 提交记录共 20,000 次（从 #1 到 #20000 线性演进），某次引入了页面白屏 Bug：确定旧版 #1 没问题，新版 #20000 有问题，且引入之后全部提交都有该 Bug。',
      prompt:
        '用 `git bisect`（二分定位坏提交）最多运行几次测试就能精准抓出第一个引入 Bug 的罪魁祸首？',
      options: [
        {
          id: 'log2-20k',
          label:
            '最多约 15 次（2^15 = 32768 > 20000）！这就是查找“第一个 BAD 提交”的 lower_bound 二分原型',
          feedback:
            '太赞了！`git bisect` 就是二分左边界在日常排障里最神效的工具之一，从几万次提交里 15 步直接锁定元凶。',
        },
        {
          id: 'ten-thousand',
          label: '平均要回退测 10,000 次',
          feedback: '每测 1 次都能砍掉一半排查区间，2 万次提交只需要 log2(20000) ≈ 15 次测试！',
        },
      ],
      answer: 'log2-20k',
    },
  ],
  review: {
    prompt: '回顾二分查找核心不变式、左右边界与单调猜值应用。',
    checklist: [
      '满足单调性即可二分',
      '左闭右开模板避免边界混乱',
      'Python bisect 模块底层即同一逻辑',
    ],
    questions: [
      {
        id: 'q1',
        prompt: '在 Python 标准库里，哪个内置模块直接提供了经 C 优化的 `lower_bound` 能力？',
        options: [
          {
            id: 'bisect',
            label:
              '`bisect.bisect_left`（对应 lower_bound）与 `bisect.bisect_right`（对应 upper_bound）',
            feedback:
              '完全正确！实际业务里可以直接用标准库 `bisect`，同时又彻底理解它背后的不变式。',
          },
          {
            id: 'heapq',
            label: '`heapq` 模块',
            feedback: '`heapq` 是优先队列/堆；有序二分查找的标准库叫 `bisect`。',
          },
        ],
        answer: 'bisect',
      },
    ],
  },
  evidence: {
    task: '用两句话解释“单调性”为什么是能否使用二分查找的前提条件。',
    checklist: [
      '说明“一旦 mid 不满足就能安全扔掉左半边或右半边”的原因',
      '举出一个实际开发中的二分定位例子',
    ],
  },
  sources: ['python-docs'],
  updatedAt: '2026-11-25',
};

export default lesson;
