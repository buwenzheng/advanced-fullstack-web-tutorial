import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'arch-cap-outbox',
  scenario:
    '用户下单支付成功后，系统需要做两件事：1）把本地数据库里的订单标为 `PAID`；2）往消息队列/积分服务发送“送 100 积分”事件。可是刚提交完数据库事务，准备发队列的那 1 毫秒进程重启或网络断了——钱扣了，积分永远没到账！',
  objectives: [
    {
      text: '用人话看懂分布式 CAP 定理（为什么网络一旦断网分区，只能二选一：要么拒绝部分写入保绝对一致 CP，要么继续接单先保证能用后再靠对账最终一致 AP）',
      evidence: '分辨库存余额强一致（CP）与点赞数/物流动态最终一致（AP）的业务选型',
    },
    {
      text: '掌握分布式架构中最实用的“本地消息表（Transactional Outbox）”模式，不依赖昂贵跨库锁解决“写库 + 发事件”不丢不漏',
      evidence: '用 Python/JS 实现本地事务提交与 Outbox 投递状态流转校验并通过测试',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '假设机房 A 和机房 B 之间的网线突然被挖断成两半（发生网络分区 **P**），但两边的“用户余款数据库”都各自还有用户访问。此时面临 CAP 选择：如果强行两边都允许继续扣款不阻塞（选 **AP**），等网线修好后会出什么后果？',
      options: [
        {
          id: 'conflict-double-spend',
          label:
            '同一份 100 元余额可能同时在 A 机房花掉 100、在 B 机房又花掉 100（数据不一致超花了）！所以涉及真实账户扣款只能选 CP（连不上主分片就直接报错不让扣）',
          feedback:
            '极其透彻！网络断线（P）在现实里无法避免，真正让你做取舍的其实是：**出网络隔离时，到底牺牲可用性报错拒单（CP，保账目绝不出错），还是先放行各自记账事后合并（AP，保体验不停服）？**',
        },
        {
          id: 'cap-can-have-all',
          label: '肯定能既在两边随意扣钱，又保证网线断着的时候两边瞬间余额分毫不差',
          feedback:
            '网线断了信号过不去（光速和物理断网限制），物理上不可能同时又两边都能写、又保证两边看到完全一样的最新余额。',
        },
      ],
      answer: 'conflict-double-spend',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '记账顺手夹张便条纸比喻：CAP 取舍与本地消息表 Outbox',
      blocks: [
        {
          type: 'text',
          text: '跨两个不同系统（比如“本地 PostgreSQL 数据库” + “RabbitMQ 队列 / 第三方通知”）时，不存在直接能同时回滚两个异构系统的魔法。怎么既不错账又不丢消息？全靠这一招：',
        },
        {
          type: 'flow',
          caption: '事务性本地消息表（Transactional Outbox）标准四步',
          nodes: [
            '1. 同一个本地 DB 事务里：改订单 PAID + 往 outbox 表插一行待发任务',
            '2. 事务 COMMIT（要么全留，要么全回滚）',
            '3. 后台小工扫 outbox 还没发的行，投递给队列/下游（允许重发）',
            '4. 投递成功后把 outbox 该行标成 SENT；下游幂等接收不重复加分！',
          ],
        },
        {
          type: 'compare',
          left: {
            title: '直接代码里先改 DB 再发 MQ 的坑',
            items: [
              '如果先改 DB 再发 MQ：发 MQ 前进程崩了 → 订单付钱了，但消息永久丢失',
              '如果先发 MQ 再改 DB：DB 提交失败回滚了 → 订单根本没生成，消息却白白把优惠券发出去了！',
            ],
          },
          right: {
            title: 'Outbox + 幂等消费（至少一次投递）',
            items: [
              '只靠单机数据库自己的 ACID 事务，100% 保证“有 PAID 记录就必定有一张 Outbox 任务纸条”',
              '就算发队列瞬间网络闪断，小工隔 1 秒扫到还没 SENT 再发一遍就行，下游凭 `eventId` 幂等去重！',
            ],
          },
        },
      ],
    },
    {
      id: 'incident',
      kind: 'incident',
      title: '资损对账报警：付了款却没发放 VIP 权益的幽灵单',
      prompt:
        '订单服务先执行完 `db.commit()` 标订单已付款，紧接着调用 `await mq.publish("grant_vip")` 时恰好遇到消息队列主节点重启抛错（`ECONNRESET`），结果没重试也没落盘。看报警记录：',
      service: 'order-payment',
      metrics: [
        { label: '数据库 PAID 订单', value: 'order #558 (已付款)', tone: 'ok' },
        { label: 'VIP 会员服务', value: '未收到任何通知', tone: 'error' },
      ],
      logs: [
        {
          time: '21:14:00',
          level: 'INFO',
          message: 'BEGIN -> UPDATE orders SET status=PAID WHERE id=558 -> COMMIT',
        },
        {
          time: '21:14:01',
          level: 'ERROR',
          message: 'mq.publish(grant_vip, #558) failed: Connection reset by peer',
        },
        {
          time: '21:14:01',
          level: 'WARN',
          message: 'exception swallowed or returned 500 after DB already committed',
        },
      ],
      options: [
        {
          id: 'need-outbox',
          label:
            '把跨系统事件发送直接裸挂在事务提交之后！应该在同一个 DB 事务里顺便把事件写进 `outbox` 表，由后台中继 Worker 可靠投递并在下游做幂等消费',
          feedback:
            '完全命中！用数据库自己的单机原子性保护住了事件记录，“写库和落盘待发消息”再也不会脱节了！',
        },
        {
          id: 'remove-tx',
          label: '只要不用数据库事务，就不会出现这种不一致',
          feedback:
            '不用事务只会让订单表本身也改到一半坏掉，无法解决跨数据库+队列两个系统的步调一致问题。',
        },
      ],
      answer: 'need-outbox',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '双语实战：实现带最大重试的本地消息表（Outbox）投递中继器',
      prompt:
        '实现 `flushOutbox(rows, publishFn, maxRetries = 3)`：给定本地 `outbox` 记录列表，每条为 `{ id, topic, payload, status, attempts }`。跳过 `status !== "PENDING"` 的行；对其余待发记录调用 `publishFn(row)`：1）若成功，将状态改写为 `"SENT"` 并累加 `sentCount`；2）若抛错，累加 `attempts += 1`，若达上限 `>= maxRetries` 则将 `status` 改为 `"DEAD"`（人工排查，不再死循环卡死后续记录）；保留所有行顺序并返还结果报告 `{ sentCount, deadCount, pendingCount }`（不丢改其他无关行）。',
      starter:
        'function flushOutbox(rows, publishFn, maxRetries = 3) {\n  // 依次投递 PENDING 行：成功标 SENT，失败累加 attempts 并在超限时标 DEAD\n  return { sentCount: 0, deadCount: 0, pendingCount: 0 };\n}',
      tests:
        "__run('成功投递标为 SENT，已发送跳过不重复发', () => {\n  const rows = [\n    { id: 'e1', topic: 'vip', payload: {}, status: 'SENT', attempts: 1 },\n    { id: 'e2', topic: 'vip', payload: {}, status: 'PENDING', attempts: 0 },\n  ];\n  const published = [];\n  const summary = flushOutbox(rows, (r) => { published.push(r.id); }, 3);\n  assert.deepEqual(published, ['e2']);\n  assert.equal(rows[1].status, 'SENT');\n  assert.deepEqual(summary, { sentCount: 1, deadCount: 0, pendingCount: 0 });\n});\n__run('临时失败保持 PENDING 等待下轮重发，达上限标为 DEAD 不阻塞后面消息', () => {\n  const rows = [\n    { id: 'bad', topic: 'vip', payload: {}, status: 'PENDING', attempts: 2 },\n    { id: 'retry', topic: 'vip', payload: {}, status: 'PENDING', attempts: 0 },\n    { id: 'good', topic: 'vip', payload: {}, status: 'PENDING', attempts: 0 },\n  ];\n  const summary = flushOutbox(rows, (r) => { if (r.id !== 'good') throw new Error('mq down'); }, 3);\n  assert.equal(rows[0].status, 'DEAD');\n  assert.equal(rows[1].status, 'PENDING');\n  assert.equal(rows[1].attempts, 1);\n  assert.equal(rows[2].status, 'SENT');\n  assert.deepEqual(summary, { sentCount: 1, deadCount: 1, pendingCount: 1 });\n});",
      hints: [
        '循环 `for (const row of rows)`：先 `if (row.status !== "PENDING") continue;`。',
        '`try { publishFn(row); row.status = "SENT"; sentCount += 1; } catch { row.attempts += 1; if (row.attempts >= maxRetries) { row.status = "DEAD"; deadCount += 1; } else { pendingCount += 1; } }`。',
      ],
      solution:
        'function flushOutbox(rows, publishFn, maxRetries = 3) {\n  let sentCount = 0;\n  let deadCount = 0;\n  let pendingCount = 0;\n  for (const row of rows) {\n    if (row.status !== "PENDING") continue;\n    try {\n      publishFn(row);\n      row.status = "SENT";\n      sentCount += 1;\n    } catch {\n      row.attempts += 1;\n      if (row.attempts >= maxRetries) {\n        row.status = "DEAD";\n        deadCount += 1;\n      } else {\n        pendingCount += 1;\n      }\n    }\n  }\n  return { sentCount, deadCount, pendingCount };\n}',
      python: {
        starter:
          'def flush_outbox(rows, publish_fn, max_retries=3):\n    # 只处理 status == "PENDING" 的行，成功标 SENT，失败累加 attempts 超限标 DEAD\n    return {"sentCount": 0, "deadCount": 0, "pendingCount": 0}',
        tests:
          "def _t1():\n    rows = [\n        {'id': 'e1', 'topic': 'vip', 'payload': {}, 'status': 'SENT', 'attempts': 1},\n        {'id': 'e2', 'topic': 'vip', 'payload': {}, 'status': 'PENDING', 'attempts': 0},\n    ]\n    published = []\n    summary = flush_outbox(rows, lambda r: published.append(r['id']), 3)\n    assert_eq(published, ['e2'])\n    assert_eq(rows[1]['status'], 'SENT')\n    assert_eq(summary, {'sentCount': 1, 'deadCount': 0, 'pendingCount': 0})\n\ndef _t2():\n    rows = [\n        {'id': 'bad', 'topic': 'vip', 'payload': {}, 'status': 'PENDING', 'attempts': 2},\n        {'id': 'retry', 'topic': 'vip', 'payload': {}, 'status': 'PENDING', 'attempts': 0},\n        {'id': 'good', 'topic': 'vip', 'payload': {}, 'status': 'PENDING', 'attempts': 0},\n    ]\n    def pub(r):\n        if r['id'] != 'good':\n            raise RuntimeError('mq down')\n    summary = flush_outbox(rows, pub, 3)\n    assert_eq(rows[0]['status'], 'DEAD')\n    assert_eq(rows[1]['status'], 'PENDING')\n    assert_eq(rows[1]['attempts'], 1)\n    assert_eq(rows[2]['status'], 'SENT')\n    assert_eq(summary, {'sentCount': 1, 'deadCount': 1, 'pendingCount': 1})\n\n__run('只发 PENDING 且成功更新为 SENT', _t1)\n__run('临时失败保持 PENDING 准备重发，达上限标 DEAD 且不阻塞后面', _t2)",
        solution:
          "def flush_outbox(rows, publish_fn, max_retries=3):\n    sent_count = dead_count = pending_count = 0\n    for row in rows:\n        if row.get('status') != 'PENDING':\n            continue\n        try:\n            publish_fn(row)\n            row['status'] = 'SENT'\n            sent_count += 1\n        except Exception:\n            row['attempts'] += 1\n            if row['attempts'] >= max_retries:\n                row['status'] = 'DEAD'\n                dead_count += 1\n            else:\n                pending_count += 1\n    return {'sentCount': sent_count, 'deadCount': dead_count, 'pendingCount': pending_count}",
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看前文说清楚：1）CAP 定理在实际工程中为什么其实是在选 CP 还是 AP？2）本地消息表（Outbox）为什么一定要配上消费端的幂等去重？',
      checklist: [
        '网络故障（P 分区容忍性）客观存在不可能放弃；出故障时只能二选一：保数据绝不错而拒写（CP），还是保服务照接单再异步补偿同步（AP）',
        'Outbox 中继可能把同一条消息成功发给 MQ 后在更新 SENT 之前重启导致二次重投（At-least-once），消费端必须靠 eventId 幂等才不会多发一次权益',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '你的应用有两个业务：A. 银行卡转账扣余额；B. 热门文章浏览量计数器展示“大约 1.2w 人看过”。',
      prompt: '如果跨机房短暂抖动，A 和 B 各自适合偏向哪一边？',
      options: [
        {
          id: 'cp-money-ap-counter',
          label:
            'A 银行转账必须偏 CP（宁可提示系统维护中稍后再试也绝不能扣成负账或双花）；B 浏览量适合偏 AP（先记本地缓存事后异步合并，差几条没人介意）',
          feedback: '架构大师的直觉！按业务价值差异化挑选 CP 和 AP，用最低成本获得最好整体体验。',
        },
        {
          id: 'both-ap',
          label: 'A 和 B 全都上 AP，保证 100% 时时刻刻都能刷卡扣钱哪怕透支两遍',
          feedback: '转账允许双花透支两天公司就被羊毛党刷破产了！',
        },
      ],
      answer: 'cp-money-ap-counter',
    },
  ],
  review: {
    prompt: '回顾 CAP 取舍直觉与分布式最终一致 Outbox 模式。',
    checklist: [
      '理解不可避的 P 分区容错',
      '资金账本偏 CP，计数动态偏 AP',
      'Outbox 本地同事务落库 + 后台至少一次可靠投递 + 下游幂等',
    ],
    questions: [
      {
        id: 'q1',
        prompt: '采用 Outbox 本地消息表模式后，以下哪种说法正确？',
        options: [
          {
            id: 'at-least-once-idempotent',
            label: '配合消费端幂等去重，可以低成本保证事件“最终一定送到且不重复生效”（最终一致性）',
            feedback: '完全正确！这是如今分布式电商与 SaaS 最主流、性价比最高的一致性实践。',
          },
          {
            id: 'zero-delay',
            label: '能让两个完全独立的不同数据库做到 0 毫秒强同步且完全不重投',
            feedback:
              'Outbox 是基于异步轮询或日志捕获投递，实现的是可靠的最终一致（允许毫秒级异步差与重投兜底）。',
          },
        ],
        answer: 'at-least-once-idempotent',
      },
    ],
  },
  evidence: {
    task: '写下一个涉及“写本库 + 通知外部系统”的场景，画出 Outbox 表里需要存哪些字段（如 id, topic, payload, status, attempts）。',
    checklist: ['写业务表和写 Outbox 表放在同一个本地事务里', '说明消费端怎么用该事件 ID 去重'],
  },
  sources: ['fowler-arch', 'postgres-docs'],
  updatedAt: '2026-11-25',
};

export default lesson;
