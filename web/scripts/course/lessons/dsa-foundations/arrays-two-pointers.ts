import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'arrays-two-pointers',
  scenario:
    '后端要把两台服务器各自按时间排好序的错误日志 `logsA` 和 `logsB` 合并成一条完整时间线，同时去掉相邻重复的日志编号。新手写了拼接 + 全量重新排序，能不能只走一趟一次搞定？',
  objectives: [
    {
      text: '理解数组（list）在内存里是一排挨着放的柜子：按编号下标读取只要 O(1)，但在头部/中间插删却要 O(n) 挪格子',
      evidence: '理解动态数组尾插摊还 O(1) 与头插挪动的代价',
    },
    {
      text: '掌握“双指针”三大套路：相向对撞指针、同向快慢指针与有序数组归并双指针',
      evidence: '用 Python/JS 实现有序数组去重合并双指针算法并通过测试',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '在一个已经从小到大排好序的数组 `nums` 里，想去掉重复元素（只保留每个值的第一次出现）并保持原地排序，除了额外开一个 Set，还有一种不怎么占内存的走法，至少需要几个游标（指针）？',
      options: [
        {
          id: 'two-pointers',
          label:
            '两个同向快慢指针：慢指针 `write` 守住“不重复区尾巴”，快指针 `read` 负责往后探新值',
          feedback:
            '答对了！快慢指针不需要额外新建大数组或反复删元素触发挪位，一趟遍历 O(n) 时间、O(1) 额外空间就能稳稳去重。',
        },
        {
          id: 'shuffle-loop',
          label: '只能每发现一个重复就调用一次 `pop(i)`，然后让列表后面所有元素往前搬一格',
          feedback:
            '循环里频繁从数组中间 `pop(i)` 会引发一连串搬家挪位，整体会退化成慢吞吞的 O(n²)！',
        },
      ],
      answer: 'two-pointers',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '电影院连座比喻：下标秒寻座位，双指针不用来回倒腾',
      blocks: [
        {
          type: 'text',
          text: '数组/Python 列表在内存里就像电影院里连在一起的一排座位：`list[5]` 直接跳到第 6 个座（O(1)），末尾加座 `append` 通常也很快；但如果在第 1 个座位强塞一人，后面所有人全都得起身往右挪一格！',
        },
        {
          type: 'compare',
          left: {
            title: '双指针：相向 vs 同向快慢',
            items: [
              '左右对撞（`l=0, r=len-1`）：适合“有序两数之和”、回文检查，每次排除一端',
              '同向快慢（`slow, fast`）：`fast` 探路、`slow` 写入，适合就地过滤/去重',
            ],
          },
          right: {
            title: '两路有序归并指针（`i`, `j`）',
            items: [
              '两队本来就是排好序的，每次比 `a[i]` 和 `b[j]` 谁小就挑谁放结果里并前移指针',
              '只需 O(n + m)，比拼起来重新 sort 的 O((n+m)log(n+m)) 更快！',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'tip',
          text: '记住口诀：**有序 + 配对/合并/去重，优先想到双指针**，它往往能把两层循环直接压成一趟遍历。',
        },
      ],
    },
    {
      id: 'incident',
      kind: 'incident',
      title: '性能排查：为什么删除测试名单里的无效账号花了 9 秒？',
      prompt:
        '批处理脚本要从 20 万条有序列表中剔除几万条黑名单前缀记录，代码里边遍历边 `arr.splice(i, 1)` / `list.pop(i)`，看监控找原因：',
      service: 'batch-cleaner',
      metrics: [
        { label: '待清理列表长度', value: '200,000 条', tone: 'warn' },
        { label: '执行耗时', value: '9,400 ms', tone: 'error' },
      ],
      logs: [
        {
          time: '01:12:00',
          level: 'INFO',
          message: 'start removing flagged rows with in-loop pop(i)',
        },
        { time: '01:12:05', level: 'WARN', message: 'shifted ~100k tail elements on each removal' },
        {
          time: '01:12:09',
          level: 'ERROR',
          message: 'job exceeded 8s budget (quadratic array shifts)',
        },
      ],
      options: [
        {
          id: 'shift-overhead',
          label:
            '每次从数组中间删除元素都要把后面十几万个元素整体往前平移一格，累加成了 O(n²) 的搬运工灾难！',
          feedback:
            '完全看透！改成快慢写指针一次只挪需要留下的元素，或者直接新建过滤列表，耗时立刻跌回几十毫秒。',
        },
        {
          id: 'cpu-cache-cold',
          label: '只因为 Python/JS 的 for 循环本身不支持超过 10 万次。',
          feedback: '一趟 20 万次循环只需几毫秒，真正拖慢 9 秒的是每次删元素触发的内存整体平移。',
        },
      ],
      answer: 'shift-overhead',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '双语实战：双指针合并两个有序序列并去重',
      prompt:
        '实现 `mergeSortedUnique(a, b)`：输入两个已经按**非降序**排好序的数字数组 `a` 和 `b`，使用双指针一趟归并它们，返回一个**升序且不含任何重复元素**的新数组（不能在最后偷偷调用 `.sort()`）。',
      starter:
        'function mergeSortedUnique(a, b) {\n  const out = [];\n  let i = 0;\n  let j = 0;\n  // 用 i, j 双指针按大小归并并跳过与 out 末尾相同的重复值\n  return out;\n}',
      tests:
        "__run('归并含重复元素的两个有序数组', () => {\n  assert.deepEqual(mergeSortedUnique([1, 2, 2, 5], [2, 3, 5, 8]), [1, 2, 3, 5, 8]);\n});\n__run('处理空数组和全相等元素', () => {\n  assert.deepEqual(mergeSortedUnique([], [4, 4]), [4]);\n  assert.deepEqual(mergeSortedUnique([7], []), [7]);\n});",
      hints: [
        '写一个小助手函数 `pushUnique(val)`：只有当 `out.length === 0 || out[out.length - 1] !== val` 时才 `out.push(val)`。',
        '当 `i < a.length && j < b.length` 时，谁小挑谁推进对应指针；结束后把 `a` 或 `b` 剩下的尾巴同样通过 `pushUnique` 扫完。',
      ],
      solution:
        'function mergeSortedUnique(a, b) {\n  const out = [];\n  const pushUnique = (v) => {\n    if (out.length === 0 || out[out.length - 1] !== v) out.push(v);\n  };\n  let i = 0;\n  let j = 0;\n  while (i < a.length && j < b.length) {\n    if (a[i] <= b[j]) {\n      pushUnique(a[i]);\n      i += 1;\n    } else {\n      pushUnique(b[j]);\n      j += 1;\n    }\n  }\n  while (i < a.length) pushUnique(a[i++]);\n  while (j < b.length) pushUnique(b[j++]);\n  return out;\n}',
      python: {
        starter:
          'def merge_sorted_unique(a, b):\n    out = []\n    i = 0\n    j = 0\n    # 用 i, j 双指针归并两个有序列表并去重\n    return out',
        tests:
          "__run('归并含重复元素的两个有序列表', lambda: assert_eq(merge_sorted_unique([1, 2, 2, 5], [2, 3, 5, 8]), [1, 2, 3, 5, 8]))\n__run('处理空列表与全相等元素', lambda: (\n    assert_eq(merge_sorted_unique([], [4, 4]), [4]),\n    assert_eq(merge_sorted_unique([7], []), [7]),\n))",
        solution:
          'def merge_sorted_unique(a, b):\n    out = []\n    def push_unique(val):\n        if not out or out[-1] != val:\n            out.append(val)\n    i = 0\n    j = 0\n    while i < len(a) and j < len(b):\n        if a[i] <= b[j]:\n            push_unique(a[i])\n            i += 1\n        else:\n            push_unique(b[j])\n            j += 1\n    while i < len(a):\n        push_unique(a[i])\n        i += 1\n    while j < len(b):\n        push_unique(b[j])\n        j += 1\n    return out',
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看前文回答：1）为什么往数组开头插入元素比末尾追加慢得多？2）什么情况下“对撞指针”和“快慢指针”最顺手？',
      checklist: [
        '数组连续存放，中间或开头增删需要整体平移后面全部元素（O(n)），末尾追加均摊只需 O(1)',
        '有序找配对/回文常用左右对撞指针；一趟过滤/就地去重常用快慢读写指针；两段有序合并用两路推进指针',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '你要实现一个函数检查用户输入的一串小写字母去掉非字母后是不是“回文”（正着读和反着读一模一样），比如 `"ab_ba"`。',
      prompt: '不想额外反转复制一条新字符串占用双倍内存，最快怎么判断？',
      options: [
        {
          id: 'collide-lr',
          label:
            '放左右对撞双指针 `left=0, right=len-1`，一边跳过非字母一边比较两端字符是否相等，直到相遇',
          feedback: '太稳了！时间 O(n)、额外空间只要 O(1)，发现第一对不相等立刻提前返回 False。',
        },
        {
          id: 'nested-slice',
          label: '每次切掉头尾然后拷贝生成一个新子串递归判断',
          feedback: '每次切片都会分配新字符串拷贝，多花了大量 O(n²) 拷贝成本。',
        },
      ],
      answer: 'collide-lr',
    },
  ],
  review: {
    prompt: '回顾数组的内存特性与双指针套路。',
    checklist: [
      '下标读取 O(1)，中间增删搬移 O(n)',
      '掌握同向快慢指针与两路有序归并',
      '避免在循环里原地 splice/pop(0)',
    ],
    questions: [
      {
        id: 'q1',
        prompt:
          '你收到两个各自已按时间升序排列的百万条日志流，合并成一条全局升序日志流的最优复杂度是？',
        options: [
          {
            id: 'linear-merge',
            label: 'O(n + m)：用双指针比较当前两条日志头谁更早，一趟顺完',
            feedback: '没错！利用原本已经有序的条件，省去了重新排序的 log N 倍开销。',
          },
          {
            id: 'concat-quicksort',
            label: '只能先拼起来再跑快排 O((n+m) log(n+m))',
            feedback: '本来就已经有序的两路，直接双指针归并就是最快的线性时间！',
          },
        ],
        answer: 'linear-merge',
      },
    ],
  },
  evidence: {
    task: '用两三句话总结快慢指针和两路归并指针各自在什么场景最省时间。',
    checklist: ['区分了连续数组头删与尾加的性能差异', '能口述双指针的移动停止条件'],
  },
  sources: ['python-docs'],
  updatedAt: '2026-11-25',
};

export default lesson;
