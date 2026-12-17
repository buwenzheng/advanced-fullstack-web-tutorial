import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'redis-caching-patterns',
  scenario:
    '文章详情加了缓存：读的时候先查 Redis，未命中再查库并回填。更新文章时却先删缓存再写库，并发读把旧值又填回去，用户连续几分钟看到旧标题。热点 key 同时过期后，所有请求一起打到数据库，出现雪崩。',
  objectives: [
    {
      text: '掌握 Cache-Aside 的读写顺序，以及穿透、击穿、雪崩的防护边界',
      evidence: '在缓存模拟器中复现雪崩，并实现带 TTL 抖动与空值缓存的读取策略',
    },
  ],
  activities: [
    {
      id: 'predict-delete-order',
      kind: 'predict',
      title: '先猜一猜：先删缓存再写库，并发读会怎样？',
      prompt:
        '更新流程是 DEL cache -> 读请求 miss -> 读到旧库值并回填 -> 写库完成。用户随后读到什么？',
      options: [
        {
          id: 'opt-stale-refill',
          label: '旧值被重新填回缓存，直到 TTL 到期都可能一直是旧数据',
          feedback: '对。Cache-Aside 更新后应删除缓存，并接受短暂窗口；更严时用版本或延迟双删。',
        },
        {
          id: 'opt-always-new',
          label: '只要最后写库成功，缓存一定会自动变成新值',
          feedback: '旁路缓存不会自动感知数据库写入。',
        },
      ],
      answer: 'opt-stale-refill',
    },
    {
      id: 'explain-cache',
      kind: 'explain',
      title: '机制拆解：Cache-Aside 与三类故障',
      blocks: [
        {
          type: 'text',
          text: 'Cache-Aside：读时先缓存，未命中再读库并回填；写时先更新数据库，再删除缓存。穿透是查询根本不存在的 key，缓存永不命中；可用空值短 TTL 或布隆过滤。击穿是热点 key 过期瞬间大量请求同时回源。雪崩是大批 key 同时过期或缓存集群故障。TTL 加随机抖动，是避免整齐过期的基本手段。',
        },
        {
          type: 'compare',
          left: {
            title: '值得缓存',
            items: ['读多写少', '能接受短暂旧值', '回源成本明显高于一次缓存读取'],
          },
          right: {
            title: '不要盲目缓存',
            items: [
              '强一致余额与库存',
              '权限结果却不按用户隔离 key',
              '把缓存当唯一数据源，没有回源',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：缓存 key 必须包含租户/用户可见性维度，禁止把私密文章缓存成全局 key。缓存失败要能降级回源，但回源必须有并发上限，防止把数据库一起打死。',
        },
      ],
    },
    {
      id: 'sim-redis-cache',
      kind: 'simulator',
      title: '推演：命中、穿透与雪崩',
      simulator: 'redis-cache',
      presetId: 'redis-cache-aside',
      failureMode: 'redis-avalanche',
      prompt: '先走 Cache-Aside 命中与回填；再注入热点同时过期，观察请求一起打到数据库。',
      explorationGoal: '区分穿透、击穿和雪崩，并记下 TTL 抖动的作用。',
    },
    {
      id: 'code-cache-aside',
      kind: 'code',
      title: '动手：带空值缓存的读取',
      prompt:
        '实现 `read_article(cache, db, article_id)` / `readArticle(cache, db, articleId)`。`cache` 与 `db` 都是字典/对象。若 cache 命中，直接返回该值（空值用 `None`/`null` 表示已缓存的未找到）。若未命中，从 db 读取；db 也没有则把空值写入 cache 再返回空。找到则写入 cache 并返回文章。',
      hints: [
        '用 `in` / `hasOwn` 或显式哨兵区分“未缓存”和“缓存了空值”。',
        '本练习用字典模拟，不要求真实 Redis 命令。',
      ],
      python: {
        starter: `def read_article(cache: dict, db: dict, article_id: str):
    return None
`,
        tests: `cache = {}
db = {"a1": {"title": "Cache"}}
assert read_article(cache, db, "a1") == {"title": "Cache"}
assert cache["a1"] == {"title": "Cache"}
assert read_article(cache, db, "missing") is None
assert "missing" in cache and cache["missing"] is None
db.clear()
assert read_article(cache, db, "a1") == {"title": "Cache"}
`,
        solution: `def read_article(cache: dict, db: dict, article_id: str):
    if article_id in cache:
        return cache[article_id]
    value = db.get(article_id)
    cache[article_id] = value
    return value
`,
      },
      js: {
        starter: `function readArticle(cache, db, articleId) {
  return null;
}
`,
        tests: `const cache = {};
const db = { a1: { title: 'Cache' } };
if (JSON.stringify(readArticle(cache, db, 'a1')) !== JSON.stringify({ title: 'Cache' })) throw new Error('hit db');
if (JSON.stringify(cache.a1) !== JSON.stringify({ title: 'Cache' })) throw new Error('fill');
if (readArticle(cache, db, 'missing') !== null) throw new Error('miss');
if (!Object.prototype.hasOwnProperty.call(cache, 'missing') || cache.missing !== null) throw new Error('negative cache');
for (const key of Object.keys(db)) delete db[key];
if (JSON.stringify(readArticle(cache, db, 'a1')) !== JSON.stringify({ title: 'Cache' })) throw new Error('cache hit');
`,
        solution: `function readArticle(cache, db, articleId) {
  if (Object.prototype.hasOwnProperty.call(cache, articleId)) return cache[articleId];
  const value = Object.prototype.hasOwnProperty.call(db, articleId) ? db[articleId] : null;
  cache[articleId] = value;
  return value;
}
`,
      },
    },
    {
      id: 'recall-cache',
      kind: 'recall',
      title: '遮蔽回忆：三类缓存故障怎么区分？',
      prompt: '合上讲解后回答：',
      checklist: ['穿透、击穿、雪崩各自的触发条件', '为什么更新后要删缓存而不是改一个碰运气的旧值'],
    },
    {
      id: 'transfer-hot-key',
      kind: 'transfer',
      title: '迁移：首页热点文章',
      scenario: '首页同一篇文章每秒被读上万次，缓存 TTL 同时到期。',
      prompt: '优先防护是？',
      options: [
        {
          id: 'opt-singleflight',
          label: '热点 key 过期时只放行一个回源，其余等待；TTL 加抖动，避免整齐失效',
          feedback: '对。这是击穿/雪崩的基本护栏。',
        },
        {
          id: 'opt-no-ttl',
          label: '热点 key 永不设 TTL，永远不回源',
          feedback: '更新后会永久脏读，且故障时无法自然恢复。',
        },
      ],
      answer: 'opt-singleflight',
    },
  ],
  review: {
    prompt: '复习缓存模式：',
    checklist: ['先写库再删缓存', '空值缓存防穿透'],
    questions: [
      {
        id: 'q-private-key',
        prompt: '为什么私密文章不能用 `article:{id}` 做全局缓存 key？',
        options: [
          {
            id: 'a-leak',
            label: '其他用户可能命中不属于自己的内容，造成越权读取',
            feedback: '正确。key 必须纳入可见性维度。',
          },
          {
            id: 'a-slow',
            label: '只是因为 key 太短，查询会变慢',
            feedback: '主要风险是越权，不是长短。',
          },
        ],
        answer: 'a-leak',
      },
    ],
  },
  evidence: {
    task: '完成缓存读取练习，并在模拟器中指出雪崩现象。',
    checklist: ['未找到也写入空值缓存', '再次读取不再打到空库'],
  },
  sources: ['redis-patterns', 'system-design-primer'],
  updatedAt: '2026-12-17',
};

export default lesson;
