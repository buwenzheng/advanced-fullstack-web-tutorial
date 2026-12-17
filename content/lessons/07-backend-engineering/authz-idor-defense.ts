import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'authz-idor-defense',
  scenario:
    '订单详情接口是 `GET /orders/:id`。登录用户把自己的订单号从 `1008` 改成 `1009`，就看到了别人的收货地址。更新接口同样只认路径里的 id，没有核对当前登录用户。',
  objectives: [
    {
      text: '每次读写对象都在服务端把资源归属绑定到当前登录用户，而不是相信客户端传来的 userId',
      evidence: '实现按 session 用户过滤订单的读取与更新，越权返回拒绝',
    },
  ],
  activities: [
    {
      id: 'predict-idor',
      kind: 'predict',
      title: '先猜一猜：登录成功就能看任意订单吗？',
      prompt: '用户已登录。接口用路径中的订单 id 直接查库返回。把 id 换成别人的订单会怎样？',
      options: [
        {
          id: 'opt-leak',
          label: '若服务端不核对归属，已登录用户也能读到他人订单',
          feedback: '对。认证不等于对象级授权。',
        },
        {
          id: 'opt-uuid-safe',
          label: '只要订单 id 换成 UUID，就不必再做归属检查',
          feedback: '难猜不能代替授权。ID 仍可能泄露或被遍历。',
        },
      ],
      answer: 'opt-leak',
    },
    {
      id: 'explain-idor',
      kind: 'explain',
      title: '机制拆解：对象级授权必须在服务端闭环',
      blocks: [
        {
          type: 'text',
          text: 'BOLA/IDOR 的根因是：服务端用客户端提供的对象 ID 取数据，却没有把“当前是谁”写进查询条件。正确做法是从会话取出 `current_user.id`，查询必须同时满足对象 ID 和 owner。管理员另走单独鉴权，不能把普通接口改成“传了 admin=true 就放行”。',
        },
        {
          type: 'compare',
          left: {
            title: '安全查询',
            items: [
              '身份来自服务端会话',
              'WHERE id=? AND owner_id=?',
              '越权返回 404/403 且不泄露细节',
            ],
          },
          right: {
            title: '危险查询',
            items: ['信任请求体里的 userId', '只按对象 id 取数', '前端隐藏别人的订单入口'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：不要用“ID 很难猜”代替授权。列表、导出、下载、WebSocket 订阅都要做同样的归属检查。本课只讲防御查询条件，不提供遍历他人资源的步骤。',
        },
      ],
    },
    {
      id: 'sim-idor',
      kind: 'simulator',
      title: '推演：改订单号后的越权读取',
      simulator: 'security-sandbox',
      presetId: 'sec-parameterized',
      failureMode: 'sec-exploit-demo',
      prompt: '先看开启归属校验时越权被拒绝；再关闭防御，观察篡改对象 ID 后读到他人数据。',
      explorationGoal: '确认对象级授权必须发生在服务端查询条件里。',
    },
    {
      id: 'code-owner-check',
      kind: 'code',
      title: '动手：按当前用户读写订单',
      prompt:
        '订单字典 `orders` 的值是 `{id, ownerId, address}`。实现 `get_order(orders, session_user, order_id)` / `getOrder`：找不到或不属于 session_user 时返回 `None`/`null`。实现 `update_address(orders, session_user, order_id, address)` / `updateAddress`：仅所有者可改，成功返回 True，否则 False 且不修改。',
      hints: ['先取订单，再比较 ownerId。', '失败时不要改 address。'],
      python: {
        starter: `def get_order(orders, session_user, order_id):
    return orders.get(order_id)


def update_address(orders, session_user, order_id, address):
    orders[order_id]["address"] = address
    return True
`,
        tests: `orders = {
    "1008": {"id": "1008", "ownerId": "ann", "address": "A street"},
    "1009": {"id": "1009", "ownerId": "bob", "address": "B street"},
}
assert get_order(orders, "ann", "1008")["address"] == "A street"
assert get_order(orders, "ann", "1009") is None
assert update_address(orders, "ann", "1009", "hack") is False
assert orders["1009"]["address"] == "B street"
assert update_address(orders, "ann", "1008", "New A") is True
assert orders["1008"]["address"] == "New A"
`,
        solution: `def get_order(orders, session_user, order_id):
    order = orders.get(order_id)
    if order is None or order["ownerId"] != session_user:
        return None
    return order


def update_address(orders, session_user, order_id, address):
    order = get_order(orders, session_user, order_id)
    if order is None:
        return False
    order["address"] = address
    return True
`,
      },
      js: {
        starter: `function getOrder(orders, sessionUser, orderId) {
  return orders[orderId];
}

function updateAddress(orders, sessionUser, orderId, address) {
  orders[orderId].address = address;
  return true;
}
`,
        tests: `const orders = {
  '1008': { id: '1008', ownerId: 'ann', address: 'A street' },
  '1009': { id: '1009', ownerId: 'bob', address: 'B street' },
};
if (getOrder(orders, 'ann', '1008').address !== 'A street') throw new Error('own');
if (getOrder(orders, 'ann', '1009') !== null) throw new Error('idor');
if (updateAddress(orders, 'ann', '1009', 'hack') !== false) throw new Error('deny');
if (orders['1009'].address !== 'B street') throw new Error('mutated');
if (updateAddress(orders, 'ann', '1008', 'New A') !== true) throw new Error('update');
if (orders['1008'].address !== 'New A') throw new Error('saved');
`,
        solution: `function getOrder(orders, sessionUser, orderId) {
  const order = orders[orderId];
  if (!order || order.ownerId !== sessionUser) return null;
  return order;
}

function updateAddress(orders, sessionUser, orderId, address) {
  const order = getOrder(orders, sessionUser, orderId);
  if (!order) return false;
  order.address = address;
  return true;
}
`,
      },
    },
    {
      id: 'recall-idor',
      kind: 'recall',
      title: '遮蔽回忆：身份从哪里来？',
      prompt: '合上讲解后回答：',
      checklist: ['为什么不能用请求里的 userId 做归属', 'UUID 为什么不能代替授权'],
    },
    {
      id: 'transfer-invoice',
      kind: 'transfer',
      title: '迁移：发票下载链接',
      scenario: '发票 PDF 地址是 `/invoices/inv-77.pdf`。知道文件名就能直接下载。',
      prompt: '正确补救是？',
      options: [
        {
          id: 'opt-authz-download',
          label: '下载接口先鉴权，再确认发票属于当前用户，最后才读文件',
          feedback: '对。静态可猜测路径同样要对象级授权。',
        },
        {
          id: 'opt-hide-link',
          label: '页面上不展示下载按钮即可',
          feedback: '知道 URL 仍可直接访问。',
        },
      ],
      answer: 'opt-authz-download',
    },
  ],
  review: {
    prompt: '复习对象级授权：',
    checklist: ['会话身份', '查询带 owner'],
    questions: [
      {
        id: 'q-404-vs-403',
        prompt: '越权访问别人的订单时，为什么有的系统返回 404 而不是 403？',
        options: [
          {
            id: 'a-no-oracle',
            label: '避免用状态码告诉对方“这个订单号存在但不属于你”',
            feedback: '正确。减少对象存在性泄露。',
          },
          {
            id: 'a-always-200',
            label: '越权时也必须返回 200 和空对象以外的详细错误栈',
            feedback: '不应泄露内部细节。',
          },
        ],
        answer: 'a-no-oracle',
      },
    ],
  },
  evidence: {
    task: '跑通订单归属测试。',
    checklist: ['读不到他人订单', '不能改他人地址'],
  },
  sources: ['owasp-api-top-10', 'owasp-top-10'],
  updatedAt: '2026-12-17',
};

export default lesson;
