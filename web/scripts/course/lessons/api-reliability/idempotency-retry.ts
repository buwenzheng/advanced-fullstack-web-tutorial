import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'idempotency-retry',
  scenario:
    '用户在地铁里弱网信号不好，点击“支付 199 元”后转了 3 秒没回包，前端或网关自动重试了 2 次。哪怕后端用了原子 UPDATE 防并发覆盖，这一次“同一个用户连续发了 3 遍的请求”还是实打实地扣了 3 次 199 元！',
  objectives: [
    {
      text: '分清“两个不同人同时抢（上一课）”与“同一个人因超时重发同一笔请求（本课幂等性）”',
      evidence: '在并发事务模拟器切换 Idempotency-Key 模式观测重试不重复扣款',
    },
    {
      text: '掌握 Idempotency-Key 的三大规则：同参数复用结果、异参数报冲突、失败可释放重试',
      evidence: '在 JS 沙箱写出完整幂等执行器并通过全部并发/失败测试',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '客户带着同一个 `Idempotency-Key: order-888` 发了两次请求，但第一次 body 是 `{ amount: 100 }`，第二次手滑改成了 `{ amount: 500 }`。服务端应该怎么处理？',
      options: [
        {
          id: 'conflict-409',
          label: '直接报错拒绝（如 409 冲突）：同一个防重号码牌绝对不能用于两笔不同内容的交易！',
          feedback:
            '猜得非常精准！防重 Key 必须绑定“请求参数指纹”，参数变了却用旧 Key 属于危险调用冲突。',
        },
        {
          id: 'overwrite-500',
          label: '按新的 500 元重新扣一遍覆盖掉上次',
          feedback: '这会彻底破坏幂等安全性，导致账单莫名其妙被改大。',
        },
      ],
      answer: 'conflict-409',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '什么是幂等（Idempotency）？点 1 次和点 10 次结果一样',
      blocks: [
        {
          type: 'text',
          text: '“幂等”听着像数学黑话，其实意思特别直白：**同一件事做 1 遍和做 10 遍，产生的副作用一模一样**。按电梯关门按钮就是幂等的；但默认 `POST /pay` 不是幂等的，发 3 遍就会扣 3 次钱。',
        },
        {
          type: 'compare',
          left: {
            title: '怎么给 POST 接口加上防重号码牌？',
            items: [
              '前端打开支付弹窗时生成一个唯一 UUID 作为 Idempotency-Key',
              '无论重试多少次，每次发请求都带同一张 Key',
              '后端把 Key + 参数指纹 + 返回结果一起落库',
            ],
          },
          right: {
            title: '后端收到 Key 后的 4 种情况',
            items: [
              '新 Key → 抢占执行，完成后存下结果并返回',
              '已完成 + 同参数 → 不执行业务，直接把上次保存的结果再回一遍',
              '已完成 + 异参数 → 返回 409/422 冲突错误',
              '正在处理中 / 之前崩溃失败 → 并发拦截或删占坑允许重试',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '记住：前端只禁用按钮（`disabled`）防不住网络超时后的网关自动重试和客户端手动重发，真正的幂等防重必须在后端建表/唯一索引兜底。',
        },
      ],
    },
    {
      id: 'sim',
      kind: 'simulator',
      simulator: 'tx-concurrency',
      title: '交互模拟器：观察 Idempotency-Key 如何挡住超时重试',
      prompt:
        '点击第 3 个按钮「Idempotency-Key 超时重试」，单步推进看客户端重发请求时后端账本如何保持只扣 1 笔。',
      explorationGoal: '推进完整个 Idempotency-Key 重试流程，确认扣款流水始终只有 1 笔。',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '动手实现：完整的幂等防重执行器',
      prompt:
        '实现 `createIdempotentExecutor()` 返回 `run(key, payload, handler)`：1）同 `key` 且同 `payload` 重试时直接返回首次结果，不重复调用 `handler`；2）同 `key` 不同 `payload` 抛出 Error（包含 `conflict`）；3）并发同时到达同 `key` 时只执行一次 `handler` 并共享返回；4）若 `handler` 抛错失败，移除占坑以便下次安全重试。',
      starter:
        'function createIdempotentExecutor() {\n  const records = new Map();\n  return async function run(key, payload, handler) {\n    // 实现幂等校验、参数指纹冲突检测、并发复用与失败释放\n    return handler(payload);\n  };\n}',
      tests:
        "__run('相同 key 与参数重试只执行一次 handler', async () => {\n  const exec = createIdempotentExecutor();\n  let calls = 0;\n  const fn = async (p) => { calls++; return { id: calls, amount: p.amount }; };\n  const r1 = await exec('k1', { amount: 50 }, fn);\n  const r2 = await exec('k1', { amount: 50 }, fn);\n  assert.equal(calls, 1);\n  assert.deepEqual(r1, r2);\n});\n__run('相同 key 但参数不同必须报 conflict', async () => {\n  const exec = createIdempotentExecutor();\n  await exec('k2', { amount: 50 }, async () => 'ok');\n  await assert.rejects(exec('k2', { amount: 99 }, async () => 'ok'), /conflict/i);\n});\n__run('并发同时到达相同 key 只执行一次', async () => {\n  const exec = createIdempotentExecutor();\n  let calls = 0;\n  const slow = async () => { calls++; await new Promise((r) => setTimeout(r, 15)); return 'done'; };\n  const [a, b] = await Promise.all([exec('k3', { x: 1 }, slow), exec('k3', { x: 1 }, slow)]);\n  assert.equal(calls, 1);\n  assert.equal(a, 'done');\n  assert.equal(b, 'done');\n});\n__run('handler 失败后允许同一 key 重试成功', async () => {\n  const exec = createIdempotentExecutor();\n  let attempt = 0;\n  await assert.rejects(exec('k4', { x: 1 }, async () => { attempt++; throw new Error('timeout'); }));\n  const ok = await exec('k4', { x: 1 }, async () => { attempt++; return 'recovered'; });\n  assert.equal(attempt, 2);\n  assert.equal(ok, 'recovered');\n});",
      hints: [
        '用 `const fingerprint = JSON.stringify(payload)` 当作参数指纹。',
        'records 里存 `{ status: "pending", fingerprint, promise }`；完成后更新为 `{ status: "done", fingerprint, value }`。',
        '在 `.catch()` 里 `records.delete(key)` 再重新 `throw err`，这样临时失败后用户还能再重试。',
      ],
      solution:
        "function createIdempotentExecutor() {\n  const records = new Map();\n  return async function run(key, payload, handler) {\n    const fingerprint = JSON.stringify(payload);\n    const existing = records.get(key);\n    if (existing) {\n      if (existing.fingerprint !== fingerprint) {\n        throw new Error(`Idempotency key conflict: ${key}`);\n      }\n      if (existing.status === 'done') return existing.value;\n      return existing.promise;\n    }\n    const promise = Promise.resolve()\n      .then(() => handler(payload))\n      .then(\n        (value) => {\n          records.set(key, { status: 'done', fingerprint, value });\n          return value;\n        },\n        (err) => {\n          records.delete(key);\n          throw err;\n        },\n      );\n    records.set(key, { status: 'pending', fingerprint, promise });\n    return promise;\n  };\n}",
      python: {
        starter:
          'import asyncio\nimport json\n\nclass IdempotentExecutor:\n    def __init__(self):\n        self._records = {}\n\n    async def run(self, key, payload, handler):\n        # 实现同 key 去重、异参冲突检测、并发复用与失败释放\n        return await handler(payload)',
        tests:
          "import asyncio\n\nasync def _t1():\n    ex = IdempotentExecutor()\n    calls = 0\n    async def fn(p):\n        nonlocal calls\n        calls += 1\n        return {'id': calls, 'amount': p['amount']}\n    r1 = await ex.run('k1', {'amount': 50}, fn)\n    r2 = await ex.run('k1', {'amount': 50}, fn)\n    assert_eq(calls, 1)\n    assert_eq(r1, r2)\n\nasync def _t2():\n    ex = IdempotentExecutor()\n    async def ok_fn(_p): return 'ok'\n    await ex.run('k2', {'amount': 50}, ok_fn)\n    try:\n        await ex.run('k2', {'amount': 99}, ok_fn)\n        assert False, 'expected conflict'\n    except ValueError as err:\n        assert 'conflict' in str(err).lower()\n\nasync def _t3():\n    ex = IdempotentExecutor()\n    calls = 0\n    async def slow(_p):\n        nonlocal calls\n        calls += 1\n        await asyncio.sleep(0.01)\n        return 'done'\n    a, b = await asyncio.gather(ex.run('k3', {'x': 1}, slow), ex.run('k3', {'x': 1}, slow))\n    assert_eq(calls, 1)\n    assert_eq((a, b), ('done', 'done'))\n\nasync def _t4():\n    ex = IdempotentExecutor()\n    attempt = 0\n    async def flaky(_p):\n        nonlocal attempt\n        attempt += 1\n        if attempt == 1:\n            raise RuntimeError('timeout')\n        return 'recovered'\n    try:\n        await ex.run('k4', {'x': 1}, flaky)\n        assert False, 'expected failure'\n    except RuntimeError:\n        pass\n    res = await ex.run('k4', {'x': 1}, flaky)\n    assert_eq(attempt, 2)\n    assert_eq(res, 'recovered')\n\n__run('相同 key 与参数重试只执行一次 handler', _t1)\n__run('相同 key 但参数不同必须报 conflict', _t2)\n__run('并发同时到达相同 key 只执行一次', _t3)\n__run('handler 失败后允许同一 key 重试成功', _t4)",
        solution:
          "import asyncio\nimport json\n\nclass IdempotentExecutor:\n    def __init__(self):\n        self._records = {}\n\n    async def run(self, key, payload, handler):\n        fingerprint = json.dumps(payload, sort_keys=True)\n        existing = self._records.get(key)\n        if existing is not None:\n            if existing['fingerprint'] != fingerprint:\n                raise ValueError(f'Idempotency key conflict: {key}')\n            if existing['status'] == 'done':\n                return existing['value']\n            return await existing['task']\n        task = asyncio.create_task(handler(payload))\n        self._records[key] = {'status': 'pending', 'fingerprint': fingerprint, 'task': task}\n        try:\n            value = await task\n            self._records[key] = {'status': 'done', 'fingerprint': fingerprint, 'value': value}\n            return value\n        except Exception:\n            self._records.pop(key, None)\n            raise",
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看前文，用大白话讲清 `Idempotency-Key` 怎么解决弱网重试重复扣款，以及同 Key 遇到不同参数和首次失败时分别怎么办。',
      checklist: [
        '前端对同一笔写操作生成固定唯一 Key，超时重试仍带同一个 Key',
        '同 Key 同参数直接返回首次缓存结果；同 Key 不同参数报 409 冲突',
        '首次执行出错未落库时需释放占坑，让客户端能重试恢复',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '微信/支付宝回调通知你的后端“订单 #9001 已付款”。因为网络波动，支付平台在 1 分钟内给你的回调接口连发了 3 次一模一样的通知。',
      prompt: '你的回调接口怎么做到只给用户开通 1 次会员、不重复加 3 年会员？',
      options: [
        {
          id: 'unique-event',
          label:
            '在账单流水表对 (payment_trade_no) 建唯一约束，并在同一个事务里插入流水和加会员，重复回调撞上唯一索引直接忽略返回 200 OK',
          feedback:
            '完美迁移！第三方支付回调天然要求接收方做到幂等，数据库唯一约束是最省心可靠的盾牌。',
        },
        {
          id: 'check-array',
          label: '在 Node 内存 Set 里存一下处理过的单号',
          feedback:
            '服务一旦重启或者开了两台实例，内存 Set 就失效了，必须存进共享数据库配合唯一约束。',
        },
      ],
      answer: 'unique-event',
    },
  ],
  review: {
    prompt: '总结“幂等性”的概念以及 Idempotency-Key 的四条处理逻辑。',
    checklist: [
      '同一操作执行多次副作用不变',
      '同 Key 同参返回缓存结果',
      '同 Key 异参报冲突，失败释放允许重试',
    ],
    questions: [
      {
        id: 'q1',
        prompt: '在 REST 接口中，下面哪种做法能让 `POST /api/payments` 在超时重试时不重复扣款？',
        options: [
          {
            id: 'idemp-key',
            label: '要求客户端传入唯一的 Idempotency-Key 并在服务端校验落库',
            feedback: '正确。',
          },
          {
            id: 'disable-btn',
            label: '只在前端点击按钮后把按钮置灰 disabled',
            feedback: '前端置灰挡不住网络超时后网关自动重发或刷新重提交。',
          },
        ],
        answer: 'idemp-key',
      },
    ],
  },
  evidence: {
    task: '写下你项目里最需要防重的 1 个 POST 接口，说明它的 Key 从哪里生成、服务端怎么校验冲突。',
    checklist: ['明确 Key 在进入操作前生成（而不是每次重试新生成）', '写明冲突与失败时的处理方式'],
  },
  sources: ['stripe-idempotency'],
  updatedAt: '2026-11-25',
};

export default lesson;
