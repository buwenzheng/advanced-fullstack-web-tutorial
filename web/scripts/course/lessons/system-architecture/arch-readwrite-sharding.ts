import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'arch-readwrite-sharding',
  scenario:
    '加了多台应用服务器和 Redis 缓存后，你的单台数据库还是扛不住了！90% 是查列表，10% 是写数据。后来架构师加了“一主两从读写分离”，结果新用户刚点完注册跳转首页，首页居然弹窗报错：“未找到该用户”！',
  objectives: [
    {
      text: '分清“读写分离（主库写、多从库分摊读）”适用条件，并识破“主从复制延迟导致刚写完读不到（Read-your-own-writes）”的经典故障',
      evidence: '定位“刚注册完跳回个人主页却读不到自己数据”的原因并给出路由修复方案',
    },
    {
      text: '了解单库实在写爆或表太大时怎么水平分片（Sharding）以及为什么一致性哈希（或虚拟桶）比普通取模更抗扩容抖动',
      evidence: '用 Python/JS 实现一致性哈希/分片路由映射器并通过分布一致性测试',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '小王把所有 100 万个用户按 `user_id % 4` 均匀分散写进 4 台分片数据库里（Sharding）。半年后业务翻倍要扩容成 5 台数据库，如果直接把公式改成 `user_id % 5`，会发生什么大灾难？',
      options: [
        {
          id: 'massive-remapping',
          label:
            '大约 80% 用户的 `id % 5` 结果和原来的 `id % 4` 完全不同，相当于大半个库的存量数据全找不到或者必须连夜全部跨库大搬迁！',
          feedback:
            '太敏锐了！比如 user_id=5，原来在 1 号库，改成 %5 变成在 0 号库了——普通取模一旦增减机器就会引发灾难性数据漂移！',
        },
        {
          id: 'only-new-users',
          label: '只有新注册的用户会去第 5 台库，老用户路由不会变',
          feedback:
            '只要你的代码把路由函数从 `% 4` 改成了 `% 5`，查老用户 ID 时算出新余数一样直接去错了库！',
        },
      ],
      answer: 'massive-remapping',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '总账房 + 抄写分柜台比喻：先从主从读写分离开始，不得已再分片',
      blocks: [
        {
          type: 'text',
          text: '当单台数据库变成瓶颈时，架构界公认有严格顺序——**能加索引/加 Redis 解决就不拆库，能读写分离解决就不做水平分片（Sharding）！** 因为分片后 JOIN、跨库事务、全局分页全都会变困难：',
        },
        {
          type: 'compare',
          left: {
            title: '阶段 A：一主多从（读写分离）',
            items: [
              '所有增删改（Write）只发主库，主库异步把变更复制给几台从库（Replicas）扛 90% 的查询',
              '常见坑：**主从延迟几十毫秒！** 刚写完主库马上查从库就会读到旧状态 → 对“写了立刻就要读（如刚付完款看订单、刚发帖看列表）”必须强走主库！',
            ],
          },
          right: {
            title: '阶段 B：水平分片 & 一致性哈希',
            items: [
              '按分片键（如 `tenant_id` / `user_id`）把数据拆散存到多台独立主库',
              '使用**一致性哈希环（Consistent Hashing）**：把节点和数据映射到同一个 `0 ~ 2^32-1` 的圆环上顺时针找最近节点；加第 5 台库只搬迁 1/5 数据而不是 80%！',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '千万记住选分片键的黄金原则：**95% 的核心查询条件都要带上分片键！** 如果用户订单库按 `user_id` 分片，那运营按“全部未支付金额排序”就得把所有分片全部扫一遍再汇总（跨库 Scatter-Gather）。',
        },
      ],
    },
    {
      id: 'incident',
      kind: 'incident',
      title: '线上鬼故事：发完动态刷新一下帖子竟然“消失了”，5 秒后又自己冒出来',
      prompt:
        '某社区接了一主两从架构，所有 GET 请求自动去从库、POST 请求去主库。结果用户吐槽发完帖子跳转详情经常报 404！看链路日志：',
      service: 'feed-service',
      metrics: [
        { label: '主从复制延迟', value: '180 ms', tone: 'warn' },
        { label: '写后 50ms 读报错率', value: '34% 404', tone: 'error' },
      ],
      logs: [
        {
          time: '13:10:00.010',
          level: 'INFO',
          message: 'POST /posts -> written post#902 to PRIMARY DB (ok)',
        },
        {
          time: '13:10:00.045',
          level: 'WARN',
          message: 'GET /posts/902 routed to REPLICA-2 -> not found (lag 180ms)',
        },
        {
          time: '13:10:00.195',
          level: 'INFO',
          message: 'REPLICA-2 caught up with primary binlog #902',
        },
      ],
      options: [
        {
          id: 'replication-lag-read',
          label:
            '主库刚刚写完，45ms 后前端跳转立刻去从库查，当时复制延迟 180ms 还没同步到从库！应该让“写后极短时间窗口”或本人刚刚写过的详情查询强制读主库/先写缓存',
          feedback:
            '完全命中！这个核心一致性要求叫 **Read-Your-Own-Writes（写后即读）**，写完直接跳详情页或者先在缓存/返回体带回刚刚创建的完整对象最稳妥。',
        },
        {
          id: 'db-deleted-post',
          label: '因为主库把帖子写入后又自己偷偷删掉了，180ms 后又插回来',
          feedback: '日志清晰记录了 `REPLICA-2` 的复制延迟（lag 180ms）晚于 `0.045s` 的详情读取！',
        },
      ],
      answer: 'replication-lag-read',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '双语实战：实现带读自己刚写入保底和一致性分片的路由器',
      prompt:
        '实现两个小函数模拟读写与分片路由：1）`pickReadTarget({ userId, recentWriters, nowMs, windowMs })`：若用户 `userId` 在 `recentWriters` 中存在写入时间记录且 `nowMs - writeMs <= windowMs`，为保障“写后即读”返回 `"primary"`，否则返回 `"replica"`；2）`pickHashRingNode(nodes, keyHash)`：`nodes` 是按 `pos` 升序排列的非空分片列表 `[{ id, pos }]`，用二分查找返回圆环上**顺时针第一个 `pos >= keyHash` 的节点 `id`**；若超过最大点则绕回圆环第 0 号节点 `nodes[0].id`！',
      starter:
        'function pickReadTarget({ userId, recentWriters, nowMs, windowMs = 2000 }) {\n  // 在刚写窗口内走 primary，否则走 replica\n  return "replica";\n}\n\nfunction pickHashRingNode(nodes, keyHash) {\n  // 在升序环节点中寻找第一个 pos >= keyHash，否则环回 nodes[0].id\n  return nodes[0].id;\n}',
      tests:
        "__run('刚刚写过数据的用户在窗口期内强制读主库，过期回归从库', () => {\n  const writers = new Map([['u1', 10_000]]);\n  assert.equal(pickReadTarget({ userId: 'u1', recentWriters: writers, nowMs: 10_500, windowMs: 2000 }), 'primary');\n  assert.equal(pickReadTarget({ userId: 'u1', recentWriters: writers, nowMs: 13_000, windowMs: 2000 }), 'replica');\n  assert.equal(pickReadTarget({ userId: 'u2', recentWriters: writers, nowMs: 10_500, windowMs: 2000 }), 'replica');\n});\n__run('一致性哈希环准确落到顺时针首个 >= keyHash 的节点及环回', () => {\n  const ring = [{ id: 'db-a', pos: 100 }, { id: 'db-b', pos: 300 }, { id: 'db-c', pos: 800 }];\n  assert.equal(pickHashRingNode(ring, 50), 'db-a');\n  assert.equal(pickHashRingNode(ring, 300), 'db-b');\n  assert.equal(pickHashRingNode(ring, 450), 'db-c');\n  assert.equal(pickHashRingNode(ring, 950), 'db-a');\n});",
      hints: [
        '`pickReadTarget`：查 `const w = recentWriters.get(userId)`（支持 Map），若 `w !== undefined && nowMs - w <= windowMs` 返回 `"primary"`。',
        '`pickHashRingNode`：就是刚才算法课学过的 **`lowerBound` 二分**！找第一个 `node.pos >= keyHash`，如果下标等于 `nodes.length` 就取下标 `0`！',
      ],
      solution:
        'function pickReadTarget({ userId, recentWriters, nowMs, windowMs = 2000 }) {\n  const writtenAt = recentWriters.get(userId);\n  if (writtenAt !== undefined && nowMs - writtenAt <= windowMs) {\n    return "primary";\n  }\n  return "replica";\n}\n\nfunction pickHashRingNode(nodes, keyHash) {\n  let lo = 0;\n  let hi = nodes.length;\n  while (lo < hi) {\n    const mid = lo + ((hi - lo) >> 1);\n    if (nodes[mid].pos < keyHash) lo = mid + 1;\n    else hi = mid;\n  }\n  return nodes[lo % nodes.length].id;\n}',
      python: {
        starter:
          'def pick_read_target(user_id, recent_writers, now_ms, window_ms=2000):\n    # recent_writers 存在记录且 now_ms - write_ms <= window_ms 返回 "primary"，否则 "replica"\n    return "replica"\n\ndef pick_hash_ring_node(nodes, key_hash):\n    # nodes 按 pos 升序，二分找首个 pos >= key_hash，否则绕回 nodes[0]["id"]\n    return nodes[0]["id"]',
        tests:
          "__run('刚写窗口内强制读主库，超期走从库', lambda: (\n    assert_eq(pick_read_target('u1', {'u1': 10000}, 10500, 2000), 'primary'),\n    assert_eq(pick_read_target('u1', {'u1': 10000}, 13000, 2000), 'replica'),\n    assert_eq(pick_read_target('u2', {'u1': 10000}, 10500, 2000), 'replica'),\n))\n__run('一致性哈希环顺时针二分命中并支持首尾绕回', lambda: (\n    assert_eq(pick_hash_ring_node([{'id': 'db-a', 'pos': 100}, {'id': 'db-b', 'pos': 300}, {'id': 'db-c', 'pos': 800}], 50), 'db-a'),\n    assert_eq(pick_hash_ring_node([{'id': 'db-a', 'pos': 100}, {'id': 'db-b', 'pos': 300}, {'id': 'db-c', 'pos': 800}], 300), 'db-b'),\n    assert_eq(pick_hash_ring_node([{'id': 'db-a', 'pos': 100}, {'id': 'db-b', 'pos': 300}, {'id': 'db-c', 'pos': 800}], 450), 'db-c'),\n    assert_eq(pick_hash_ring_node([{'id': 'db-a', 'pos': 100}, {'id': 'db-b', 'pos': 300}, {'id': 'db-c', 'pos': 800}], 950), 'db-a'),\n))",
        solution:
          'def pick_read_target(user_id, recent_writers, now_ms, window_ms=2000):\n    written_at = recent_writers.get(user_id)\n    if written_at is not None and now_ms - written_at <= window_ms:\n        return "primary"\n    return "replica"\n\ndef pick_hash_ring_node(nodes, key_hash):\n    lo, hi = 0, len(nodes)\n    while lo < hi:\n        mid = lo + (hi - lo) // 2\n        if nodes[mid]["pos"] < key_hash:\n            lo = mid + 1\n        else:\n            hi = mid\n    return nodes[lo % len(nodes)]["id"]',
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看前文说出：1）读写分离最易踩什么复制延迟坑，怎么修？2）为什么一致性哈希环扩缩容比简单 `% N` 取模搬的数据少得多？',
      checklist: [
        '写主库读从库存在主从复制延迟导致刚写完查不到（破坏 Read-your-own-writes）；关键写后短窗口/个人强一致查询强制走主库或直接回写缓存',
        '一致性哈希环新增节点只接管环上紧邻前驱到自己之间那一段键，其余分片映射纹丝不动，避免全表大迁徙',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '你刚做完一个“微信群内匿名发消息小应用”，目前总共才 8 万行数据，但未来 1 年最多涨到 200 万行。',
      prompt: '现在刚开发起步，需不需要先拆 8 个分片库（Sharding）提前做好万亿规模准备？',
      options: [
        {
          id: 'single-db-indexed',
          label:
            '千万别过度设计！200 万行对带良好索引的单台 PostgreSQL/MySQL 来说轻松得很；真到写扛不住或千万级先加缓存和读写分离，最后才考虑分片',
          feedback:
            '极其成熟的架构判断！分片会让 JOIN、外键和后台统计成本激增 10 倍，永远遵循“先索引 → 缓存 → 读写分离 → 最后分片”的演进顺序。',
        },
        {
          id: 'shard-day-one',
          label: '需要，写完第 1 行代码前必须先搭好 16 个分片库',
          feedback:
            '200 万行强拆 16 个分片库是典型的早期过度架构设计（Over-engineering），会把团队研发速度拖慢好几倍。',
        },
      ],
      answer: 'single-db-indexed',
    },
  ],
  review: {
    prompt: '核对数据库扩容阶梯、读写分离一致性及一致性哈希原理。',
    checklist: [
      '遵循索引 → 缓存 → 读写分离 → 分片的扩容顺序',
      '保护写后即读走主库或回传创建实体',
      '理解一致性哈希 + lower_bound 定位',
    ],
    questions: [
      {
        id: 'q1',
        prompt:
          '使用一致性哈希环如果只放 `3` 个真实物理机器节点位置，为什么有时会出现某台机器恰好分到了 70% 数据（分布不均匀）？',
        options: [
          {
            id: 'virtual-nodes',
            label:
              '节点太少在圆环上分布容易偏斜；实际工程会让每台物理机在环上映射上百个“虚拟节点（Virtual Nodes）”把数据揉匀',
            feedback:
              '非常专业的知识点！加上虚拟节点后既防数据倾斜，节点下线压力也能均摊给全集群所有剩余机器。',
          },
          {
            id: 'clock-drift',
            label: '因为服务器系统时钟差了几分钟',
            feedback: '分片圆环倾斜是因为物理节点太少随机落点不均，跟系统时钟无关。',
          },
        ],
        answer: 'virtual-nodes',
      },
    ],
  },
  evidence: {
    task: '为你未来的系统画一条数据库演进路线图：标出分别在什么日请求量/表行数触发哪一步改造（而不是一上来就分库）。',
    checklist: ['明确索引与查询优化优先级高于拆分', '写明了读写分离下保护强一致查询的办法'],
  },
  sources: ['postgres-docs', 'fowler-arch'],
  updatedAt: '2026-11-25',
};

export default lesson;
