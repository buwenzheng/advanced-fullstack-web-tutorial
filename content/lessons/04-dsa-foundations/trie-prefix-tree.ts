import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'trie-prefix-tree',
  scenario:
    '知识库有 20 万篇文档标题，产品要求搜索框“边打字边出建议”。第一版后端每次按键都执行 `titles.filter(t => t.startsWith(q))`，再排序截前 10 条；同时评论区的敏感词过滤是 `for word in 5000个敏感词: if word in comment`。上线后输入框每敲一个字母都要扫 20 万条标题，P99 飙到 900ms；有人发现输入单个字母 `a` 会让接口一次返回 4 万条建议、响应体 3 MB。更糟的是，有人把敏感词写成全角字母或夹零宽字符，过滤器直接放行。',
  objectives: [
    {
      text: '理解前缀树按字符逐层分叉的结构：查找一个前缀只和前缀长度 L 有关（O(L)），与词库总量 N 无关',
      evidence:
        '独立用 Python 3 / JS 实现 insert / search / starts_with，并通过“前缀 ≠ 完整词”的 is_end 边界断言',
    },
    {
      text: '为自动补全加上结果数量上限、统一大小写等工程护栏，并判断 Trie 的内存代价与适用边界',
      evidence: '实现带 limit 的字典序 suggest，并在方案审校中驳回过度设计、保留限流与归一化',
    },
  ],
  activities: [
    {
      id: 'predict-trie-cost',
      kind: 'predict',
      title: '先猜一猜：词库从 1 万涨到 100 万，前缀查找会慢多少？',
      prompt:
        '用前缀树存了 1 万个标题，判断“是否存在以 `deplo` 开头的标题”很快。现在标题涨到 100 万个（其他条件不变），同样查 `deplo`，查找步数大约变成多少？',
      options: [
        {
          id: 'opt-100x',
          label: '慢 100 倍，因为数据多了 100 倍',
          feedback:
            '这是逐条 `startsWith` 扫描的表现（O(N)）。前缀树根本不看其他标题，只沿着 d → e → p → l → o 这条路走。',
        },
        {
          id: 'opt-log',
          label: '慢一点点，大约是 log(100 万) / log(1 万) 倍',
          feedback: '这是有序数组二分查找的特点（O(log N)）。前缀树连 log N 都不需要。',
        },
        {
          id: 'opt-same',
          label: '基本不变：只走 5 步（前缀有几个字符就走几层），和词库大小无关',
          feedback:
            '完全正确！前缀树的查找代价是 O(L)，L 是前缀长度。词库再大，`deplo` 也只走 5 层。代价被转移到了内存上：节点数会随词库增长。',
        },
      ],
      answer: 'opt-same',
    },
    {
      id: 'explain-trie',
      kind: 'explain',
      title: '机制拆解：一本按字母逐层分岔的“路口地图”',
      blocks: [
        {
          type: 'text',
          text: '把前缀树想成一张路口地图：从起点（根节点）出发，每个路口按“下一个字母”分岔。`app`、`apple`、`apply` 共享 a → p → p 这段路，到了第三个路口才分开。查“有没有以 `app` 开头的词”，只要沿路走 3 个路口，走得通就说明有。',
        },
        {
          type: 'text',
          text: '关键细节是 **`is_end` 标记**：路能走通只说明“这是某个词的前缀”，不代表它本身是一个完整的词。只插入过 `apple` 时，`appl` 这条路是通的，但 `appl` 不是注册词。忘了检查 `is_end`，用户名查重、路由匹配、敏感词判断就会出错。',
        },
        {
          type: 'code',
          lang: 'py',
          caption: '一个节点就是“子节点字典 + 是否为词尾”',
          code: 'class TrieNode:\n    def __init__(self) -> None:\n        self.children: dict[str, "TrieNode"] = {}  # 下一个字符 -> 子节点\n        self.is_end = False                          # 走到这里是否构成完整词',
        },
        {
          type: 'flow',
          caption: '带上限的自动补全 suggest(prefix, limit)',
          nodes: [
            '前缀统一小写，沿 children 逐字符下钻',
            '中途断路 → 直接返回 []',
            '到达前缀节点后按字符顺序深度优先遍历',
            '遇到 is_end 就收集一个词，凑满 limit 立刻停止',
          ],
        },
        {
          type: 'compare',
          left: {
            title: '前缀树适合',
            items: [
              '搜索框前缀补全：O(L) 定位 + 只遍历需要的分支',
              'Web 框架路由匹配（多数用压缩前缀树 Radix Tree）',
              '敏感词多模式匹配（AC 自动机就是前缀树加失败指针）',
            ],
          },
          right: {
            title: '前缀树不适合 / 有代价',
            items: [
              '“包含”查询（`%关键词%`）：前缀树只认开头，全文搜索要用倒排索引（阶段 6）',
              '内存开销大：每个节点一个字典，Python 里 20 万词可能占数百 MB',
              '只做精确存在性判断时，一个 set 就够了，不需要前缀树',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：1）**自动补全必须限制返回条数和前缀长度**，否则单字母前缀就能让接口一次吐出几万条结果，成了现成的放大攻击入口；2）敏感词过滤前必须先做 Unicode 归一化（NFKC 把全角转半角）、统一大小写、去掉零宽字符，否则一个全角字母就能绕过；3）词库只有几百个、请求量也不高时，有序数组 + 二分查找（`bisect`）往往更省内存也更简单，别为了“用上数据结构”而引入前缀树。',
        },
      ],
    },
    {
      id: 'sim-trie-prefix',
      kind: 'simulator',
      title: '推演：Trie 前缀下钻 vs 全表 startsWith 扫描',
      simulator: 'dsa-visualizer',
      presetId: 'dsa-trie',
      failureMode: 'dsa-trie-scan',
      prompt:
        '用前缀 app 查找补全结果，记下 Trie 只走的层数；再切到故障注入，看全量扫描要检查多少个标题。把两种代价写进笔记。',
      explorationGoal: '确认前缀查找代价跟前缀长度走，而全表扫描跟词库大小走。',
    },
    {
      id: 'diff-trie-is-end',
      kind: 'diff',
      title: '30 秒 PR Diff 排雷：用户名明明没人注册，却提示“已被占用”',
      prompt:
        '注册页用前缀树检查用户名是否已存在。用户反馈：已经有人注册了 `alexander`，结果 `alex` 也提示“用户名已被占用”。找出有缺陷的片段：',
      prTitle: 'feat(auth): trie-based username existence check',
      hunks: [
        {
          id: 'hunk-insert',
          file: 'auth/username_trie.py',
          header: '@@ -10,6 +10,9 @@ class UsernameTrie:',
          lines: [
            { op: 'ctx', text: '    def insert(self, word: str) -> None:' },
            { op: 'add', text: '        node = self.root' },
            { op: 'add', text: '        for ch in word.lower():' },
            { op: 'add', text: '            node = node.children.setdefault(ch, TrieNode())' },
            { op: 'add', text: '        node.is_end = True' },
          ],
          feedback: '插入逻辑正确：逐字符下钻、缺失就创建，最后在词尾节点打上 is_end 标记。',
        },
        {
          id: 'hunk-search',
          file: 'auth/username_trie.py',
          header: '@@ -20,6 +20,9 @@ class UsernameTrie:',
          lines: [
            { op: 'ctx', text: '    def exists(self, word: str) -> bool:' },
            { op: 'add', text: '        node = self._walk(word.lower())' },
            { op: 'add', text: '        return node is not None' },
          ],
          feedback:
            '抓到了！`_walk` 走得通只说明 `alex` 是某个已注册名字的前缀，必须再检查 `node.is_end`。应改为 `return node is not None and node.is_end`。',
        },
        {
          id: 'hunk-prefix',
          file: 'auth/username_trie.py',
          header: '@@ -30,5 +30,7 @@ class UsernameTrie:',
          lines: [
            { op: 'ctx', text: '    def has_prefix(self, prefix: str) -> bool:' },
            { op: 'add', text: '        return self._walk(prefix.lower()) is not None' },
          ],
          feedback: '前缀判断本来就只关心“路能不能走通”，不需要检查 is_end，这里是对的。',
        },
      ],
      buggyHunk: 'hunk-search',
    },
    {
      id: 'audit-autocomplete-proposal',
      kind: 'audit',
      title: 'AI 方案审校：搜索框自动补全怎么做才不过度',
      prompt: 'AI 给出了下面的自动补全方案。结合约束，逐项判断保留、精简还是驳回：',
      proposalTitle: '知识库标题自动补全 v1 技术方案（AI 生成）',
      constraints: [
        '标题约 20 万条，每天新增几百条',
        '单台 2 GB 内存的后端实例，团队 2 名开发',
        '补全接口 P99 需低于 50ms',
        '评论区敏感词需防全角 / 零宽字符绕过',
      ],
      items: [
        {
          id: 'item-es-cluster',
          title: '搭建 3 节点 Elasticsearch 集群专门做前缀补全',
          proposal:
            '引入 Elasticsearch 集群 + completion suggester，独立运维，数据通过 CDC 实时同步。',
          verdict: 'reject',
          feedback:
            '20 万条标题、两人团队，单机内存里的前缀树或有序数组 + 二分就能做到毫秒级。为此维护一个 3 节点集群和同步链路，运维成本远超收益。',
          recommendedFix:
            '先用进程内前缀树（或 sorted 列表 + bisect）实现，标题量到百万级或需要模糊 / 拼音匹配时再评估搜索引擎。',
        },
        {
          id: 'item-every-key',
          title: '每次按键都立即请求后端',
          proposal: '前端 onInput 每触发一次就发一个补全请求，保证最快响应。',
          verdict: 'simplify',
          feedback:
            '思路没错但太激进：快速打字会产生大量无效请求，旧响应还可能覆盖新结果（阶段 3 的竞态问题）。',
          recommendedFix: '加 150ms 防抖 + AbortController 取消旧请求，前缀至少 1 个字符才请求。',
        },
        {
          id: 'item-limit',
          title: '补全接口限制前缀长度与返回条数',
          proposal: '前缀最长 64 个字符，每次最多返回 10 条建议，并对接口做按 IP 限流。',
          verdict: 'keep',
          feedback:
            '这是必须保留的护栏：限制返回条数避免单字母前缀吐出几万条结果，限制前缀长度和限流防止被当作放大攻击入口。',
        },
        {
          id: 'item-normalize',
          title: '敏感词匹配前做 Unicode 归一化',
          proposal: '评论先 NFKC 归一化、转小写、去除零宽字符，再用前缀树 / AC 自动机匹配敏感词。',
          verdict: 'keep',
          feedback: '不归一化，全角字母或零宽字符就能绕过过滤器。这一步成本很低但必不可少。',
        },
        {
          id: 'item-ship-to-frontend',
          title: '把整棵前缀树序列化后打进前端包',
          proposal:
            '构建时把 20 万标题的前缀树导出成 JSON，随前端 JS 一起下发，补全完全在浏览器完成。',
          verdict: 'reject',
          feedback:
            '前端包会膨胀十几 MB，严重拖慢首屏；而且所有标题（可能包含未公开文档）都会暴露给任何访问者。',
          recommendedFix:
            '补全保留在服务端，只返回 limit 条结果；对权限敏感的标题在服务端先按用户权限过滤。',
        },
      ],
    },
    {
      id: 'code-trie',
      kind: 'code',
      title: '动手编写：带上限的前缀树自动补全（Python / JS）',
      prompt:
        '实现 `Trie`：`insert(word)` 插入单词；`search(word)` 只有完整插入过的词才返回 True；`starts_with(prefix)` / `startsWith(prefix)` 判断是否有词以该前缀开头；`suggest(prefix, limit)` 按字典序返回最多 limit 个以 prefix 开头的词（`limit <= 0` 或前缀不存在时返回空列表）。所有输入和查询都先统一转成小写，返回结果也是小写。测试包含 2 万个词的词库。',
      hints: [
        '写一个内部辅助方法 `_walk(s)`：从根节点逐字符下钻，任何一步缺失就返回 None，否则返回最后到达的节点。',
        'search = 能走通且末节点 is_end 为真；starts_with = 能走通即可。',
        'suggest：先走到前缀节点，再深度优先遍历；先判断当前节点 is_end 再按排序后的字符访问孩子，这样得到的就是字典序。每次收集后检查是否已满 limit，满了立刻停止。',
      ],
      python: {
        starter: `class TrieNode:
    def __init__(self) -> None:
        self.children: dict[str, "TrieNode"] = {}
        self.is_end = False


class Trie:
    def __init__(self) -> None:
        self.root = TrieNode()

    def insert(self, word: str) -> None:
        # TODO: 统一小写后逐字符下钻，缺失节点就创建，最后标记 is_end
        pass

    def search(self, word: str) -> bool:
        # TODO: 走通整条路径且末节点 is_end 为真才算命中
        return False

    def starts_with(self, prefix: str) -> bool:
        # TODO: 只要路径能走通即返回 True
        return False

    def suggest(self, prefix: str, limit: int) -> list[str]:
        # TODO: 到达前缀节点后按字典序 DFS，最多收集 limit 个词
        return []
`,
        tests: `t = Trie()
for w in ["apple", "app", "apply", "apt", "banana", "Band", "bandwidth", "ban"]:
    t.insert(w)
assert t.search("app") is True
assert t.search("appl") is False, "appl 只是前缀，不是完整插入过的词"
assert t.search("APPLE") is True, "查询前需统一转小写"
assert t.search("") is False, "空字符串没有被插入过"
assert t.starts_with("appl") is True
assert t.starts_with("bat") is False
assert t.suggest("ap", 10) == ["app", "apple", "apply", "apt"]
assert t.suggest("ap", 2) == ["app", "apple"], "必须遵守 limit 上限"
assert t.suggest("BAN", 10) == ["ban", "banana", "band", "bandwidth"]
assert t.suggest("zzz", 5) == []
assert t.suggest("a", 0) == []

big = Trie()
for i in range(20000):
    big.insert(f"user{i:05d}")
assert big.search("user12345") is True
assert big.search("user2") is False
assert big.suggest("user0001", 3) == ["user00010", "user00011", "user00012"]
assert len(big.suggest("user", 5)) == 5, "2 万个候选也只能返回 limit 条"
`,
        solution: `class TrieNode:
    def __init__(self) -> None:
        self.children: dict[str, "TrieNode"] = {}
        self.is_end = False


class Trie:
    def __init__(self) -> None:
        self.root = TrieNode()

    def _walk(self, s: str) -> TrieNode | None:
        node = self.root
        for ch in s.lower():
            nxt = node.children.get(ch)
            if nxt is None:
                return None
            node = nxt
        return node

    def insert(self, word: str) -> None:
        node = self.root
        for ch in word.lower():
            node = node.children.setdefault(ch, TrieNode())
        node.is_end = True

    def search(self, word: str) -> bool:
        node = self._walk(word)
        return node is not None and node.is_end

    def starts_with(self, prefix: str) -> bool:
        return self._walk(prefix) is not None

    def suggest(self, prefix: str, limit: int) -> list[str]:
        if limit <= 0:
            return []
        start = self._walk(prefix)
        if start is None:
            return []
        base = prefix.lower()
        out: list[str] = []

        def dfs(node: TrieNode, path: list[str]) -> None:
            if len(out) >= limit:
                return
            if node.is_end:
                out.append(base + "".join(path))
            for ch in sorted(node.children):
                if len(out) >= limit:
                    return
                path.append(ch)
                dfs(node.children[ch], path)
                path.pop()

        dfs(start, [])
        return out
`,
      },
      js: {
        starter: `class Trie {
  constructor() {
    this.root = { children: new Map(), isEnd: false };
  }

  insert(word) {
    // TODO: 统一小写后逐字符下钻，缺失节点就创建，最后标记 isEnd
  }

  search(word) {
    // TODO: 走通整条路径且末节点 isEnd 为真才算命中
    return false;
  }

  startsWith(prefix) {
    // TODO: 只要路径能走通即返回 true
    return false;
  }

  suggest(prefix, limit) {
    // TODO: 到达前缀节点后按字典序 DFS，最多收集 limit 个词
    return [];
  }
}
`,
        tests: `function assertEq(actual, expected, msg) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(msg + ' | expected ' + JSON.stringify(expected) + ' got ' + JSON.stringify(actual));
  }
}

const t = new Trie();
for (const w of ['apple', 'app', 'apply', 'apt', 'banana', 'Band', 'bandwidth', 'ban']) t.insert(w);
assertEq(t.search('app'), true, 'app 是完整词');
assertEq(t.search('appl'), false, 'appl 只是前缀，不是完整插入过的词');
assertEq(t.search('APPLE'), true, '查询前需统一转小写');
assertEq(t.search(''), false, '空字符串没有被插入过');
assertEq(t.startsWith('appl'), true, 'appl 是前缀');
assertEq(t.startsWith('bat'), false, 'bat 不是任何词的前缀');
assertEq(t.suggest('ap', 10), ['app', 'apple', 'apply', 'apt'], '字典序补全');
assertEq(t.suggest('ap', 2), ['app', 'apple'], '必须遵守 limit 上限');
assertEq(t.suggest('BAN', 10), ['ban', 'banana', 'band', 'bandwidth'], '大小写归一化');
assertEq(t.suggest('zzz', 5), [], '不存在的前缀');
assertEq(t.suggest('a', 0), [], 'limit 为 0');

const big = new Trie();
for (let i = 0; i < 20000; i += 1) big.insert('user' + String(i).padStart(5, '0'));
assertEq(big.search('user12345'), true, '大词库精确查找');
assertEq(big.search('user2'), false, '大词库前缀不是完整词');
assertEq(big.suggest('user0001', 3), ['user00010', 'user00011', 'user00012'], '大词库补全');
assertEq(big.suggest('user', 5).length, 5, '2 万个候选也只能返回 limit 条');
`,
        solution: `class Trie {
  constructor() {
    this.root = { children: new Map(), isEnd: false };
  }

  _walk(s) {
    let node = this.root;
    for (const ch of s.toLowerCase()) {
      const next = node.children.get(ch);
      if (!next) return null;
      node = next;
    }
    return node;
  }

  insert(word) {
    let node = this.root;
    for (const ch of word.toLowerCase()) {
      let next = node.children.get(ch);
      if (!next) {
        next = { children: new Map(), isEnd: false };
        node.children.set(ch, next);
      }
      node = next;
    }
    node.isEnd = true;
  }

  search(word) {
    const node = this._walk(word);
    return node !== null && node.isEnd;
  }

  startsWith(prefix) {
    return this._walk(prefix) !== null;
  }

  suggest(prefix, limit) {
    if (limit <= 0) return [];
    const start = this._walk(prefix);
    if (!start) return [];
    const base = prefix.toLowerCase();
    const out = [];
    const dfs = (node, path) => {
      if (out.length >= limit) return;
      if (node.isEnd) out.push(base + path.join(''));
      for (const ch of [...node.children.keys()].sort()) {
        if (out.length >= limit) return;
        path.push(ch);
        dfs(node.children.get(ch), path);
        path.pop();
      }
    };
    dfs(start, []);
    return out;
  }
}
`,
      },
    },
    {
      id: 'recall-trie',
      kind: 'recall',
      title: '遮蔽回忆：不看讲解说清前缀树',
      prompt: '合上讲解，用自己的话回答：',
      checklist: [
        '为什么前缀树查前缀的代价只和前缀长度有关，而和词库大小无关？',
        '`is_end` 标记解决了什么问题？漏掉它会造成什么线上 Bug？',
        '自动补全接口必须加哪两个上限？为什么？',
        '什么场景下前缀树不合适，应该换成 set、有序数组或倒排索引？',
      ],
    },
    {
      id: 'transfer-router',
      kind: 'transfer',
      title: '跨情境迁移：Web 框架的路由匹配',
      scenario:
        '你们的 API 网关有 3000 条路由规则（如 `/api/users/:id/orders`）。当前实现是按顺序遍历所有规则逐个正则匹配，平均每个请求要试 1500 次正则，网关 CPU 居高不下。',
      prompt: '主流 Web 框架（如 Go 的 httprouter、Node 的 find-my-way）是怎么解决这个问题的？',
      options: [
        {
          id: 'opt-radix-tree',
          label:
            '把路由按路径分段组织成压缩前缀树（Radix Tree），匹配时沿 `/api` → `/users` → `:id` 逐段下钻，代价只和路径段数有关',
          feedback:
            '完全正确！和自动补全同一个思路：共享前缀只存一次，匹配一个请求只走几层，与路由总数基本无关。`:id` 这类参数段作为特殊子节点处理。',
        },
        {
          id: 'opt-cache-regex',
          label: '把 3000 个正则预编译缓存起来，每次仍然顺序匹配',
          feedback: '预编译能省掉编译时间，但每个请求仍要试上千次匹配，复杂度还是 O(路由数)。',
        },
        {
          id: 'opt-hash-full-path',
          label: '用哈希表按完整路径精确查找',
          feedback:
            '静态路由可以这样做，但 `/api/users/123/orders` 里的 `123` 每次都不同，带参数的路由无法直接用完整路径做哈希键。',
        },
      ],
      answer: 'opt-radix-tree',
    },
  ],
  review: {
    prompt: '总结前缀树的要点与边界：',
    checklist: [
      '前缀查找 O(L)，与词库大小 N 无关；代价是节点多、内存大',
      '“路能走通”只代表前缀存在，完整词必须检查 is_end',
      '补全接口限制返回条数和前缀长度；敏感词先归一化再匹配',
    ],
    questions: [
      {
        id: 'q-trie-contains',
        prompt:
          '产品又想支持“标题中任意位置包含关键词”的搜索（如输入 `部署` 找到《生产环境部署指南》）。前缀树能直接支持吗？',
        options: [
          {
            id: 'a-inverted',
            label:
              '不能。前缀树只能匹配开头，“包含”查询应该用分词 + 倒排索引（如 SQLite FTS5，阶段 6）',
            feedback:
              '正确！把每个后缀都插进前缀树（后缀树）理论上可行，但内存会爆炸，工程上用倒排索引。',
          },
          {
            id: 'a-yes',
            label: '能。从根节点开始搜索就能找到任意位置的子串',
            feedback: '前缀树的每条路径都从词的第一个字符开始，`部署` 不在开头时根本找不到这条路。',
          },
        ],
        answer: 'a-inverted',
      },
      {
        id: 'q-trie-fullwidth',
        prompt: '敏感词前缀树里有 `spam`，用户发送了全角的 `ｓｐａｍ`。为什么会漏过？怎么修？',
        options: [
          {
            id: 'a-nfkc',
            label:
              '全角字母和半角是不同字符，走不进同一条路径；匹配前先做 NFKC 归一化、转小写并去掉零宽字符',
            feedback: '正确！前缀树按字符精确分岔，所以输入一定要先归一化到同一种表示。',
          },
          {
            id: 'a-bigger',
            label: '前缀树容量不够，需要扩容',
            feedback: '前缀树没有“容量”概念，问题出在字符表示不一致。',
          },
        ],
        answer: 'a-nfkc',
      },
    ],
  },
  evidence: {
    task: '跑通 Python 3 与 JS 双轨 Trie 测试（含 2 万词库与 limit 上限），并为知识库搜索框写下补全接口的 3 条护栏。',
    checklist: [
      'search / starts_with / suggest 的 is_end、大小写、limit 边界全部通过',
      '能解释前缀树查询为什么与词库大小无关，以及它的内存代价',
      '方案审校中能说明为何驳回 Elasticsearch 集群与“整树打进前端包”',
    ],
  },
  sources: ['python-docs', 'owasp-top-10'],
  updatedAt: '2026-12-17',
};

export default lesson;
