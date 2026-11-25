import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'graph-bfs-dfs-topo',
  scenario:
    '看看咱们这个学习实验台自己的蓝图校验器：第 2 课依赖第 1 课、第 3 课依赖第 2 课……万一有位编辑不小心写成“A 依赖 B，B 又依赖 A”，整个课程顺序直接死锁！另外在社交或权限系统里，怎么找“A 认识的人经过几跳能连到 B”？',
  objectives: [
    {
      text: '分清图（Graph）在代码里怎么存（邻接表 dict/Map），以及 BFS（求无权图最短几步）和 DFS（深度连通与回溯试错）的本质区别',
      evidence: '理解为什么求最少跳数必须用 BFS 队列+visited 集合而不能用 DFS',
    },
    {
      text: '掌握拓扑排序（Kahn 入度算法）：按先修依赖顺序排任务，并在有环死锁时瞬间报错拦截',
      evidence: '用 Python/JS 实现拓扑排序并检测有向环（Cycle Detection）并通过测试',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '在一个可以兜圈子的图（比如好友关系图、网页互链爬虫）里做 BFS 或 DFS 遍历，如果不小心漏写了 `visited`（已访问集合），最可能发生什么？',
      options: [
        {
          id: 'infinite-loop-on-cycle',
          label:
            '遇到 `A <-> B` 互相关注或环路时，程序会顺着边在环里来回转圈永远停不下来（死循环或爆栈）！',
          feedback:
            '说得太对了！树天生只有从上往下的路、没有环；图有任意环路和交叉路，所以写图遍历第一行条件反射就是建 `visited = set()`！',
        },
        {
          id: 'auto-stops-once',
          label: '图引擎会自动保证每条边只走一次，不需要记录 visited',
          feedback:
            '用普通邻接表自己跑 BFS/DFS 时，必须自己维护 `visited` 才能避免走回头路死循环。',
        },
      ],
      answer: 'infinite-loop-on-cycle',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '地铁换乘站比喻：BFS 一站站往外找最近，拓扑排序先干完没人卡着的任务',
      blocks: [
        {
          type: 'text',
          text: '**图（Graph）** 就是一群点（节点）和点之间的连线（边）。在实际编程里，95% 都用**邻接表**来表示：`graph = { "A": ["B", "C"], ... }`。',
        },
        {
          type: 'compare',
          left: {
            title: 'BFS 最短路径 vs DFS 连通探索',
            items: [
              'BFS（用 deque 队列）：像水波逐圈扩散，第 1 圈 1 步可达、第 2 圈 2 步可达，**第一次碰到终点一定是步数最少的**！',
              'DFS（递归/栈 + 回溯）：一条路钻到底再退回换岔路，适合“判断孤岛有几片”、收集全部路径或排障找连通块',
            ],
          },
          right: {
            title: '拓扑排序（有向无环图 DAG 调度核心）',
            items: [
              '统计每个任务还差几个前置依赖（**入度 indegree**）',
              '把 `indegree == 0`（没人卡着）的任务全丢进队列；每做完一个，就把等它的下游入度 `-1`，降到 0 就也放进队列',
              '如果最后做完的任务总数 **< 总任务数**，说明剩下几个一定互相死锁成环了（发现循环依赖）！',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'tip',
          text: '顺便看个彩蛋：咱们本网站 [validate.ts](file:///D:/Project/ost/advanced-fullstack-web-tutorial/web/scripts/course/validate.ts) 里的课程先修防死锁校验、以及 Airflow/LangGraph/CI 流水线任务编排，核心算法全都是拓扑排序 + 环检测！',
        },
      ],
    },
    {
      id: 'incident',
      kind: 'incident',
      title: '工作流引擎卡死：任务明明加进了集群却一个也没执行',
      prompt:
        '某自动化平台上线了一套“前置任务依赖编排器”，用户配置了 3 个步骤后整个任务流永久卡在 0% 进度。看拓扑调度日志：',
      service: 'dag-scheduler',
      metrics: [
        { label: '任务总数', value: '3 个', tone: 'warn' },
        { label: '初始入度为 0 的任务', value: '0 个', tone: 'error' },
      ],
      logs: [
        {
          time: '12:00:00',
          level: 'INFO',
          message: 'edges: build->test, test->deploy, deploy->build',
        },
        {
          time: '12:00:01',
          level: 'WARN',
          message: 'indegree={build:1, test:1, deploy:1}, ready_queue=[]',
        },
        {
          time: '12:00:05',
          level: 'ERROR',
          message: 'scheduled 0 of 3 tasks; workflow stalled silently',
        },
      ],
      options: [
        {
          id: 'cycle-deadlock',
          label:
            '配置里出现了 `build -> test -> deploy -> build` 循环依赖环，导致全部入度都是 1、就绪队列永远为空！拓扑校验必须在保存时就检测出环并报错拒绝',
          feedback: '完全命中！Kahn 拓扑排序输出长度不等于总节点数时，就说明图里存在致命死锁环！',
        },
        {
          id: 'worker-offline',
          label: '因为执行机器内存太小没拉起 Worker',
          feedback:
            '日志写得很直白：`deploy->build` 形成闭环，导致 3 个节点入度全为 1，没有一个能先出发！',
        },
      ],
      answer: 'cycle-deadlock',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '双语实战：实现带环检测的 Kahn 拓扑排序编排器',
      prompt:
        '实现 `topoSortTasks(tasks, deps)`：`tasks` 是任务名字符串数组，`deps` 是前置依赖边列表 `[pre, next]`（表示必须先做 `pre` 再做 `next`）。使用入度表 + 队列实现 Kahn 拓扑排序：当存在多个同时就绪任务时优先按字母序从队列取出；若图无环，返回完整执行顺序数组；**若存在循环依赖，返回 `null`（Python 返回 `None`）**。',
      starter:
        'function topoSortTasks(tasks, deps) {\n  // 1) 建邻接表与入度表；2) 入度为 0 入队；3) BFS 弹出并消减下游入度；4) 长度不足则有环返回 null\n  return null;\n}',
      tests:
        "__run('有向无环图按合法先修顺序排完所有任务', () => {\n  const order = topoSortTasks(['install', 'build', 'test', 'deploy'], [\n    ['install', 'build'],\n    ['build', 'test'],\n    ['test', 'deploy'],\n  ]);\n  assert.deepEqual(order, ['install', 'build', 'test', 'deploy']);\n});\n__run('检测到循环依赖立刻返回 null，多分支按字母序确定性出队', () => {\n  assert.equal(topoSortTasks(['a', 'b'], [['a', 'b'], ['b', 'a']]), null);\n  assert.deepEqual(topoSortTasks(['b', 'a', 'c'], [['a', 'c'], ['b', 'c']]), ['a', 'b', 'c']);\n});",
      hints: [
        '初始化 `indegree` 全 0 和 `adj` 空列表；对每条 `[pre, next]`：`adj.get(pre).push(next); indegree.set(next, indegree.get(next) + 1);`（注意万一有重复边也正确累加）。',
        '收集所有入度为 0 的任务并排个序放到就绪列表/小堆里，保证多选一先取字母序小的，循环弹出加入 `order` 并给下游入度减 1。',
        '循环结束后判断 `order.length === tasks.length ? order : null`。',
      ],
      solution:
        'function topoSortTasks(tasks, deps) {\n  const indeg = new Map(tasks.map((t) => [t, 0]));\n  const adj = new Map(tasks.map((t) => [t, []]));\n  for (const [pre, next] of deps) {\n    adj.get(pre).push(next);\n    indeg.set(next, indeg.get(next) + 1);\n  }\n  const ready = tasks.filter((t) => indeg.get(t) === 0).sort();\n  const order = [];\n  while (ready.length > 0) {\n    const cur = ready.shift();\n    order.push(cur);\n    for (const nxt of adj.get(cur)) {\n      const left = indeg.get(nxt) - 1;\n      indeg.set(nxt, left);\n      if (left === 0) {\n        ready.push(nxt);\n        ready.sort();\n      }\n    }\n  }\n  return order.length === tasks.length ? order : null;\n}',
      python: {
        starter:
          'import heapq\n\ndef topo_sort_tasks(tasks, deps):\n    # 用 Kahn 算法（入度表 + 最小堆保证同批按字母序）排先修顺序，有环返回 None\n    return None',
        tests:
          "__run('无环任务链按先修依赖顺序排出全列表', lambda: assert_eq(\n    topo_sort_tasks(['install', 'build', 'test', 'deploy'], [('install', 'build'), ('build', 'test'), ('test', 'deploy')]),\n    ['install', 'build', 'test', 'deploy'],\n))\n__run('存在环返回 None，多分支优先取字母序小任务', lambda: (\n    assert_eq(topo_sort_tasks(['a', 'b'], [('a', 'b'), ('b', 'a')]), None),\n    assert_eq(topo_sort_tasks(['b', 'a', 'c'], [('a', 'c'), ('b', 'c')]), ['a', 'b', 'c']),\n))",
        solution:
          'import heapq\n\ndef topo_sort_tasks(tasks, deps):\n    indeg = {t: 0 for t in tasks}\n    adj = {t: [] for t in tasks}\n    for pre, nxt in deps:\n        adj[pre].append(nxt)\n        indeg[nxt] += 1\n    ready = [t for t in tasks if indeg[t] == 0]\n    heapq.heapify(ready)\n    order = []\n    while ready:\n        cur = heapq.heappop(ready)\n        order.append(cur)\n        for nxt in adj[cur]:\n            indeg[nxt] -= 1\n            if indeg[nxt] == 0:\n                heapq.heappush(ready, nxt)\n    return order if len(order) == len(tasks) else None',
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看前文说清楚：1）为什么无权图找“最少跳数最短路”优先用 BFS 而不是 DFS？2）Kahn 拓扑排序靠什么信号发现图中存在死循环？',
      checklist: [
        'BFS 按距离起点 1 跳、2 跳、3 跳层层扩散，第一次到达终点自然经过最少边；DFS 会先钻一条长弯路需要全搜完比最小',
        '凡是没有前置依赖（入度=0）的才出队执行；最终完成队列长度严格小于总节点数，就说明剩余节点互相卡着构成了环',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '你要做一个类似“六度人脉探索”的功能：给定当前用户 A 和目标专家 B，计算“最少通过几层好友介绍能认识 B”（只管跳数最少，不带权重）。',
      prompt: '你应该挑选哪种图遍历方式？',
      options: [
        {
          id: 'bfs-with-visited',
          label:
            '用 `deque` 队列写 BFS，从 A 出发带着 `(user, steps)` 逐层往外搜并维护 `visited` 集合，一碰到 B 就直接返回当前 `steps`',
          feedback: '完全正确！记住黄金搭档：无权最短路 = BFS + 队列 + visited 集合！',
        },
        {
          id: 'dfs-without-visited',
          label: '用递归 DFS 不加 visited 一直往深处找',
          feedback:
            '不加 visited 遇上互为好友立刻死循环爆栈；而且就算加了 visited，DFS 先碰到的路也不一定是最短跳数。',
        },
      ],
      answer: 'bfs-with-visited',
    },
  ],
  review: {
    prompt: '回顾图建模（邻接表）、BFS/DFS 分工与 DAG 拓扑排序。',
    checklist: [
      '图遍历必配 visited 集合防死循环',
      'BFS 求无权最短路径步数',
      '入度表 + 队列实现拓扑排程与环检测',
    ],
    questions: [
      {
        id: 'q1',
        prompt:
          '在一个前端构建打包工具里，`index.ts` import `a.ts`，`a.ts` 又直接/间接 import 回 `index.ts`。打包器是如何发现存在“循环依赖”的？',
        options: [
          {
            id: 'dfs-visiting-or-topo',
            label: '用图环检测（如三色标记 DFS 碰到正在访问中的节点，或拓扑排序发现入度无法清零）',
            feedback:
              '透彻！构建工具、包管理器（npm/pip）解析依赖和本课程前置检查用的都是这一套图算法。',
          },
          {
            id: 'regex-file-name',
            label: '靠文件名字母排序猜出来的',
            feedback: '必须沿着 import 构成的有向依赖图找回环或跑拓扑排序才查得出来。',
          },
        ],
        answer: 'dfs-visiting-or-topo',
      },
    ],
  },
  evidence: {
    task: '用 3 个任务 `compile -> test -> deploy` 手推一遍入度变化过程：每一步谁入度为 0 出队、谁减 1。',
    checklist: [
      '写出了初始入度 compile:0, test:1, deploy:1',
      '完整推导出依次归零并完成 3 个任务的过程',
    ],
  },
  sources: ['python-docs'],
  updatedAt: '2026-11-25',
};

export default lesson;
