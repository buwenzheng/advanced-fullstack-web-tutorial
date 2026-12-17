import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'shortest-path-dijkstra',
  scenario:
    '网关要估算“当前机房到各下游的最小延迟”。图是带权的：边权是毫秒。实现却套了无权 BFS，把跳数最少当成延迟最低，结果选中了一条只经 1 跳但跨洋 180ms 的链路，而不是 3 跳共 40ms 的区域内路径。超时预算被错误路由吃光。',
  objectives: [
    {
      text: '在非负权图上用 Dijkstra + 优先队列求单源最短路，并识别负权时该算法失效',
      evidence: '双语实现最短距离数组，不可达点保持无穷大标记',
    },
  ],
  activities: [
    {
      id: 'predict-bfs-weight',
      kind: 'predict',
      title: '先猜一猜：跳数最少为什么不等于延迟最低？',
      prompt: '边权代表延迟且不相等。BFS 按层扩展得到的路径有什么问题？',
      options: [
        {
          id: 'opt-hops',
          label: 'BFS 优化的是边数，不是边权之和；带权最短路要用 Dijkstra 等算法',
          feedback: '对。只有每条边权都相同，BFS 才等于最短路。',
        },
        {
          id: 'opt-bfs-ok',
          label: 'BFS 总会优先走到权值更小的边',
          feedback: '普通 BFS 不看边权。',
        },
      ],
      answer: 'opt-hops',
    },
    {
      id: 'explain-dijkstra',
      kind: 'explain',
      title: '机制拆解：松弛与优先队列',
      blocks: [
        {
          type: 'text',
          text: 'Dijkstra 维护 `dist[v]`：目前已知的源点到 v 的最短距离。每次从尚未最终确定的点里取出 dist 最小的点 u，用它去“松弛”邻居：若 `dist[u] + w(u,v) < dist[v]` 就更新。优先队列负责高效取出当前最小 dist。前提是边权非负：一旦取出 u，就不会再有更短路径绕回来改写它。',
        },
        {
          type: 'compare',
          left: {
            title: 'Dijkstra 适用',
            items: [
              '非负权单源最短路',
              '路由延迟、地图耗时、任务切换成本',
              '可用堆把取最小点降到对数级',
            ],
          },
          right: {
            title: '不适用',
            items: [
              '存在负权边：贪心取出的点可能被后续负边改写',
              '只要连通性、不要距离：并查集或 BFS 更简单',
              '无权图：BFS 更直接',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：1）监控数据若可能出现负权（补偿、折扣），不要直接套 Dijkstra；2）图规模很大时要限制节点数和边数，禁止把用户可控的全量拓扑同步算进请求路径；3）不可达节点不要返回 0，否则会被当成“零延迟”。',
        },
      ],
    },
    {
      id: 'sim-heap-route',
      kind: 'simulator',
      title: '推演：用堆维护当前最小候选',
      simulator: 'dsa-visualizer',
      presetId: 'dsa-heap',
      failureMode: 'dsa-heap-linear',
      prompt:
        '先在最小堆里 push 新延迟候选，观察堆顶仍是最小值；再切到无序数组，看失去堆序后取最值变慢。',
      explorationGoal: '把 Dijkstra 每步取当前最短候选，和堆顶门槛对应起来。',
    },
    {
      id: 'code-dijkstra',
      kind: 'code',
      title: '动手：非负权最短路',
      prompt:
        '实现 `dijkstra(n, edges, src)` / `dijkstra(n, edges, src)`。`edges` 为 `[u, v, w]`，无向，`w >= 0`。返回长度为 n 的距离数组；不可达用 `None`/`null`。`src` 到自己的距离为 0。',
      hints: [
        '用堆保存 `(dist, node)`，弹出时若距离已过期就跳过。',
        '只在新距离更短时更新并入堆。',
      ],
      python: {
        starter: `def dijkstra(n: int, edges: list[tuple[int, int, int]], src: int):
    return [None] * n
`,
        tests: `dist = dijkstra(4, [(0, 1, 5), (0, 2, 1), (2, 1, 1), (1, 3, 1), (2, 3, 10)], 0)
assert dist == [0, 2, 1, 3]
alone = dijkstra(3, [(0, 1, 4)], 0)
assert alone[0] == 0 and alone[1] == 4 and alone[2] is None
`,
        solution: `import heapq

def dijkstra(n: int, edges: list[tuple[int, int, int]], src: int):
    graph = [[] for _ in range(n)]
    for u, v, w in edges:
        graph[u].append((v, w))
        graph[v].append((u, w))
    dist = [None] * n
    dist[src] = 0
    heap = [(0, src)]
    while heap:
        d, u = heapq.heappop(heap)
        if dist[u] is None or d != dist[u]:
            continue
        for v, w in graph[u]:
            nd = d + w
            if dist[v] is None or nd < dist[v]:
                dist[v] = nd
                heapq.heappush(heap, (nd, v))
    return dist
`,
      },
      js: {
        starter: `function dijkstra(n, edges, src) {
  return Array(n).fill(null);
}
`,
        tests: `const dist = dijkstra(4, [[0, 1, 5], [0, 2, 1], [2, 1, 1], [1, 3, 1], [2, 3, 10]], 0);
if (JSON.stringify(dist) !== JSON.stringify([0, 2, 1, 3])) throw new Error('dist ' + dist);
const alone = dijkstra(3, [[0, 1, 4]], 0);
if (alone[0] !== 0 || alone[1] !== 4 || alone[2] !== null) throw new Error('unreachable');
`,
        solution: `function dijkstra(n, edges, src) {
  const graph = Array.from({ length: n }, () => []);
  for (const [u, v, w] of edges) {
    graph[u].push([v, w]);
    graph[v].push([u, w]);
  }
  const dist = Array(n).fill(null);
  dist[src] = 0;
  const heap = [[0, src]];
  const popMin = () => {
    let best = 0;
    for (let i = 1; i < heap.length; i += 1) if (heap[i][0] < heap[best][0]) best = i;
    return heap.splice(best, 1)[0];
  };
  while (heap.length) {
    const [d, u] = popMin();
    if (dist[u] === null || d !== dist[u]) continue;
    for (const [v, w] of graph[u]) {
      const nd = d + w;
      if (dist[v] === null || nd < dist[v]) {
        dist[v] = nd;
        heap.push([nd, v]);
      }
    }
  }
  return dist;
}
`,
      },
    },
    {
      id: 'recall-dijkstra',
      kind: 'recall',
      title: '遮蔽回忆：松弛在更新什么？',
      prompt: '合上讲解后回答：',
      checklist: ['为什么边权必须非负', '不可达节点应如何标记'],
    },
    {
      id: 'transfer-route',
      kind: 'transfer',
      title: '迁移：选择下游调用路径',
      scenario: '同城两跳共 12ms，跨区一跳 90ms。超时预算 50ms。',
      prompt: '路由应按什么选？',
      options: [
        {
          id: 'opt-weighted',
          label: '按边权最短路选 12ms 路径，而不是跳数更少的 90ms 路径',
          feedback: '对。预算看的是累计延迟。',
        },
        {
          id: 'opt-hops-first',
          label: '永远选跳数最少的路径，简单',
          feedback: '跳数最少可能更慢。',
        },
      ],
      answer: 'opt-weighted',
    },
  ],
  review: {
    prompt: '复习 Dijkstra：',
    checklist: ['非负权', '优先队列取当前最小 dist'],
    questions: [
      {
        id: 'q-stale',
        prompt: '堆里弹出一个距离已经不是 dist[u] 的旧记录时，应该怎么做？',
        options: [
          { id: 'a-skip', label: '跳过。这是过期候选，不能再拿来松弛', feedback: '正确。' },
          {
            id: 'a-use',
            label: '仍然用它更新邻居，反正更保险',
            feedback: '过期距离会把错误路径扩散出去。',
          },
        ],
        answer: 'a-skip',
      },
    ],
  },
  evidence: {
    task: '跑通最短路测试，核对不可达点不是 0。',
    checklist: ['样例距离正确', '不可达为 null/None'],
  },
  sources: ['python-docs', 'system-design-primer'],
  updatedAt: '2026-12-17',
};

export default lesson;
