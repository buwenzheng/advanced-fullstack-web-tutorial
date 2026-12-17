import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'arrays-two-pointers',
  scenario:
    '你在帮后台大表格做原地去重与有效区间归并，直接调用 `splice` / `pop(i)` 循环删除并新建中间切片，结果大数组频繁复制触发长 GC 停顿；同时在合并两条已经排好序的审计日志时又重新拼接全排序，把本来 $O(n + m)$ 的工作平白拉成 $O((n+m)\\log(n+m))$。',
  objectives: [
    {
      text: '利用数组内存连续支持 $O(1)$ 随机索引的特性，掌握对撞指针与快慢读写指针原地消除多余拷贝',
      evidence:
        '双语手写有序日志原地去重/合并或有效双指针过滤函数，满足 $O(1)$ 额外空间或 $O(n)$ 时间断言',
    },
  ],
  activities: [
    {
      id: 'predict-array-insert',
      kind: 'predict',
      title: '先猜一猜：数组为什么“查第 5 万个元素只要一瞬，往开头插一个却慢得要死”？',
      prompt:
        '在标准连续内存数组末尾 `append`/`push` vs 在下标 `0` 头部插入元素，两者的性能差别本质来源是什么？',
      options: [
        {
          id: 'opt-contiguous',
          label:
            '数组元素紧密贴着排在连续内存地址上，开头塞一个新元素逼得后面全部元素挨个往右挪一格（O(n)）',
          feedback:
            '完全正确！正是因为“紧密挨着”，按下标算地址 `base + idx * size` 才能 O(1) 直达；代价就是中间或头部增删需要整段搬家。',
        },
        {
          id: 'opt-hash',
          label: '因为索引 0 需要重新计算整个数组的哈希校验和',
          feedback: '连续数组不需要任何哈希计算。',
        },
      ],
      answer: 'opt-contiguous',
    },
    {
      id: 'explain-two-pointers',
      kind: 'explain',
      title: '机制拆解：读写双指针与对撞双指针',
      blocks: [
        {
          type: 'text',
          text: '把数组想成一排紧紧贴在一起的储物柜，只要你手上有两个索引指针（`slow` 负责写安全区末尾，`fast` 负责向前扫描探测新值），不需要真的调用开销巨大的 `splice` 腾位置——直接用 `fast` 扫到合乎条件的元素覆盖写进 `slow` 格子里，最后截断或返回长度 `slow`，一趟线性扫描、零多余数组拷贝就干完清洗任务！',
        },
        {
          type: 'compare',
          left: {
            title: '对撞指针 & 快慢指针适用场景',
            items: [
              '有序数组两数之和 / 区间合并（对撞相向移动）',
              '有序去重 / 过滤特定元素原地紧凑（快慢读写）',
              '链表/状态序列找环与中点（1 步 vs 2 步）',
            ],
          },
          right: {
            title: '硬套双指针会翻车的场景',
            items: [
              '对完全无序的数组强行用左右对撞找和，前提不成立！',
              '在并发读共享切片时直接原地覆盖写造成数据撕裂',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '边界提示：双指针原地修改能省出极高内存性能，但它会破坏调用方原来的数组内容。如果输入数组是 React 不可变状态（props / Redux / snapshot）或并发共享视图，请**按语义返回新切片或明确命名 mutate 函数**，绝不要偷偷原地改坏别人的状态引用！',
        },
      ],
    },
    {
      id: 'sim-two-pointers',
      kind: 'simulator',
      title: '推演：有序数组上的对撞双指针',
      simulator: 'dsa-visualizer',
      presetId: 'dsa-two-pointers',
      failureMode: 'dsa-quadratic-scan',
      prompt:
        '在推演器里用左右指针寻找和为 15 的一对数字；再切换故障注入，观察双重循环如何重复比较。把两种模式的比较次数记进笔记。',
      explorationGoal: '确认对撞指针每次排除一侧、比较次数随 n 线性增长，而不是平方增长。',
    },
    {
      id: 'diff-boundary-bug',
      kind: 'diff',
      title: 'Diff 审查：找出双指针去重漏边界的隐患代码',
      prompt: '审阅下面的原地有序去重 Diff，哪一个修改片会在空数组或首项下标上直接踩坑？',
      prTitle: 'perf(array): in-place deduplicate sorted timestamps',
      hunks: [
        {
          id: 'hunk-empty-miss',
          file: 'utils/dedupe.ts',
          header: '@@ -1,6 +1,8 @@ export function dedupeSorted(nums: number[]): number {',
          lines: [
            { op: 'add', text: '  let slow = 1;' },
            { op: 'add', text: '  for (let fast = 1; fast < nums.length; fast += 1) {' },
            {
              op: 'add',
              text: '    if (nums[fast] !== nums[slow - 1]) { nums[slow++] = nums[fast]; }',
            },
          ],
          feedback:
            '抓住了！如果传入空数组 `[]`，没写 `if (nums.length === 0) return 0;` 前置守卫就直接返回 `1`，调用方截断读取 `nums[0]` 立刻拿到 `undefined`！',
        },
        {
          id: 'hunk-two-sum',
          file: 'utils/dedupe.ts',
          header:
            '@@ -12,6 +12,8 @@ export function twoSumSorted(nums: number[], target: number) {',
          lines: [
            { op: 'add', text: '  let l = 0, r = nums.length - 1;' },
            { op: 'add', text: '  while (l < r) {' },
            { op: 'add', text: '    const sum = nums[l] + nums[r];' },
          ],
          feedback: 'l < r 保证同一元素不会被加两次，符合空/单元素自然跳过原则。',
        },
      ],
      buggyHunk: 'hunk-empty-miss',
    },
    {
      id: 'code-two-pointers',
      kind: 'code',
      title: '动手编写：快慢双指针有序去重 + 对撞指针有序两数求和（Python / JS）',
      prompt:
        '请实现两个函数：1）`dedupe_sorted(nums)` / `dedupeSorted(nums)`：原地修改已排序整数数组使每个值最多出现一次，并返回去重后的有效前段长度 $k$（处理空数组边界返回 `0`）；2）`two_sum_sorted(nums, target)` / `twoSumSorted(nums, target)`：给定升序数组寻找两个不同下标 `(i, j)`（0-based, `i < j`）使其和等于 `target`，若不存在返回 `None` / `null`（禁止 $O(n^2)$ 嵌套遍历！）。',
      hints: [
        'dedupe_sorted 第一行先判 if not nums: return 0，然后 slow = 1，fast 从 1 到 len - 1。',
        'two_sum_sorted 利用升序单调性：s = nums[l] + nums[r]，小了 l++，大了 r--。',
      ],
      python: {
        starter: `def dedupe_sorted(nums: list[int]) -> int:
    # TODO: 原地快慢双指针去重并返回新长度
    return 0


def two_sum_sorted(nums: list[int], target: int) -> tuple[int, int] | None:
    # TODO: O(n) 对撞双指针寻址
    return None
`,
        tests: `arr = [1, 1, 2, 2, 2, 5]
k = dedupe_sorted(arr)
assert k == 3 and arr[:k] == [1, 2, 5]
assert dedupe_sorted([]) == 0
assert dedupe_sorted([42]) == 1

assert two_sum_sorted([2, 7, 11, 15], 9) == (0, 1)
assert two_sum_sorted([1, 3, 4, 8], 10) is None
assert two_sum_sorted([3, 3], 6) == (0, 1)
`,
        solution: `def dedupe_sorted(nums: list[int]) -> int:
    if not nums:
        return 0
    slow = 1
    for fast in range(1, len(nums)):
        if nums[fast] != nums[slow - 1]:
            nums[slow] = nums[fast]
            slow += 1
    return slow


def two_sum_sorted(nums: list[int], target: int) -> tuple[int, int] | None:
    left, right = 0, len(nums) - 1
    while left < right:
        s = nums[left] + nums[right]
        if s == target:
            return (left, right)
        if s < target:
            left += 1
        else:
            right -= 1
    return None
`,
      },
      js: {
        starter: `function dedupeSorted(nums) {
  // TODO: 原地快慢双指针去重并返回有效长度
  return 0;
}

function twoSumSorted(nums, target) {
  // TODO: 返回 [i, j] 或 null
  return null;
}
`,
        tests: `const arr = [1, 1, 2, 2, 2, 5];
const k = dedupeSorted(arr);
if (k !== 3 || JSON.stringify(arr.slice(0, k)) !== '[1,2,5]') throw new Error('dedupe failed');
if (dedupeSorted([]) !== 0) throw new Error('empty check failed');
if (dedupeSorted([42]) !== 1) throw new Error('single element failed');

if (JSON.stringify(twoSumSorted([2, 7, 11, 15], 9)) !== '[0,1]') throw new Error('twoSum failed');
if (twoSumSorted([1, 3, 4, 8], 10) !== null) throw new Error('expected null');
if (JSON.stringify(twoSumSorted([3, 3], 6)) !== '[0,1]') throw new Error('same pair values failed');
`,
        solution: `function dedupeSorted(nums) {
  if (nums.length === 0) return 0;
  let slow = 1;
  for (let fast = 1; fast < nums.length; fast += 1) {
    if (nums[fast] !== nums[slow - 1]) {
      nums[slow] = nums[fast];
      slow += 1;
    }
  }
  return slow;
}

function twoSumSorted(nums, target) {
  let left = 0;
  let right = nums.length - 1;
  while (left < right) {
    const sum = nums[left] + nums[right];
    if (sum === target) return [left, right];
    if (sum < target) left += 1;
    else right -= 1;
  }
  return null;
}
`,
      },
    },
    {
      id: 'recall-pointers',
      kind: 'recall',
      title: '遮蔽回忆：双指针两大核心条件',
      prompt: '关闭上方讲解，回答下列问题：',
      checklist: [
        '对撞双指针能够安全舍弃一端元素的单调性前提是什么？',
        '快慢指针原地写数组比在 `for` 循环中 `splice` 快在哪里，同时需要注意什么不可变状态约束？',
      ],
    },
    {
      id: 'transfer-merge',
      kind: 'transfer',
      title: '跨情境迁移：合并两路已按时间排序的微服务日志流',
      scenario:
        '服务 A 和服务 B 各自返回了按 timestamp 升序排列的 10 万条日志列表，前端需要将它们整合成全局按时间有序的列表。',
      prompt: '下面哪种处理既最快又最干净？',
      options: [
        {
          id: 'opt-two-way-merge',
          label:
            '分别在两条数组头部放指针 i=0, j=0，每次挑较小时间戳追加进新数组并推进对应指针（O(n + m) 一次归并）',
          feedback:
            '完全正确！归并排序最后一层的双指针思路，彻底省掉再排一遍的 O((n+m)log(n+m)) 开销！',
        },
        {
          id: 'opt-concat-sort',
          label: '用 `[...logsA, ...logsB].sort(...)` 重新暴力快排',
          feedback: '虽然写法短，但浪费了双方本来有序的宝贵前提。',
        },
      ],
      answer: 'opt-two-way-merge',
    },
  ],
  review: {
    prompt: '回顾连续数组与双指针直觉：',
    checklist: ['随机访问 O(1) vs 头删插 O(n)', '快慢重写省内存 / 对撞利用单调性'],
    questions: [
      {
        id: 'q-empty-guard',
        prompt:
          '使用 `slow = 1` 原地双指针去重数组前，第一步为什么必须显式校验 `nums.length === 0`？',
        options: [
          {
            id: 'a-guard',
            label: '否则空数组也会错返新长度 1，引发下游越界或读取 undefined',
            feedback: '精准！边界测试用例专抓这种遗漏。',
          },
          {
            id: 'a-perf',
            label: '只为了加快 CPU 分支预测速度',
            feedback: '核心目的是功能正确性边界保护。',
          },
        ],
        answer: 'a-guard',
      },
      {
        id: 'q-unsorted',
        prompt: '对于**尚未排序**、只要求找出两数之和下标（且不能打乱原下标）的数组，首选方案是？',
        options: [
          {
            id: 'a-hashmap',
            label: '用哈希表一次扫描记下已见过的值与原下标（O(n)）',
            feedback: '完全正确！无序数据用空间换时间找回原下标更稳健。',
          },
          {
            id: 'a-two-ptr',
            label: '直接用首尾对撞指针相向移动',
            feedback: '无序状态下无法判断移动左指针还是右指针能增大还是减小总和！',
          },
        ],
        answer: 'a-hashmap',
      },
    ],
  },
  evidence: {
    task: '完成快慢指针去重与对撞指针双语测试（包含空数组、单元素与重值边界）。',
    checklist: [
      'dedupeSorted 与 twoSumSorted 双轨测试通过',
      '识别 React/不可变状态禁用就地修改的场景边界',
    ],
  },
  sources: ['python-docs'],
  updatedAt: '2026-12-17',
};

export default lesson;
