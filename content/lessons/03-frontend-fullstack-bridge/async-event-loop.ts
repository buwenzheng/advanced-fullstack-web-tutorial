import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'async-event-loop',
  scenario:
    '你的全栈看板平时几百人同时在线刷数据丝滑无比。直到昨天有人加了一个“同步导出百万行 CSV”小函数（或在前端主线程写了个死算斐波那契的循环）跑了 3 秒——瞬间全站所有用户的登录、心跳转跳检查 `/healthz` 和页面按钮点击全部像冻住一样，负载均衡紧接着报出一大片 `504 Gateway Timeout`！',
  objectives: [
    {
      text: '掌握调用栈、微任务队列与宏任务队列的精确调度顺序，看清同步阻塞与微任务饥饿的机理',
      evidence:
        '在 `event-loop` 模拟器逐帧推演常态调度与 3 秒同步冻死故障，并用 Py/JS 双语实现双队列调度引擎',
    },
    {
      text: '区分 I/O 密集与 CPU 密集任务的正确防阻塞边界，避免把重计算丢进事件循环主线程',
      evidence:
        '在真实监控与日志事故中准确定位单线程 Event Loop 饥饿，并识别 Python asyncio 里的等价踩坑',
    },
  ],
  activities: [
    {
      id: 'predict-loop-order',
      kind: 'predict',
      title: '先猜一猜：setTimeout(..., 0) 和 Promise.then 到底谁先插队？',
      prompt: '不查资料凭直觉预测，下面这段 JS 在浏览器或 Node 控制台会按什么顺序输出？',
      code: `console.log('A: sync');
setTimeout(() => console.log('B: timeout 0'), 0);
Promise.resolve().then(() => console.log('C: promise'));
console.log('D: sync end');`,
      options: [
        {
          id: 'opt-abcd',
          label: 'A -> B -> C -> D',
          feedback:
            '错觉在于以为 `setTimeout(..., 0)` 会“立刻原地插队”。任何异步回调都得等当前同步调用栈全部跑完后才能开始排队。',
        },
        {
          id: 'opt-adbc',
          label: 'A -> D -> B -> C',
          feedback:
            '同步代码先跑完 `A -> D` 没错，但别忘了 `Promise.then` 进的是微任务队列，而 `setTimeout` 进的是宏任务队列——微任务要抢在宏任务前先排空！',
        },
        {
          id: 'opt-adcb',
          label: 'A -> D -> C -> B',
          feedback:
            '完全正确！同步调用栈清空（A、D）后，事件循环必须先把微任务队列全部抽干（C），才会去宏任务队列取下一条执行（B）。',
        },
      ],
      answer: 'opt-adcb',
    },
    {
      id: 'explain-event-loop',
      kind: 'explain',
      title: '机制拆解：单收银台、VIP 加单（微任务）与普通取号（宏任务）',
      blocks: [
        {
          type: 'text',
          text: '把浏览器页面 JS 和 Node.js 后端想象成一家只有**1 个收银台（单线程 Call Stack）**的超快餐厅：之所以能同时招呼成千上万桌客人，靠的是“收银员从不傻等后厨炒菜（异步 I/O 非阻塞）”。但只要有**1 位客人在柜台前当场算 3 秒复杂数学题（同步 CPU 循环）**，整家店就得原地卡死 3 秒，后面排着的所有正常点单和健康检查全部饿死超时！',
        },
        {
          type: 'flow',
          caption: 'Event Loop 每一轮 Tick 的真实优先级铁律',
          nodes: [
            '1. 跑完当前同步调用栈（Call Stack 为空）',
            '2. 清空全部微任务队列（Promise.then，含中途新生成的微任务）',
            '3. 浏览器视时机重绘一帧画面（~16.6ms / 60fps）',
            '4. 从宏任务队列只取 1 个回调执行（setTimeout / I/O），随后回到第 2 步',
          ],
        },
        {
          type: 'code',
          lang: 'js',
          caption:
            '用 `Promise.resolve().then(heavySync)` 包一层并不能防阻塞——同步算力只要跑在主线程，照样冻死服务！',
          code: `// 错误安慰剂：微任务依然运行在唯一主线程上，照样冻结 3 秒
Promise.resolve().then(() => syncHeavyFib(45));

// 正确避险：拆片让出控制权（或把 CPU 重计算彻底移到 Web Worker / worker_threads）
async function processInChunks(items, handler) {
  for (let i = 0; i < items.length; i += 200) {
    items.slice(i, i + 200).forEach(handler);
    await new Promise((r) => setTimeout(r, 0)); // 退让到下一宏任务，给渲染和心跳喘息机会
  }
}`,
        },
        {
          type: 'compare',
          left: {
            title: '微任务队列（Microtask）',
            items: [
              'Promise.then / async-await 续体 / queueMicrotask',
              '当前栈一空必须全部排空（包括微任务里新加的微任务）',
              '若无限递归入队微任务，会永久饿死画面重绘与宏任务',
            ],
          },
          right: {
            title: '宏任务队列（Macrotask）',
            items: [
              'setTimeout / 网络 I/O 完成回调 / 用户点击事件',
              '每轮 Event Loop 只取队头 1 个，留出渲染窗口',
              '受主线程同步耗时直接连累，任意阻塞都会拖慢延迟',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：1）**I/O 密集靠异步，CPU 密集必离主线程**：等待数据库/网络适合 Event Loop，但图片转码、大 JSON 同步解析、bcrypt 同步哈希、同步文件 `readFileSync` 一旦放进热路径，就会触发全进程雪崩；必须移进 Web Worker、Node `worker_threads` 或独立工作队列；2）**千万别用分片 `setTimeout` 伪装成多核并发**：`setTimeout` 让步只能保住画面不卡死与心跳不超时，总计算时间还会略微变长（多出调度上下文开销），真正吃重算力要靠隔离 Worker 线程。',
        },
      ],
    },
    {
      id: 'sim-event-loop',
      kind: 'simulator',
      title: '逐帧推演：观察微任务清空铁律与 3 秒同步冻死事故',
      simulator: 'event-loop',
      presetId: 'loop-async-normal',
      failureMode: 'loop-cpu-block',
      prompt:
        '先点击「常态微/宏任务有序调度」并连续点击「单步推进 Tick」，看清 Tick 1~3 中 Promise 微任务如何抢在 setTimeout 前清空；再切回「故障注入：3 秒同步 CPU 冻死主线程」，观察一个阻塞调用如何拖垮全部健康检查。',
      explorationGoal:
        '对比常态下 microtask -> macrotask 的交替节奏，以及同步循环占用主线程时导致并发心跳全部 504 的全链路因果，并将观察快照记录到随堂笔记。',
    },
    {
      id: 'incident-event-loop-freeze',
      kind: 'incident',
      title: '线上事故排查：数据库明明很空闲，接口为何集体 504？',
      prompt: '结合以下容器监控与报错日志，定位全站突然集体超时的第一根因：',
      service: 'bff-gateway-node-01',
      metrics: [
        { label: 'Event Loop 阻塞延迟', value: '3,420 ms', tone: 'error' },
        { label: '单核 CPU 使用率', value: '100% (1/8 核跑满)', tone: 'error' },
        { label: 'DB 连接池活跃数', value: '2 / 20', tone: 'ok' },
        { label: 'HTTP 504 错误率', value: '84%', tone: 'error' },
      ],
      logs: [
        {
          time: '14:02:11',
          level: 'INFO',
          message: 'POST /api/reports/export-csv started for user_88 (rows=180000)',
        },
        {
          time: '14:02:14',
          level: 'WARN',
          message: 'Event loop blocked 3412ms in syncSerializeHugeCsv()',
        },
        {
          time: '14:02:14',
          level: 'ERROR',
          message: 'GET /healthz liveness probe timed out after 2000ms',
        },
        {
          time: '14:02:15',
          level: 'ERROR',
          message: 'upstream timed out (110: Connection timed out) for 412 concurrent requests',
        },
      ],
      options: [
        {
          id: 'opt-single-thread-starvation',
          label:
            '导出接口里的同步大循环占满了 Node 唯一主线程 3.4 秒，导致并发请求回调和 /healthz 探针根本排不上队',
          feedback:
            '精准定性！8 核机器只跑满 1 核 + DB 连接池空闲 + Event Loop Lag 飙高是典型的单线程主循环 CPU 饥饿铁证。应改成流式分块输出或丢进后台 Worker。',
        },
        {
          id: 'opt-db-exhausted',
          label: '数据库连接池只有 20 个太小了，立刻把连接池上限调到 200',
          feedback:
            '看指标：DB 连接池才用了 2 / 20，根本没排队！是 Node 进程卡在同步计算里，连去读数据库回包的机会都没有。',
        },
        {
          id: 'opt-wrap-promise',
          label:
            '只要把 syncSerializeHugeCsv 包进 Promise.resolve().then(...) 就能立刻解决并发阻塞',
          feedback:
            'Promise.then 只是延迟到本轮微任务队列执行，跑起来时照样在同一个主线程调用栈上死锁 3.4 秒！',
        },
      ],
      answer: 'opt-single-thread-starvation',
    },
    {
      id: 'code-event-loop-scheduler',
      kind: 'code',
      title: '动手实现：双队列事件循环调度器（Python / JS 双轨）',
      prompt:
        '请实现一个确定性的双队列事件循环 `EventLoopEngine`：1）`enqueue_micro(name, cb=None)` / `enqueueMicro(name, cb)` 把任务推进微任务队列；2）`enqueue_macro(name, cb=None)` / `enqueueMacro(name, cb)` 把任务推进宏任务队列；3）`run(max_steps=1000)` / `run(maxSteps = 1000)` 循环调度：每次**先彻底排空整个微任务队列**（含回调期间新追加的微任务），随后**仅取出 1 个宏任务**执行（然后立刻重新检查微任务队列，直到两队均空），记录并返回按实际执行顺序排列的 `name` 列表；4）若总步数超过 `max_steps`（防止无限微任务饥饿），必须主动抛出异常（Python 抛 `RuntimeError`，JS 抛 `Error`）。',
      hints: [
        '外层用 `while micro_queue or macro_queue:`；内层先用 `while micro_queue:` 把全部微任务清空，再紧接着用 `if macro_queue:` 只弹出 1 个宏任务（切忌写成 `while macro_queue:`！）。',
        '每执行 1 个任务就把计数器 `steps += 1`，先判断 `if steps > max_steps: raise RuntimeError(...)`，再记录任务 `name` 并安全调用回调 `if cb is not None: cb()`。',
        'Python 可用 `collections.deque` 做 `popleft()` 保证 O(1) 出队效率；JS 可用数组 `shift()` 或头部游标实现。',
      ],
      python: {
        starter: `from collections import deque


class EventLoopEngine:
    def __init__(self) -> None:
        self.micro_queue: deque[tuple[str, object]] = deque()
        self.macro_queue: deque[tuple[str, object]] = deque()
        self.executed: list[str] = []

    def enqueue_micro(self, name: str, cb: object = None) -> None:
        # TODO: 入队微任务
        pass

    def enqueue_macro(self, name: str, cb: object = None) -> None:
        # TODO: 入队宏任务
        pass

    def run(self, max_steps: int = 1000) -> list[str]:
        # TODO: 按“清空全部微任务 -> 仅取 1 个宏任务 -> 复检微任务”顺序调度，并防无限饥饿
        return []
`,
        tests: `engine = EventLoopEngine()

def on_m1() -> None:
    engine.enqueue_micro("m1-micro")
    engine.enqueue_macro("M3")

def on_u1() -> None:
    engine.enqueue_micro("u1-child")

engine.enqueue_macro("M1", on_m1)
engine.enqueue_macro("M2")
engine.enqueue_micro("u1", on_u1)

order = engine.run()
assert order == ["u1", "u1-child", "M1", "m1-micro", "M2", "M3"], f"unexpected order: {order}"

# microtask starvation protection
starved = EventLoopEngine()
def spin() -> None:
    starved.enqueue_micro("spin", spin)

starved.enqueue_micro("spin", spin)
raised = False
try:
    starved.run(max_steps=20)
except RuntimeError:
    raised = True
assert raised, "infinite microtask loop must raise RuntimeError when exceeding max_steps"
`,
        solution: `from collections import deque


class EventLoopEngine:
    def __init__(self) -> None:
        self.micro_queue: deque[tuple[str, object]] = deque()
        self.macro_queue: deque[tuple[str, object]] = deque()
        self.executed: list[str] = []

    def enqueue_micro(self, name: str, cb: object = None) -> None:
        self.micro_queue.append((name, cb))

    def enqueue_macro(self, name: str, cb: object = None) -> None:
        self.macro_queue.append((name, cb))

    def run(self, max_steps: int = 1000) -> list[str]:
        steps = 0
        while self.micro_queue or self.macro_queue:
            while self.micro_queue:
                steps += 1
                if steps > max_steps:
                    raise RuntimeError("Event loop microtask starvation limit exceeded")
                name, cb = self.micro_queue.popleft()
                self.executed.append(name)
                if callable(cb):
                    cb()
            if self.macro_queue:
                steps += 1
                if steps > max_steps:
                    raise RuntimeError("Event loop macrotask limit exceeded")
                name, cb = self.macro_queue.popleft()
                self.executed.append(name)
                if callable(cb):
                    cb()
        return list(self.executed)
`,
      },
      js: {
        starter: `class EventLoopEngine {
  constructor() {
    this.microQueue = [];
    this.macroQueue = [];
    this.executed = [];
  }

  enqueueMicro(name, cb) {
    // TODO: 入队微任务
  }

  enqueueMacro(name, cb) {
    // TODO: 入队宏任务
  }

  run(maxSteps = 1000) {
    // TODO: 先排空全部微任务，再执行 1 个宏任务，超过 maxSteps 抛 Error
    return [];
  }
}
`,
        tests: `const engine = new EventLoopEngine();
engine.enqueueMacro('M1', () => {
  engine.enqueueMicro('m1-micro');
  engine.enqueueMacro('M3');
});
engine.enqueueMacro('M2');
engine.enqueueMicro('u1', () => {
  engine.enqueueMicro('u1-child');
});

const order = engine.run();
const expected = ['u1', 'u1-child', 'M1', 'm1-micro', 'M2', 'M3'];
if (order.length !== expected.length || order.some((v, idx) => v !== expected[idx])) {
  throw new Error('unexpected order: ' + JSON.stringify(order));
}

const starved = new EventLoopEngine();
function spin() {
  starved.enqueueMicro('spin', spin);
}
starved.enqueueMicro('spin', spin);

let threw = false;
try {
  starved.run(20);
} catch {
  threw = true;
}
if (!threw) throw new Error('infinite microtask loop must throw Error');
`,
        solution: `class EventLoopEngine {
  constructor() {
    this.microQueue = [];
    this.macroQueue = [];
    this.executed = [];
  }

  enqueueMicro(name, cb) {
    this.microQueue.push({ name, cb });
  }

  enqueueMacro(name, cb) {
    this.macroQueue.push({ name, cb });
  }

  run(maxSteps = 1000) {
    let steps = 0;
    while (this.microQueue.length > 0 || this.macroQueue.length > 0) {
      while (this.microQueue.length > 0) {
        steps += 1;
        if (steps > maxSteps) {
          throw new Error('Event loop microtask starvation limit exceeded');
        }
        const task = this.microQueue.shift();
        this.executed.push(task.name);
        if (typeof task.cb === 'function') {
          task.cb();
        }
      }
      if (this.macroQueue.length > 0) {
        steps += 1;
        if (steps > maxSteps) {
          throw new Error('Event loop macrotask limit exceeded');
        }
        const task = this.macroQueue.shift();
        this.executed.push(task.name);
        if (typeof task.cb === 'function') {
          task.cb();
        }
      }
    }
    return [...this.executed];
  }
}
`,
      },
    },
    {
      id: 'recall-event-loop',
      kind: 'recall',
      title: '遮蔽回忆：不用参考图复述事件循环调度',
      prompt: '开启顶部遮蔽开关，确认自己能顺畅讲明以下三点：',
      checklist: [
        '执行完 1 个宏任务后，事件循环是直接拿第 2 个宏任务，还是先回头清空微任务队列？',
        '为什么无限递归入队 `Promise.then` 比普通同步死循环更阴险（既不立刻栈溢出，却能冻死整个界面）？',
        '面对 3 秒同步 CPU 计算，为什么放进 Promise 里没用，真正能卸载阻塞的解法是什么？',
      ],
    },
    {
      id: 'transfer-python-asyncio',
      kind: 'transfer',
      title: '跨情境迁移：Python FastAPI `async def` 里为什么不能写 `time.sleep`？',
      scenario:
        '后端同学写了 FastAPI 异步路由 `@app.get("/report") async def get_report(): time.sleep(5); return {"ok": True}`，结果一个请求进来，同进程里其他所有 `async def` 接口全跟着卡死 5 秒！',
      prompt: '把 JS Event Loop 的机理迁移到 Python `asyncio`，下面哪个解释最准确？',
      options: [
        {
          id: 'opt-blocking-loop',
          label:
            'asyncio 与 Node.js 一样靠单线程事件循环调度多个协程；同步的 time.sleep(5) 霸占整个事件循环线程不交出控制权，应改用 await asyncio.sleep(5) 或 asyncio.to_thread',
          feedback:
            '一通百通！无论 JS 还是 Python asyncio，只要协程/事件循环线程里调用了同步阻塞函数或 CPU 长循环，就会连坐卡死整个进程上的全部并发协程。',
        },
        {
          id: 'opt-python-gil-ignore',
          label: '因为 FastAPI 会为每个 async def 自动创建系统进程，只是 5 秒太长了',
          feedback:
            '刚好相反！`async def` 全部协程默认挤在同一个工作进程的单条事件循环线程上协作切换。',
        },
      ],
      answer: 'opt-blocking-loop',
    },
  ],
  review: {
    prompt: '离开本课前锁定事件循环的两条运行规律：',
    checklist: [
      '同步调用栈 -> 清空全部微任务 ->（渲染）-> 取 1 条宏任务 -> 复清微任务',
      '同步 CPU 长循环与同步 I/O（如 readFileSync / time.sleep）绝不能跑在事件循环热路径上',
    ],
    questions: [
      {
        id: 'q-micro-drain',
        prompt:
          '宏任务回调 `cb1` 运行途中注册了一个新的 `Promise.then(u1)`，此时宏任务队列里还排着 `cb2`。接下来谁先运行？',
        options: [
          {
            id: 'a-u1-first',
            label: '微任务 u1 先运行，直到微任务队列再次彻底清空才轮到 cb2',
            feedback: '完全正确！微任务永远抢在下一个宏任务（以及浏览器下一次重绘）之前全数排空。',
          },
          {
            id: 'a-cb2-first',
            label: 'cb2 先运行，u1 等所有宏任务跑完再统一执行',
            feedback: '不对，每个宏任务结束都会触发一次微任务队列排空检查。',
          },
        ],
        answer: 'a-u1-first',
      },
      {
        id: 'q-cpu-offload',
        prompt:
          '需要在网页端解析一份 50MB 的复杂 CSV 文件并持续保持按钮和动画流畅响应，最正统的做法是？',
        options: [
          {
            id: 'a-worker',
            label:
              '把解析逻辑移出主线程放进 Web Worker（或服务端处理），主线程只负责接收结果更新 UI',
            feedback: '准确！将 CPU 密集运算迁出唯一事件循环主线程才能兼顾高吞吐与流畅交互。',
          },
          {
            id: 'a-promise-wrap',
            label: '用 new Promise(...) 包裹同步解析循环即可变成多线程非阻塞',
            feedback:
              'Promise 构造器传入的函数体是同步立即执行的，即便放到 .then 里依然跑在主线程上卡死界面。',
          },
        ],
        answer: 'a-worker',
      },
    ],
  },
  evidence: {
    task: '在 `event-loop` 模拟器对比常态有序调度与 3 秒同步饥饿故障，并跑通双语 `EventLoopEngine` 测试。',
    checklist: [
      '完成 Tick 1~3 逐帧推进并保存观察快照到随堂笔记',
      'Python / JS 双队列调度器均通过嵌套微任务与饥饿熔断断言',
    ],
  },
  sources: ['mdn-http', 'python-docs', 'web-dev-vitals'],
  updatedAt: '2026-12-17',
};

export default lesson;
