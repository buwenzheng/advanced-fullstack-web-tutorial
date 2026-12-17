import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'hash-map-set',
  scenario:
    '后端需要对用户提交的一组标签计数、或对“发帖人 ID 列表”做存在性验证与词频统计。同时你还发现一段隐患代码：`const stats = {}; stats[userInput] = (stats[userInput] || 0) + 1;`——测试一旦传入 `"toString"` 或 `"__proto__"`，程序立刻惨遭原型链污染报错崩溃！',
  objectives: [
    {
      text: '掌握哈希表如何把“键值映射到数组桶槽位”实现均摊 $O(1)$ 查找，以及常见哈希冲突应对思路',
      evidence: '独立实现频次分组算法与抗原型污染的 JS `Map` 安全计数实现',
    },
  ],
  activities: [
    {
      id: 'predict-proto',
      kind: 'predict',
      title: '先猜一猜：JS 普通对象 `{}` 统计词频遇到 `"constructor"` 会怎样？',
      prompt:
        '如果用户输入文本里正好有个词叫 `"constructor"` 或 `"toString"`，执行 `const counts = {}; counts[word] = (counts[word] || 0) + 1;` 会发生什么？',
      options: [
        {
          id: 'opt-proto-clash',
          label:
            '`counts["toString"]` 读到了继承自 `Object.prototype` 的函数对象而不是 undefined，`func + 1` 直接拼接出 `"function toString()...1"` 脏数据！',
          feedback:
            '完全正确！普通对象 `{}` 带着整条 `Object.prototype` 默认属性链，遇到用户输入键时一定要改用 `new Map()` 或 `Object.create(null)`！',
        },
        {
          id: 'opt-safe',
          label: '因为还没显式赋值过，JS 会安全返回 undefined',
          feedback:
            '`Object.prototype` 上的 `toString` / `constructor` / `valueOf` 默认就能在 `{}` 上直接读取到！',
        },
      ],
      answer: 'opt-proto-clash',
    },
    {
      id: 'explain-hashmap',
      kind: 'explain',
      title: '机制拆解：桶索引魔法、冲突退化与原型链安全边界',
      blocks: [
        {
          type: 'text',
          text: '哈希表本质上是给普通数组装上一个“门牌分配函数（Hash Function）”：`index = hash(key) % bucketCount`。只要分配足够均匀、且在装填率（Load Factor，例如超过 0.7）达到阈值时翻倍扩容重分配（Rehash），绝大多数读写只落在一个槽位里完成均摊 $O(1)$ 定位。如果不同 Key 不巧分进同一个桶号（Hash Collision），常见通过**链地址法（桶里挂小链表/树）**或**开放寻址线性探测**来化解。',
        },
        {
          type: 'compare',
          left: {
            title: 'JavaScript Map / Python dict 安全优势',
            items: [
              '原生与 Object.prototype 彻底隔离，免疫原型链键名冲突',
              '键类型支持字符串、数字甚至对象，自带准确的 .size / len()',
              '遍历无需反复 Object.keys() 过滤原型链',
            ],
          },
          right: {
            title: '裸用 JS Plain Object {} / 可变键陷阱',
            items: [
              '不可信输入 Key="constructor"/"__proto__" 污染或破坏统计逻辑',
              '所有非 Symbol Key 都会被强制转成字符串（1 与 "1" 碰撞合并！）',
              '若哈希函数退化遭遇刻意 Hash Flooding 碰撞攻击，查询退化回 O(n)',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式红线：1）在 JavaScript 中做任意外部用户输入键映射（词频统计、动态字典、路由缓存），**统一使用 `new Map()` 或 `Object.create(null)`，严禁用普通 `{}` 字面量直接下标存任意 Key**；2）Python 中禁止拿 `list`/`dict` 等可变未实现 `__hash__` 的对象作 dict Key。',
        },
      ],
    },
    {
      id: 'sim-hash-buckets',
      kind: 'simulator',
      title: '推演：均匀分桶与 Hash Flooding 碰撞退化',
      simulator: 'dsa-visualizer',
      presetId: 'dsa-hash',
      failureMode: 'dsa-hash-flood',
      prompt:
        '先在「常态：均匀分桶」连续插入几个键，观察它们落到不同 bucket；再切到「故障注入：全撞进一个桶」，重复插入直到出现 Hash Flooding 提示。把均摊 O(1) 依赖低冲突这一点记到笔记。',
      explorationGoal:
        '确认哈希查找只有在桶分布均匀时才接近 O(1)，恶意全碰撞会把同一问题打回线性扫描。',
    },
    {
      id: 'diff-proto-bug',
      kind: 'diff',
      title: 'Diff 审校：一眼识破词频与配置合并里的键名污染风险',
      prompt: '下面的 PR 提交新增了日志关键词计数工具函数，找出包含安全与数据污染缺陷的代码片：',
      prTitle: 'feat(telemetry): add tag frequency counter',
      hunks: [
        {
          id: 'hunk-normalize',
          file: 'src/metrics/tags.ts',
          header: '@@ -1,5 +1,6 @@ export function splitTags(raw: string): string[] {',
          lines: [
            { op: 'add', text: '  if (!raw.trim()) return [];' },
            {
              op: 'add',
              text: '  return raw.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);',
            },
          ],
          feedback: '字符串拆分与过滤逻辑安全合理。',
        },
        {
          id: 'hunk-plain-obj-freq',
          file: 'src/metrics/tags.ts',
          header:
            '@@ -8,7 +9,9 @@ export function countTags(tags: string[]): Record<string, number> {',
          lines: [
            { op: 'add', text: '  const freq: Record<string, number> = {};' },
            { op: 'add', text: '  for (const tag of tags) {' },
            { op: 'add', text: '    freq[tag] = (freq[tag] || 0) + 1;' },
            { op: 'add', text: '  }' },
          ],
          feedback:
            '命中！如果 `tags` 来自用户提交，传入 `"toString"` 或 `"constructor"` 会读出原型方法导致类型损坏，应使用 `new Map<string, number>()`（或者 `Object.hasOwn` / `Object.create(null)`）。',
        },
      ],
      buggyHunk: 'hunk-plain-obj-freq',
    },
    {
      id: 'code-freq-group',
      kind: 'code',
      title: '动手编写：抗原型污染安全词频统计与分组异位词（Python / JS）',
      prompt:
        '请实现两个函数：1）`count_tokens(tokens)` / `countTokens(tokens)`：返回纯键值对象或字符串频次列表（在 JS 内部必须免疫 `"toString"` / `"constructor"` / `"__proto__"` 键冲突，返回 `Object.fromEntries(map)`；或在两语言统一返回一个统计精确计数且不崩溃的安全字典）；2）`group_anagrams(words)` / `groupAnagrams(words)`：将字母异位词分到同一组（每组内部与组间均可排序以便稳定校验：`[["eat","tea"],["bat"]]` 按组内升序、组间按首词升序输出）。',
      hints: [
        'JS 里用 `const map = new Map();` 计数，`Object.create(null)` 组装或用 `Object.defineProperty` / `Map` 操作完全避免 `__proto__` setter 坑！',
        '判断异位词最简洁的归一签名 Key：把单个单词字符排序 `"".join(sorted(w))` / `w.split("").sort().join("")`。',
      ],
      python: {
        starter: `def count_tokens(tokens: list[str]) -> dict[str, int]:
    # TODO: 统计各 token 出现次数
    return {}


def group_anagrams(words: list[str]) -> list[list[str]]:
    # TODO: 按归一化签名分组并返回各组升序、整体按组首词升序排列的二维列表
    return []
`,
        tests: `counts = count_tokens(["api", "toString", "api", "constructor", "__proto__"])
assert counts["api"] == 2
assert counts["toString"] == 1
assert counts["constructor"] == 1
assert counts["__proto__"] == 1

grouped = group_anagrams(["tea", "eat", "tan", "ate", "nat", "bat"])
assert grouped == [["ate", "eat", "tea"], ["bat"], ["nat", "tan"]]
assert group_anagrams([]) == []
`,
        solution: `def count_tokens(tokens: list[str]) -> dict[str, int]:
    counts: dict[str, int] = {}
    for tok in tokens:
        counts[tok] = counts.get(tok, 0) + 1
    return counts


def group_anagrams(words: list[str]) -> list[list[str]]:
    groups: dict[str, list[str]] = {}
    for w in words:
        sig = "".join(sorted(w))
        groups.setdefault(sig, []).append(w)
    normalized = [sorted(g) for g in groups.values()]
    normalized.sort(key=lambda g: g[0])
    return normalized
`,
      },
      js: {
        starter: `function countTokensSafe(tokens) {
  // TODO: 请返回 JavaScript Map 实例（避免 __proto__/toString 原型污染！）
  return new Map();
}

function groupAnagrams(words) {
  // TODO: 异位词分组（组内升序、组间按首元素升序）
  return [];
}
`,
        tests: `const map = countTokensSafe(['api', 'toString', 'api', 'constructor', '__proto__']);
if (!(map instanceof Map)) throw new Error('Must return Map to isolate prototype keys');
if (map.get('api') !== 2 || map.get('toString') !== 1 || map.get('constructor') !== 1 || map.get('__proto__') !== 1) {
  throw new Error('Failed on reserved prototype key names!');
}

const grouped = groupAnagrams(['tea', 'eat', 'tan', 'ate', 'nat', 'bat']);
if (JSON.stringify(grouped) !== '[["ate","eat","tea"],["bat"],["nat","tan"]]') {
  throw new Error('Unexpected anagram groups: ' + JSON.stringify(grouped));
}
if (groupAnagrams([]).length !== 0) throw new Error('Expected empty');
`,
        solution: `function countTokensSafe(tokens) {
  const counts = new Map();
  for (const tok of tokens) {
    counts.set(tok, (counts.get(tok) ?? 0) + 1);
  }
  return counts;
}

function groupAnagrams(words) {
  const groups = new Map();
  for (const w of words) {
    const sig = w.split('').sort().join('');
    const list = groups.get(sig);
    if (list) list.push(w);
    else groups.set(sig, [w]);
  }
  const res = Array.from(groups.values(), (g) => g.slice().sort());
  res.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return res;
}
`,
      },
    },
    {
      id: 'recall-hash',
      kind: 'recall',
      title: '遮蔽回忆：哈希表工程必知要点',
      prompt: '开启遮蔽开关，确认下列要点都能用大白话答出：',
      checklist: [
        '哈希表为什么在大多数场景做到 O(1)，又为什么需要“装填因子阈值 + Rehash 扩容”？',
        'JS 处理不可信用户输入作 Key 时为何应当禁用 `{}` 并改用 `Map`？',
      ],
    },
    {
      id: 'transfer-dos-hash',
      kind: 'transfer',
      title: '跨情境迁移：Hash Flooding 碰撞退化防御',
      scenario:
        '早年某些 Web 框架用可预测固定盐值的哈希算法接收 HTTP POST 表单 5 万个参数，黑客故意构造 5 万个哈希值一模一样的字段名发过去。',
      prompt: '服务器收包后解析成字典为何突然 CPU 100% 挂死？',
      options: [
        {
          id: 'opt-collision-o-n2',
          label:
            '5 万个键全撞进同一个桶形成超长链表，每次插入退化成 O(n)，总耗时跌成 O(n^2)（Hash Flooding）；现代语言通过进程级随机哈希种子 SipHash 防护',
          feedback: '完全命中！这正是 Python dict 和 Rust HashMap 内置随机 SipHash 的历史来源。',
        },
        {
          id: 'opt-oom',
          label: '5 万个字段本身一定会把 64GB 内存瞬间塞满',
          feedback: '5 万个短键最多占几 MB 内存，真正杀死 CPU 的是全量撞桶引发的 O(n^2) 查找！',
        },
      ],
      answer: 'opt-collision-o-n2',
    },
  ],
  review: {
    prompt: '离开本课前牢记哈希表两道边界：',
    checklist: [
      '均摊 O(1) 基于低冲突与按 load factor 扩容',
      'JS 任意外部 key 映射优先用 Map 规避原型链安全坑',
    ],
    questions: [
      {
        id: 'q-js-map-benefit',
        prompt: '除了防原型污染之外，JS 的 `Map` 相比普通 `{}` 在键值语义上还有什么关键差别？',
        options: [
          {
            id: 'a-key-types',
            label: '`Map` 区分数字 `1` 与字符串 `"1"`，并直接维护 O(1) 的 `.size` 计数',
            feedback: '正确！普通对象会自动把数字键转字符串且需要 Object.keys().length 计数。',
          },
          {
            id: 'a-slow',
            label: '`Map` 的每次查找都是 O(n) 线性扫描',
            feedback: '引擎内部均对 Map 做了高效哈希表实现。',
          },
        ],
        answer: 'a-key-types',
      },
      {
        id: 'q-anagram-key',
        prompt:
          '判断大量词互为字母异位词（如 eat 与 tea）时，直接两两逐个比对 vs 用归一化签名做 Hash Key，时间差异主要是？',
        options: [
          {
            id: 'a-bucket',
            label: '用签名直接一次 O(n * k log k) 分桶聚合，省去 O(n^2) 两两匹配循环',
            feedback: '准确！分组键的设计往往决定了整段代码能不能跳过双循环。',
          },
          { id: 'a-same', label: '复杂度一样', feedback: '两两对比在数万个单词下是平方级差距。' },
        ],
        answer: 'a-bucket',
      },
    ],
  },
  evidence: {
    task: '跑通抗原型保留键名（toString/__proto__/constructor）计数与异位词分组双语练习。',
    checklist: ['JS Map 免疫原型属性测试通过', '异位词分组 Python / JS 测试通过'],
  },
  sources: ['python-docs', 'owasp-top-10'],
  updatedAt: '2026-12-17',
};

export default lesson;
