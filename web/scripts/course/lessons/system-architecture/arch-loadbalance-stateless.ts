import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'arch-loadbalance-stateless',
  scenario:
    '你的网站火了，1 台服务器 CPU 飙到 100%！于是你在前面加了 Nginx 负载均衡，把后端一口气扩成 3 台一模一样的服务器。结果用户刚在这边登录成功，下一秒点个人中心就被踢回登录页——“怎么刷新一次我就变成未登录了？！”',
  objectives: [
    {
      text: '分清“垂直扩容（换更大一台电脑）”和“水平扩容（加开几家连锁分店 + 门口迎宾分流）”的边界与成本差异',
      evidence: '在架构压力模拟器里对比单机有状态模式与多实例无状态模式抗压差距',
    },
    {
      text: '看懂为什么多台服务器必须在应用层做到“无状态（Stateless）”并摘除不健康实例，把登录 Session 和购物车外置给共享 Redis/数据库',
      evidence: '用 Python/JS 实现带健康摘除的轮询负载均衡调度器并通过测试',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '把服务扩成 3 台机器并用负载均衡随机分发请求后，登录态突然频繁失效。下面哪种解决方向才是真正支持随时增减服务器（弹性伸缩）的架构？',
      options: [
        {
          id: 'externalize-state',
          label:
            '把 Session/缓存从每台机器自己的内存搬出去，统一存进外部共享的 Redis，让 3 台应用服务器自身不存任何用户状态（无状态化）',
          feedback:
            '完全正确！只要把状态请出应用内存，任意时刻新增第 4 台、关掉第 2 台升级重启，用户照样毫无感觉！',
        },
        {
          id: 'save-in-local-disk',
          label: '把用户的登录态写进每台服务器自己的本地硬盘 `./session.json` 文件里',
          feedback:
            '跟写内存一样！第 2 台机器的本地硬盘照样读不到第 1 台机器存下来的 `session.json` 文件。',
        },
      ],
      answer: 'externalize-state',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '连锁快餐分店比喻：每家后厨只拿统一配方干活，别把老顾客会员卡锁在某家抽屉里',
      blocks: [
        {
          type: 'text',
          text: '1 家店坐满时，把厨房强行扩成豪华大别墅叫**垂直扩容（Scale Up）**，很快会撞上物理上限且一旦停电全军覆没；请个迎宾员（**负载均衡器 Load Balancer**）把客人分流去 3 家标准连锁店叫**水平扩容（Scale Out）**。',
        },
        {
          type: 'flow',
          caption: '健康水平扩展的四件套配合',
          nodes: [
            '1. Nginx / 云网关接收用户请求',
            '2. 轮询/最少连接挑一台健康实例',
            '3. 应用实例去共享 Redis/DB 查状态',
            '4. 某实例健康检查失败则自动踢出名单',
          ],
        },
        {
          type: 'compare',
          left: {
            title: '粘性会话 Sticky Session 的暗伤',
            items: [
              '强行把张三以后所有请求绑定送给“永远只去 1 号机”',
              '1 号机一旦崩溃、发版重启，张三立刻掉线；还容易让 1 号机累死、3 号机闲死',
            ],
          },
          right: {
            title: '真·无状态服务 Stateless Service',
            items: [
              '应用代码自身不保存“我是谁”、购物车和上传文件',
              '会话进共享 Redis / JWT，文件进 S3/OSS 对象存储',
              '任意机器坏了网关毫秒级切换给邻居接手，支持平滑发布与自动缩容',
            ],
          },
        },
      ],
    },
    {
      id: 'sim',
      kind: 'simulator',
      simulator: 'arch-scale',
      title: '压力推演：对比单机模式 vs 多实例无状态负载均衡',
      prompt: '切换“突发大促洪峰”并对比单机有状态与负载均衡 3 实例集群在数据库与延迟上的表现。',
      explorationGoal:
        '亲手测试出：仅仅把计算节点扩展成 3 台却不给数据库做任何护航时，瓶颈就会转移到单台数据库！',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '双语实战：写出跳过故障节点的轮询负载均衡器',
      prompt:
        '实现 `createLoadBalancer(nodes)`：`nodes` 是形如 `[{ id: "s1", healthy: true }, ...]` 的实例列表（外部可能动态把某个节点的 `healthy` 改成 `false` 或恢复为 `true`）。实现 `next()` 方法：按**轮询顺序（Round-Robin）**依次返回下一个 `healthy === true` 的节点 `id`；如果全部节点都不健康，返回 `null`（Python 返回 `None`）。',
      starter:
        'function createLoadBalancer(nodes) {\n  let cursor = 0;\n  return {\n    next() {\n      // 从 cursor 起最多巡检一轮，挑出第一个 healthy 节点并推进 cursor\n      return null;\n    },\n  };\n}',
      tests:
        "__run('健康节点按轮询公平依次分流', () => {\n  const nodes = [{ id: 's1', healthy: true }, { id: 's2', healthy: true }, { id: 's3', healthy: true }];\n  const lb = createLoadBalancer(nodes);\n  assert.deepEqual([lb.next(), lb.next(), lb.next(), lb.next()], ['s1', 's2', 's3', 's1']);\n});\n__run('自动跳过不健康节点并在全挂时返回 null', () => {\n  const nodes = [{ id: 's1', healthy: true }, { id: 's2', healthy: false }, { id: 's3', healthy: true }];\n  const lb = createLoadBalancer(nodes);\n  assert.deepEqual([lb.next(), lb.next(), lb.next()], ['s1', 's3', 's1']);\n  nodes[0].healthy = false;\n  nodes[2].healthy = false;\n  assert.equal(lb.next(), null);\n});",
      hints: [
        '外层用 `for (let step = 0; step < nodes.length; step += 1)` 保证最多巡检一圈不死循环。',
        '下标算为 `const idx = cursor % nodes.length; cursor += 1;`，碰到 `nodes[idx].healthy` 为真立刻返回 `nodes[idx].id`。',
      ],
      solution:
        'function createLoadBalancer(nodes) {\n  let cursor = 0;\n  return {\n    next() {\n      if (!nodes.length) return null;\n      for (let i = 0; i < nodes.length; i += 1) {\n        const candidate = nodes[cursor % nodes.length];\n        cursor = (cursor + 1) % nodes.length;\n        if (candidate.healthy) return candidate.id;\n      }\n      return null;\n    },\n  };\n}',
      python: {
        starter:
          'class LoadBalancer:\n    def __init__(self, nodes):\n        self._nodes = nodes\n        self._cursor = 0\n\n    def next(self):\n        # 按轮询顺序返回下一个 healthy 为 True 的节点 id，全挂返回 None\n        return None',
        tests:
          "def _t1():\n    nodes = [{'id': 's1', 'healthy': True}, {'id': 's2', 'healthy': True}, {'id': 's3', 'healthy': True}]\n    lb = LoadBalancer(nodes)\n    assert_eq([lb.next(), lb.next(), lb.next(), lb.next()], ['s1', 's2', 's3', 's1'])\n\ndef _t2():\n    nodes = [{'id': 's1', 'healthy': True}, {'id': 's2', 'healthy': False}, {'id': 's3', 'healthy': True}]\n    lb = LoadBalancer(nodes)\n    assert_eq([lb.next(), lb.next(), lb.next()], ['s1', 's3', 's1'])\n    nodes[0]['healthy'] = False\n    nodes[2]['healthy'] = False\n    assert_eq(lb.next(), None)\n\n__run('健康节点公平轮询分流', _t1)\n__run('跳过故障实例并在全部宕机时返回 None', _t2)",
        solution:
          "class LoadBalancer:\n    def __init__(self, nodes):\n        self._nodes = nodes\n        self._cursor = 0\n\n    def next(self):\n        n = len(self._nodes)\n        if n == 0:\n            return None\n        for _ in range(n):\n            node = self._nodes[self._cursor % n]\n            self._cursor = (self._cursor + 1) % n\n            if node.get('healthy'):\n                return node['id']\n        return None",
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看前文说清楚：1）为什么扩出 3 台应用服务器后必须把登录态、本地缓存文件全搬出去？2）轮询负载均衡怎么应对其中 1 台机器突然宕机？',
      checklist: [
        '只要任何请求状态留在单机内存或本地硬盘里，用户下次被负载到另一台机器就会找不到状态；无状态化 + 外部共享 Redis/OSS 才能任意扩缩容',
        '负载均衡器配合主动健康探测（/health），摘除不健康节点不再转发新流量',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '你的应用扩容到 4 台无状态容器后，突然出现一个新麻烦：原本用 `setInterval` / 定时任务每分钟发一次日报，结果每天准点居然同时发出了 **4 份一模一样的日报**！',
      prompt: '为什么会发 4 份，架构上怎么改？',
      options: [
        {
          id: 'singleton-scheduler-or-lock',
          label:
            '因为 4 个副本都在各自跑同一段定时任务代码！应该把定时调度拆成单一任务调度器，或使用分布式锁（只抢到锁的 1 台执行）',
          feedback:
            '太敏锐了！这是无状态扩容时初学者 100% 会撞到的一堵墙——定时任务和分布式全局计数绝对不能按单机各自跑！',
        },
        {
          id: 'use-sticky-session',
          label: '给用户浏览器打开 Sticky Session 就能防止定时任务发 4 份',
          feedback: '定时任务是服务器自己定时触发的，跟用户浏览器无关！',
        },
      ],
      answer: 'singleton-scheduler-or-lock',
    },
  ],
  review: {
    prompt: '核对无状态水平扩容架构的设计清单。',
    checklist: [
      '应用进程无本地持久状态',
      '会话/防重/定时锁统一进共享存储',
      '负载均衡配健康检查自动隔离坏节点',
    ],
    questions: [
      {
        id: 'q1',
        prompt:
          '当 3 台服务器性能不一致（1 台 16 核高配，2 台 4 核低配）或有些请求特别耗时时，除了简单平均轮询，还常用什么负载均衡算法？',
        options: [
          {
            id: 'weighted-or-least-conn',
            label:
              '加权轮询（Weighted）或最少活跃连接（Least Connections），谁当前忙活最少、机器越好就多分配一点',
            feedback: '非常合理！加权和最少连接专门避免慢请求全堆在一台低配节点上造成尾延迟飙高。',
          },
          {
            id: 'always-first',
            label: '永远把流量全打给第 1 台直到它死机再换第 2 台',
            feedback: '那跟单机几乎没区别，后两台永远白付钱闲置。',
          },
        ],
        answer: 'weighted-or-least-conn',
      },
    ],
  },
  evidence: {
    task: '列出你当前全栈设计中所有原本依赖“单机内存或本地文件夹”的功能（比如登录态、限流器、定时任务、文件上传），写明多机部署时迁往哪里。',
    checklist: ['覆盖了登录态/限流器进共享 Redis', '覆盖了文件进对象存储与定时任务加锁'],
  },
  sources: ['fowler-arch', 'google-sre'],
  updatedAt: '2026-11-25',
};

export default lesson;
