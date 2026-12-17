import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'stack-and-monotonic',
  scenario:
    '你在写代码括号高亮校验器和日志波峰监控：1）编辑器需要秒级校验 JSON / 代码里的 `()[]{}` 是否配对闭合且无嵌套错序；2）运维看板有一周每日峰值延迟 `[73, 74, 75, 71, 69, 72, 76, 73]`，需要求每一天之后还要等多少天才会首次遇到比今天更慢的尖峰——朴素两重循环一遇到几十万点监控时序图就卡顿！',
  objectives: [
    {
      text: '掌握栈“后进先出（LIFO）”处理嵌套配对/Undo/调用栈，以及单调栈一次性 $O(n)$ 求解最近更大值',
      evidence:
        '独立用 Python 3 与 JS 实现括号匹配与每日最近更大峰距（单调递减栈）且通过 $O(n)$ 规模计时测试',
    },
  ],
  activities: [
    {
      id: 'predict-monotonic',
      kind: 'predict',
      title:
        '先猜一猜：单调栈明明内部有个 while 弹栈循环，为什么总体复杂度仍是 O(n) 而不是 O(n^2)？',
      prompt:
        '外层 `for` 遍历 $n$ 个元素，里面包了一个 `while` 不断把比当前矮的栈顶元素弹出。为什么总体时间并不是 $O(n^2)$？',
      options: [
        {
          id: 'opt-amortized-once',
          label:
            '因为每个下标元素整个过程中最多“进栈 1 次、被弹出 1 次”，所有内层 while 加起来的弹出总次数绝不可能超过 n 次！',
          feedback:
            '完全正确！这就是均摊 $O(n)$ 的美妙所在——虽然某一步可能弹出一堆元素，但每个元素一辈子只能死（被弹）一次！',
        },
        {
          id: 'opt-lucky',
          label: '只是工程平均近似，如果遇到升序数据还是 $O(n^2)$',
          feedback: '就算最坏输入也一样是最多 2n 次栈操作，严格均摊 $O(n)$！',
        },
      ],
      answer: 'opt-amortized-once',
    },
    {
      id: 'explain-stack',
      kind: 'explain',
      title: '机制拆解：为什么嵌套配对离不开栈，找最近更高柱子离不开单调栈？',
      blocks: [
        {
          type: 'text',
          text: '栈就像桌子上叠盘子：最新放上去的，一定最先被拿走（LIFO）。嵌套结构比如 `{ [ ( ) ] }` 永远是**“最后打开的括号必须最先关闭”**，所以栈顶自然保存着最近一次打开、等待配对的那一层。而**单调栈**则是给栈加一条严格规律：栈里只留下标，且对应数值从底到顶一路单调不增——只要新来了一个更高的值，说明之前所有比它矮的候选都“等到了右边首个比自己更高的柱子”，当场结算弹出！',
        },
        {
          type: 'compare',
          left: {
            title: '普通栈 vs 单调栈场景',
            items: [
              '普通栈：括号/HTML 标签嵌套匹配、Undo/Redo、函数调用栈',
              '单调栈：Next Greater Element（右侧首个更大）、柱状图最大矩形、滑动峰距',
            ],
          },
          right: {
            title: '常见易错点',
            items: [
              '括号匹配只用计数器加减！遇到 `([)]` 会误判合法（顺序交叉了！）',
              '单调栈里错存了值而不是索引下标，算“间距天数”时找不到坐标差',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '边界提示：用括号匹配检查任意外部嵌套 JSON / 表达式深度时，**必须设置最大栈深度上限（如 depth <= 256）**，否则恶意构造 10 万层嵌套的 `[[[[...` 会在递归下降解析器里直接引爆调用栈溢出（Stack Overflow DoS）。',
        },
      ],
    },
    {
      id: 'sim-stack-depth',
      kind: 'simulator',
      title: '推演：有界栈匹配括号，对照无界嵌套爆栈',
      simulator: 'dsa-visualizer',
      presetId: 'dsa-stack',
      failureMode: 'dsa-stack-overflow',
      prompt:
        '先在有界栈里 push/pop 观察栈顶变化；再切到故障注入，连续压栈直到出现无深度上限的爆栈警告。把深度上限的必要性写入笔记。',
      explorationGoal: '看清栈顶始终是最近未闭合符号，以及缺少深度上限时嵌套输入会变成 DoS。',
    },
    {
      id: 'code-stack-monotonic',
      kind: 'code',
      title: '动手编写：括号嵌套校验 + 单调栈计算最近更高峰等待天数（Python / JS）',
      prompt:
        '请实现两个函数：1）`is_valid_brackets(s)` / `isValidBrackets(s)`：校验字符串中的 `()[]{}` 是否合法配对闭合（注意 `([)]` 交叉嵌套必须返回 False！忽略非括号普通字符或按纯粹括号串均可，测试聚焦括号字符）；2）`days_to_warmer(temps)` / `daysToWarmer(temps)`：返回每个下标右边需要等待几天才遇到严格大于自己的值（若之后再无更高值则为 `0`），必须在 30,000 长度输入上跑到 $O(n)$！',
      hints: [
        '括号匹配建立闭合字典 {")": "(", "]": "[", "}": "{"}；遇右括号时若栈空或栈顶不等于对应左括号直接 False，最后栈必须完全清空！',
        '单调栈保存索引 `stack = []`：遍历 `(i, t)` 时，while 栈非空且 `temps[i] > temps[stack[-1]]`，弹出 `prev = stack.pop()` 并填 `ans[prev] = i - prev`。',
      ],
      python: {
        starter: `def is_valid_brackets(s: str) -> bool:
    # TODO: 栈校验 ()[]{} 合法嵌套
    return False


def days_to_warmer(temps: list[int]) -> list[int]:
    # TODO: 单调递减栈 O(n) 求每一天之后等待更高温度/延迟峰值的天数
    return [0] * len(temps)
`,
        tests: `import time
assert is_valid_brackets("()[]{}") is True
assert is_valid_brackets("([{}])") is True
assert is_valid_brackets("([)]") is False, "crossed brackets must fail"
assert is_valid_brackets("(") is False
assert is_valid_brackets(")") is False

assert days_to_warmer([73, 74, 75, 71, 69, 72, 76, 73]) == [1, 1, 4, 2, 1, 1, 0, 0]
assert days_to_warmer([30, 30, 30]) == [0, 0, 0]

big = list(range(30000, 0, -1))
big[-1] = 99999
t0 = time.perf_counter()
res = days_to_warmer(big)
assert res[0] == 29999
assert (time.perf_counter() - t0) < 0.2, "Must be O(n) monotonic stack"
`,
        solution: `def is_valid_brackets(s: str) -> bool:
    pairs = {")": "(", "]": "[", "}": "{"}
    opens = set(pairs.values())
    stack: list[str] = []
    for ch in s:
        if ch in opens:
            stack.append(ch)
        elif ch in pairs:
            if not stack or stack.pop() != pairs[ch]:
                return False
    return len(stack) == 0


def days_to_warmer(temps: list[int]) -> list[int]:
    ans = [0] * len(temps)
    stack: list[int] = []
    for i, val in enumerate(temps):
        while stack and val > temps[stack[-1]]:
            prev = stack.pop()
            ans[prev] = i - prev
        stack.append(i)
    return ans
`,
      },
      js: {
        starter: `function isValidBrackets(s) {
  // TODO: 栈校验 ()[]{} 合法嵌套
  return false;
}

function daysToWarmer(temps) {
  // TODO: 单调递减栈 O(n) 求等待天数
  return [];
}
`,
        tests: `if (isValidBrackets('()[]{}') !== true || isValidBrackets('([{}])') !== true) {
  throw new Error('valid cases failed');
}
if (isValidBrackets('([)]') !== false || isValidBrackets('(') !== false || isValidBrackets(')') !== false) {
  throw new Error('invalid cases failed');
}
if (JSON.stringify(daysToWarmer([73, 74, 75, 71, 69, 72, 76, 73])) !== '[1,1,4,2,1,1,0,0]') {
  throw new Error('warmer example mismatch');
}
const big = Array.from({ length: 30000 }, (_, i) => 30000 - i);
big[29999] = 99999;
const t0 = Date.now();
const res = daysToWarmer(big);
if (res[0] !== 29999 || Date.now() - t0 > 200) throw new Error('Must run in O(n)');
`,
        solution: `function isValidBrackets(s) {
  const pairs = { ')': '(', ']': '[', '}': '{' };
  const opens = new Set(['(', '[', '{']);
  const stack = [];
  for (const ch of s) {
    if (opens.has(ch)) stack.push(ch);
    else if (ch in pairs) {
      if (stack.length === 0 || stack.pop() !== pairs[ch]) return false;
    }
  }
  return stack.length === 0;
}

function daysToWarmer(temps) {
  const ans = new Array(temps.length).fill(0);
  const stack = [];
  for (let i = 0; i < temps.length; i += 1) {
    while (stack.length > 0 && temps[i] > temps[stack[stack.length - 1]]) {
      const prev = stack.pop();
      ans[prev] = i - prev;
    }
    stack.push(i);
  }
  return ans;
}
`,
      },
    },
    {
      id: 'recall-stack',
      kind: 'recall',
      title: '遮蔽回忆：栈和单调栈直觉核对',
      prompt: '关闭上方讲解，尝试自我复述：',
      checklist: [
        '为什么单靠计数 `openCount++ / --` 无法校验多类括号嵌套 `([)]`？',
        '单调递减栈在求“右边下一个严格更大的值”时为什么只存索引、何时弹栈结算？',
      ],
    },
    {
      id: 'transfer-undo',
      kind: 'transfer',
      title: '跨情境迁移：编辑器 Undo / Redo 历史状态管理',
      scenario:
        '你要在文本编辑器实现 `撤销 (Ctrl+Z)` 与 `重做 (Ctrl+Shift+Z)`，并且一旦用户撤销两步后输入了新文字，之前被撤销的未来历史应当作废。',
      prompt: '最精简可靠的数据结构模型是什么？',
      options: [
        {
          id: 'opt-two-stacks',
          label:
            '维护 undoStack 和 redoStack 双栈：撤销时从 undo 弹出压入 redo；新编辑时压入 undo 并立刻清空 redoStack（同时限制最大栈深防内存无限涨）',
          feedback: '完美工业标准双栈模型！思路极简且兼顾内存有界防泄漏。',
        },
        {
          id: 'opt-hash',
          label: '用乱序哈希表随机读取过去状态',
          feedback: '编辑操作天然是后进先出的时间序列，哈希表丢失操作顺序关系。',
        },
      ],
      answer: 'opt-two-stacks',
    },
  ],
  review: {
    prompt: '回顾栈和单调栈的关键细节：',
    checklist: ['嵌套配对校验最后别忘检查栈必须为空', '单调栈均摊 O(n) 依靠每个元素最多进出栈一次'],
    questions: [
      {
        id: 'q-end-empty',
        prompt:
          '在括号校验最后一行，`return True` 与 `return len(stack) == 0` 的差别体现在哪种用例上？',
        options: [
          {
            id: 'a-unclosed',
            label: '面对只输入了 `"((("` 这种缺少右括号的串，若不查栈空会误判合法！',
            feedback: '精准！只进不出结尾还剩未闭合左括号必须返回 False。',
          },
          {
            id: 'a-none',
            label: '没有差别，栈一定能自动弹空',
            feedback: '左括号没人来配对时它会一直待在栈里。',
          },
        ],
        answer: 'a-unclosed',
      },
      {
        id: 'q-equal-temp',
        prompt: '题目要求找“严格更高值”时，`val == temps[stack[-1]]` 该不该弹栈结算？',
        options: [
          {
            id: 'a-no-pop',
            label:
              '不该弹！相等不算严格更大，应维持 `val > temps[stack[-1]]` 留着一起等后续真正更高值',
            feedback: '细节满分！把相同值当更高值弹出会直接得出错答案。',
          },
          {
            id: 'a-pop',
            label: '必须弹，只要 >= 都要弹出',
            feedback: '请看清题目是“严格更大（>）”还是“大于等于（>=）”。',
          },
        ],
        answer: 'a-no-pop',
      },
    ],
  },
  evidence: {
    task: '跑通括号合法性校验与 3 万元素规模单调栈 O(n) 测试。',
    checklist: ['isValidBrackets 处理交叉与未闭合边界正确', 'daysToWarmer 通过 30k 性能下界验证'],
  },
  sources: ['python-docs', 'system-design-primer'],
  updatedAt: '2026-12-17',
};

export default lesson;
