import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'recursion-backtracking',
  scenario:
    '运营要枚举优惠券叠加的合法组合。你写了递归：选一张就深入，不行再退回换下一张。本地 8 张券还能出结果；活动券扩到 22 张后，调用栈直接打满，接口 502。另一处校验用户正则时，超长输入让回溯次数指数爆炸，CPU 被单请求占满。',
  objectives: [
    {
      text: '用“选择-深入-撤销”写回溯，并用深度/分支上限防止组合爆炸和栈溢出',
      evidence: '双语生成受约束子集，超限输入返回明确失败而不是挂死进程',
    },
  ],
  activities: [
    {
      id: 'predict-stack',
      kind: 'predict',
      title: '先猜一猜：22 张券的子集为什么会把服务打挂？',
      prompt: '子集总数是 2^n。若每条路径都递归且不设上限，n=22 时最危险的是什么？',
      options: [
        {
          id: 'opt-explode',
          label: '搜索树节点数超过四百万，再叠加递归深度，时间和调用栈都会失控',
          feedback: '对。回溯必须剪枝，并且对 n、深度和耗时设硬顶。',
        },
        {
          id: 'opt-memory-only',
          label: '只会多用一点内存，CPU 仍然线性增长',
          feedback: '组合空间是指数级，不是线性。',
        },
      ],
      answer: 'opt-explode',
    },
    {
      id: 'explain-backtrack',
      kind: 'explain',
      title: '机制拆解：递归树、撤销现场与剪枝',
      blocks: [
        {
          type: 'text',
          text: '回溯像走迷宫：在岔路口选一条路，走不通就退回原地，恢复现场再试下一条。代码上就是 `path.append(choice)`，递归，再 `path.pop()`。剪枝是在进入分支前判断“这条路已经不可能优于当前答案或违反约束”，直接不走。它和普通递归的差别是：回溯显式枚举决策序列，所以必须限制深度、候选数量和访问节点数。',
        },
        {
          type: 'compare',
          left: {
            title: '适合回溯',
            items: [
              '需要列出或计数满足约束的组合/排列，且 n 很小',
              '约束能在半路判定失败，剪掉整棵子树',
              '调用方能接受“超过上限就拒绝”，而不是无限算下去',
            ],
          },
          right: {
            title: '不该用回溯硬扛',
            items: [
              'n 到几十仍全量枚举，指数爆炸无法靠加机器解决',
              '忘记 pop 撤销，后续分支读到脏 path',
              '把用户可控的正则/表达式解析做成无深度上限的递归下降',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：面向外部输入的枚举、解析和规则引擎必须设置 `maxDepth`、`maxNodes` 与超时。超限返回 4xx/明确错误，禁止让单请求占满调用栈或 CPU。正则场景优先用线性时间引擎或先做长度与结构预检，而不是放开回溯。',
        },
      ],
    },
    {
      id: 'sim-depth-cap',
      kind: 'simulator',
      title: '推演：有界调用深度 vs 无界嵌套',
      simulator: 'dsa-visualizer',
      presetId: 'dsa-stack',
      failureMode: 'dsa-stack-overflow',
      prompt: '先在有界栈里压入/弹出，再切到无深度上限，观察继续压栈时的爆栈警告。',
      explorationGoal: '把“回溯深度必须封顶”和调用栈溢出对应起来。',
    },
    {
      id: 'code-bounded-subsets',
      kind: 'code',
      title: '动手：带上限的子集枚举',
      prompt:
        '实现 `bounded_subsets(nums, max_n, max_nodes)` / `boundedSubsets(nums, maxN, maxNodes)`。若 `len(nums) > max_n`，返回 `None`/`null`。否则返回全部子集，每个子集保持原数组相对顺序。搜索时每次进入递归计 1 个节点，超过 `max_nodes` 则返回 `None`/`null`。空数组的子集是 `[[]]`。',
      hints: [
        '每个下标做“不选/选”两路；选的时候先 append，返回后 pop。',
        '进入函数先把 nodes+1，超过上限立刻失败。',
      ],
      python: {
        starter: `def bounded_subsets(nums: list[int], max_n: int, max_nodes: int):
    # TODO: 超限返回 None，否则返回全部子集
    return []
`,
        tests: `got = bounded_subsets([1, 2], 4, 50)
assert got is not None
norm = sorted(sorted(x) for x in got)
assert norm == [[], [1], [1, 2], [2]]
assert bounded_subsets([1, 2, 3], 2, 50) is None
assert bounded_subsets([1, 2, 3, 4], 8, 3) is None
empty = bounded_subsets([], 2, 10)
assert empty == [[]]
`,
        solution: `def bounded_subsets(nums: list[int], max_n: int, max_nodes: int):
    if len(nums) > max_n:
        return None
    out: list[list[int]] = []
    path: list[int] = []
    nodes = 0
    failed = False

    def dfs(i: int) -> None:
        nonlocal nodes, failed
        if failed:
            return
        nodes += 1
        if nodes > max_nodes:
            failed = True
            return
        if i == len(nums):
            out.append(path[:])
            return
        dfs(i + 1)
        path.append(nums[i])
        dfs(i + 1)
        path.pop()

    dfs(0)
    return None if failed else out
`,
      },
      js: {
        starter: `function boundedSubsets(nums, maxN, maxNodes) {
  return [];
}
`,
        tests: `const got = boundedSubsets([1, 2], 4, 50);
if (!got) throw new Error('expected subsets');
const norm = got.map((x) => x.slice().sort((a, b) => a - b)).sort((a, b) => a.join(',') .localeCompare(b.join(',')));
if (JSON.stringify(norm) !== JSON.stringify([[], [1], [1, 2], [2]])) throw new Error('subset mismatch ' + JSON.stringify(norm));
if (boundedSubsets([1, 2, 3], 2, 50) !== null) throw new Error('maxN should fail');
if (boundedSubsets([1, 2, 3, 4], 8, 3) !== null) throw new Error('maxNodes should fail');
if (JSON.stringify(boundedSubsets([], 2, 10)) !== '[[]]') throw new Error('empty');
`,
        solution: `function boundedSubsets(nums, maxN, maxNodes) {
  if (nums.length > maxN) return null;
  const out = [];
  const path = [];
  let nodes = 0;
  let failed = false;
  const dfs = (i) => {
    if (failed) return;
    nodes += 1;
    if (nodes > maxNodes) {
      failed = true;
      return;
    }
    if (i === nums.length) {
      out.push(path.slice());
      return;
    }
    dfs(i + 1);
    path.push(nums[i]);
    dfs(i + 1);
    path.pop();
  };
  dfs(0);
  return failed ? null : out;
}
`,
      },
    },
    {
      id: 'recall-backtrack',
      kind: 'recall',
      title: '遮蔽回忆：回溯三步和两道闸',
      prompt: '不看上文，回答：',
      checklist: ['选择、深入、撤销分别改了什么状态？', '为什么外部输入必须同时限制 n 和节点数？'],
    },
    {
      id: 'transfer-coupon',
      kind: 'transfer',
      title: '迁移：优惠券组合接口怎么上线？',
      scenario: '市场要把可叠加券从 6 张扩到 30 张，产品仍要求“列出全部合法组合”。',
      prompt: '最稳妥的工程决定是？',
      options: [
        {
          id: 'opt-cap-and-search',
          label: '拒绝全量枚举；改为约束求解/贪心推荐，并给任何搜索加节点与超时上限',
          feedback: '对。30 张券的子集空间已经不是同步接口该做的事。',
        },
        {
          id: 'opt-more-stack',
          label: '把进程栈调大，继续同步返回全部组合',
          feedback: '栈加深解决不了 2^30 的时间爆炸。',
        },
      ],
      answer: 'opt-cap-and-search',
    },
  ],
  review: {
    prompt: '复习回溯的安全边界：',
    checklist: ['撤销现场', '深度与节点上限'],
    questions: [
      {
        id: 'q-pop',
        prompt: '回溯里漏写 `path.pop()` 最直接的后果是什么？',
        options: [
          {
            id: 'a-dirty-path',
            label: '后续分支带着上一条路径的残留选择，结果重复或非法',
            feedback: '正确。撤销是回溯能分叉的前提。',
          },
          {
            id: 'a-faster',
            label: '只会更快，因为少做一次数组操作',
            feedback: '省下的是正确性，不是性能优化。',
          },
        ],
        answer: 'a-dirty-path',
      },
    ],
  },
  evidence: {
    task: '跑通带上限的子集枚举，并记录超限时返回失败而不是继续搜索。',
    checklist: ['正常子集正确', 'max_n / max_nodes 超限返回空失败值'],
  },
  sources: ['python-docs', 'owasp-api-top-10'],
  updatedAt: '2026-12-17',
};

export default lesson;
