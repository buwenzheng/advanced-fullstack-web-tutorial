import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'event-loop-node',
  scenario:
    '你在 Node.js 后端写了全班共用的一个 `/export-report` 接口，里面直接用同步大循环计算 500 万行报表。结果管理员点了一下导出，另外 200 个只是想打开首页的普通用户，浏览器也跟着卡死 8 秒打不开！',
  objectives: [
    {
      text: '用前端熟悉的事件循环直觉，看懂为什么后端只有“一个主服务员”不能被同步重计算卡死',
      evidence: '通过事件循环模拟器观察微任务插队与同步长任务阻塞',
    },
    {
      text: '会用 `Promise.resolve().then(...)`、`setTimeout(0)` 和分片让出主线程，保住接口响应速度',
      evidence: '写出可分批让出事件循环的计算函数并通过时序测试',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt: '下面这段前后端通用的 JS 代码按顺序执行后，控制台最终的打印顺序是什么？',
      code: "console.log('1');\nsetTimeout(() => console.log('2'), 0);\nPromise.resolve().then(() => console.log('3'));\nconsole.log('4');",
      options: [
        {
          id: '1432',
          label: '1 → 4 → 3 → 2（Promise 微任务先插队吃完，才轮到 setTimeout）',
          feedback:
            '猜中啦！当前同步代码（1、4）跑完后，引擎会先清空整个微任务队列（3），然后再去取下一个宏任务（2）。',
        },
        {
          id: '1423',
          label: '1 → 4 → 2 → 3（setTimeout 0 写在前面所以先打印 2）',
          feedback:
            '这是最常见的直觉误区！哪怕延时写了 0，setTimeout 也是宏任务，排在 Promise 微任务后面。',
        },
      ],
      answer: '1432',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '单柜台咖啡师：别让一个人点 100 杯手冲堵死队伍',
      blocks: [
        {
          type: 'text',
          text: '前端同学知道浏览器只有一个 JS 主线程：你在 `onClick` 里写一个 `while` 死循环，页面按钮就点不动了。Node.js 后端也一样：所有用户的 HTTP 请求默认都在同一个事件循环主线程上排队领咖啡。',
        },
        {
          type: 'flow',
          caption: '事件循环一轮接一轮的顺序',
          nodes: [
            '1. 跑完当前同步代码',
            '2. 清空全部微任务（Promise.then）',
            '3. 必要时处理 I/O / 渲染',
            '4. 取下一个宏任务（setTimeout）',
          ],
        },
        {
          type: 'compare',
          left: {
            title: '等数据库/网络 I/O（不堵人）',
            items: [
              '把点单交给后厨（操作系统异步 I/O）',
              '服务员立刻回头服务下一个客人',
              '后厨做好了再触发回调',
            ],
          },
          right: {
            title: 'CPU 死算 / readFileSync（全店卡死）',
            items: [
              '服务员自己站着剥 10 万颗豆子',
              'Microtask 无限递归也会饿死定时器',
              '其他 200 个用户全部超时 504',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'warning',
          text: '在后端绝对禁止用 `fs.readFileSync`、大 `JSON.parse` 循环或同步加密跑在请求链路里，哪怕只卡 200ms，高并发下吞吐也会瞬间归零。',
        },
      ],
    },
    {
      id: 'sim',
      kind: 'simulator',
      simulator: 'event-loop',
      title: '单步模拟：微任务怎样“插队”与同步代码怎样堵死队列',
      prompt:
        '点击步进观察 Call Stack、微任务队列与宏任务队列的变化，特别留意同步长任务和微任务清空时机。',
      explorationGoal:
        '说出为什么 Promise.then 总是抢在 setTimeout(0) 之前跑，以及长同步计算期间界面为什么完全没响应。',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '动手修复：把阻塞大循环改成“每批算一点就让出主线程”',
      prompt:
        '补全 `chunkedSum(items, batchSize)`（async 函数）：把数组 `items` 分批求和，每处理完 `batchSize` 个元素，如果后面还有数据，就 `await Promise.resolve()`（实际项目常用 `setImmediate` / `setTimeout(0)` 让出线程），同时把每次分片累加的结果和“让出次数”记录返回 `{ total, yields }`。',
      starter:
        'async function chunkedSum(items, batchSize = 2) {\n  let total = 0;\n  let yields = 0;\n  // 分批累加并在每批之间让出事件循环\n  return { total, yields };\n}',
      tests:
        "__run('5 个元素按 batchSize=2 累加正确且让出 2 次', async () => {\n  const res = await chunkedSum([10, 20, 30, 40, 50], 2);\n  assert.equal(res.total, 150);\n  assert.equal(res.yields, 2);\n});\n__run('小于等于 batchSize 时不需要让出', async () => {\n  const res = await chunkedSum([3, 7], 5);\n  assert.equal(res.total, 10);\n  assert.equal(res.yields, 0);\n});",
      hints: [
        '外层用 `for (let i = 0; i < items.length; i += batchSize)` 按步长推进。',
        '内层累加 `Math.min(i + batchSize, items.length)` 这一段的元素。',
        '如果 `i + batchSize < items.length`，执行 `await Promise.resolve(); yields += 1;`。',
      ],
      solution:
        'async function chunkedSum(items, batchSize = 2) {\n  let total = 0;\n  let yields = 0;\n  for (let i = 0; i < items.length; i += batchSize) {\n    const end = Math.min(i + batchSize, items.length);\n    for (let j = i; j < end; j += 1) {\n      total += items[j];\n    }\n    if (end < items.length) {\n      await Promise.resolve();\n      yields += 1;\n    }\n  }\n  return { total, yields };\n}',
      python: {
        starter:
          'import asyncio\n\nasync def chunked_sum(items, batch_size=2):\n    total = 0\n    yields = 0\n    # 每处理完 batch_size 个元素若后续还有数据，await asyncio.sleep(0) 让出事件循环\n    return {"total": total, "yields": yields}',
        tests:
          "async def _t1():\n    res = await chunked_sum([10, 20, 30, 40, 50], 2)\n    assert_eq(res, {'total': 150, 'yields': 2})\n\nasync def _t2():\n    res = await chunked_sum([3, 7], 5)\n    assert_eq(res, {'total': 10, 'yields': 0})\n\n__run('5 个元素按 batch_size=2 累加正确且让出 2 次', _t1)\n__run('小于等于 batch_size 时不需要让出', _t2)",
        solution:
          "import asyncio\n\nasync def chunked_sum(items, batch_size=2):\n    total = 0\n    yields = 0\n    for i in range(0, len(items), batch_size):\n        end = min(i + batch_size, len(items))\n        total += sum(items[i:end])\n        if end < len(items):\n            await asyncio.sleep(0)\n            yields += 1\n    return {'total': total, 'yields': yields}",
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '合上笔记用大白话回答：1）JS 事件循环一轮里“同步 → 微任务 → 宏任务”谁先谁后？2）后端写同步文件读取或重 CPU 循环为什么比前端卡顿更可怕？',
      checklist: [
        '当前同步栈清空后，先全部清空微任务（Promise），再去取下一个宏任务（定时器/I/O）',
        '前端卡死只卡住当前这 1 个用户的页面；后端主线程卡死会让整台服务器上所有在线用户的请求同时排队超时',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario: '你要在后端加一个“生成 10 页高清 PDF 账单”的功能，预计单次 CPU 渲染需要 3 秒。',
      prompt: '哪种做法能保住其他用户的接口不卡顿？',
      options: [
        {
          id: 'worker-queue',
          label: '主接口秒回 202，把生成 PDF 的重计算丢给后台队列 + 独立 Worker 进程/子线程执行',
          feedback:
            '满分思路！I/O 等待可以靠 async/await，但纯 CPU 重活一定要踢出主线程，丢进 Worker 或异步队列。',
        },
        {
          id: 'async-await-cpu',
          label: '只要给 `generatePdfSync()` 前面加个 `async` 和 `await` 就不会阻塞主线程了',
          feedback:
            '大误区！`async/await` 不会把同步 CPU 循环变异步，纯计算代码照样把主线程占满 3 秒。',
        },
      ],
      answer: 'worker-queue',
    },
  ],
  review: {
    prompt: '总结 Node.js 后端与浏览器共同遵循的事件循环规则与避坑点。',
    checklist: [
      '区分等待 I/O 与纯 CPU 同步计算',
      '掌握微任务优先于宏任务的调度顺序',
      '重计算移出主请求链路',
    ],
    questions: [
      {
        id: 'q1',
        prompt: '下面哪项在 Node.js 线上请求处理函数里最危险？',
        options: [
          {
            id: 'sync-loop',
            label: '在路由里用 `bcrypt.hashSync` 或同步循环处理大文件',
            feedback: '正确！同步阻塞会把所有并发请求一起拖垮。',
          },
          {
            id: 'await-db',
            label: '用 `await db.query(...)` 查数据库',
            feedback: '数据库查询是异步 I/O，等待期间主线程可以继续接其他用户的请求。',
          },
        ],
        answer: 'sync-loop',
      },
    ],
  },
  evidence: {
    task: '检查自己写过的一段 Node/前端代码，找出 1 处可能卡住主线程的操作并写出异步改造方案。',
    checklist: ['定位了同步阻塞点', '明确是改用异步 I/O、分片让出还是丢入独立 Worker'],
  },
  sources: ['mdn-event-loop', 'html-event-loop'],
  updatedAt: '2026-11-25',
};

export default lesson;
