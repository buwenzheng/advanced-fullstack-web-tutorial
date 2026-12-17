import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'debugging-profiling-mindset',
  scenario:
    '接口偶发 500 报错时，新手最爱“瞎猜改一行→重启看结果→再猜着加 try/catch”，改了两个小时不仅没修好，反倒把原本正常的代码搞得面目全非。系统工程排障讲究的是**最小可复现案例（MRE） + 二分缩小故障区间 + 假说驱动验证**。',
  objectives: [
    {
      text: '掌握用最小复现（MRE）和二分排查在 $O(\\log N)$ 步内锁死故障变更或故障数据段',
      evidence: '手写二分故障定位算法并在生产事故 Logs 环节快速锁定根因假说',
    },
  ],
  activities: [
    {
      id: 'predict-bisect',
      kind: 'predict',
      title: '先猜一猜：1000 个提交记录里混入了一个破坏功能的 Bug，怎么最快抓出来？',
      prompt:
        '一周前版本号 #1 还是好的，今天部署第 #1024 版时某个计算崩了。如果按时间顺序用脚本一条条回退测试和用二分法（Git bisect），最坏分别最多测多少次？',
      options: [
        {
          id: 'opt-log',
          label:
            '顺序测最多 1024 次；二分法每次砍半，最多只需要 10 次（2^10 = 1024）就能精确定位第一条坏提交',
          feedback:
            '完全正确！$O(\\log N)$ 二分是工程师在代码历史、超长配置文件和批量脏数据里最锋利的手术刀。',
        },
        {
          id: 'opt-half',
          label: '二分法大概测 512 次',
          feedback:
            '每次都能扔掉一半的候选区间，1024 -> 512 -> 256 -> ... -> 1 只需要 log2(1024) = 10 步！',
        },
      ],
      answer: 'opt-log',
    },
    {
      id: 'explain-mre',
      kind: 'explain',
      title: '机制拆解：先证伪假说，再动手改代码',
      blocks: [
        {
          type: 'text',
          text: '高效排障就像医生诊断：绝对不能“头疼先把所有药全吃一遍”。第一步是**收敛复现边界（MRE）**——剥掉无关界面、缓存和第三方并发，问自己：“最短只需要几行输入、哪两步操作就能 100% 稳定触发同一个报错？”第二步用**二分隔离**确认问题到底卡在网络层、入参契约、数据库 SQL 还是状态机转换；最后才写修复代码并把复现 Case 固化进自动化测试。',
        },
        {
          type: 'compare',
          left: {
            title: '科学排障闭环',
            items: [
              '先看最底层 Root Cause Stack 而不是第一行表层包装错',
              '构造 < 20 行的最小复现（MRE），先把偶然变确定',
              '每次只改一个变量并先预测结果，修复后补回归测试',
            ],
          },
          right: {
            title: '散弹枪式瞎改（Shotgun Debugging）',
            items: [
              '一次改五个文件然后跑测试，不知道究竟哪一行生效',
              '加宽泛 `try { ... } catch {}` 吞掉异常假装“不报错了”',
              '只在生产抓瞎而不先在单测复现场景',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式红线：永远不要通过静默 `catch (err) { return null; }` “消除报错”。把错误吞掉后程序看似继续跑了，实则会把脏数据、空状态一路传染到财务入账或权限校验模块，让原本秒级能抓的 BUG 变成数周后查无可查的静默灾难。',
        },
      ],
    },
    {
      id: 'incident-silent-bug',
      kind: 'incident',
      title: '事故定位：读懂堆栈与二分排查线上导入失败',
      prompt:
        '某批量导数任务在处理 500 条订单时半途失败，以下指标日志怎样指导你最小代价抓出坏数据？',
      service: 'order-importer-worker',
      metrics: [
        { label: '单批大小', value: '500 rows', tone: 'ok' },
        { label: '重试次数', value: '4x failed', tone: 'error' },
        { label: 'Trace Span', value: 'parseAmount -> NaN', tone: 'warn' },
      ],
      logs: [
        { time: '14:01:02', level: 'INFO', message: 'Processing batch [0..499]' },
        {
          time: '14:01:03',
          level: 'ERROR',
          message: 'TypeError: Cannot write NaN into DECIMAL column total_cents',
        },
        {
          time: '14:01:03',
          level: 'ERROR',
          message: 'at normalizeRow (importer.ts:44) <- at processBatch (importer.ts:89)',
        },
      ],
      options: [
        {
          id: 'opt-mre-bisect',
          label:
            '在本地用前 250 / 后 250 行对半切分这批数据定位触发 NaN 的异常行字段格式，构造单行 MRE 单测再修 normalizeRow',
          feedback:
            '标准工程做法！最多 9 次切半就能锁死具体那一行畸形金额字符串，还能永久留成回归单测。',
        },
        {
          id: 'opt-swallow',
          label: '把 normalizeRow 套个 try/catch 遇错返回 0 块钱继续入库',
          feedback: '这会导致原本应该拒绝的脏订单静默按 0 元入账成交，造成严重资金损失！',
        },
      ],
      answer: 'opt-mre-bisect',
    },
    {
      id: 'code-first-bad-commit',
      kind: 'code',
      title: '动手实现：自动化 Git Bisect / 坏版本二分定位器',
      prompt:
        '假设数组索引 `0 .. n-1` 代表按时间排列的版本号，前段版本全部健康，从某次提交下标 `first_bad` 开始往后全部触发报错（单调性：`is_bad(v) == True` 则后续均 `True`）。请实现 `find_first_bad(n, is_bad)` / `findFirstBad(n, isBad)` 在 $O(\\log n)$ 步内返回第一个坏版本的索引；若全部版本健康则返回 `-1`。测试会在版本总数 100 万时统计你调用 `is_bad` 的次数，线性遍历一定会超时或被断言拦截！',
      hints: [
        '保持闭区间 [lo, hi] = [0, n - 1]，答案初始化为 -1。',
        '每次取 mid = (lo + hi) // 2：如果 is_bad(mid) 为真，记录 ans = mid 并向左半区继续找更早的坏版本 hi = mid - 1；否则说明 mid 及以前都好，向右找 lo = mid + 1。',
      ],
      python: {
        starter: `def find_first_bad(n: int, is_bad) -> int:
    # TODO: 必须使用 O(log n) 二分查找，不能从 0 线性遍历！
    return -1
`,
        tests: `calls = 0
def check_7(v: int) -> bool:
    global calls
    calls += 1
    return v >= 7

assert find_first_bad(10, check_7) == 7
assert calls <= 6, f"too many calls for n=10: {calls}"

calls = 0
def check_large(v: int) -> bool:
    global calls
    calls += 1
    return v >= 789123

assert find_first_bad(1_000_000, check_large) == 789123
assert calls <= 25, f"must be O(log n), called {calls} times!"

assert find_first_bad(5, lambda _v: False) == -1
assert find_first_bad(5, lambda _v: True) == 0
`,
        solution: `def find_first_bad(n: int, is_bad) -> int:
    lo, hi = 0, n - 1
    ans = -1
    while lo <= hi:
        mid = lo + (hi - lo) // 2
        if is_bad(mid):
            ans = mid
            hi = mid - 1
        else:
            lo = mid + 1
    return ans
`,
      },
      js: {
        starter: `function findFirstBad(n, isBad) {
  // TODO: 使用 O(log n) 二分查找首个坏提交索引
  return -1;
}
`,
        tests: `let calls = 0;
if (findFirstBad(10, (v) => { calls++; return v >= 7; }) !== 7) {
  throw new Error('Expected first bad version 7');
}
if (calls > 6) throw new Error('Expected <= 6 calls for n=10, got ' + calls);

calls = 0;
if (findFirstBad(1000000, (v) => { calls++; return v >= 789123; }) !== 789123) {
  throw new Error('Expected 789123');
}
if (calls > 25) throw new Error('Linear scan forbidden! calls=' + calls);

if (findFirstBad(5, () => false) !== -1) throw new Error('Expected -1 when all good');
if (findFirstBad(5, () => true) !== 0) throw new Error('Expected 0 when all bad');
`,
        solution: `function findFirstBad(n, isBad) {
  let lo = 0;
  let hi = n - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (isBad(mid)) {
      ans = mid;
      hi = mid - 1;
    } else {
      lo = mid + 1;
    }
  }
  return ans;
}
`,
      },
    },
    {
      id: 'recall-debug',
      kind: 'recall',
      title: '遮蔽回忆：系统排障思维清单',
      prompt: '关闭上方讲解，回答以下排障习惯原则：',
      checklist: [
        '为什么说构造最小可复现案例（MRE）能把数小时漫无目的试错压缩到几分钟？',
        '二分查找抓第一条坏提交依赖于数据的什么前置性质（单调性）？',
      ],
    },
    {
      id: 'transfer-flaky',
      kind: 'transfer',
      title: '跨情境迁移：排查单测单独跑能过、全量跑随机挂的问题',
      scenario:
        '你的单元测试 `test B` 单独运行每次全绿，只要和 `test A` 在同一个进程连跑就会间歇失败。',
      prompt: '哪个假说与验证顺序最科学？',
      options: [
        {
          id: 'opt-shared-state',
          label:
            'test A 污染了全局模块变量/IndexedDB/定时器未清理，按二分法把与 B 同跑的用例减半迅速锁定污染源 A，然后加 afterEach 清理',
          feedback: '典型并发/共享状态污染！最小组合 `[A, B]` 就是最好的 MRE。',
        },
        {
          id: 'opt-retry-3x',
          label: '给 CI 加上 retry: 3 重试三次掩盖过去',
          feedback: '重试只能短期掩盖真实状态泄漏，最终会在某个无关 PR 突然大面积爆发！',
        },
      ],
      answer: 'opt-shared-state',
    },
  ],
  review: {
    prompt: '回顾定位 Bug 的两件利器：',
    checklist: ['MRE 剥离无关上下文', '二分缩小坏数据与坏提交范围'],
    questions: [
      {
        id: 'q-stack-direction',
        prompt: '遇到一串报错调用栈和外层包装异常时，优先盯紧哪一部分？',
        options: [
          {
            id: 'a-root',
            label: '最早抛出的 Root Cause 堆栈行与触发它的原始输入上下文',
            feedback: '准确！表层通常只是调用链被动熔断包装。',
          },
          {
            id: 'a-last',
            label: '随便看最后一行通用框架报错信息就行',
            feedback: '通用外层信息往往隐藏了真正在业务文件出错的那一行。',
          },
        ],
        answer: 'a-root',
      },
      {
        id: 'q-log2',
        prompt: '排查 4096 条混杂坏数据的日志，每次挑一半切出复现，最多需要切分几次？',
        options: [
          {
            id: 'a-12',
            label: '12 次（2^12 = 4096）',
            feedback: '精准掌握 $O(\\log N)$ 指数级加速威力！',
          },
          {
            id: 'a-2048',
            label: '2048 次',
            feedback: '这是把数据集分成两半后依然线性扫了一半的算法。',
          },
        ],
        answer: 'a-12',
      },
    ],
  },
  evidence: {
    task: '完成 O(log n) 坏版本二分定位双语代码并通过呼叫次数上界断言。',
    checklist: ['Python / JS 二分定位测试 calls <= 25 通过', '形成出现异常先找 MRE 再改代码的纪律'],
  },
  sources: ['mit-missing-semester', 'pro-git'],
  updatedAt: '2026-12-17',
};

export default lesson;
