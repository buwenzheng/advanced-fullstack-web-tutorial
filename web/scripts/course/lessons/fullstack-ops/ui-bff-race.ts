import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'ui-bff-race',
  scenario:
    '用户在商品搜索框快速打了“手机壳”三个字：第 1 次击键发了搜“手”的请求（慢，耗时 800ms），第 2 次击键发了搜“手机壳”的请求（快，耗时 120ms）。用户眼看着“手机壳”结果刚显示出来，0.6 秒后界面啪地闪回了“手”的旧结果！',
  objectives: [
    {
      text: '看懂前后端联调最隐蔽的“请求竞态（后发先至）”和互斥状态机（Loading / Error / Data）',
      evidence: '在状态机模拟器中触发并消除过时响应覆盖',
    },
    {
      text: '会在前端或 BFF 聚合层用 `AbortController` + 递增 `requestId` 只认最新一次请求结果',
      evidence: '编写带单调请求号守卫的搜索状态更新函数并通过乱序响应测试',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '为了解决快速输入触发太多搜索请求，很多新手加了 300ms 防抖（debounce）。加了防抖之后，就绝对不会出现“旧结果覆盖新结果”了吗？',
      options: [
        {
          id: 'still-race',
          label:
            '还是会！只要用户停顿超过 300ms 后再改一次词，第 1 次慢请求晚于第 2 次快请求回来，照样覆盖新结果',
          feedback:
            '一针见血！防抖只减少发请求次数，管不了网络谁先回来。必须配合取消旧请求或校验 reqId。',
        },
        {
          id: 'debounce-solves-all',
          label: '加了防抖后浏览器会自动保证请求按顺序回来',
          feedback: 'HTTP 并发请求在网络里各自走不同的路，先发的完全可能后到（后发先至）。',
        },
      ],
      answer: 'still-race',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '快递取件号比喻：只签收最新单号，旧快递直接拒收',
      blocks: [
        {
          type: 'text',
          text: '把每次发起请求当成拿了一张自增取件码（#1、#2、#3）。界面记住“我现在只等第 #3 号包裹”。哪怕 #1 号快递晚了半天终于送到门口，看一眼单号不是 #3，直接当垃圾丢掉！',
        },
        {
          type: 'flow',
          caption: '前后端联调状态机的三条铁律',
          nodes: [
            '1. 发请求前递增 reqId + abort 旧请求',
            '2. 请求到达时先核对 reqId === activeId',
            '3. 用互斥 status 管 UI（loading / success / error）',
          ],
        },
        {
          type: 'compare',
          left: {
            title: '散装布尔值写法（容易画面闪烁）',
            items: [
              'isLoading + isError + data 三个独立变量',
              '失败后忘了把 loading 设回 false',
              '两个请求先后回来相互打架',
            ],
          },
          right: {
            title: '单状态机 + reqId 守卫',
            items: [
              '同一时刻只能处于一种明确状态',
              '新词搜到一半旧结果直接丢弃',
              'AbortController 顺便替后端省掉无效查询',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'tip',
          text: '如果前端用了 React `useEffect`，别忘了在 cleanup 里 `controller.abort()`，切走页面再切回来也不会报错“在已卸载组件上更新状态”。',
        },
      ],
    },
    {
      id: 'sim',
      kind: 'simulator',
      simulator: 'ui-state-machine',
      title: '交互实验：制造一次“慢请求覆盖快请求”的界面错乱',
      prompt:
        '先连续点击两次搜索并观察不加守卫时晚到的旧响应如何盖掉新结果，再开启 reqId / Abort 守卫对比效果。',
      explorationGoal:
        '亲眼验证只有同时记录最新请求号（或取消旧请求），UI 才不会展示过时的搜索结果。',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '动手防撞车：写出带最新 reqId 守卫的状态控制器',
      prompt:
        '实现 `createSearchController()`，返回一个对象：`start(query)` 生成递增的 `reqId`（从 1 开始）、把状态置为 `{ status: "loading", query, data: null, activeId }` 并返回 `reqId`；`resolve(reqId, data)` 只有当 `reqId === activeId` 时才把状态更新为 `{ status: "ready", data, activeId }` 并返回 `true`，若是过期请求则忽略并返回 `false`。提供 `getState()` 查看当前状态。',
      starter:
        'function createSearchController() {\n  let state = { status: "idle", query: "", data: null, activeId: 0 };\n  return {\n    start(query) {\n      // 递增 activeId 并进入 loading\n    },\n    resolve(reqId, data) {\n      // 仅当 reqId 匹配当前 activeId 时更新\n    },\n    getState() {\n      return state;\n    },\n  };\n}',
      tests:
        "__run('后发先至：旧请求 #1 晚到会被丢弃，保留新请求 #2 数据', () => {\n  const ctrl = createSearchController();\n  const id1 = ctrl.start('手');\n  const id2 = ctrl.start('手机壳');\n  assert.equal(ctrl.resolve(id2, ['手机壳A']), true);\n  assert.equal(ctrl.resolve(id1, ['手套B']), false);\n  assert.equal(ctrl.getState().data.join(','), '手机壳A');\n});\n__run('正常按顺序到达则正常更新到 ready', () => {\n  const ctrl = createSearchController();\n  const id1 = ctrl.start('耳机');\n  assert.equal(ctrl.resolve(id1, ['降噪耳机']), true);\n  assert.equal(ctrl.getState().status, 'ready');\n});",
      hints: [
        '`start(query)` 中先 `const nextId = state.activeId + 1;`，然后更新 `state = { status: "loading", query, data: null, activeId: nextId }`，最后 `return nextId;`。',
        '`resolve(reqId, data)` 中判断 `if (reqId !== state.activeId) return false;`。',
        '匹配时更新 `state = { ...state, status: "ready", data }` 并 `return true;`。',
      ],
      solution:
        'function createSearchController() {\n  let state = { status: "idle", query: "", data: null, activeId: 0 };\n  return {\n    start(query) {\n      const nextId = state.activeId + 1;\n      state = { status: "loading", query, data: null, activeId: nextId };\n      return nextId;\n    },\n    resolve(reqId, data) {\n      if (reqId !== state.activeId) return false;\n      state = { ...state, status: "ready", data };\n      return true;\n    },\n    getState() {\n      return state;\n    },\n  };\n}',
      python: {
        starter:
          'class SearchController:\n    def __init__(self):\n        self._state = {"status": "idle", "query": "", "data": None, "activeId": 0}\n\n    def start(self, query):\n        # 递增 activeId 并进入 loading\n        pass\n\n    def resolve(self, req_id, data):\n        # 仅当 req_id 匹配当前 activeId 时更新\n        return False\n\n    def get_state(self):\n        return self._state',
        tests:
          "def _t1():\n    ctrl = SearchController()\n    id1 = ctrl.start('手')\n    id2 = ctrl.start('手机壳')\n    assert_eq(ctrl.resolve(id2, ['手机壳A']), True)\n    assert_eq(ctrl.resolve(id1, ['手套B']), False)\n    assert_eq(ctrl.get_state()['data'], ['手机壳A'])\n\ndef _t2():\n    ctrl = SearchController()\n    id1 = ctrl.start('耳机')\n    assert_eq(ctrl.resolve(id1, ['降噪耳机']), True)\n    assert_eq(ctrl.get_state()['status'], 'ready')\n\n__run('后发先至：旧请求 #1 晚到会被丢弃，保留新请求 #2 数据', _t1)\n__run('正常按顺序到达则更新到 ready', _t2)",
        solution:
          "class SearchController:\n    def __init__(self):\n        self._state = {'status': 'idle', 'query': '', 'data': None, 'activeId': 0}\n\n    def start(self, query):\n        next_id = self._state['activeId'] + 1\n        self._state = {'status': 'loading', 'query': query, 'data': None, 'activeId': next_id}\n        return next_id\n\n    def resolve(self, req_id, data):\n        if req_id != self._state['activeId']:\n            return False\n        self._state = {**self._state, 'status': 'ready', 'data': data}\n        return True\n\n    def get_state(self):\n        return self._state",
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '合上笔记说出：1）为什么“前端防抖”不能彻底替代“reqId / AbortController”？2）前端怎么用互斥状态机避免“又在转圈又显示报错”的矛盾 UI？',
      checklist: [
        '防抖只控制何时发请求，无法阻止先后发出的两个请求在网络上“后发先至”',
        '使用互斥 status 枚举（idle / loading / ready / error）代替多个分散的 boolean 标记',
        '结合 AbortController 取消旧请求和递增 reqId 丢弃过期回调',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '你的管理后台点左侧菜单切 Tab：“今日订单”接口慢要 2 秒，“本月概况”接口快只需 0.1 秒。用户在 0.5 秒内快速从“今日订单”切到了“本月概况”。',
      prompt: '为了既防止页面闪回“今日订单”，又顺便省下后端查询压力，最佳实践是什么？',
      options: [
        {
          id: 'abort-and-guard',
          label:
            '切换 Tab 时调用上一次请求的 `controller.abort()`，并且只接受 `reqId === activeId` 的响应更新页面',
          feedback: '非常标准！`abort()` 省带宽/后端算力，reqId 兜底防万一回调已进入微任务队列。',
        },
        {
          id: 'disable-menu',
          label: '接口没返回前禁止用户点击所有其他菜单',
          feedback: '这会让用户觉得网站卡死难用，体验很差。',
        },
      ],
      answer: 'abort-and-guard',
    },
  ],
  review: {
    prompt: '复盘前端与 BFF 联调时消灭竞态错乱的防线。',
    checklist: [
      '理解网络请求后发先至的成因',
      '会用 reqId 丢弃过时响应',
      '会用 AbortController 清理无效请求',
    ],
    questions: [
      {
        id: 'q1',
        prompt: '使用 `AbortController` 取消 `fetch` 后，前端捕获到 `AbortError` 应该怎么处理？',
        options: [
          {
            id: 'ignore-abort',
            label: '判断是主动取消导致的 `AbortError` 就静默忽略，不要弹出“网络异常”吓唬用户',
            feedback: '太细致了！自己主动取消旧搜索并不是故障，千万别弹出红色报错横幅。',
          },
          {
            id: 'show-500',
            label: '弹一个大红框写着“服务器崩溃了”',
            feedback: '用户打字快一点就满屏红框报错，会彻底破坏体验。',
          },
        ],
        answer: 'ignore-abort',
      },
    ],
  },
  evidence: {
    task: '为你项目里的一个列表筛选或详情页请求设计状态流转，并标明如何防止快速切换覆盖。',
    checklist: ['画出了互斥状态切换路径', '加入了 reqId 或 AbortController 守卫'],
  },
  sources: ['react-abort', 'mdn-http'],
  updatedAt: '2026-11-25',
};

export default lesson;
