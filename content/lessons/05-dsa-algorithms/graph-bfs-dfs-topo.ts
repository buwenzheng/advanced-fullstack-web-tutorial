import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'graph-bfs-dfs-topo',
  scenario:
    '课程平台按“前置课”解锁后续课。数据里出现环：A 依赖 B，B 又依赖 A。发布脚本用 DFS 一路标记，没有检测回边，结果栈溢出，整站课程全部变成不可学。包管理器安装依赖时也会遇到同样问题：拓扑排序失败必须明确报错，而不是静默给出半截顺序。',
  objectives: [
    {
      text: '用 BFS/DFS 遍历图，并用入度拓扑排序检测循环依赖',
      evidence: '双语实现拓扑排序；有环时返回空失败值',
    },
  ],
  activities: [
    {
      id: 'predict-cycle',
      kind: 'predict',
      title: '先猜一猜：课程前置成环时会发生什么？',
      prompt: '若解锁算法不检测环，只是递归前置课，最危险的结果是？',
      options: [
        {
          id: 'opt-loop',
          label: '递归/遍历在环上转不出来，最终栈溢出或任务永不完成',
          feedback: '对。拓扑排序必须在无法取出零入度节点时判定失败。',
        },
        {
          id: 'opt-auto-break',
          label: '图算法会自动删掉其中一条边，课表仍能排出来',
          feedback: '标准拓扑排序不会擅自拆环。',
        },
      ],
      answer: 'opt-loop',
    },
    {
      id: 'explain-graph',
      kind: 'explain',
      title: '机制拆解：BFS、DFS 与 Kahn 拓扑',
      blocks: [
        {
          type: 'text',
          text: '图用邻接表表示“我能走到谁”。BFS 用队列一层层扩，适合无权最短路；DFS 用栈深入，适合连通性和环检测。拓扑排序只适用于有向无环图：反复取出当前入度为 0 的节点，并把它指向的邻居入度减一。若结束时还有节点没输出，说明剩下的点在环里。',
        },
        {
          type: 'compare',
          left: {
            title: 'BFS / 拓扑适合',
            items: ['无权图最少跳数', '课程/任务依赖排序', '检测“还有人入度不为 0”即成环'],
          },
          right: {
            title: 'DFS 适合',
            items: ['连通分量', '路径存在性', '用访问状态区分树边与回边'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：依赖解析必须设置最大节点数，并在发现环时失败退出。禁止在无 visited 的图上递归。拓扑结果若要稳定，入度为 0 的候选要用队列并按确定次序取出。',
        },
      ],
    },
    {
      id: 'sim-topo-cycle',
      kind: 'simulator',
      title: '推演：DAG 推进与循环依赖',
      simulator: 'dsa-visualizer',
      presetId: 'dsa-graph',
      failureMode: 'dsa-graph-cycle',
      prompt: '先走完 DAG 访问序列；再注入循环依赖，确认回到起点后无法完成拓扑排序。',
      explorationGoal: '亲眼看到成环时遍历回到已访问节点。',
    },
    {
      id: 'code-topo',
      kind: 'code',
      title: '动手：拓扑排序与环检测',
      prompt:
        '实现 `topo_sort(n, edges)` / `topoSort(n, edges)`。节点编号 `0..n-1`，`edges` 为 `[from, to]`，表示 from 必须排在 to 之前。若存在环，返回 `None`/`null`；否则返回一种合法顺序。测试接受任意合法拓扑序。',
      hints: ['先建邻接表和入度数组。', '把所有入度 0 的点入队；每输出一个点就减少邻居入度。'],
      python: {
        starter: `def topo_sort(n: int, edges: list[tuple[int, int]]):
    return []
`,
        tests: `order = topo_sort(4, [(0, 1), (0, 2), (1, 3), (2, 3)])
assert order is not None
assert sorted(order) == [0, 1, 2, 3]
pos = {node: i for i, node in enumerate(order)}
assert pos[0] < pos[1] < pos[3]
assert pos[0] < pos[2] < pos[3]
assert topo_sort(2, [(0, 1), (1, 0)]) is None
assert topo_sort(1, []) == [0]
`,
        solution: `from collections import deque

def topo_sort(n: int, edges: list[tuple[int, int]]):
    graph = [[] for _ in range(n)]
    indeg = [0] * n
    for src, dst in edges:
        graph[src].append(dst)
        indeg[dst] += 1
    q = deque([i for i in range(n) if indeg[i] == 0])
    order: list[int] = []
    while q:
        node = q.popleft()
        order.append(node)
        for nxt in graph[node]:
            indeg[nxt] -= 1
            if indeg[nxt] == 0:
                q.append(nxt)
    return order if len(order) == n else None
`,
      },
      js: {
        starter: `function topoSort(n, edges) {
  return [];
}
`,
        tests: `const order = topoSort(4, [[0, 1], [0, 2], [1, 3], [2, 3]]);
if (!order) throw new Error('expected order');
if (order.slice().sort((a, b) => a - b).join(',') !== '0,1,2,3') throw new Error('nodes');
const pos = Object.fromEntries(order.map((node, i) => [node, i]));
if (!(pos[0] < pos[1] && pos[1] < pos[3] && pos[0] < pos[2] && pos[2] < pos[3])) throw new Error('invalid topo');
if (topoSort(2, [[0, 1], [1, 0]]) !== null) throw new Error('cycle');
if (JSON.stringify(topoSort(1, [])) !== '[0]') throw new Error('single');
`,
        solution: `function topoSort(n, edges) {
  const graph = Array.from({ length: n }, () => []);
  const indeg = Array(n).fill(0);
  for (const [src, dst] of edges) {
    graph[src].push(dst);
    indeg[dst] += 1;
  }
  const q = [];
  for (let i = 0; i < n; i += 1) if (indeg[i] === 0) q.push(i);
  const order = [];
  while (q.length) {
    const node = q.shift();
    order.push(node);
    for (const nxt of graph[node]) {
      indeg[nxt] -= 1;
      if (indeg[nxt] === 0) q.push(nxt);
    }
  }
  return order.length === n ? order : null;
}
`,
      },
    },
    {
      id: 'recall-graph',
      kind: 'recall',
      title: '遮蔽回忆：拓扑失败意味着什么？',
      prompt: '合上讲解后回答：',
      checklist: ['入度为 0 的含义', '为什么输出数量小于 n 就说明有环'],
    },
    {
      id: 'transfer-packages',
      kind: 'transfer',
      title: '迁移：安装包依赖',
      scenario: '锁文件里出现 A 依赖 B、B 依赖 A。',
      prompt: '安装器应该怎么做？',
      options: [
        {
          id: 'opt-fail-cycle',
          label: '拓扑排序失败并报告环上的包，停止安装',
          feedback: '对。循环依赖不能靠“随便选一个顺序”蒙混过去。',
        },
        {
          id: 'opt-ignore',
          label: '忽略其中一条边，继续安装',
          feedback: '静默拆边会让运行时缺模块，且不可复现。',
        },
      ],
      answer: 'opt-fail-cycle',
    },
  ],
  review: {
    prompt: '复习图遍历与拓扑：',
    checklist: ['visited / 入度', '有环必须失败'],
    questions: [
      {
        id: 'q-bfs-shortest',
        prompt: '无权图求最少边数路径，为什么优先 BFS 而不是 DFS？',
        options: [
          {
            id: 'a-layer',
            label: 'BFS 按层推进，第一次到达某点时边数最少',
            feedback: '正确。',
          },
          {
            id: 'a-dfs-same',
            label: 'DFS 第一次到达也一定最短',
            feedback: 'DFS 可能先绕远路。',
          },
        ],
        answer: 'a-layer',
      },
    ],
  },
  evidence: {
    task: '跑通拓扑排序测试，并确认成环返回失败。',
    checklist: ['合法顺序满足所有边', '环返回空失败值'],
  },
  sources: ['python-docs', 'system-design-primer'],
  updatedAt: '2026-12-17',
};

export default lesson;
