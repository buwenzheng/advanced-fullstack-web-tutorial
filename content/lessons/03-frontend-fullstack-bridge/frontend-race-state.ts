import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'frontend-race-state',
  scenario:
    '用户在搜索框里快速敲下 `"r"` 后立刻补全成 `"react"`。第一次发出的 `"r"` 请求正好碰到网络抖动花了 800ms，而第二次 `"react"` 请求 100ms 就抢先回来了——屏幕上刚亮出漂亮的 React 结果，0.7 秒后迟到的 `"r"` 回包一声不响地 `setResults(data)`，把画面直接覆盖成了风马牛不相及的 `"ruby / rust"`！',
  objectives: [
    {
      text: '看懂异步网络响应不按发起顺序返回的真相，以及“仅靠防抖（Debounce）+ 布尔标志”为什么挡不住乱序竞态',
      evidence:
        '在 `ui-state-machine` 模拟器复现 800ms vs 100ms 幽灵覆盖，并用 AbortController 消除错乱',
    },
    {
      text: '识别前端闭包里的过期变量（Stale Closure）竞态缺陷，写出带有明确取消与请求版本号守卫的状态机',
      evidence:
        '在 PR Diff 中秒抓因捕获旧 state 导致守卫失效的 Stale Closure Bug，并跑通 Py/JS 双轨 RequestRaceGuard',
    },
  ],
  activities: [
    {
      id: 'predict-race-order',
      kind: 'predict',
      title: '先猜一猜：加了 300ms 防抖之后，为什么旧请求还是会覆盖新结果？',
      prompt:
        '你给搜索框加了 300ms 防抖（Debounce）。用户先输入 `"react"` 停顿了 400ms 触发请求 #1（今天服务端很卡，耗时 1200ms）；用户等不及改敲成 `"vue"` 又停顿了 400ms 触发请求 #2（耗时 100ms）。如果两个请求都只写了 `setResults(await fetch(...))`，t=1700ms 时画面显示什么？',
      options: [
        {
          id: 'opt-vue',
          label: '一定显示 "vue"，因为防抖已经保证两次请求顺序发射',
          feedback:
            '先发射不代表先到达！防抖只减少了请求次数，完全管不住两波已发出去的请求在网络/数据库里谁快谁慢。',
        },
        {
          id: 'opt-stale-react',
          label:
            '请求 #2 ("vue") 在 900ms 先显示，随后 1600ms 时迟到的请求 #1 ("react") 覆盖屏幕，输入框写着 "vue" 底下却显示 "react"！',
          feedback:
            '完全正确！防抖治频次，不治乱序；只要没取消旧请求或校验请求版本号，慢响应晚到就必然制造“图文不符”的幽灵覆盖。',
        },
        {
          id: 'opt-browser-cancel',
          label: '浏览器底层 fetch 会自动取消同一个 URL 的旧请求，不会发生覆盖',
          feedback:
            '原生 fetch 绝不会自作主张取消在途请求，必须由你显式传入 AbortController.signal。',
        },
      ],
      answer: 'opt-stale-react',
    },
    {
      id: 'explain-race-state',
      kind: 'explain',
      title: '机制拆解：用“取消信号 + 单调版本号状态机”封杀过期响应',
      blocks: [
        {
          type: 'text',
          text: '把发异步请求想象成点外卖改主意：你 12:00 点了一碗慢吞吞的麻辣烫（40 分钟送达）；12:05 改主意换点了一份快餐沙拉（10 分钟送达）。12:15 沙拉到了摆上桌，结果 12:40 麻辣烫骑手进来**一巴掌把桌上的沙拉扫掉换成了麻辣烫**——这就是裸写 `fetch().then(setData)` 的竞态惨案！解法只有两条硬防线：**第一道（真取消）：发新单时用 `AbortController` 告诉旧单“别送了”；第二道（版本号守卫）：上菜前永远核对单号是不是最新那一单，不是就原封扔掉**。',
        },
        {
          type: 'flow',
          caption: '防乱序请求状态机的标准流转',
          nodes: [
            '用户触发新查询 -> reqId += 1，并调用 prevController.abort()',
            '新建 AbortController 发起 fetch(url, { signal })',
            '收到响应/报错 -> 先判 signal.aborted 与 reqId === latestReqId',
            '匹配才允许落盘更新 UI；过期响应与 AbortError 静默丢弃',
          ],
        },
        {
          type: 'code',
          lang: 'ts',
          caption:
            '典型实战组合：cleanup 里同步 abort() + 忽略正常的 AbortError + 禁止用过期闭包变量比对版本',
          code: `// 在组件/Effect 内部使用 AbortController + 递增序号守卫
const latestIdRef = { current: 0 };
let activeController: AbortController | null = null;

async function search(query: string) {
  activeController?.abort();
  const controller = new AbortController();
  activeController = controller;
  const myId = ++latestIdRef.current;

  try {
    const res = await fetch('/api/search?q=' + encodeURIComponent(query), {
      signal: controller.signal,
    });
    const data = await res.json();
    if (myId === latestIdRef.current) setItems(data);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return; // 主动取消不是错误！
    if (myId === latestIdRef.current) setError('网络异常，请重试');
  }
}`,
        },
        {
          type: 'compare',
          left: {
            title: '仅防抖 / 布尔变量堆砌',
            items: [
              'Debounce 只省流量，挡不住先发后到的慢响应',
              'isLoading + isError 布尔组合容易出现“既 loading 又报错”非法态',
              'stale 的 finally { setLoading(false) } 会提前关掉新请求的转圈',
            ],
          },
          right: {
            title: 'AbortController + 状态机 / 版本守卫',
            items: [
              '物理掐断过期请求传输，省带宽又消乱序',
              '枚举状态 idle / loading / success / error 互斥清晰',
              'catch 中识别 AbortError，绝不把正常取消误报成红字错误',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：1）**警惕 Stale Closure（过期闭包）陷阱**：如果在函数/组件每次渲染的局部变量里写了 `const snap = version; setVersion(snap + 1); ... if (version === snap)`，由于异步回调里读到的 `version` 永远是当时锁死在闭包里的旧值，`version === snap` 会 **100% 恒成立**，版本号守卫形同虚设！必须使用可变容器（`ref.current`）或 effect cleanup 闭包标记（`let cancelled = false`）；2）**客户端 `abort()` 不等于后端回滚**：对支付/扣款等 `POST` 写请求，浏览器断连后服务端可能已经收包落库了，写操作防重必须配合幂等键或禁止中途重发。',
        },
      ],
    },
    {
      id: 'sim-ui-state-machine',
      kind: 'simulator',
      title: '动手复现：800ms 旧响应覆盖 100ms 新结果 vs AbortController 拦截',
      simulator: 'ui-state-machine',
      presetId: 'race-guarded',
      failureMode: 'race-stale-overwrite',
      prompt:
        '在默认开启的「故障注入：裸 fetch 乱序覆盖」模式下点击「重现快敲搜索乱序响应 (800ms vs 100ms)」，观察 t=800ms 时画面如何被旧词 `"r"` 反向污染；然后切换到「常态 AbortController 护航」再次触发，看清 `abort(#1)` 如何稳住 `"react"` 画面。',
      explorationGoal:
        '验证乱序响应的时间线差异并记录模拟快照到笔记，明确 AbortError 应静默忽略而不污染状态机。',
    },
    {
      id: 'diff-stale-closure-race',
      kind: 'diff',
      title: '30 秒 PR Diff 排雷：抓出“永远为真”的 Stale Closure 假守卫',
      prompt:
        '下面这段代码自称加上了请求版本号防竞态，但测试同学快速切换筛选条件时，屏幕依然频繁闪烁旧结果。找出埋有“过期闭包（Stale Closure）”缺陷的代码块：',
      prTitle: 'fix(search): guard out-of-order responses with version check',
      hunks: [
        {
          id: 'hunk-abort-cleanup',
          file: 'src/hooks/useSearchPanel.ts',
          header: '@@ -10,6 +10,9 @@ export function useSearchPanel() {',
          lines: [
            { op: 'ctx', text: '  const [items, setItems] = useState<string[]>([]);' },
            { op: 'ctx', text: '  const [version, setVersion] = useState(0);' },
            { op: 'add', text: '  const latestRef = useRef(0);' },
          ],
          feedback: '状态声明和引入 useRef 容器本身没有问题（问题在于下面竟然没用它！）。',
        },
        {
          id: 'hunk-stale-closure-check',
          file: 'src/hooks/useSearchPanel.ts',
          header: '@@ -22,8 +25,11 @@ export function useSearchPanel() {',
          lines: [
            { op: 'ctx', text: '  async function runFilter(keyword: string) {' },
            { op: 'add', text: '    const snapVersion = version;' },
            { op: 'add', text: '    setVersion(snapVersion + 1);' },
            { op: 'add', text: '    const rows = await fetchFilterResults(keyword);' },
            { op: 'add', text: '    if (version === snapVersion) setItems(rows);' },
            { op: 'ctx', text: '  }' },
          ],
          feedback:
            '精准抓到经典的 Stale Closure 竞态缺陷！`version` 是本次渲染/调用周期捕获的局部 const 变量，调用 `setVersion(snapVersion + 1)` 不会改变当前函数闭包里的 `version`。等 `await` 返回时 `version === snapVersion` 永远为 `true`！哪怕后面又点了三次新查询，旧请求照样通过检查直接覆盖画面。必须改用 `const myId = ++latestRef.current;` 并比对 `myId === latestRef.current`！',
        },
        {
          id: 'hunk-abort-ignore',
          file: 'src/hooks/useSearchPanel.ts',
          header: '@@ -35,6 +41,8 @@ export function useSearchPanel() {',
          lines: [
            { op: 'ctx', text: '  function isAbortError(err: unknown): boolean {' },
            {
              op: 'add',
              text: '    return err instanceof DOMException && err.name === "AbortError";',
            },
            { op: 'ctx', text: '  }' },
          ],
          feedback: 'AbortError 判定辅助函数逻辑准确。',
        },
      ],
      buggyHunk: 'hunk-stale-closure-check',
    },
    {
      id: 'code-race-guard',
      kind: 'code',
      title: '动手实现：防乱序请求状态机守卫（Python / JS 双轨）',
      prompt:
        '请实现 `RequestRaceGuard` 状态机：1）初始 `status="idle"`、`query=""`、`data=None/null`、`error=None/null`、`active_id/activeId=0`；2）`begin(query)` 递增 `active_id` 令所有旧请求立刻失效，置 `status="loading"`、`query=query`、`error=None/null`，返回新分配的 `req_id`；3）`resolve(req_id, data)` 仅当 `req_id == active_id` 且 `status == "loading"` 时落盘 `data` 并转为 `"success"` 返回 `True/true`，否则静默丢弃返回 `False/false`；4）`reject(req_id, message, is_abort=False)` 当 `is_abort` 为真、或 `req_id != active_id`、或当前不在 `"loading"` 时一律忽略并返回 `False/false`（绝不能把取消或旧错误覆盖当前界面！），否则记录 `error=message` 并转为 `"error"` 返回 `True/true`；5）`cancel()` 递增 `active_id` 使在途请求全数作废并回到 `"idle"`。',
      hints: [
        '核心不变量就一句：`req_id == self.active_id and self.status == "loading"`。一旦发起新请求（`begin`）或主动取消（`cancel`），`active_id` 都会立刻自增 1，所有早先的 `req_id` 永远不再匹配！',
        '别忘了 `reject(..., is_abort=True)` 时直接返回 `False/false`，绝对不要改写 `self.status` 为 `"error"`。',
        '`snapshot()` 需返回包含 `status`、`query`、`data`、`error` 以及 `active_id`（JS 为 `activeId`）的纯字典/对象，方便单元测试核对完整状态机。',
      ],
      python: {
        starter: `class RequestRaceGuard:
    def __init__(self) -> None:
        self.status = "idle"
        self.query = ""
        self.data: object = None
        self.error: str | None = None
        self.active_id = 0

    def begin(self, query: str) -> int:
        # TODO: 递增 active_id 并进入 loading 状态
        self.status = "loading"
        self.query = query
        return 1

    def resolve(self, req_id: int, data: object) -> bool:
        # TODO: 仅接收最新在途请求的响应（下面反例未校验 req_id）
        self.status = "success"
        self.data = data
        return True

    def reject(self, req_id: int, message: str, is_abort: bool = False) -> bool:
        # TODO: 忽略 AbortError 与过期请求报错
        self.status = "error"
        self.error = message
        return True

    def cancel(self) -> None:
        # TODO: 使当前所有在途请求作废并回到 idle
        self.status = "idle"

    def snapshot(self) -> dict[str, object]:
        return {
            "status": self.status,
            "query": self.query,
            "data": self.data,
            "error": self.error,
            "active_id": self.active_id,
        }
`,
        tests: `guard = RequestRaceGuard()
r1 = guard.begin("r")
r2 = guard.begin("react")
assert r2 > r1

assert guard.resolve(r2, ["react hooks"]) is True
assert guard.snapshot()["status"] == "success"
assert guard.snapshot()["data"] == ["react hooks"]

# stale slow response r1 arrives after r2 finished -> MUST be ignored
assert guard.resolve(r1, ["ruby", "rust"]) is False
assert guard.snapshot()["data"] == ["react hooks"]
assert guard.snapshot()["query"] == "react"

# stale failure from r1 -> MUST NOT overwrite success state
assert guard.reject(r1, "500 Internal Error", False) is False
assert guard.snapshot()["status"] == "success"
assert guard.snapshot()["error"] is None

# abort error on active request must NOT trigger error UI
r3 = guard.begin("vue")
assert guard.reject(r3, "AbortError", True) is False
assert guard.snapshot()["status"] == "loading"
assert guard.snapshot()["error"] is None

# genuine non-abort error on active request transitions to error
assert guard.reject(r3, "Network down", False) is True
assert guard.snapshot()["status"] == "error"
assert guard.snapshot()["error"] == "Network down"
assert guard.resolve(r3, ["late"]) is False

# cancel invalidates in-flight request
r4 = guard.begin("svelte")
guard.cancel()
assert guard.snapshot()["status"] == "idle"
assert guard.resolve(r4, ["svelte"]) is False
`,
        solution: `class RequestRaceGuard:
    def __init__(self) -> None:
        self.status = "idle"
        self.query = ""
        self.data: object = None
        self.error: str | None = None
        self.active_id = 0

    def begin(self, query: str) -> int:
        self.active_id += 1
        self.status = "loading"
        self.query = query
        self.error = None
        return self.active_id

    def resolve(self, req_id: int, data: object) -> bool:
        if req_id != self.active_id or self.status != "loading":
            return False
        self.status = "success"
        self.data = data
        self.error = None
        return True

    def reject(self, req_id: int, message: str, is_abort: bool = False) -> bool:
        if is_abort or req_id != self.active_id or self.status != "loading":
            return False
        self.status = "error"
        self.error = message
        return True

    def cancel(self) -> None:
        self.active_id += 1
        self.status = "idle"
        self.error = None

    def snapshot(self) -> dict[str, object]:
        return {
            "status": self.status,
            "query": self.query,
            "data": self.data,
            "error": self.error,
            "active_id": self.active_id,
        }
`,
      },
      js: {
        starter: `class RequestRaceGuard {
  constructor() {
    this.status = 'idle';
    this.query = '';
    this.data = null;
    this.error = null;
    this.activeId = 0;
  }

  begin(query) {
    // TODO: 递增 activeId 并置为 loading
    this.status = 'loading';
    this.query = query;
    return 1;
  }

  resolve(reqId, data) {
    // TODO: 仅接收最新在途请求的响应（下面反例未校验 reqId）
    this.status = 'success';
    this.data = data;
    return true;
  }

  reject(reqId, message, isAbort = false) {
    // TODO: 忽略 AbortError 与过期请求报错
    this.status = 'error';
    this.error = message;
    return true;
  }

  cancel() {
    // TODO: 使在途请求失效并回到 idle
    this.status = 'idle';
  }

  snapshot() {
    return {
      status: this.status,
      query: this.query,
      data: this.data,
      error: this.error,
      activeId: this.activeId,
    };
  }
}
`,
        tests: `const guard = new RequestRaceGuard();
const r1 = guard.begin('r');
const r2 = guard.begin('react');
if (!(r2 > r1)) throw new Error('reqId must strictly increase');

if (guard.resolve(r2, ['react hooks']) !== true) throw new Error('r2 resolve should succeed');
if (guard.snapshot().status !== 'success') throw new Error('expected success status');
if (guard.snapshot().data[0] !== 'react hooks') throw new Error('expected react hooks');

if (guard.resolve(r1, ['ruby', 'rust']) !== false) throw new Error('stale r1 must be ignored');
if (guard.snapshot().data[0] !== 'react hooks' || guard.snapshot().query !== 'react') {
  throw new Error('stale response overwrote latest UI');
}

if (guard.reject(r1, '500 Internal Error', false) !== false) {
  throw new Error('stale rejection must be ignored');
}
if (guard.snapshot().status !== 'success' || guard.snapshot().error !== null) {
  throw new Error('stale error clobbered success state');
}

const r3 = guard.begin('vue');
if (guard.reject(r3, 'AbortError', true) !== false) throw new Error('abort must be ignored');
if (guard.snapshot().status !== 'loading' || guard.snapshot().error !== null) {
  throw new Error('abort turned UI into error');
}

if (guard.reject(r3, 'Network down', false) !== true) throw new Error('real error must apply');
if (guard.snapshot().status !== 'error' || guard.snapshot().error !== 'Network down') {
  throw new Error('expected error snapshot');
}
if (guard.resolve(r3, ['late']) !== false) throw new Error('cannot resolve after error');

const r4 = guard.begin('svelte');
guard.cancel();
if (guard.snapshot().status !== 'idle') throw new Error('expected idle after cancel');
if (guard.resolve(r4, ['svelte']) !== false) throw new Error('cancelled req must be rejected');
`,
        solution: `class RequestRaceGuard {
  constructor() {
    this.status = 'idle';
    this.query = '';
    this.data = null;
    this.error = null;
    this.activeId = 0;
  }

  begin(query) {
    this.activeId += 1;
    this.status = 'loading';
    this.query = query;
    this.error = null;
    return this.activeId;
  }

  resolve(reqId, data) {
    if (reqId !== this.activeId || this.status !== 'loading') {
      return false;
    }
    this.status = 'success';
    this.data = data;
    this.error = null;
    return true;
  }

  reject(reqId, message, isAbort = false) {
    if (isAbort || reqId !== this.activeId || this.status !== 'loading') {
      return false;
    }
    this.status = 'error';
    this.error = message;
    return true;
  }

  cancel() {
    this.activeId += 1;
    this.status = 'idle';
    this.error = null;
  }

  snapshot() {
    return {
      status: this.status,
      query: this.query,
      data: this.data,
      error: this.error,
      activeId: this.activeId,
    };
  }
}
`,
      },
    },
    {
      id: 'recall-race-state',
      kind: 'recall',
      title: '遮蔽回忆：不用参考代码讲透竞态与闭包防线',
      prompt: '开启遮蔽开关，检查自己能否不用提醒说清下面三个要点：',
      checklist: [
        '为什么说 Debounce（防抖）只能省请求数，却绝对消除不了先发后到的乱序覆盖？',
        '用局部 state 变量 `if (version === snap)` 为什么会在异步函数里失效？怎么改才有效？',
        '为什么在 `catch` 块里必须特判 `AbortError`，以及为什么不能靠 `abort()` 回滚服务端写操作？',
      ],
    },
    {
      id: 'transfer-tab-switch',
      kind: 'transfer',
      title: '跨情境迁移：Tab 快速切换后旧请求的 finally 关掉了新转圈',
      scenario:
        '用户点开「账单统计」Tab（慢请求 2 秒，随后报 `500` 错），0.1 秒后马上切去「个人资料」Tab（正在发请求，处于 loading）。如果代码在 `finally { setLoading(false); }` 和 `catch { setError("失败"); }` 里都没核对当前 Tab / 请求序号，会出现什么灾难？',
      prompt: '下面哪个状态机改进方案最精准？',
      options: [
        {
          id: 'opt-cleanup-seq',
          label:
            '切走 Tab 时立即 abort 旧请求并在组件/Effect cleanup 递增版本号，所有 setData / setError / setLoading(false) 必须校验版本号仍为最新才允许执行',
          feedback:
            '滴水不漏！这不仅防止旧成功数据覆盖新 Tab，也防止旧请求出错时的 catch 和 finally 破坏新 Tab 的 loading 态或弹假错误！',
        },
        {
          id: 'opt-hide-spinner',
          label: '把 loading 转圈图标彻底删掉，用户就看不出状态错乱了',
          feedback: '掩盖 loading 图标依然阻挡不了旧 error 和旧数据覆写进新 Tab 视图！',
        },
      ],
      answer: 'opt-cleanup-seq',
    },
  ],
  review: {
    prompt: '离开本课前复核两条前端异步状态铁律：',
    checklist: [
      '发新请求/切页卸载时必做 AbortController.abort() + 请求序号双保险',
      '互斥状态机与 AbortError 特判取代零散布尔标志',
    ],
    questions: [
      {
        id: 'q-abort-error',
        prompt:
          '使用 `AbortController` 主动取消了上一轮搜索请求后，该旧请求的 `fetch()` Promise 会怎样？',
        options: [
          {
            id: 'a-reject-abort',
            label: '该 Promise 会以 AbortError 拒绝（reject），必须在 catch 中识别并静默忽略',
            feedback:
              '精准！如果忘了在 catch 里判断 `err.name === "AbortError"`，用户每快速多敲一个字，屏幕就会闪一下红字报错！',
          },
          {
            id: 'a-silent-resolve',
            label: '它会静默 resolve 返回 null，不会进入 catch 分支',
            feedback:
              'Fetch 规范明确规定主动中断会抛出 `DOMException`（`name === "AbortError"`）走 reject 分支。',
          },
        ],
        answer: 'a-reject-abort',
      },
      {
        id: 'q-stale-closure',
        prompt:
          '在异步回调里想比较“本次响应是不是最新发出的请求”，下面哪种做法会掉进 Stale Closure 陷阱？',
        options: [
          {
            id: 'a-local-const',
            label:
              '在当次执行/渲染闭包里捕获 const seq = stateSeq，await 之后还拿 stateSeq 与 seq 比较',
            feedback:
              '完全命中！局部变量在当前闭包里永不更新，必须改用可变引用（如 ref.current）或 cleanup 标记变量。',
          },
          {
            id: 'a-ref-or-cleanup',
            label: '每次请求自增 mutableRef.current 并比对 myId === mutableRef.current',
            feedback: '可变引用读的是实时最新值，恰恰是避开 Stale Closure 的标准做法。',
          },
        ],
        answer: 'a-local-const',
      },
    ],
  },
  evidence: {
    task: '在 `ui-state-machine` 模拟器对比乱序覆盖与 AbortController 防护，完成 Stale Closure Diff 审查并跑通双语 `RequestRaceGuard`。',
    checklist: [
      '保存 `ui-state-machine` 模拟器乱序与防护对比快照到笔记',
      '双语 RequestRaceGuard 通过乱序返回、过期报错、AbortError 忽略与 cancel 测试',
    ],
  },
  sources: ['mdn-fetch-abort', 'mdn-http'],
  updatedAt: '2026-12-17',
};

export default lesson;
