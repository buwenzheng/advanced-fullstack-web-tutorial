import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'sorting-stability',
  scenario:
    '工单列表先按“创建时间升序”排好，再按“优先级升序”做第二次排序。上线后同等优先级的工单顺序每天都在抖：有的浏览器保持原时间序，有的把后创建的工单顶到前面。值班同学按“同优先级里先来后到”处理，结果分到了错误工单。根因是第二次排序用不稳定算法，把第一次的次序打乱了。',
  objectives: [
    {
      text: '分清稳定排序与不稳定排序，能用手写归并保持相等键的原相对次序',
      evidence: '双语实现按优先级稳定排序，同等优先级保持输入顺序',
    },
  ],
  activities: [
    {
      id: 'predict-unstable',
      kind: 'predict',
      title: '先猜一猜：第二次排序为什么会打乱时间序？',
      prompt: '列表已按时间排好。再按优先级排序时，若算法不稳定，同等优先级元素会怎样？',
      options: [
        {
          id: 'opt-lose-order',
          label: '它们之间的原时间次序不被保证，可能被交换',
          feedback: '对。不稳定排序只保证键有序，不保证相等键的相对位置。',
        },
        {
          id: 'opt-always-keep',
          label: '只要键相同，任何排序都会保持原来的先后',
          feedback: '这只对稳定排序成立。',
        },
      ],
      answer: 'opt-lose-order',
    },
    {
      id: 'explain-stable',
      kind: 'explain',
      title: '机制拆解：稳定性是多关键字排序的前提',
      blocks: [
        {
          type: 'text',
          text: '稳定排序的定义很窄：比较键相等时，原来在前的元素排序后仍在前。多关键字排序可以“先按次关键字稳定排序，再按主关键字稳定排序”，最终同时满足两层次序。归并排序在合并时，左段元素 `<=` 右段就先取左，就能保住稳定性。快速排序的分区通常不稳定；工程上若语言运行时的 `sort` 已保证稳定，优先用它，并写测试锁住相等键次序。',
        },
        {
          type: 'compare',
          left: {
            title: '需要稳定排序',
            items: [
              '多列排序：先时间后优先级，或表格先点一列再点另一列',
              '导出对账：同等金额必须保持原始流水顺序',
              '分页列表：相等排序键下顺序抖动会造成重复/遗漏观感',
            ],
          },
          right: {
            title: '可以不强调稳定',
            items: [
              '只按唯一主键排序，相等键根本不会出现',
              '一次性按组合键 `(priority, createdAt, id)` 排序，不依赖两次独立排序',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：1）不要假设所有语言/旧引擎的默认 sort 都稳定，跨端列表必须查清并加回归测试；2）比较函数必须满足严格弱序，相等时返回 0，禁止用随机数或当前时间做比较，否则排序结果不可复现。',
        },
      ],
    },
    {
      id: 'code-stable-sort',
      kind: 'code',
      title: '动手：按优先级稳定排序工单',
      prompt:
        '实现 `stable_sort_tickets(tickets)` / `stableSortTickets(tickets)`。每个 ticket 是 `{id, priority}`。按 `priority` 升序排列；`priority` 相同则保持输入中的相对顺序。不要修改入参数组，返回新数组。',
      hints: [
        '可用稳定的归并：合并时左边 priority <= 右边就取左边。',
        '也可以给每项记下原下标，排序键变成 `(priority, index)`。',
      ],
      python: {
        starter: `def stable_sort_tickets(tickets: list[dict]) -> list[dict]:
    # TODO: 按 priority 升序稳定排序
    return tickets
`,
        tests: `src = [
    {"id": "a", "priority": 2},
    {"id": "b", "priority": 1},
    {"id": "c", "priority": 2},
    {"id": "d", "priority": 1},
]
got = stable_sort_tickets(src)
assert [t["id"] for t in got] == ["b", "d", "a", "c"]
assert [t["id"] for t in src] == ["a", "b", "c", "d"]
assert stable_sort_tickets([]) == []
`,
        solution: `def stable_sort_tickets(tickets: list[dict]) -> list[dict]:
    arr = list(tickets)

    def merge_sort(items: list[dict]) -> list[dict]:
        if len(items) <= 1:
            return items
        mid = len(items) // 2
        left = merge_sort(items[:mid])
        right = merge_sort(items[mid:])
        out: list[dict] = []
        i = j = 0
        while i < len(left) and j < len(right):
            if left[i]["priority"] <= right[j]["priority"]:
                out.append(left[i])
                i += 1
            else:
                out.append(right[j])
                j += 1
        out.extend(left[i:])
        out.extend(right[j:])
        return out

    return merge_sort(arr)
`,
      },
      js: {
        starter: `function stableSortTickets(tickets) {
  return tickets;
}
`,
        tests: `const src = [
  { id: 'a', priority: 2 },
  { id: 'b', priority: 1 },
  { id: 'c', priority: 2 },
  { id: 'd', priority: 1 },
];
const got = stableSortTickets(src);
if (got.map((t) => t.id).join(',') !== 'b,d,a,c') throw new Error('order ' + got.map((t) => t.id));
if (src.map((t) => t.id).join(',') !== 'a,b,c,d') throw new Error('mutated input');
if (stableSortTickets([]).length !== 0) throw new Error('empty');
`,
        solution: `function stableSortTickets(tickets) {
  const mergeSort = (items) => {
    if (items.length <= 1) return items.slice();
    const mid = Math.floor(items.length / 2);
    const left = mergeSort(items.slice(0, mid));
    const right = mergeSort(items.slice(mid));
    const out = [];
    let i = 0;
    let j = 0;
    while (i < left.length && j < right.length) {
      if (left[i].priority <= right[j].priority) out.push(left[i++]);
      else out.push(right[j++]);
    }
    return out.concat(left.slice(i), right.slice(j));
  };
  return mergeSort(tickets);
}
`,
      },
    },
    {
      id: 'diff-compare-zero',
      kind: 'diff',
      title: 'Diff：找出破坏稳定性的比较函数',
      prompt: '哪个改动会让同等优先级工单次序不可复现？',
      prTitle: 'fix(queue): sort tickets by priority',
      hunks: [
        {
          id: 'hunk-copy',
          file: 'src/tickets/sort.ts',
          header: '@@ -10,3 +10,4 @@ export function sortTickets(tickets: Ticket[]) {',
          lines: [
            { op: 'ctx', text: '  const copy = tickets.slice();' },
            { op: 'add', text: '  copy.sort((a, b) => a.priority - b.priority);' },
            { op: 'ctx', text: '  return copy;' },
          ],
          feedback: '复制后再排序是对的，且现代 JS 的 sort 稳定。',
        },
        {
          id: 'hunk-random',
          file: 'src/tickets/sort.ts',
          header: '@@ -10,3 +10,4 @@ export function sortTickets(tickets: Ticket[]) {',
          lines: [
            { op: 'ctx', text: '  const copy = tickets.slice();' },
            {
              op: 'add',
              text: '  copy.sort((a, b) => a.priority - b.priority || Math.random() - 0.5);',
            },
            { op: 'ctx', text: '  return copy;' },
          ],
          feedback: '相等时用随机数打破平局，稳定性被破坏，分页会抖动。',
        },
      ],
      buggyHunk: 'hunk-random',
    },
    {
      id: 'recall-stable',
      kind: 'recall',
      title: '遮蔽回忆：稳定性到底保住了什么？',
      prompt: '合上讲解后回答：',
      checklist: ['稳定排序的定义', '为什么多关键字排序依赖稳定性或组合键'],
    },
    {
      id: 'transfer-table',
      kind: 'transfer',
      title: '迁移：表格二次点击排序',
      scenario: '后台表格先按创建时间排，运营再点“优先级”列。',
      prompt: '怎样保证同优先级仍按时间先后？',
      options: [
        {
          id: 'opt-stable-or-combo',
          label: '使用稳定排序，或直接按 `(priority, createdAt, id)` 组合键排序',
          feedback: '对。两种做法都能锁住第二关键字。',
        },
        {
          id: 'opt-unstable-ok',
          label: '只要优先级数字正确，同优先级内部顺序无所谓',
          feedback: '值班流程依赖先来后到，顺序抖动会分错单。',
        },
      ],
      answer: 'opt-stable-or-combo',
    },
  ],
  review: {
    prompt: '复习排序稳定性：',
    checklist: ['相等键保持原次序', '比较函数必须可复现'],
    questions: [
      {
        id: 'q-merge-left',
        prompt: '稳定归并在左右 priority 相等时为什么先取左边？',
        options: [
          {
            id: 'a-keep-left',
            label: '左边元素原本就在右边前面，先取左才能保住原次序',
            feedback: '正确。',
          },
          {
            id: 'a-faster',
            label: '只是为了少写一个分支，取右也对',
            feedback: '先取右会把原次序颠倒。',
          },
        ],
        answer: 'a-keep-left',
      },
    ],
  },
  evidence: {
    task: '跑通稳定排序测试，并指出 Diff 里破坏稳定性的比较函数。',
    checklist: ['同等优先级保持输入顺序', '不修改原数组'],
  },
  sources: ['python-docs', 'mdn-http'],
  updatedAt: '2026-12-17',
};

export default lesson;
