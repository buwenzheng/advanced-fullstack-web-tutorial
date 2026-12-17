import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'replication-sharding-hashing',
  scenario:
    '用户刚发完帖，刷新首页却看不到。读请求打到了还没追上的从库。数据量继续涨后，单库写入成为瓶颈。扩容时如果按节点数取模，几乎所有 key 都要搬迁。',
  objectives: [
    {
      text: '理解主从延迟下的读写策略，并用一致性哈希降低扩缩容时的数据搬迁范围',
      evidence: '实现写后读主库，以及一致性哈希在节点增减时的最小迁移判断',
    },
  ],
  activities: [
    {
      id: 'predict-replica-lag',
      kind: 'predict',
      title: '先猜一猜：写主库后立刻读从库会怎样？',
      prompt: '发帖写入主库成功。下一次读请求被分到落后 2 秒的从库。',
      options: [
        {
          id: 'opt-missing-post',
          label: '用户可能暂时读不到自己刚写的数据',
          feedback: '对。这是典型的主从延迟读己之写问题。',
        },
        {
          id: 'opt-replica-instant',
          label: '从库总是和主库实时一致',
          feedback: '异步复制存在延迟窗口。',
        },
      ],
      answer: 'opt-missing-post',
    },
    {
      id: 'explain-shard',
      kind: 'explain',
      title: '机制拆解：复制、分片与一致性哈希',
      blocks: [
        {
          type: 'text',
          text: '读写分离把读流量分到从库，但要接受复制延迟。对“刚写完必须立刻看见”的请求，应读主库或等待复制位点。分片按业务键把数据拆到多个库。简单取模在节点数变化时会大规模搬迁；一致性哈希把节点和 key 放到环上，扩缩容时只迁移相邻区间。',
        },
        {
          type: 'compare',
          left: {
            title: '复制适合',
            items: ['读多写少', '能接受短暂旧读', '关键读可回主库'],
          },
          right: {
            title: '分片适合',
            items: ['单库容量或写入不够', '访问模式能按分片键定位', '要规划再平衡'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：分片键选错会导致热点和跨片查询。不要在没有测量前同时上读写分离和分片。',
        },
      ],
    },
    {
      id: 'code-replica-hash',
      kind: 'code',
      title: '动手：读己之写与环上定位',
      prompt:
        '实现 `read_target(just_wrote)` / `readTarget`：刚写过返回 `primary`，否则返回 `replica`。实现 `owner(key_hash, node_hashes)` / `owner`：`node_hashes` 是升序的节点哈希列表，返回第一个 `>= key_hash` 的节点哈希；如果都更小，返回第一个节点哈希（环回）。空列表返回 -1。',
      hints: ['环回时取最小节点哈希。', '刚写完不要读从库。'],
      python: {
        starter: `def read_target(just_wrote):
    return "replica"


def owner(key_hash, node_hashes):
    return 0
`,
        tests: `assert read_target(True) == "primary"
assert read_target(False) == "replica"
assert owner(15, [10, 20, 40]) == 20
assert owner(40, [10, 20, 40]) == 40
assert owner(41, [10, 20, 40]) == 10
assert owner(5, []) == -1
`,
        solution: `def read_target(just_wrote):
    return "primary" if just_wrote else "replica"


def owner(key_hash, node_hashes):
    if not node_hashes:
        return -1
    for node in node_hashes:
        if node >= key_hash:
            return node
    return node_hashes[0]
`,
      },
      js: {
        starter: `function readTarget(justWrote) {
  return 'replica';
}

function owner(keyHash, nodeHashes) {
  return 0;
}
`,
        tests: `if (readTarget(true) !== 'primary') throw new Error('primary');
if (readTarget(false) !== 'replica') throw new Error('replica');
if (owner(15, [10, 20, 40]) !== 20) throw new Error('mid');
if (owner(40, [10, 20, 40]) !== 40) throw new Error('eq');
if (owner(41, [10, 20, 40]) !== 10) throw new Error('wrap');
if (owner(5, []) !== -1) throw new Error('empty');
`,
        solution: `function readTarget(justWrote) {
  return justWrote ? 'primary' : 'replica';
}

function owner(keyHash, nodeHashes) {
  if (nodeHashes.length === 0) return -1;
  for (const node of nodeHashes) {
    if (node >= keyHash) return node;
  }
  return nodeHashes[0];
}
`,
      },
    },
    {
      id: 'recall-shard',
      kind: 'recall',
      title: '遮蔽回忆：为什么取模扩容很痛？',
      prompt: '合上讲解后回答：',
      checklist: ['读己之写如何保证', '一致性哈希扩容时搬哪些数据'],
    },
    {
      id: 'transfer-hot-key',
      kind: 'transfer',
      title: '迁移：明星用户成为热点分片',
      scenario: '按用户 ID 分片后，一个头部作者的读写占了单片 40% 流量。',
      prompt: '更合理的下一步是？',
      options: [
        {
          id: 'opt-hot-handle',
          label: '单独处理热点键，例如再拆分、缓存或隔离，而不是继续只加普通分片',
          feedback: '对。热点不会因为平均分片自动消失。',
        },
        {
          id: 'opt-ignore-hot',
          label: '分片数已经很多，热点会自己均匀',
          feedback: '单个热键仍会打满它所在的分片。',
        },
      ],
      answer: 'opt-hot-handle',
    },
  ],
  review: {
    prompt: '复习复制与分片：',
    checklist: ['延迟读', '分片键'],
    questions: [
      {
        id: 'q-mod-rebalance',
        prompt: '节点数从 3 变成 4 时，`hash % n` 的主要问题是？',
        options: [
          {
            id: 'a-many-move',
            label: '大量 key 的归属都会变化，搬迁成本很高',
            feedback: '正确。',
          },
          {
            id: 'a-no-move',
            label: '取模扩容几乎不用搬数据',
            feedback: '模数变化会重映射大部分 key。',
          },
        ],
        answer: 'a-many-move',
      },
    ],
  },
  evidence: {
    task: '跑通读主库与环上定位测试。',
    checklist: ['刚写完读主库', '超出最大节点哈希时环回'],
  },
  sources: ['system-design-primer', 'sqlite-docs'],
  updatedAt: '2026-12-17',
};

export default lesson;
