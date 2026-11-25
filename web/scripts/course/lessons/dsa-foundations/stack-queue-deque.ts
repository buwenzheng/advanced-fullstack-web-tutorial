import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'stack-queue-deque',
  scenario:
    '你在做一个 JSON/代码编辑器，需要当用户刚输入完括号时一秒检查所有 `()`、`[]`、`{}` 有没有配对且没交叉（比如 `([)]` 就是错的）；另外还要给后端队列选正确容器——用 Python 普通 `list.pop(0)` 当队列竟然比用 `deque.popleft()` 慢上千倍！',
  objectives: [
    {
      text: '分清栈（后进先出 LIFO）与队列/双端队列（先进先出 FIFO / 两头都能 O(1) 进出）的真实分工',
      evidence: '识别普通数组头部出队 O(n) 与 collections.deque 头部出队 O(1) 的性能差距',
    },
    {
      text: '会用栈解决括号匹配、路径规范化（`../` 回退）和撤回重做；用双端队列实现 O(1) 队列和单调队列窗口',
      evidence: '用 Python/JS 实现严格括号匹配器与窗口队列验证函数并通过测试',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        'Python 后端工人从任务队列里取任务时，小白写了个普通列表 `queue = [...]`，每次用 `queue.pop(0)` 从最前面拿走一个任务。当队列积压到 10 万条任务时，取完它们总耗时为什么会炸成 O(n²)？',
      options: [
        {
          id: 'list-pop0-shift',
          label:
            '因为 `list.pop(0)` 每拿走第 0 个元素，后面剩下的几万个元素全都要向前搬家一格！换成 `collections.deque.popleft()` 才是真 O(1)',
          feedback:
            '完全正确！Python 用 `deque`、JS 在高吞吐时用环形数组/双端指针，千万不要循环拿大数组的第 0 个弹出。',
        },
        {
          id: 'python-slow-loop',
          label: '因为 Python 列表不支持删除第一个元素，会触发异常重算',
          feedback: '语法上完全允许写 `pop(0)`，但它会悄悄触发底层的线性内存平移！',
        },
      ],
      answer: 'list-pop0-shift',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '一摞盘子（栈）vs 食堂打饭排队（队列 / 双端队列）',
      blocks: [
        {
          type: 'text',
          text: '栈和队列都是“按规矩进出的线性表”——限制只能从特定几端进出，反而让代码逻辑变得极其干净：',
        },
        {
          type: 'compare',
          left: {
            title: '栈 Stack（后进先出 LIFO）',
            items: [
              '像往筒里塞羽毛球，最后放进去的最先拿出来',
              '典型工程用处：Ctrl+Z 撤销栈、函数调用栈（Event Loop）、路径 `..` 回退、括号与标签匹配',
              '数组末尾 `append / pop` 天然就是 O(1) 栈！',
            ],
          },
          right: {
            title: '队列 Queue & 双端 Deque（先进先出 FIFO）',
            items: [
              '像食堂排队打饭，先来的先打完走人',
              '典型工程用处：BFS 按层搜索、消息任务队列、滑动窗口最大值（单调双端队列）',
              'Python 一定要用 `collections.deque`（`append` + `popleft` 全是 O(1)）',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'tip',
          text: '记一个巧规律：**凡是要“遇到右半边就跟最近还没消掉的那个左半边抵消”（括号、HTML标签、`../` 目录回退），99% 直接用一个栈搞定！**',
        },
      ],
    },
    {
      id: 'incident',
      kind: 'incident',
      title: '配置上线崩溃：括号写错嵌套却没被检查出来',
      prompt:
        '某低代码平台只分别统计了左括号和右括号的数量是否相等，结果用户保存了一段 `"({)}"` 让解析器直接崩溃。看校验日志：',
      service: 'template-linter',
      metrics: [
        { label: '左/右圆括号数', value: '1 == 1', tone: 'ok' },
        { label: '左/右花括号数', value: '1 == 1', tone: 'ok' },
      ],
      logs: [
        { time: '15:02:00', level: 'INFO', message: 'validating expr="({)}" by counting brackets' },
        { time: '15:02:00', level: 'INFO', message: 'counts matched -> saved template' },
        {
          time: '15:02:01',
          level: 'ERROR',
          message: 'SyntaxError at runtime: mismatched closing brace',
        },
      ],
      options: [
        {
          id: 'need-stack-order',
          label:
            '只数总数不管嵌套顺序会把交叉错配的 `"({)}"` 放过去！必须用栈记住“最近一个打开的是 `{`”，遇到 `)` 时发现栈顶不是 `(` 直接报错',
          feedback:
            '完全命中！计数只管数量不管先后嵌套关系，只有栈能严格验证“最近打开的必须最先关闭”。',
        },
        {
          id: 'need-regex',
          label: '因为正则忘了开启全局 `/g` 开关',
          feedback: '正则本身不擅长任意深度嵌套配对，标准解法就是线性扫一遍配合一个栈！',
        },
      ],
      answer: 'need-stack-order',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '双语实战：用栈写一个严格的表达式括号匹配器',
      prompt:
        '实现 `isValidBrackets(s)`：输入一段包含代码或普通文字与括号 `()[]{}` 的字符串（忽略非括号字符），判断所有括号是否**严格按合法嵌套顺序成对闭合**，合法返回 `true`，不匹配、交叉或最后栈里还剩未闭合左括号返回 `false`。',
      starter:
        'function isValidBrackets(s) {\n  const stack = [];\n  // 遇到左括号入栈；遇到右括号检查栈顶是否匹配\n  return false;\n}',
      tests:
        "__run('合法嵌套括号（含普通文字）返回 true', () => {\n  assert.equal(isValidBrackets('fn(a[0], { ok: true })'), true);\n  assert.equal(isValidBrackets('(([])){}'), true);\n  assert.equal(isValidBrackets(''), true);\n});\n__run('交叉嵌套、多余右括号或未闭合左括号返回 false', () => {\n  assert.equal(isValidBrackets('({)}'), false);\n  assert.equal(isValidBrackets(')('), false);\n  assert.equal(isValidBrackets('((['), false);\n});",
      hints: [
        '准备配对表：`pairs = { ")": "(", "]": "[", "}": "{" }` 和左括号集合 `lefts = Set(["(", "[", "{"])`。',
        '遇到左括号就入栈；遇到右括号，如果栈空或 `stack.pop() !== pairs[ch]`，直接返回 `false`。',
        '非括号字符直接跳过；循环结束返回 `stack.length === 0`。',
      ],
      solution:
        'function isValidBrackets(s) {\n  const pairs = { ")": "(", "]": "[", "}": "{" };\n  const lefts = new Set(["(", "[", "{"]);\n  const stack = [];\n  for (const ch of s) {\n    if (lefts.has(ch)) {\n      stack.push(ch);\n    } else if (ch in pairs) {\n      if (stack.pop() !== pairs[ch]) return false;\n    }\n  }\n  return stack.length === 0;\n}',
      python: {
        starter:
          'def is_valid_brackets(s):\n    stack = []\n    # 遇左括号入栈，遇右括号检查栈顶是否匹配，忽略普通字符\n    return False',
        tests:
          "__run('合法嵌套与含普通文本返回 True', lambda: (\n    assert_eq(is_valid_brackets('fn(a[0], { ok: True })'), True),\n    assert_eq(is_valid_brackets('(([])){}'), True),\n    assert_eq(is_valid_brackets(''), True),\n))\n__run('交叉、多右括号或未闭合返回 False', lambda: (\n    assert_eq(is_valid_brackets('({)}'), False),\n    assert_eq(is_valid_brackets(')('), False),\n    assert_eq(is_valid_brackets('((['), False),\n))",
        solution:
          "def is_valid_brackets(s):\n    pairs = {')': '(', ']': '[', '}': '{'}\n    lefts = {'(', '[', '{'}\n    stack = []\n    for ch in s:\n        if ch in lefts:\n            stack.append(ch)\n        elif ch in pairs:\n            if not stack or stack.pop() != pairs[ch]:\n                return False\n    return len(stack) == 0",
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '合上笔记回答：1）写括号匹配最后一步为什么必须检查 `len(stack) == 0`？2）Python 实现高性能 FIFO 队列应该 import 哪个容器？',
      checklist: [
        '如果不查栈是否为空，遇到 `"((("` 这种只有左括号、没人触发报错的输入会误判成 True',
        '使用 `from collections import deque`，用 `append` 入队和 `popleft()` O(1) 出队，避免 `list.pop(0)`',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario: '你要在文本编辑器里实现“撤销（Undo）”和“重做（Redo）”两个按钮。',
      prompt: '用什么数据结构最自然？',
      options: [
        {
          id: 'two-stacks',
          label:
            '维护两个栈：`undo_stack` 记历史动作；点撤销就弹一个操作回滚并压入 `redo_stack`；新编辑时清空 `redo_stack`',
          feedback: '教科书级答案！双栈模式完美支持任意步数的撤销与恢复。',
        },
        {
          id: 'single-fifo-queue',
          label: '用一个先进先出（FIFO）队列，点撤销先把最早第一步修改取消掉',
          feedback:
            '用户刚手抖删错了一句话按 Ctrl+Z，当然要撤销“最后做的那一步”，而不是把半小时前写的标题撤销掉！',
        },
      ],
      answer: 'two-stacks',
    },
  ],
  review: {
    prompt: '回顾栈、队列与双端队列在真实工程中的使用边界。',
    checklist: [
      '后进先出选栈，先进先出选队列',
      'Python 队头弹出用 deque.popleft() 而非 list.pop(0)',
      '匹配消除类问题优先考虑栈',
    ],
    questions: [
      {
        id: 'q1',
        prompt:
          '你后面在 AI 安全阶段学过的“解析 `a/b/../c` 规范化路径防止 `../` 逃逸”，本质上是用哪种数据结构算出来的？',
        options: [
          {
            id: 'stack-path',
            label: '栈（Stack）：普通目录压栈，遇到 `..` 弹出上一层目录，遇到 `.` 或空段跳过',
            feedback: '知识串成线了！很多安全校验和编译器解析底层就是简单优雅的栈。',
          },
          {
            id: 'heap-path',
            label: '小顶堆',
            feedback: '堆按优先级取极值，目录层层进退需要的是后进先出的栈。',
          },
        ],
        answer: 'stack-path',
      },
    ],
  },
  evidence: {
    task: '列出 1 个需要用到栈、1 个需要用到队列的全栈业务场景。',
    checklist: ['栈体现“后进先出/最近匹配”特性', '队列体现“先来先处理/异步缓冲”特性'],
  },
  sources: ['python-docs'],
  updatedAt: '2026-11-25',
};

export default lesson;
