import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'linked-list-lru',
  scenario:
    '前面我们把热门商品放进了内存缓存，可是服务器内存只有 2GB！如果只往里塞却从不清理，半天就把进程撑爆（OOM 崩溃）！所以内存满了时，必须精准踢掉“最久没人访问的那条”——这就是大名鼎鼎的 LRU 缓存淘汰算法！',
  objectives: [
    {
      text: '用“火车车厢挂钩”理解单链表/双向链表以及虚拟头尾哨兵节点（Dummy Head/Tail），分清链表的头插删 O(1) 与随机按第几节找 O(n)',
      evidence: '看懂双向链表摘除中间节点只需要改前后两根指针的原理',
    },
    {
      text: '把“哈希表（1 步定位节点）+ 双向链表（O(1) 调整新旧顺序）”组合起来，写出真正的 O(1) LRU 缓存！',
      evidence: '在模拟器推演 LRU 淘汰顺序，并用 Python/JS 通过 LRU 缓存全部测试',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '一个容量只有 2 的 LRU 缓存，依次执行操作：`put(A, 1)` → `put(B, 2)` → `get(A)`（读了一次 A） → `put(C, 3)`。最后哪一条会被踢出缓存？',
      options: [
        {
          id: 'evict-b',
          label:
            '踢掉 B！因为虽然 A 更早放进来，但刚才 `get(A)` 读了一次把 A 续命成“最近刚用过”了，现在最久没动过的是 B',
          feedback:
            '完全正确！LRU 淘汰看的是“最近一次被读写距今有多久”（Least Recently Used），而不是单纯按先来后到。',
        },
        {
          id: 'evict-a',
          label: '踢掉 A！因为它是最先放进来的',
          feedback:
            '“按最早放入顺序踢”叫 FIFO 队列；LRU（最近最少使用）在每次命中 `get` 后都会把数据重新挪回“最新活跃端”。',
        },
      ],
      answer: 'evict-b',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '火车车厢 + 书桌台账：为什么 LRU 要把两种结构合体？',
      blocks: [
        {
          type: 'text',
          text: '如果只用数组/list 维护新旧顺序，把中间一条抽出来挪到最前面需要挪动其他所有元素（O(n)）；如果只用链表，找 key 在第几节车厢又得从头挨个走（O(n)）。**把哈希表和双向链表合在一起，正好各取所长：**',
        },
        {
          type: 'flow',
          caption: 'O(1) LRU 的两个零件分工',
          nodes: [
            '1. 哈希表 map[key] = 节点指针（O(1) 找到这节车厢）',
            '2. 双向链表按活跃度排队：头=最新用过，尾=最久未用',
            '3. 读/改命中：直接从当前位置摘下来，插到最前面',
            '4. 超容量：直接砍掉尾巴节点并从 map 里删键',
          ],
        },
        {
          type: 'callout',
          tone: 'tip',
          text: '工程小秘密：Python 标准库 **`collections.OrderedDict`**（以及 JS **`Map`** 按插入顺序排列，删了再 `set` 就排到最后）底层就已经自带了双向链表 + 哈希表能力！不过自己写清核心机制能让你彻底看懂 Redis 淘汰底层。',
        },
      ],
    },
    {
      id: 'sim',
      kind: 'simulator',
      simulator: 'dsa-visualizer',
      title: '推演实验：看清 LRU 怎样给被访问的节点“续命”',
      prompt:
        '点击视图 4（LRU 缓存淘汰），观察 `get(A)` 怎样把 A 从老位置摘下提至活跃端，并在放入 D 时淘汰最久未动的 B。',
      explorationGoal: '说出为什么普通 FIFO 缓存会把热门数据误杀，而 LRU 能保护高命中热点。',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '双语实战：实现 O(1) 读写的 LRU 缓存类',
      prompt:
        '实现容量为 `capacity` 的 `LruCache(capacity)`（默认 2）：提供 `get(key)` 和 `put(key, value)`：1）`get(key)` 存在则返回对应 `value` 并将其标记为最新使用；不存在返回 `-1`（Python 返回 `-1`）；2）`put(key, value)` 若 `key` 已存在则更新值并标为最新；若不存在且容量已满，先淘汰**最久未使用**的那一条，再存入当前键。',
      starter:
        'function createLruCache(capacity = 2) {\n  // 提示：JS Map 的迭代顺序就是插入顺序，或自建双向链表\n  return {\n    get(key) { return -1; },\n    put(key, value) {},\n  };\n}',
      tests:
        "__run('命中 get 后刷新活跃顺序，满容只踢最久未用项', () => {\n  const lru = createLruCache(2);\n  lru.put('a', 1);\n  lru.put('b', 2);\n  assert.equal(lru.get('a'), 1);\n  lru.put('c', 3);\n  assert.equal(lru.get('b'), -1);\n  assert.equal(lru.get('a'), 1);\n  assert.equal(lru.get('c'), 3);\n});\n__run('更新已存在的 key 也算一次活跃访问并保留新值', () => {\n  const lru = createLruCache(2);\n  lru.put('a', 1);\n  lru.put('b', 2);\n  lru.put('a', 10);\n  lru.put('c', 3);\n  assert.equal(lru.get('b'), -1);\n  assert.equal(lru.get('a'), 10);\n});",
      hints: [
        '在 JS 里，`Map` 的遍历顺序严格按插入顺序：`map.keys().next().value` 就是最老的键。',
        '`get(key)` 命中时先 `const val = map.get(key); map.delete(key); map.set(key, val);` 就能把该键移到最新末尾（O(1)）！',
        '`put(key, value)`：若已有则先 delete 再 set；否则先插入（或满时删 `map.keys().next().value` 再插入）。',
      ],
      solution:
        'function createLruCache(capacity = 2) {\n  const map = new Map();\n  return {\n    get(key) {\n      if (!map.has(key)) return -1;\n      const val = map.get(key);\n      map.delete(key);\n      map.set(key, val);\n      return val;\n    },\n    put(key, value) {\n      if (map.has(key)) {\n        map.delete(key);\n      } else if (map.size >= capacity) {\n        const oldest = map.keys().next().value;\n        map.delete(oldest);\n      }\n      map.set(key, value);\n    },\n  };\n}',
      python: {
        starter:
          'from collections import OrderedDict\n\nclass LruCache:\n    def __init__(self, capacity=2):\n        self._cap = capacity\n        self._cache = OrderedDict()\n\n    def get(self, key):\n        # 不存在返回 -1；存在则挪到末尾标为最新并返回值\n        return -1\n\n    def put(self, key, value):\n        # 更新或写入；超出 capacity 时从最旧端弹出 (last=False)\n        pass',
        tests:
          "def _t1():\n    lru = LruCache(2)\n    lru.put('a', 1)\n    lru.put('b', 2)\n    assert_eq(lru.get('a'), 1)\n    lru.put('c', 3)\n    assert_eq(lru.get('b'), -1)\n    assert_eq(lru.get('a'), 1)\n    assert_eq(lru.get('c'), 3)\n\ndef _t2():\n    lru = LruCache(2)\n    lru.put('a', 1)\n    lru.put('b', 2)\n    lru.put('a', 10)\n    lru.put('c', 3)\n    assert_eq(lru.get('b'), -1)\n    assert_eq(lru.get('a'), 10)\n\n__run('命中 get 后刷新活跃顺序，满容淘汰最久未用项', _t1)\n__run('更新已有键也刷新活跃度并覆盖新值', _t2)",
        solution:
          'from collections import OrderedDict\n\nclass LruCache:\n    def __init__(self, capacity=2):\n        self._cap = capacity\n        self._cache = OrderedDict()\n\n    def get(self, key):\n        if key not in self._cache:\n            return -1\n        self._cache.move_to_end(key)\n        return self._cache[key]\n\n    def put(self, key, value):\n        if key in self._cache:\n            self._cache.move_to_end(key)\n            self._cache[key] = value\n            return\n        if len(self._cache) >= self._cap:\n            self._cache.popitem(last=False)\n        self._cache[key] = value',
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '合上页面回答：1）LRU 为什么必须用“哈希表 + 双向链表”（而单链表或纯数组不行）？2）哨兵节点（Dummy Head/Tail）起什么作用？',
      checklist: [
        '单链表删除某节点需要前驱指针，找前驱得再走一遍 O(n)；双向链表 + 哈希表能直接拿到目标节点和它前后邻居，做到读/移/删全是 O(1)',
        '头尾放两个空的哨兵节点后，链表永远非空，增删首尾元素也不用写一堆 if head is None 特判',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '你的图片缩略图服务缓存容量为 1000 张：有一个冷门爬虫半夜一次性把 2000 张从未有人看的老照片全刷了一遍。',
      prompt: '纯 LRU 缓存遇到这种“一次性批量冷数据扫库”会发生什么现象？',
      options: [
        {
          id: 'cache-pollution',
          label:
            '这 2000 张只看一次的冷门图会把原本白天 90% 的热门商品图全挤出内存（缓存污染），所以工业级常进化出带频率统计的 LRU-K / LFU',
          feedback:
            '洞察极其深刻！你已经顺着数据结构自然推导出缓存架构里的“缓存污染”与 LFU（最不经常使用）改进方向了！',
        },
        {
          id: 'lru-immune',
          label: 'LRU 会自动分辨爬虫，不会把热门商品图挤出去',
          feedback:
            '纯 LRU 只认“最近一次谁被读过”，冷门扫描刚读完都会变成“最新”，照样把热门缓存全部顶掉。',
        },
      ],
      answer: 'cache-pollution',
    },
  ],
  review: {
    prompt: '回顾链表节点操作与 O(1) LRU 缓存淘汰机制。',
    checklist: [
      '双向链表前后指针改连只需 O(1)',
      '哈希表定位 + 双向链表排新旧构成 LRU',
      '了解 OrderedDict / Map 底层已具备该能力',
    ],
    questions: [
      {
        id: 'q1',
        prompt:
          '在手写双向链表实现时，为了快速在链头插入、链尾淘汰，为什么都要把每个节点包进哈希表里？',
        options: [
          {
            id: 'locate-o1',
            label: '因为链表本身无法按 key 或下标直接跳转，没有哈希表定位就要每次从头遍历 O(n)',
            feedback: '正确！哈希表给链表补齐了按 key O(1) 定位的短板。',
          },
          {
            id: 'save-ram',
            label: '为了比纯链表少占一点内存',
            feedback: '哈希表反而多占了指针映射的内存，换取的是 O(1) 定位速度。',
          },
        ],
        answer: 'locate-o1',
      },
    ],
  },
  evidence: {
    task: '用自己的话写出 `get(key)` 命中时，双向链表上的 2 步指针动作顺序。',
    checklist: ['先从链表原位置摘除该节点', '再挂到最近使用端（head.next 或 OrderedDict end）'],
  },
  sources: ['python-docs'],
  updatedAt: '2026-11-25',
};

export default lesson;
