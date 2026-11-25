import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'redis-cache',
  scenario:
    '首页的热门文章排行榜每秒钟被刷 5000 次。就算加了索引，硬盘里的数据库还是被高并发读请求压得喘不过气；可是加上 Redis 内存缓存之后，编辑刚修改了文章标题，用户打开首页看到的却还是半小时前的旧标题！',
  objectives: [
    {
      text: '用“桌面便利贴 vs 档案室”理解 Redis 内存缓存为什么能把响应从几十毫秒压到 1 毫秒内',
      evidence: '在缓存模拟器体验冷启动、热点命中与数据更新失效过程',
    },
    {
      text: '掌握最稳妥的 Cache-Aside 更新姿势（先改数据库，再删缓存）与过期时间（TTL）兜底',
      evidence: '写出带 TTL 过期与失效逻辑的缓存读取器并通过测试',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '更新数据库里的一篇文章内容后，对于它对应的 Redis 缓存，下面哪种做法通常最稳妥、不容易因为并发写乱？',
      options: [
        {
          id: 'delete-cache',
          label: '先更新数据库，再直接把对应的缓存 Key 删掉（下次有人读再从数据库回填）',
          feedback:
            '猜对了！这叫旁路缓存（Cache-Aside）：“删掉”比“再写一次新值进去”更不容易在并发修改下留下错序脏数据。',
        },
        {
          id: 'never-touch',
          label: '什么都不用管，等明天再说',
          feedback: '如果不删也不设短 TTL，用户在过期前看到的全部都是过时的错误内容。',
        },
      ],
      answer: 'delete-cache',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '桌面便利贴（Redis）和档案室（数据库）的配合规则',
      blocks: [
        {
          type: 'text',
          text: '数据库把数据存在硬盘里（安全但慢），**Redis 把数据存在内存里（极快，1 毫秒以内）**。把热门且不常变的东西抄一张贴在桌面便利贴上，99% 的读请求直接拿便利贴走人，根本不用去档案室翻箱倒柜。',
        },
        {
          type: 'compare',
          left: {
            title: '读流程（Cache-Aside）',
            items: [
              '先看便利贴（Redis）有没有且没过期',
              '有（Hit）：直接 0.5ms 返回',
              '没有（Miss）：去查数据库，顺手抄一份贴上并设置 TTL 过期时间',
            ],
          },
          right: {
            title: '写流程与三大常见坑',
            items: [
              '更新数据时：先改数据库，再删除缓存（别忘了加 TTL 兜底）',
              '缓存穿透：黑客狂查不存在的 id=-1，每次都直击数据库 → 把空结果也短缓存几秒',
              '缓存雪崩：所有缓存设在半夜 12 点同时过期 → TTL 加上随机抖动打散',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '不是什么都要上缓存！如果数据一秒改十次、或者根本没几个并发访问，直接查带索引的数据库反而更简单、更不容易出不一致 bug。',
        },
      ],
    },
    {
      id: 'sim',
      kind: 'simulator',
      simulator: 'redis-cache',
      title: '交互模拟器：观察缓存命中、旧数据灾难与删除刷新',
      prompt: '依次点击 4 个动作按钮，对比“Redis 便利贴”和“数据库档案室”里的值是如何变化与同步的。',
      explorationGoal: '先触发一次“忘了删缓存导致返回假库存”，再看“先改库再删缓存”如何恢复真相。',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '动手实现：带 TTL 过期与主动失效的内存缓存读取器',
      prompt:
        '实现 `createCacheAside(loadFromDb, ttlMs)`：返回 `{ get(key, now), invalidate(key) }`。1）若缓存里有 `key` 且 `now < entry.expiresAt`，直接返回缓存值不查 `loadFromDb`；2）若过期或不存在，调用 `await loadFromDb(key)` 并将结果与 `expiresAt = now + ttlMs` 存入缓存；3）`invalidate(key)` 删除缓存，使下次 `get` 重新回库。',
      starter:
        'function createCacheAside(loadFromDb, ttlMs) {\n  const store = new Map();\n  return {\n    async get(key, now) {\n      // 命中且未过期直接返回；否则查库回填\n      return loadFromDb(key);\n    },\n    invalidate(key) {\n      // 删除缓存\n    },\n  };\n}',
      tests:
        "__run('TTL 有效期内命中缓存，过期后自动回库刷新', async () => {\n  let dbCalls = 0;\n  const cache = createCacheAside(async (k) => { dbCalls++; return `${k}-v${dbCalls}`; }, 1000);\n  assert.equal(await cache.get('post:1', 100), 'post:1-v1');\n  assert.equal(await cache.get('post:1', 500), 'post:1-v1');\n  assert.equal(dbCalls, 1);\n  assert.equal(await cache.get('post:1', 1100), 'post:1-v2');\n  assert.equal(dbCalls, 2);\n});\n__run('invalidate 立即使缓存失效', async () => {\n  let version = 1;\n  const cache = createCacheAside(async () => `v${version}`, 10_000);\n  assert.equal(await cache.get('k', 0), 'v1');\n  version = 2;\n  cache.invalidate('k');\n  assert.equal(await cache.get('k', 10), 'v2');\n});",
      hints: [
        '在 get(key, now) 中先查 `const entry = store.get(key);`，如果 `entry && now < entry.expiresAt` 返回 `entry.value`。',
        '回库拿到 `value` 后执行 `store.set(key, { value, expiresAt: now + ttlMs })`。',
        'invalidate(key) 直接 `store.delete(key)`。',
      ],
      solution:
        'function createCacheAside(loadFromDb, ttlMs) {\n  const store = new Map();\n  return {\n    async get(key, now) {\n      const entry = store.get(key);\n      if (entry && now < entry.expiresAt) return entry.value;\n      const value = await loadFromDb(key);\n      store.set(key, { value, expiresAt: now + ttlMs });\n      return value;\n    },\n    invalidate(key) {\n      store.delete(key);\n    },\n  };\n}',
      python: {
        starter:
          'class CacheAside:\n    def __init__(self, load_from_db, ttl_ms):\n        self._load_from_db = load_from_db\n        self._ttl_ms = ttl_ms\n        self._store = {}\n\n    async def get(self, key, now):\n        # 命中且未过期直接返回，否则回库并写入缓存\n        return await self._load_from_db(key)\n\n    def invalidate(self, key):\n        pass',
        tests:
          "async def _t1():\n    calls = 0\n    async def loader(k):\n        nonlocal calls\n        calls += 1\n        return f'{k}-v{calls}'\n    cache = CacheAside(loader, 1000)\n    assert_eq(await cache.get('post:1', 100), 'post:1-v1')\n    assert_eq(await cache.get('post:1', 500), 'post:1-v1')\n    assert_eq(calls, 1)\n    assert_eq(await cache.get('post:1', 1100), 'post:1-v2')\n    assert_eq(calls, 2)\n\nasync def _t2():\n    version = 1\n    async def loader(_k):\n        return f'v{version}'\n    cache = CacheAside(loader, 10000)\n    assert_eq(await cache.get('k', 0), 'v1')\n    version = 2\n    cache.invalidate('k')\n    assert_eq(await cache.get('k', 10), 'v2')\n\n__run('TTL 有效期内命中缓存，过期后自动回库刷新', _t1)\n__run('invalidate 立即使缓存失效', _t2)",
        solution:
          'class CacheAside:\n    def __init__(self, load_from_db, ttl_ms):\n        self._load_from_db = load_from_db\n        self._ttl_ms = ttl_ms\n        self._store = {}\n\n    async def get(self, key, now):\n        entry = self._store.get(key)\n        if entry is not None and now < entry[1]:\n            return entry[0]\n        value = await self._load_from_db(key)\n        self._store[key] = (value, now + self._ttl_ms)\n        return value\n\n    def invalidate(self, key):\n        self._store.pop(key, None)',
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看前文，解释：1）什么是 Cache-Aside 读写套路；2）什么是“缓存雪崩”和怎么加 1 行代码防雪崩。',
      checklist: [
        '读时先查缓存，未命中查数据库并回填且设 TTL；写时先改数据库，再删缓存',
        '大量缓存设在完全同一时刻过期，瞬间全部穿透打垮数据库叫缓存雪崩',
        '给 TTL 加上一点随机偏移（Jitter）就能错峰过期',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '有人恶意写了脚本，每秒用随机不存在的用户 ID（`user:-999`、`user:99999999`）疯狂请求你的个人主页接口。因为数据库查出来是 `null`，你的代码写了 `if (user) redis.set(...)`，没存 `null`。',
      prompt: '接下来数据库会发生什么，怎么只改两行兜住？',
      options: [
        {
          id: 'cache-null-short',
          label:
            '所有恶意请求全都绕过缓存直击数据库（缓存穿透）！应该把查不到的“空标志”也短缓存 30 秒，或者在入口先校验合法 ID 格式。',
          feedback:
            '抓得非常准！对不存在的键做短 TTL 空值占位 + 入口格式校验，就能把缓存穿透挡在数据库外。',
        },
        {
          id: 'redis-full',
          label: '没什么影响，因为 null 不占内存。',
          feedback: '正因为没存，每一次随机请求都会穿过 Redis 直接把数据库 CPU 打满！',
        },
      ],
      answer: 'cache-null-short',
    },
  ],
  review: {
    prompt: '简述 Redis 缓存与数据库保持大致一致的做法，以及穿透和雪崩的应对。',
    checklist: [
      '先更新数据库再删除缓存',
      '设置带随机抖动的 TTL 兜底',
      '不存在的数据短缓存空结果防穿透',
    ],
    questions: [
      {
        id: 'q1',
        prompt:
          '某热点商品缓存到期后，同一毫秒正好有 1 万个请求同时未命中并涌去查数据库，这种现象叫？',
        options: [
          {
            id: 'breakdown',
            label: '缓存击穿 / 雪崩压力，可通过随机 TTL 或互斥重建防并发穿透',
            feedback: '正确。',
          },
          {
            id: 'cors-block',
            label: '浏览器预检阻断',
            feedback: '这是后端缓存与数据库之间的并发回源问题，与浏览器 CORS 无关。',
          },
        ],
        answer: 'breakdown',
      },
    ],
  },
  evidence: {
    task: '说明你项目里哪一类读多写少的数据最适合放缓存，打算设多长 TTL、什么时候删缓存。',
    checklist: ['写明缓存 Key 命名和 TTL', '写明在哪个写接口后执行 invalidate 删缓存'],
  },
  sources: ['rfc9111'],
  updatedAt: '2026-11-25',
};

export default lesson;
