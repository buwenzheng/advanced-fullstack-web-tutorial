import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'hash-map-set',
  scenario:
    '安全同学刚拦下一波恶意请求，给你发来了一份包含 5 万个黑名单邮箱的列表；另外运营还想让你在一堆订单金额里快速找出“哪两笔加起来恰好等于退款额度 target”。用普通数组挨个对比简直慢如蜗牛！',
  objectives: [
    {
      text: '用“快递指纹取件柜”比喻看懂哈希函数、HashMap（dict/Map）和 HashSet（set/Set）如何实现 O(1) 查找与去重',
      evidence: '理解哈希碰撞概念与为什么字典键必须可哈希（不可变）',
    },
    {
      text: '掌握经典工程算法“两数之和 / 补数表”和分组聚合模板，并在 Python/JS 中正确使用字典与集合',
      evidence: '独立实现 O(n) 两数之和与词频分组函数并通过大样本性能测试',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        'Python 里你想把一个列表 `[1, 2]` 当成字典的 key：`cache[[1, 2]] = "ok"`，运行会怎么样？为什么不能这么写？',
      options: [
        {
          id: 'unhashable-mutable',
          label:
            '直接报错 `TypeError: unhashable type`！因为列表是可变的，钥匙如果能随时变形，算出柜子号放进去下次就找不回来了',
          feedback:
            '太形象了！哈希表的键必须像身份证号一样稳定不变（字符串、数字、`tuple` 元组可以，`list`/`dict` 不能直接当 key）。',
        },
        {
          id: 'works-as-string',
          label: '会自动转成字符串 `"[1, 2]"` 存进去，完全没问题',
          feedback:
            'JS 的普通 `{}` 对象确实会悄悄强转成字符串（甚至 `[object Object]` 导致严重串键），但 Python 会严格报错禁止可变 list 当字典键。',
        },
      ],
      answer: 'unhashable-mutable',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '自动分拣取件柜比喻：名字算一眼就知道在第几号柜',
      blocks: [
        {
          type: 'text',
          text: '哈希表（Python `dict` / JS `Map`）就像快递驿站的自动编号柜：你报出手机号 `"138..."`，**哈希函数**立刻算出它在第 `73` 号柜，不用从 1 号柜挨个翻！万一两个包裹恰好撞到同一个编号（**哈希碰撞**），柜子里挂个小链表或找旁边空位放好就行。',
        },
        {
          type: 'compare',
          left: {
            title: 'HashSet（集合 set / Set）专干两件事',
            items: [
              '秒查在不在：`if user_id in seen:` 只要 O(1)',
              '天然去重：一个元素只存一份（统计独立访客 UV、黑名单拦截）',
            ],
          },
          right: {
            title: 'HashMap（字典 dict / Map）专干三件事',
            items: [
              '统计频次：计票、接口按 IP 计数',
              '空间换时间找搭档：把“之前见过的值 → 下标”记住（Two Sum 核心）',
              '分组归类：把同一个标签或日期的订单收进同一个列表桶',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: 'JS 新手避坑：需要用任意字符串（比如用户输入 `"__proto__"` 或 `"constructor"`）或数字/对象当键时，优先用 **`new Map()`** 而不是裸 `{}`，避免原型链属性污染冲突！',
        },
      ],
    },
    {
      id: 'sim',
      kind: 'simulator',
      simulator: 'dsa-visualizer',
      title: '对比体验：线性找 vs 哈希 O(1) 一次直达',
      prompt:
        '确认视图 1（线性找 vs 哈希），体会为什么工程里查黑名单和去重永远优先用哈希集合/字典。',
      explorationGoal: '点开视图 1 观察查找 1 万次元素时平均步骤怎样从 5,000 次骤降到 1 次。',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '经典必会：用哈希补数表一趟写出 O(n) 两数配对',
      prompt:
        '实现 `findPairSum(nums, target)`：在整数数组 `nums` 中找出一对不同下标 `[i, j]`（`i < j`），使得 `nums[i] + nums[j] === target`。用哈希表记下“之前出现过的值和它的下标”，找到立即返回 `[i, j]`，找不到返回 `null`（若有多个解，返回先遇到第二个配对数的那一对）。',
      starter:
        'function findPairSum(nums, target) {\n  const seen = new Map();\n  // 一趟遍历：检查 need = target - nums[j] 是否在 seen 里\n  return null;\n}',
      tests:
        "__run('找到满足和为 target 的两个下标', () => {\n  assert.deepEqual(findPairSum([2, 7, 11, 15], 9), [0, 1]);\n  assert.deepEqual(findPairSum([3, 2, 4], 6), [1, 2]);\n});\n__run('同一个元素不能复用两次且找不到时返回 null', () => {\n  assert.deepEqual(findPairSum([3, 3], 6), [0, 1]);\n  assert.equal(findPairSum([3, 5], 6), null);\n});",
      hints: [
        '遍历索引 `idx` 从 0 到 `nums.length - 1`：`const cur = nums[idx]; const need = target - cur;`。',
        '先查 `if (seen.has(need)) return [seen.get(need), idx];`，**然后再**执行 `seen.set(cur, idx)`（保证不会拿自己跟自己配对！）。',
      ],
      solution:
        'function findPairSum(nums, target) {\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i += 1) {\n    const need = target - nums[i];\n    if (seen.has(need)) return [seen.get(need), i];\n    seen.set(nums[i], i);\n  }\n  return null;\n}',
      python: {
        starter:
          'def find_pair_sum(nums, target):\n    seen = {}\n    # 一趟遍历：先查 target - num 是否已在 seen 中，再存入当前 num -> i\n    return None',
        tests:
          "__run('找到满足和为 target 的两个下标', lambda: (\n    assert_eq(find_pair_sum([2, 7, 11, 15], 9), [0, 1]),\n    assert_eq(find_pair_sum([3, 2, 4], 6), [1, 2]),\n))\n__run('同一元素不复用且无解返回 None', lambda: (\n    assert_eq(find_pair_sum([3, 3], 6), [0, 1]),\n    assert_eq(find_pair_sum([3, 5], 6), None),\n))",
        solution:
          'def find_pair_sum(nums, target):\n    seen = {}\n    for i, val in enumerate(nums):\n        need = target - val\n        if need in seen:\n            return [seen[need], i]\n        seen[val] = i\n    return None',
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看笔记回答：1）为什么“先查 `need` 再把当前数放进哈希表”就能防止把同一个下标用两次？2）哈希表的键为什么要求不可变？',
      checklist: [
        '查询时当前元素还没有放进哈希表里，所以查到的配对下标一定是严格靠前的另一个元素',
        '哈希表靠键的内容算出桶位置；如果键被修改变了形，再次查找计算出的位置就跟原先存放的位置对不上',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '你要把一万条商品按 `category`（类别）分组汇总，或者判断两条标签是不是“字母完全相同只是打乱了顺序（如 `listen` 和 `silent`）”。',
      prompt: '哪个数据结构最干净高效？',
      options: [
        {
          id: 'hash-count-group',
          label:
            '用哈希字典记录每个字符或每个类别的出现次数/列表桶，一趟 O(n) 扫完直接对比两组频次字典即可',
          feedback:
            '举一反三非常稳！无论是分组聚合还是字符异位词判断，字典频次统计都是最干净的 O(n) 通解。',
        },
        {
          id: 'nested-pop',
          label: '把两个词拆成数组后两层循环边找边删',
          feedback: '两层循环边找边删又慢又容易改乱原数据，不如哈希计数一趟清晰。',
        },
      ],
      answer: 'hash-count-group',
    },
  ],
  review: {
    prompt: '核对哈希表与哈希集合的核心工程用法与注意事项。',
    checklist: [
      'Set 去重与成员 O(1) 判断',
      'Dict/Map 频次统计与补数反查',
      '不可变键约束与 JS Map 替代裸对象',
    ],
    questions: [
      {
        id: 'q1',
        prompt: '使用哈希表能把无序查找降到 `O(1)`，代价是什么？',
        options: [
          {
            id: 'space-and-unordered',
            label:
              '会多占一些内存空间（维护底层散列桶），且普通集合不保有序范围查找（找第 K 小或区间扫描不如排序/树）',
            feedback:
              '非常客观！没有白吃的午餐：哈希表换来点查 O(1)，但不擅长范围查找 `WHERE price BETWEEN 10 AND 50`。',
          },
          {
            id: 'always-slower',
            label: '没有任何代价，所有场景永远碾压数组和树',
            feedback: '做范围过滤和连续下标访问时，树索引和数组仍然有各自优势。',
          },
        ],
        answer: 'space-and-unordered',
      },
    ],
  },
  evidence: {
    task: '举 1 个你日常写业务接口时可以用 `dict/Map` 或 `set/Set` 替换双层循环的例子。',
    checklist: ['说明了原本嵌套查找的瓶颈', '说明了哈希化后的查询与存储结构'],
  },
  sources: ['python-docs'],
  updatedAt: '2026-11-25',
};

export default lesson;
