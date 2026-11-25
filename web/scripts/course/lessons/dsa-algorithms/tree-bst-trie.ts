import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'tree-bst-trie',
  scenario:
    '前端同学天天打交道的网页 DOM 是棵树，电脑硬盘里的文件夹也是树；另外用户一在搜索框里敲入 `"py"`，怎么不扫全库几十万个词条，0.1 毫秒直接吐出 `"python"`、`"pytest"`、`"pyodide"` 提示？',
  objectives: [
    {
      text: '用文件夹/家谱直觉看懂二叉树的前中后序（DFS）与层序遍历（BFS），以及左小右大的二叉搜索树（BST）跟数据库 B+ 树索引的血缘关系',
      evidence: '分清递归 DFS 与队列 BFS 在树结构遍历上的写法差异',
    },
    {
      text: '掌握前缀树（Trie / 字典树）：按字母逐层建树枝，在 O(词长) 时间完成搜索自动补全与词前缀匹配',
      evidence: '用 Python/JS 实现支持插入和前缀匹配检索的 Trie 树并通过测试',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '在**二叉搜索树（BST：每个节点左子树都比它小，右子树都比它大）**里，如果我们想把树里的数字**从小到大升序全部打印出来**，应该按什么遍历顺序走？',
      options: [
        {
          id: 'inorder-traversal',
          label:
            '中序遍历（左子树 → 自己 → 右子树）：因为左边全比我小、右边全比我大，先收左边、再收自己、最后收右边正好天然升序！',
          feedback:
            '太聪明了！“左-根-右”中序遍历 BST 天然有序，这也是验证一棵树是不是合法 BST 的秘诀。',
        },
        {
          id: 'level-order',
          label: '层序遍历（第 1 层 → 第 2 层 → 第 3 层）出来就是从小到大',
          feedback:
            '同层右边的兄弟往往比下一层左边的孩子大很多，层序遍历不能排出从小到大；中序遍历才是 BST 排序顺序！',
        },
      ],
      answer: 'inorder-traversal',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '树枝分叉比喻：从家谱递归（DFS/BFS）到字典拼音首字母目录（Trie）',
      blocks: [
        {
          type: 'text',
          text: '线性表（数组、链表）只有“前后”一条路，**树（Tree）** 则是一棵倒着长的家谱树：从顶部根节点分叉往下找，每次选对一条分支就扔掉另一大半不用看！',
        },
        {
          type: 'compare',
          left: {
            title: '二叉树的两种大走法',
            items: [
              '深度优先（DFS 递归）：一条道走到黑（前序根左右、中序左根右、后序左右根，先算完子树才能汇报用后序）',
              '广度优先（BFS + deque 队列）：像水波一样一层一层往外扩散（计算最大/最小深度、按层渲染组织架构）',
            ],
          },
          right: {
            title: '前缀树（Trie）：搜索补全与路由匹配神器',
            items: [
              '每个节点存一个字典 `children = {}` 和标记 `is_end = False`',
              '存入 `"app"` 和 `"apple"` 会共享 `a -> p -> p` 这条主干，不浪费空间',
              '查前缀 `"ap"` 只需沿路径走 2 步就能搜集旗下所有词，时间只和词长有关，哪怕词库有 1000 万词照样快如闪电！',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'tip',
          text: '预告联动：后面阶段 4 的**数据库 B+ 树索引**，其实就是把二叉树进化成了“每个节点能挂上千个分支的胖矮平衡树”，3~4 步磁盘跳转就能在一亿行表里找到你要的一行！',
        },
      ],
    },
    {
      id: 'incident',
      kind: 'incident',
      title: '搜索框卡顿：每次敲一个字母全量正则扫 50 万词条',
      prompt:
        '全栈搜索框做“输入自动补全”时，用户每敲 1 个键后端都拿 50 万词做 `word.startsWith(prefix)` 遍历，导致 CPU 飙升输入掉帧。看定位日志：',
      service: 'suggest-service',
      metrics: [
        { label: '词表大小', value: '500,000 词条', tone: 'warn' },
        { label: '单次敲键接口延迟', value: '620 ms', tone: 'error' },
      ],
      logs: [
        {
          time: '10:00:01',
          level: 'INFO',
          message: 'GET /suggest?q=py (scanning full 500k dictionary array)',
        },
        {
          time: '10:00:02',
          level: 'WARN',
          message: 'GET /suggest?q=pyt triggered full scan again',
        },
        {
          time: '10:00:03',
          level: 'ERROR',
          message: 'CPU saturation 99% during rapid typing burst',
        },
      ],
      options: [
        {
          id: 'use-trie-prefix',
          label:
            '把 50 万词条预建为一棵前缀树（Trie），输入 `"pyt"` 只需顺着 `p -> y -> t` 走 3 步节点，只遍历该子树返回前 5 条推荐！',
          feedback:
            '完全命中！前缀树把全库 O(N) 扫描直接降成了跟输入前缀长度一致的 O(L)，再也不受总词表大不大拖累！',
        },
        {
          id: 'use-linked-list',
          label: '把词表数组换成单链表保存就能快 10 倍',
          feedback:
            '单链表遍历一遍还是 O(N) 且缓存不友好，甚至比数组还慢！必须建前缀索引结构（Trie 或有序二分前缀）。',
        },
      ],
      answer: 'use-trie-prefix',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '双语实战：实现支持关键词插入与前缀建议的 Trie 字典树',
      prompt:
        '实现 `TrieAutocomplete`：1）`insert(word)`：将字符串单词逐字符挂入前缀树，并在末尾节点标 `isEnd = true`；2）`startsWith(prefix)`：判断树中是否存在以 `prefix` 开头的单词（返回布尔值）；3）`collectByPrefix(prefix, limit = 5)`：定位到 `prefix` 对应的节点后，收集下面所有完整单词，按字典序从小到大返回最多 `limit` 个建议词（若前缀不存在返回 `[]`）。',
      starter:
        'function createTrie() {\n  const root = { children: new Map(), isEnd: false };\n  return {\n    insert(word) {},\n    startsWith(prefix) { return false; },\n    collectByPrefix(prefix, limit = 5) { return []; },\n  };\n}',
      tests:
        "__run('Trie 插入、前缀探测与按字典序收集自动补全词', () => {\n  const trie = createTrie();\n  ['python', 'pytest', 'pyodide', 'react', 'redis'].forEach((w) => trie.insert(w));\n  assert.equal(trie.startsWith('py'), true);\n  assert.equal(trie.startsWith('go'), false);\n  assert.deepEqual(trie.collectByPrefix('py', 2), ['pyodide', 'pytest']);\n  assert.deepEqual(trie.collectByPrefix('re', 5), ['react', 'redis']);\n  assert.deepEqual(trie.collectByPrefix('xyz', 5), []);\n});\n__run('单词既是完整词又是他人前缀（app 与 apple）不会漏掉 app', () => {\n  const trie = createTrie();\n  trie.insert('app');\n  trie.insert('apple');\n  assert.deepEqual(trie.collectByPrefix('app', 5), ['app', 'apple']);\n});",
      hints: [
        '准备辅助查找函数 `walk(prefix)`：从 `root` 出发逐字符找 `node.children.get(ch)`，找不到立刻返回 `null`。',
        '收集函数 `dfs(node, path, out, limit)`：进入节点先判断 `if (out.length >= limit) return; if (node.isEnd) out.push(path);`；接着对 `[...node.children.keys()].sort()` 按字母升序递归子节点！',
      ],
      solution:
        'function createTrie() {\n  const root = { children: new Map(), isEnd: false };\n  const walk = (prefix) => {\n    let node = root;\n    for (const ch of prefix) {\n      if (!node.children.has(ch)) return null;\n      node = node.children.get(ch);\n    }\n    return node;\n  };\n  const dfs = (node, path, out, limit) => {\n    if (out.length >= limit) return;\n    if (node.isEnd) out.push(path);\n    for (const ch of [...node.children.keys()].sort()) {\n      dfs(node.children.get(ch), path + ch, out, limit);\n    }\n  };\n  return {\n    insert(word) {\n      let node = root;\n      for (const ch of word) {\n        if (!node.children.has(ch)) node.children.set(ch, { children: new Map(), isEnd: false });\n        node = node.children.get(ch);\n      }\n      node.isEnd = true;\n    },\n    startsWith(prefix) {\n      return walk(prefix) !== null;\n    },\n    collectByPrefix(prefix, limit = 5) {\n      const node = walk(prefix);\n      if (!node || limit <= 0) return [];\n      const out = [];\n      dfs(node, prefix, out, limit);\n      return out;\n    },\n  };\n}',
      python: {
        starter:
          'class TrieAutocomplete:\n    def __init__(self):\n        self._root = {"children": {}, "end": False}\n\n    def insert(self, word):\n        pass\n\n    def starts_with(self, prefix):\n        return False\n\n    def collect_by_prefix(self, prefix, limit=5):\n        return []',
        tests:
          "def _t1():\n    t = TrieAutocomplete()\n    for w in ['python', 'pytest', 'pyodide', 'react', 'redis']:\n        t.insert(w)\n    assert_eq(t.starts_with('py'), True)\n    assert_eq(t.starts_with('go'), False)\n    assert_eq(t.collect_by_prefix('py', 2), ['pyodide', 'pytest'])\n    assert_eq(t.collect_by_prefix('re', 5), ['react', 'redis'])\n    assert_eq(t.collect_by_prefix('xyz', 5), [])\n\ndef _t2():\n    t = TrieAutocomplete()\n    t.insert('app')\n    t.insert('apple')\n    assert_eq(t.collect_by_prefix('app', 5), ['app', 'apple'])\n\n__run('Trie 插入、前缀匹配与字典序推荐收集', _t1)\n__run('单词既作前缀又是完整词不丢失', _t2)",
        solution:
          'class TrieAutocomplete:\n    def __init__(self):\n        self._root = {"children": {}, "end": False}\n\n    def insert(self, word):\n        node = self._root\n        for ch in word:\n            if ch not in node["children"]:\n                node["children"][ch] = {"children": {}, "end": False}\n            node = node["children"][ch]\n        node["end"] = True\n\n    def _walk(self, prefix):\n        node = self._root\n        for ch in prefix:\n            node = node["children"].get(ch)\n            if node is None:\n                return None\n        return node\n\n    def starts_with(self, prefix):\n        return self._walk(prefix) is not None\n\n    def collect_by_prefix(self, prefix, limit=5):\n        start = self._walk(prefix)\n        if start is None or limit <= 0:\n            return []\n        out = []\n        def dfs(node, path):\n            if len(out) >= limit:\n                return\n            if node["end"]:\n                out.append(path)\n            for ch in sorted(node["children"].keys()):\n                dfs(node["children"][ch], path + ch)\n        dfs(start, prefix)\n        return out',
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看前文说清楚：1）为什么中序遍历 BST 能直接得到升序结果？2）Trie 前缀树怎么保证 `"app"` 和 `"apple"` 在一起时不会丢掉较短的 `"app"`？',
      checklist: [
        'BST 保证每个节点左子树全小于它、右子树全大于它，所以“左 → 根 → 右”中序遍历必是从小到大',
        '每个节点都有独立的 isEnd / end 布尔标志位，哪怕后面还有子节点继续延伸，只要经过 `isEnd == True` 的节点就记录为一个完整单词',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '你要算出某公司组织架构树（每个主管节点下面挂若干下属节点列表 `children`）“从老板到底层一共最多隔了几层管理”。',
      prompt: '怎么写最清晰？',
      options: [
        {
          id: 'tree-bfs-or-dfs',
          label:
            '用递归后序算 `1 + max(depth(child))` 或者用队列做 BFS 层序遍历记录走了多少层，全库每个节点只访问一次 O(N)',
          feedback:
            '举一反三非常到位！树天然带有自相似递归结构，无论是求最大深度还是汇总团队总人数，DFS 递归与 BFS 队列都能轻松拿下。',
        },
        {
          id: 'need-global-sort',
          label: '必须先把全部员工按工号排个序，才能算树有多少层',
          feedback: '树的层级取决于父子边关系，跟工号排序没有任何关系！',
        },
      ],
      answer: 'tree-bfs-or-dfs',
    },
  ],
  review: {
    prompt: '回顾树、BST 性质与 Trie 前缀树的结构与遍历方式。',
    checklist: [
      '区分 DFS（递归/栈）与 BFS（队列层序）',
      'BST 中序遍历升序原理',
      'Trie 节点共享前缀与 isEnd 标记',
    ],
    questions: [
      {
        id: 'q1',
        prompt:
          '当你要“统计一个文件夹里所有子文件夹的总字节数”（父目录依赖子目录算完后的大小）时，实质上是哪种遍历顺序？',
        options: [
          {
            id: 'postorder',
            label: '后序遍历（先把所有孩子算完汇报上来，最后汇总根节点自己）',
            feedback:
              '太准确了！凡是“需要把子树返回值汇聚给父节点”的问题，都是天然的后序遍历思路。',
          },
          {
            id: 'preorder',
            label: '只能用层序遍历，递归算不出来',
            feedback: '递归后序 `sum(child_size) + self_size` 反而是算文件夹体积最直观的三行写法！',
          },
        ],
        answer: 'postorder',
      },
    ],
  },
  evidence: {
    task: '画出或文字描述单词 `"car"` 与 `"cat"` 放进 Trie 后的节点分叉结构（共几个节点，哪几个标了 end）。',
    checklist: [
      '描述出共享根节点 c -> a 再分叉出 r(end) 与 t(end)',
      '共有 root, c, a, r, t 五个节点',
    ],
  },
  sources: ['python-docs'],
  updatedAt: '2026-11-25',
};

export default lesson;
