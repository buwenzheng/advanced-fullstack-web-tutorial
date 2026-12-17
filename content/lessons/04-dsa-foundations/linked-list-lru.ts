import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'linked-list-lru',
  scenario:
    '你的博客详情接口因为频繁查询数据库变得很慢，于是团队在进程内存里放了一张普通哈希表 `cache = {}` 缓存在线文章。上线头两天命中率 92% 美滋滋；第三天凌晨流量刚过万，服务突然因为 `OOMKilled` 反复重启——只进不出、没有上限的字典把几 GB 内存吃得一干二净。',
  objectives: [
    {
      text: '讲清为什么单个数组或单个哈希表无法同时做到 O(1) 查询和 O(1) 淘汰最久未用项',
      evidence: '独立在 Python 3 与 JS 中实现 O(1) get/put 的哈希表 + 双向链表 LRU 缓存',
    },
    {
      text: '看懂哨兵头尾节点（Dummy Head/Tail）怎样消除空链表与单节点边界判断错误',
      evidence: '在 Diff 审阅中找出缺少移至热端或指针断链的真实 Bug',
    },
  ],
  activities: [
    {
      id: 'predict-lru',
      kind: 'predict',
      title: '先猜一猜：怎么才能“一秒找到”又“一秒踢掉最冷的”？',
      prompt:
        '假设热文缓存容量上限是 10 万条。每次读缓存 `get(key)` 都要把这个 key 标记成“刚访问过（最新）”，容量满时 `put` 要淘汰“最久没访问过（最老）”的那条。下面哪种结构组合能真正做到 `get` 和 `put` 都是稳定 $O(1)$？',
      options: [
        {
          id: 'opt-array',
          label: '只用一条普通数组按最近访问时间排序，命中时删掉原位置再插到末尾',
          feedback:
            '数组中间删除元素后，后面的几万个元素都得整体往前挪一格，单次最坏是 O(n)，高频访问会直接卡死 CPU。',
        },
        {
          id: 'opt-hash-singly',
          label: '哈希表存 key -> 节点，配合单向链表维护访问顺序',
          feedback:
            '快接近了，但有个死穴：当你 O(1) 找到链表中间那个节点准备把它摘出来挪到队头时，单向链表找不到它的前驱 prev，除非从头走一遍 O(n)！',
        },
        {
          id: 'opt-hash-doubly',
          label: '哈希表存 key -> 节点指针，配合带头尾哨兵的双向链表维护先后顺序',
          feedback:
            '完全正确！哈希表给你 O(1) 的“点名定位能力”，双向链表的 prev/next 双指针让你无需遍历就能 O(1) 把任意节点原地摘下再插回队头。',
        },
      ],
      answer: 'opt-hash-doubly',
    },
    {
      id: 'explain-lru',
      kind: 'explain',
      title: '机制拆解：点名表 + 手牵手队列的 O(1) 协同',
      blocks: [
        {
          type: 'text',
          text: '把 LRU 缓存想象成一场容量只有 N 张椅子的VIP见面会：门口有一份花名册（哈希表 `key -> Node`），无论场内第几号，一查花名册就能瞬间叫出那位客人；而场内的客人们前后互相拉着手排成一列（双向链表）：左手拉着前一个人 `prev`，右手拉着后一个人 `next`。最左端头节点站着“刚点过名的最新鲜热客”，最右端尾节点站着“最久没人理的冷客”。',
        },
        {
          type: 'flow',
          caption: 'get(key) 与 put(key, val) 的 O(1) 指针流转',
          nodes: [
            '查 HashMap[key]',
            '命中 -> node.prev/next 直接拆手脱离原位',
            '把 node 牵到 Dummy Head 后面（成为最新 MRU）',
            '新增满容 -> 直接踢掉 Dummy Tail 前面的最老节点并从 HashMap 删名',
          ],
        },
        {
          type: 'text',
          text: '真正写代码时新手最容易踩坑的地方是**头尾为空时的 `if (!head)` 判空地狱**。工程上的优雅技巧是加两个永远不存真实数据的“哑巴哨兵节点”：`head` 和 `tail` 初始化时互相牵手（`head.next = tail`, `tail.prev = head`）。从此插入头部和摘除任意真实节点，永远满足 `node.prev` 与 `node.next` 非空，代码瞬间减少一半分支 Bug！',
        },
        {
          type: 'compare',
          left: {
            title: 'HashMap + 双向链表 LRU',
            items: [
              'get / put 时间复杂度严格均摊 O(1)',
              '严格封顶内存用量，热点长期留在内存',
              '适合单机热点读加速、浏览器/编辑器状态缓存',
            ],
          },
          right: {
            title: '常见替代与误用',
            items: [
              '无界 dict/Map：早晚 OOM 炸进程',
              '数组维护顺序：插入/提升变 O(n)',
              '直接拿它当多机分布式唯一事实源：节点之间缓存撕裂',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：1）缓存容量绝不能硬编码为无限，且多机部署下进程内 LRU 只能放允许短暂脏读或配短 TTL 的加速副本，**绝不要把强一致库存余额或实时封禁权限只存在本地进程 LRU 里**；2）如果并发访问量极大，双向链表每次 get 都需要改指针加锁，高频读场景有时会用采样 LRU / LFU 或分片锁替代。',
        },
      ],
    },
    {
      id: 'sim-dsa',
      kind: 'simulator',
      title: '动手推演：对比有界 LRU 淘汰与无界缓存膨胀',
      simulator: 'dsa-visualizer',
      presetId: 'dsa-lru-normal',
      failureMode: 'dsa-unbounded-oom',
      prompt:
        '在推演器中先用常态模式（cap=3）连续调用 get("post:1") 和 put("post:4")，观察队尾冷节点如何被踢出；再切到故障注入模式连点「突发写入 5 个键」，体会无界字典为何引发内存失控。',
      explorationGoal:
        '对比 get 命中使节点跳到 MRU 头部、满容淘汰 TAIL 节点的过程，并将关键链路顺序记入随堂笔记。',
    },
    {
      id: 'diff-lru-bug',
      kind: 'diff',
      title: '30 秒 PR Diff 排雷：找出 AI 漏写的那一行',
      prompt:
        'AI 帮你起草了一份 Python 版 LRU 缓存 `put` 方法，但在压测时发现“经常更新的热门配置键竟然总是被当成最冷键淘汰掉了”。找出存在逻辑缺陷的 Diff 片段：',
      prTitle: 'feat(cache): implement LRUCache put and eviction',
      hunks: [
        {
          id: 'hunk-unlink',
          file: 'cache/lru.py',
          header: '@@ -22,6 +22,9 @@ class LRUCache:',
          lines: [
            { op: 'ctx', text: '    def _remove(self, node: _Node) -> None:' },
            { op: 'add', text: '        node.prev.next = node.next' },
            { op: 'add', text: '        node.next.prev = node.prev' },
          ],
          feedback: '这组双向链表断链代码没有问题，哨兵节点保证 prev 和 next 都存在。',
        },
        {
          id: 'hunk-update-missing-move',
          file: 'cache/lru.py',
          header: '@@ -38,9 +38,11 @@ class LRUCache:',
          lines: [
            { op: 'ctx', text: '    def put(self, key: int, value: int) -> None:' },
            { op: 'add', text: '        if key in self.map:' },
            { op: 'add', text: '            self.map[key].val = value' },
            { op: 'add', text: '            return' },
          ],
          feedback:
            '抓到真凶了！对已存在的 key 执行 put 更新值时，必须调用 `_remove(node)` + `_add_to_head(node)` 把它重新提回最热端（MRU），直接 return 会让热键留在冷端被错误淘汰。',
        },
        {
          id: 'hunk-evict',
          file: 'cache/lru.py',
          header: '@@ -50,7 +50,9 @@ class LRUCache:',
          lines: [
            { op: 'ctx', text: '        if len(self.map) > self.capacity:' },
            { op: 'add', text: '            victim = self.tail.prev' },
            { op: 'add', text: '            self._remove(victim)' },
            { op: 'add', text: '            del self.map[victim.key]' },
          ],
          feedback: '满容淘汰处逻辑正确：先摘除链表最尾端节点，同时同步清理 map 防止内存泄漏。',
        },
      ],
      buggyHunk: 'hunk-update-missing-move',
    },
    {
      id: 'code-lru',
      kind: 'code',
      title: '动手编写：O(1) 双向链表 LRU 缓存引擎（Python / JS 双轨）',
      prompt:
        '请补全 `LRUCache(capacity)` 类的 `get(key)` 与 `put(key, value)` 方法。要求：容量 `<= 0` 时不缓存任何条目（`put` 无效、`get` 始终返回 `-1`）；命中更新或插入时都必须将该条目置于最热端；满容插入新键时淘汰最久未使用条目。',
      hints: [
        '在构造函数里建立哑巴哨兵 head 与 tail，并让 head.next = tail、tail.prev = head。',
        '写两个内部私有辅助方法：_remove(node) 负责左右重连；_insert_front(node) 负责把节点插到 head 之后。',
        '千万别忘了：put 命中已有 key 更新 value 后，同样要触发 _remove + _insert_front！且淘汰节点时既要 _remove(victim)，又要从哈希表里删除 victim.key。',
      ],
      python: {
        starter: `class _Node:
    def __init__(self, key: int = 0, val: int = 0) -> None:
        self.key = key
        self.val = val
        self.prev: _Node | None = None
        self.next: _Node | None = None


class LRUCache:
    def __init__(self, capacity: int) -> None:
        self.capacity = capacity
        self.cache: dict[int, _Node] = {}
        self.head = _Node()
        self.tail = _Node()
        self.head.next = self.tail
        self.tail.prev = self.head

    def get(self, key: int) -> int:
        # TODO: 实现 O(1) 查询与热端提升
        return -1

    def put(self, key: int, value: int) -> None:
        # TODO: 实现 O(1) 插入/覆盖与满容队尾淘汰
        pass
`,
        tests: `lru = LRUCache(2)
lru.put(1, 10)
lru.put(2, 20)
assert lru.get(1) == 10, "key 1 should return 10 and become MRU"
lru.put(3, 30)
assert lru.get(2) == -1, "key 2 should have been evicted"
assert lru.get(3) == 30

# update existing key should also refresh recency
lru.put(1, 100)
lru.put(4, 40)
assert lru.get(3) == -1, "key 3 should be evicted because key 1 was refreshed by put"
assert lru.get(1) == 100
assert lru.get(4) == 40

# capacity edge case: 0
zero_lru = LRUCache(0)
zero_lru.put(1, 1)
assert zero_lru.get(1) == -1
`,
        solution: `class _Node:
    def __init__(self, key: int = 0, val: int = 0) -> None:
        self.key = key
        self.val = val
        self.prev: _Node | None = None
        self.next: _Node | None = None


class LRUCache:
    def __init__(self, capacity: int) -> None:
        self.capacity = capacity
        self.cache: dict[int, _Node] = {}
        self.head = _Node()
        self.tail = _Node()
        self.head.next = self.tail
        self.tail.prev = self.head

    def _remove(self, node: _Node) -> None:
        assert node.prev is not None and node.next is not None
        node.prev.next = node.next
        node.next.prev = node.prev

    def _insert_front(self, node: _Node) -> None:
        first = self.head.next
        assert first is not None
        node.prev = self.head
        node.next = first
        self.head.next = node
        first.prev = node

    def get(self, key: int) -> int:
        node = self.cache.get(key)
        if node is None:
            return -1
        self._remove(node)
        self._insert_front(node)
        return node.val

    def put(self, key: int, value: int) -> None:
        if self.capacity <= 0:
            return
        if key in self.cache:
            node = self.cache[key]
            node.val = value
            self._remove(node)
            self._insert_front(node)
            return
        node = _Node(key, value)
        self.cache[key] = node
        self._insert_front(node)
        if len(self.cache) > self.capacity:
            victim = self.tail.prev
            assert victim is not None and victim is not self.head
            self._remove(victim)
            del self.cache[victim.key]
`,
      },
      js: {
        starter: `class LRUCache {
  constructor(capacity) {
    this.capacity = capacity;
    this.map = new Map();
    this.head = { key: null, val: 0, prev: null, next: null };
    this.tail = { key: null, val: 0, prev: null, next: null };
    this.head.next = this.tail;
    this.tail.prev = this.head;
  }

  get(key) {
    // TODO: 实现 O(1) 查询与热端提升
    return -1;
  }

  put(key, value) {
    // TODO: 实现 O(1) 插入/覆盖与满容队尾淘汰
  }
}
`,
        tests: `const lru = new LRUCache(2);
lru.put(1, 10);
lru.put(2, 20);
if (lru.get(1) !== 10) throw new Error('expected 10');
lru.put(3, 30);
if (lru.get(2) !== -1) throw new Error('expected key 2 evicted');
lru.put(1, 100);
lru.put(4, 40);
if (lru.get(3) !== -1) throw new Error('expected key 3 evicted after put(1)');
if (lru.get(1) !== 100 || lru.get(4) !== 40) throw new Error('expected refreshed values');

const zero = new LRUCache(0);
zero.put(1, 1);
if (zero.get(1) !== -1) throw new Error('capacity 0 must not retain');
`,
        solution: `class LRUCache {
  constructor(capacity) {
    this.capacity = capacity;
    this.map = new Map();
    this.head = { key: null, val: 0, prev: null, next: null };
    this.tail = { key: null, val: 0, prev: null, next: null };
    this.head.next = this.tail;
    this.tail.prev = this.head;
  }

  _remove(node) {
    node.prev.next = node.next;
    node.next.prev = node.prev;
  }

  _insertFront(node) {
    const first = this.head.next;
    node.prev = this.head;
    node.next = first;
    this.head.next = node;
    first.prev = node;
  }

  get(key) {
    const node = this.map.get(key);
    if (!node) return -1;
    this._remove(node);
    this._insertFront(node);
    return node.val;
  }

  put(key, value) {
    if (this.capacity <= 0) return;
    const existing = this.map.get(key);
    if (existing) {
      existing.val = value;
      this._remove(existing);
      this._insertFront(existing);
      return;
    }
    const node = { key, val: value, prev: null, next: null };
    this.map.set(key, node);
    this._insertFront(node);
    if (this.map.size > this.capacity) {
      const victim = this.tail.prev;
      this._remove(victim);
      this.map.delete(victim.key);
    }
  }
}
`,
      },
    },
    {
      id: 'recall-lru',
      kind: 'recall',
      title: '遮蔽回忆：不用参考代码讲明白两层配合',
      prompt: '合上上方讲解，口头答出以下三个关键设计原因：',
      checklist: [
        '为什么不能只用哈希表，也不能只用单向链表实现 O(1) LRU？',
        '头尾两个哑巴哨兵节点省掉了哪些危险的边界判断？',
        '淘汰最冷数据时除了断开链表，为什么还要立即删除哈希表里对应的 key？',
      ],
    },
    {
      id: 'transfer-cache-boundary',
      kind: 'transfer',
      title: '跨情境迁移：分布式微服务的本地 LRU 缓存边界',
      scenario:
        '你的后端服务用 Docker 启动了 3 个副本容器。工程师在每个 Node/Python 进程内挂了一套刚学完的 `LRUCache` 用来存放用户的「角色封禁状态」，并且没有设失效时间。',
      prompt: '管理员在后台封禁某恶意账号并写库成功，此时最严重的问题是什么？',
      options: [
        {
          id: 'opt-stale-replica',
          label: '请求若命中了另外两台没收到失效通知的容器，其本地 LRU 仍会放行已被封禁的账号',
          feedback:
            '完全正确！单机内存 LRU 只属于当前单个进程，多实例场景必须改用集中式 Redis + TTL，或者接受极短时间窗口的最终一致。',
        },
        {
          id: 'opt-dll-broken',
          label: '双向链表指针在多容器下会自动互连导致段错误',
          feedback: '进程间内存互相隔离，真正的问题是各副本之间的本地缓存状态不一致。',
        },
      ],
      answer: 'opt-stale-replica',
    },
  ],
  review: {
    prompt: '总结 LRU 内存缓存的复杂度与指针边界：',
    checklist: [
      '哈希表提供 O(1) 节点定位，双向链表提供 O(1) 任意节点摘除与头插',
      'capacity <= 0、put 命中已有键刷新顺序、淘汰同步 delete map 是高频雷区',
    ],
    questions: [
      {
        id: 'q-why-doubly',
        prompt: '在 LRU 中“将命中节点移至头部”操作时，若改为单向链表会卡在哪一步？',
        options: [
          {
            id: 'a-prev',
            label: '无法 O(1) 获取当前节点的前驱节点 prev 来重连前后指针',
            feedback:
              '精准！单链表只知道 next 不知道 prev，想摘掉中间节点必须从头遍历，立刻退化成 O(n)。',
          },
          {
            id: 'a-head',
            label: '无法在链表头部插入新节点',
            feedback: '头部插入在单链表也是 O(1)，卡住的是摘除中间节点或尾部节点那一步。',
          },
        ],
        answer: 'a-prev',
      },
      {
        id: 'q-js-map-order',
        prompt:
          '补充思考：JavaScript 内置 Map 本身维护插入顺序，Python 的 dict 也保持插入顺序，为何依然要自己搞懂双向链表结构？',
        options: [
          {
            id: 'a-invariant',
            label:
              '许多语言（如 Go/Java HashMap、C++ unordered_map）不保证有序，且工程中扩展 LFU/权重淘汰都需要显式双向链表机制',
            feedback: '理解到位！把握“索引结构 + 顺序链表”组合思想才能跨语言与向分布式存储迁移。',
          },
          {
            id: 'a-js-slow',
            label: 'JavaScript 的 Map 查找是 O(n)',
            feedback:
              'JS Map 查找本身也是接近 O(1) 的，手写双向链表是为了掌握跨语言和复杂淘汰策略底层基石。',
          },
        ],
        answer: 'a-invariant',
      },
    ],
  },
  evidence: {
    task: '跑通 Python 3 与 JavaScript 双轨 LRU 单测，并在 `dsa-visualizer` 观察至少一次有界淘汰与无界膨胀对比。',
    checklist: [
      'LRUCache get / put 与 capacity 0 边界双语测试通过',
      '能独立识别 put 更新已有键忘记刷新顺位的 Diff 缺陷',
    ],
  },
  sources: ['python-docs', 'system-design-primer'],
  updatedAt: '2026-12-17',
};

export default lesson;
