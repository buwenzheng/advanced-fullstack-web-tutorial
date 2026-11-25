import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'async-queue',
  scenario:
    '用户注册成功后，后端接口顺手去调第三方邮件服务发欢迎信、还给新上传的 PDF 生成切片向量。结果邮件服务器一卡 12 秒，注册按钮就在浏览器里转圈 12 秒，最后直接超时报错！',
  objectives: [
    {
      text: '分清哪些事必须“当场做完再回话（同步）”，哪些事应该“先收下回 202，后台慢慢干（异步队列）”',
      evidence: '通过接口超时排障定位同步阻塞外部调用问题',
    },
    {
      text: '理解队列“至少一次投递（At-least-once）”为什么要求后台工人必须幂等且有重试上限/死信队列',
      evidence: '写出带最大重试次数和死信转移的队列消费函数',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '为了防止发邮件拖慢注册接口，你把发邮件丢进了消息队列（比如 RabbitMQ / BullMQ），让后台 Worker 进程慢慢发。如果发第 1 次时恰好超时，队列会自动再投递一次。可能出现什么意外？',
      options: [
        {
          id: 'duplicate-delivery',
          label: '同一条任务可能被消费两次！如果任务里顺便做了“送注册积分”，用户就白拿双倍积分了',
          feedback:
            '猜得非常透彻！绝大多数队列都只保证“至少送到一次（宁可多送不丢消息）”，所以消费端一定要自己防重。',
        },
        {
          id: 'never-retries',
          label: '队列保证每条消息绝对只执行一次，不可能重复',
          feedback:
            '分布式网络下“绝对只执行一次”极其昂贵，主流队列基本都是“至少一次投递”，需要消费者做幂等。',
        },
      ],
      answer: 'duplicate-delivery',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '外卖小票机比喻：先收单（202），后厨慢慢做',
      blocks: [
        {
          type: 'text',
          text: '把耗时的第三方调用（发邮件、调 AI 解析长文档、生成大导出文件）直接塞进 HTTP 接口里，就像要求收银员必须等菜炒完才把小票递给你——后面排队的客人全被堵死。',
        },
        {
          type: 'flow',
          caption: '同步减负 → 异步消息队列',
          nodes: [
            '1. 用户提交接口',
            '2. 核心数据存库 + 往队列塞任务',
            '3. 秒回 202 Accepted',
            '4. 后台 Worker 拉任务执行',
          ],
        },
        {
          type: 'compare',
          left: {
            title: '什么时候丢异步队列？',
            items: [
              '发邮件/短信通知、文档切片建索引',
              '生成 PDF/CSV 大报表',
              '不要求当场把最终成果塞进当前 HTTP 响应的活',
            ],
          },
          right: {
            title: '队列工程必备三条保命绳',
            items: [
              '幂等去重：同一任务重复执行不翻车',
              'maxAttempts 限制：坏消息最多重试 3 次，别无限卡死队列',
              '死信队列（DLQ）：重试仍失败的移进隔离区等人工查看',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'tip',
          text: '前端收到 `202 Accepted`（已受理，后台处理中）后，可以用轮询状态或 SSE 通知用户“导出已完成，点击下载”。',
        },
      ],
    },
    {
      id: 'incident',
      kind: 'incident',
      title: '线上雪崩：一条坏 PDF 把后台队列彻底堵死',
      prompt:
        '某知识库上传了一张加密损坏的 PDF 后，接下来半小时所有正常用户的文档解析任务全部积压排队动不了。看 Worker 日志找原因：',
      service: 'doc-worker',
      metrics: [
        { label: '待处理队列积压', value: '1,420 条', tone: 'error' },
        { label: 'job #883 重试次数', value: '86 次（死循环）', tone: 'error' },
      ],
      logs: [
        { time: '11:00:01', level: 'ERROR', message: 'job #883 failed: PDF header corrupted' },
        {
          time: '11:00:02',
          level: 'WARN',
          message: 're-queued job #883 to front of queue (no maxAttempts)',
        },
        { time: '11:00:03', level: 'ERROR', message: 'job #883 failed: PDF header corrupted' },
      ],
      options: [
        {
          id: 'poison-pill',
          label:
            '没有设置 maxAttempts 重试上限和死信队列，这条永远解析不动的“毒丸消息”反复插队重跑堵死了整个 Worker！',
          feedback:
            '太对了！这种永远失败的消息叫“毒丸消息（Poison Pill）”，必须限制重试次数并在超限后移入死信队列（DLQ）。',
        },
        {
          id: 'pdf-too-fast',
          label: 'Worker 解析速度太快导致数据库连不上。',
          feedback: '日志明明白白写着 job #883 连续报 `PDF header corrupted` 且无限放回队头重跑。',
        },
      ],
      answer: 'poison-pill',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '动手实现：带幂等去重与死信隔离的队列消费者',
      prompt:
        '实现 `processQueueBatch(jobs, handler, maxAttempts)`：按顺序处理队列任务 `{ id, payload, attempts }`。1）若任务 `id` 已成功处理过（`processed` Set），直接跳过不重复调用 `handler`；2）调用 `handler(job.payload)` 成功则记入 `processed`；3）失败时若 `job.attempts + 1 < maxAttempts` 放回 `requeued`，否则移入 `deadLetter`（死信队列）。返回 `{ doneCount, requeued, deadLetter }`。',
      starter:
        'function processQueueBatch(jobs, handler, maxAttempts = 3) {\n  const processed = new Set();\n  const requeued = [];\n  const deadLetter = [];\n  let doneCount = 0;\n  // 顺序处理 jobs\n  return { doneCount, requeued, deadLetter };\n}',
      tests:
        "__run('重复投递相同 job.id 只执行一次且不重算', () => {\n  let runs = 0;\n  const res = processQueueBatch(\n    [{ id: 'j1', payload: 'a', attempts: 0 }, { id: 'j1', payload: 'a', attempts: 0 }],\n    () => { runs++; },\n    3,\n  );\n  assert.equal(runs, 1);\n  assert.equal(res.doneCount, 1);\n});\n__run('失败任务未达上限重试，达上限进死信队列', () => {\n  const res = processQueueBatch(\n    [\n      { id: 'bad-1', payload: 'x', attempts: 0 },\n      { id: 'bad-2', payload: 'y', attempts: 2 },\n    ],\n    () => { throw new Error('boom'); },\n    3,\n  );\n  assert.equal(res.requeued.length, 1);\n  assert.equal(res.requeued[0].attempts, 1);\n  assert.equal(res.deadLetter.map((j) => j.id).join(','), 'bad-2');\n});",
      hints: [
        '循环每个 job：先检查 `if (processed.has(job.id)) continue;`。',
        '在 try 中调用 `handler(job.payload)`，成功后 `processed.add(job.id); doneCount += 1;`。',
        'catch 中计算 `const nextAttempts = job.attempts + 1;`，若 `< maxAttempts` push `{ ...job, attempts: nextAttempts }` 到 requeued，否则 push 到 deadLetter。',
      ],
      solution:
        'function processQueueBatch(jobs, handler, maxAttempts = 3) {\n  const processed = new Set();\n  const requeued = [];\n  const deadLetter = [];\n  let doneCount = 0;\n  for (const job of jobs) {\n    if (processed.has(job.id)) continue;\n    try {\n      handler(job.payload);\n      processed.add(job.id);\n      doneCount += 1;\n    } catch {\n      const nextAttempts = job.attempts + 1;\n      if (nextAttempts < maxAttempts) {\n        requeued.push({ ...job, attempts: nextAttempts });\n      } else {\n        deadLetter.push({ ...job, attempts: nextAttempts });\n      }\n    }\n  }\n  return { doneCount, requeued, deadLetter };\n}',
      python: {
        starter:
          'def process_queue_batch(jobs, handler, max_attempts=3):\n    processed = set()\n    requeued = []\n    dead_letter = []\n    done_count = 0\n    # 顺序处理 jobs：幂等跳过、失败重试与移入死信队列\n    return {"doneCount": done_count, "requeued": requeued, "deadLetter": dead_letter}',
        tests:
          "def _t1():\n    runs = 0\n    def handle(_p):\n        nonlocal runs\n        runs += 1\n    res = process_queue_batch(\n        [{'id': 'j1', 'payload': 'a', 'attempts': 0}, {'id': 'j1', 'payload': 'a', 'attempts': 0}],\n        handle,\n        3,\n    )\n    assert_eq(runs, 1)\n    assert_eq(res['doneCount'], 1)\n\ndef _t2():\n    def fail(_p): raise RuntimeError('boom')\n    res = process_queue_batch(\n        [{'id': 'bad-1', 'payload': 'x', 'attempts': 0}, {'id': 'bad-2', 'payload': 'y', 'attempts': 2}],\n        fail,\n        3,\n    )\n    assert_eq(len(res['requeued']), 1)\n    assert_eq(res['requeued'][0]['attempts'], 1)\n    assert_eq([j['id'] for j in res['deadLetter']], ['bad-2'])\n\n__run('重复投递相同 job id 只执行一次', _t1)\n__run('失败任务未达上限重试，达上限进死信队列', _t2)",
        solution:
          "def process_queue_batch(jobs, handler, max_attempts=3):\n    processed = set()\n    requeued = []\n    dead_letter = []\n    done_count = 0\n    for job in jobs:\n        if job['id'] in processed:\n            continue\n        try:\n            handler(job['payload'])\n            processed.add(job['id'])\n            done_count += 1\n        except Exception:\n            next_attempts = job['attempts'] + 1\n            updated = {**job, 'attempts': next_attempts}\n            if next_attempts < max_attempts:\n                requeued.append(updated)\n            else:\n                dead_letter.append(updated)\n    return {'doneCount': done_count, 'requeued': requeued, 'deadLetter': dead_letter}",
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看前文，说出：1）为什么耗时任务要从 HTTP 接口里拆出去放队列；2）什么是“毒丸消息”以及队列为什么必须配死信队列（DLQ）。',
      checklist: [
        '把耗时操作放后台队列可以让接口秒回 202，不被第三方慢响应拖超时',
        '消费端必须幂等去重，应对队列“至少一次”重复投递',
        '永远失败的毒丸消息如果无限重试会堵死正常队列，需限制 maxAttempts 后转入死信队列隔离',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '你的全栈网站有两个操作：A. 登录校验密码；B. 用户上传 50 页 PDF 后切分并生成向量存入检索库。',
      prompt: '哪个应该同步当场完成，哪个适合先回 202 再进后台队列？',
      options: [
        {
          id: 'a-sync-b-async',
          label:
            'A 同步当场校验并返回登录态；B 放进异步队列后台慢慢切片，界面显示“正在解析”并轮询进度',
          feedback:
            '划分得非常清楚！登录结果前端立刻要用，而大文件切片耗时久，异步化体验和稳定性都好得多。',
        },
        {
          id: 'both-async',
          label: 'A 和 B 全部放异步队列回 202',
          feedback: '登录不立刻返回成功/失败和 Cookie，前端根本没法往下跳转进入系统。',
        },
      ],
      answer: 'a-sync-b-async',
    },
  ],
  review: {
    prompt: '总结使用异步消息队列解耦耗时任务时的三条工程底线。',
    checklist: [
      '消费者必须支持幂等去重',
      '设置最大重试次数防止毒丸消息死循环',
      '超限任务转入死信队列并告警',
    ],
    questions: [
      {
        id: 'q1',
        prompt: '后端把“生成导出文件”丢给后台队列后，最合适立刻返回给前端的状态码是？',
        options: [
          {
            id: '202',
            label: '202 Accepted（请求已收下，后台正在处理）',
            feedback: '正确！202 专门表示“异步受理成功但尚未处理完毕”。',
          },
          {
            id: '408',
            label: '408 Request Timeout',
            feedback: '408 是超时报错，明明是正常受理了异步任务。',
          },
        ],
        answer: '202',
      },
    ],
  },
  evidence: {
    task: '列出你产品里 1 个最适合异步队列化的耗时任务，并写明它的去重键和最大重试次数。',
    checklist: [
      '区分了同步接口主链路与后台异步任务',
      '说明了失败超限后任务去哪儿（死信/状态标记）',
    ],
  },
  sources: ['postgres-docs'],
  updatedAt: '2026-11-25',
};

export default lesson;
