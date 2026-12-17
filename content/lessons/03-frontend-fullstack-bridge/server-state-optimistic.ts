import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'server-state-optimistic',
  scenario:
    '你在给社区帖子做“秒赞”按钮：用户一点赞，前端立刻把红心点亮、点赞数从 10 变成 11（乐观更新）。结果某用户手速飞快，连点两下“赞 -> 取消赞”，第一下点赞请求在网络里拐了个弯晚到且报错 `500`，错误回滚代码直接把界面复原成了旧状态或者乱扣成了 9；更糟的是，管理员在后台刚改完你的权限，你的前端缓存却配置了永不过期且变更后从不失效，害用户多刷了十分钟错误菜单。',
  objectives: [
    {
      text: '彻底分清“本地 UI 状态”与“远端服务端状态（只是一张会过期的快照）”，掌握缓存失效时机与游标分页防漂移',
      evidence: '结合生产事件排查缓存脏读根因，并在架构 Audit 中拦截滥用乐观更新与 OFFSET 漂移方案',
    },
    {
      text: '掌握带版本号守卫（Version / Seq Guard）的乐观更新提交与失败安全回滚，消灭连点时的“僵尸回滚”',
      evidence:
        '在 Python 3 与 JS 双轨独立实现 `OptimisticDocStore`，跑通并发连点与乱序服务端回包守卫测试',
    },
  ],
  activities: [
    {
      id: 'predict-optimistic-bug',
      kind: 'predict',
      title: '先猜一猜：没有版本号守卫的“盲目乐观回滚”会捅出什么娄子？',
      prompt:
        '某条目初始服务端状态是 `{ liked: false, count: 10 }`。用户 0ms 点击点赞（乐观改成 `11`，发请求 #1），100ms 后反悔又点取消（乐观改成 `10`，发请求 #2 并且 150ms 成功返回）。结果 900ms 时请求 #1 报错超时，其 `catch` 块盲目执行 `setCount(c => c - 1)` 扣 1 回滚，最终屏幕显示什么？',
      options: [
        {
          id: 'opt-count-9',
          label:
            '点赞数变成 9（实际服务端是 10）！因为没有检查请求 #1 是否已被后续操作覆盖就盲目扣减',
          feedback:
            '完全正确！这叫“僵尸回滚（Zombie Rollback）”。乐观回滚必须绑定变更序号/版本号：只有当失败的请求仍是当前最新未决变更时，才允许回滚到最新确认的 `serverValue`。',
        },
        {
          id: 'opt-count-10',
          label: '依然稳稳显示 10，因为 React 的 setState 会自动抵消过期回滚',
          feedback:
            '前端框架根本不知道哪个请求先发、哪个已被替代，不加版本号守卫就会把用户刚刚改好的状态又倒扣回去。',
        },
        {
          id: 'opt-server-fix',
          label: '后端报错 500 时会自动推送一条 WebSocket 修正前端局部计数',
          feedback:
            '普通 REST `POST` 报错只返回 HTTP 状态码，前端状态一致性必须由前端自己的变更状态机来守护。',
        },
      ],
      answer: 'opt-count-9',
    },
    {
      id: 'explain-server-state',
      kind: 'explain',
      title: '机制拆解：把前端缓存当“过期拍立得”，把服务端当唯一真相',
      blocks: [
        {
          type: 'text',
          text: '刚学全栈最容易犯的混淆，是把 `isSidebarOpen` 这类**本地 UI 状态**，和帖子列表、购物车、个人权限这类**服务端状态（Server State）**当成同一件事。本地 UI 状态你说了算；但服务端状态真正的事实源远在服务器数据库里，其他人、定时任务、其他标签页随时都在改它——**前端缓存永远只是一张带时间戳的过期拍立得照片**。',
        },
        {
          type: 'flow',
          caption: '带版本守卫的乐观更新与缓存失效闭环',
          nodes: [
            '用户交互 -> 分配递增 clientSeq，先更新乐观 UI 视图',
            '向服务端发送变更（并携带基线版本 / 幂等键）',
            '成功回包 -> 校验 serverVersion 单调递增才更新服务端快照；仅当无更新的本地未决变更才覆盖 UI，并失效关联列表缓存',
            '失败回包 -> 仅当 seq === latestSeq（未被后续手速覆盖）才安全回滚到最新 serverValue',
          ],
        },
        {
          type: 'code',
          lang: 'ts',
          caption:
            '乐观更新的核心判断：区分 `serverValue`（远端已确认快照）与 `uiValue`（乐观展示层），以及用单调版本号拦截乱序覆盖',
          code: `// 1. 游标分页（Keyset Cursor）替代 OFFSET，避免实时插入新帖导致翻页重复
const page2 = await fetch('/api/posts?cursor=' + encodeURIComponent(lastPost.cursorId) + '&limit=20');

// 2. 乐观更新提交与回滚：只用最新版本护航
function onServerResponse(seq: number, serverVal: number, serverVer: number) {
  if (serverVer > store.serverVersion) {
    store.serverValue = serverVal;
    store.serverVersion = serverVer;
  }
  // 如果用户在途期间又手快点了一次更新（latestSeq > seq），先保住最新意图等最后一次落盘
  if (seq === store.latestSeq) {
    store.uiValue = store.serverValue;
  }
}`,
        },
        {
          type: 'compare',
          left: {
            title: '本地 UI 状态（Client-Owned）',
            items: [
              '弹窗开关、表单草稿、高亮 Tab、主题切换',
              '浏览器是唯一事实源，同步变更永远一致',
              '不需要失效重拉，也不存在别人并发篡改',
            ],
          },
          right: {
            title: '服务端状态缓存（Remote Snapshot）',
            items: [
              '列表分页、点赞数、权限角色、订单详情',
              '受并发修改影响，需切窗口重拉（SWR）与写后缓存失效（Invalidate）',
              'Feed 无限流用游标（Cursor）防新数据插入导致 OFFSET 重复/漏项',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：1）**高风险/不可逆动作严禁乐观更新**——支付扣款、转账、永久删库、改密码这类操作绝不能“先假装成功弹绿勾，失败再弹回滚”，用户会误以为已成交并直接关掉网页！只把乐观 UI 用于点赞、收藏、排序、Todo 勾选等低风险可逆操作；2）**无限滚动列表绝不能硬写 `OFFSET` 翻页**——只要第一页新插了 1 条动态，第二页 `OFFSET 10` 就会把第一页末尾那条再重复吐给你一次；3）**变更成功后要失效（Invalidate）相关汇总缓存**，别以为只改一条局部字段就能同步好所有排序分页与总数。',
        },
      ],
    },
    {
      id: 'incident-stale-cache-drift',
      kind: 'incident',
      title: '线上排障：为什么后台已收回会员权限，用户页面还能继续点亮 15 分钟？',
      prompt: '根据前端观测面板与服务端响应日志，选出最准确的系统性根因：',
      service: 'web-dashboard-cache',
      metrics: [
        { label: '前端权限缓存 TTL', value: 'Infinity (仅内存首载拉取一次)', tone: 'error' },
        { label: '服务端 /api/orders 响应', value: '403 Forbidden', tone: 'warn' },
        { label: '前端菜单展现角色', value: 'VIP_PRO (脏快照)', tone: 'error' },
      ],
      logs: [
        {
          time: '09:00:00',
          level: 'INFO',
          message:
            'Client hydrated queryCache["userProfile"] = { role: "VIP_PRO", fetchedAt: 09:00 }',
        },
        {
          time: '09:02:30',
          level: 'INFO',
          message:
            'Client called POST /api/subscription/cancel -> 200 OK (skipped query invalidation)',
        },
        {
          time: '09:04:10',
          level: 'WARN',
          message:
            'User switched window & clicked VIP export button; UI trusted cached role="VIP_PRO"',
        },
        {
          time: '09:04:11',
          level: 'ERROR',
          message:
            'Server returned 403 Forbidden; UI flashed crash because cached role != server state',
        },
      ],
      options: [
        {
          id: 'opt-missing-invalidation',
          label:
            '取消订阅变更成功后没有失效（Invalidate）关联的 userProfile 缓存，且缓存策略未配置合理 staleTime / 切窗重拉，导致 UI 长期滞留在过期快照',
          feedback:
            '完全定位！写操作成功只是改变了服务端真相，本地一切受影响的查询缓存必须显式失效重拉，并在遇到 401/403 时同步清缓存纠正 UI。',
        },
        {
          id: 'opt-browser-bug',
          label: '浏览器 fetch() 默认会无限缓存 POST 请求和 GET 请求一辈子',
          feedback:
            '这锅不在 fetch 默认行为，而是应用层的查询缓存配了无限过期时间，且在 `cancel` 变更成功后忘了做缓存失效。',
        },
        {
          id: 'opt-optimistic-cancel',
          label:
            '因为取消订阅没有用乐观更新，只要前端直接把本地 role 改成 FREE 就永远不需要查后端了',
          feedback:
            '只手动改一处局部字段治标不治本（其它关联配额、到期时间、权限列表仍会撕裂），更何况权限本就该以服务端重新拉取的真相为准。',
        },
      ],
      answer: 'opt-missing-invalidation',
    },
    {
      id: 'code-optimistic-version-guard',
      kind: 'code',
      title: '动手实现：带版本号守卫的乐观状态存储（Python / JS 双轨）',
      prompt:
        '请实现 `OptimisticDocStore(initial_value, initial_version=0)`（JS 为 `initialValue, initialVersion = 0`）：1）内部维护服务端权威快照 `server_value` / `server_version`、前端展现 `ui_value`、递增序号 `latest_seq` 与未决集合 `pending`；2）`apply_optimistic(next_value)` / `applyOptimistic(nextValue)` 递增 `latest_seq`、记入 `pending`、立即更新 `ui_value`，返回该次 `seq`；3）`commit(seq, server_value, server_version)`：若 `seq` 不在 `pending` 或 `server_version <= 当前 server_version`（过期的乱序回包），移除 `seq` 后直接返回 `False/false`；否则更新 `server_value` 与 `server_version`，且**仅当 `seq == latest_seq` 时才把 `ui_value` 同步成 `server_value`**（保护更晚发出的未决乐观操作不被覆盖！），返回 `True/true`；4）`rollback(seq)`：从 `pending` 移除 `seq`；仅当 `seq == latest_seq` 时才把 `ui_value` 回滚到最新 `server_value` 并返回 `True/true`，若已被更新的乐观操作覆盖则保留新 UI 并返回 `False/false`。',
      hints: [
        '关键区分两个场景：用户连点 s1 -> s2，此时 latest_seq=2。如果 s1 先成功 commit（ver=2 > ver=1），我们要更新 server_value 和 server_version，但因为 s2 还在路上（1 != 2），ui_value 必须保留 s2 的样子！',
        '反过来如果 s2 先成功 commit（ver=3），后到的 s1（ver=2 <= 3）必须被单调版本号拦截，绝对不能倒退 server_value！',
        '如果 s1 失败调用 rollback(s1) 时 s2 仍未决（1 != 2），rollback(s1) 直接返回 False 且不碰 ui_value；等 s2 真失败调用 rollback(s2) 时（2 == 2），再把 ui_value 回滚到当前最新的 server_value（哪怕 s1 期间已经把 server_value 推进到了最新值！）。',
      ],
      python: {
        starter: `class OptimisticDocStore:
    def __init__(self, initial_value: object, initial_version: int = 0) -> None:
        self.server_value = initial_value
        self.server_version = initial_version
        self.ui_value = initial_value
        self.latest_seq = 0
        self.pending: set[int] = set()

    def apply_optimistic(self, next_value: object) -> int:
        # TODO: 分配递增 seq，记录 pending 并立即更新 ui_value
        self.ui_value = next_value
        return 1

    def commit(self, seq: int, server_value: object, server_version: int) -> bool:
        # TODO: 下面反例未校验 pending、server_version 单调性与 latest_seq，会引发乱序脏覆盖
        self.server_value = server_value
        self.server_version = server_version
        self.ui_value = server_value
        return True

    def rollback(self, seq: int) -> bool:
        # TODO: 下面反例盲目回滚 ui_value，会产生“僵尸回滚”覆盖更新操作
        self.ui_value = self.server_value
        return True

    def snapshot(self) -> dict[str, object]:
        return {
            "ui_value": self.ui_value,
            "server_value": self.server_value,
            "server_version": self.server_version,
            "pending_count": len(self.pending),
        }
`,
        tests: `# 1. Normal commit
store = OptimisticDocStore(10, 1)
s1 = store.apply_optimistic(11)
assert store.snapshot()["ui_value"] == 11
assert store.commit(s1, 11, 2) is True
assert store.snapshot() == {"ui_value": 11, "server_value": 11, "server_version": 2, "pending_count": 0}

# 2. Rapid s2 -> s3: s2 commits while s3 is still pending, then s3 fails
s2 = store.apply_optimistic(12)
s3 = store.apply_optimistic(10)
assert store.snapshot()["ui_value"] == 10
assert store.commit(s2, 12, 3) is True
# s3 is newer, so UI must stay 10 until s3 settles, while server snapshot advances to 12(v3)
assert store.snapshot()["ui_value"] == 10
assert store.snapshot()["server_value"] == 12
assert store.snapshot()["server_version"] == 3
# Now s3 fails -> rolls back to latest confirmed server_value (12, NOT 11!)
assert store.rollback(s3) is True
assert store.snapshot()["ui_value"] == 12
assert store.snapshot()["pending_count"] == 0

# 3. Stale failure rollback and stale server_version rejection
s4 = store.apply_optimistic(13)
s5 = store.apply_optimistic(14)
assert store.rollback(s4) is False, "stale rollback s4 must NOT clobber s5 UI"
assert store.snapshot()["ui_value"] == 14
assert store.commit(s5, 14, 4) is True
# Even if an old commit with stale version=3 arrives later, reject it
s6 = store.apply_optimistic(15)
assert store.commit(s6, 99, 3) is False
assert store.snapshot()["server_value"] == 14
assert store.snapshot()["server_version"] == 4
`,
        solution: `class OptimisticDocStore:
    def __init__(self, initial_value: object, initial_version: int = 0) -> None:
        self.server_value = initial_value
        self.server_version = initial_version
        self.ui_value = initial_value
        self.latest_seq = 0
        self.pending: set[int] = set()

    def apply_optimistic(self, next_value: object) -> int:
        self.latest_seq += 1
        seq = self.latest_seq
        self.pending.add(seq)
        self.ui_value = next_value
        return seq

    def commit(self, seq: int, server_value: object, server_version: int) -> bool:
        if seq not in self.pending:
            return False
        self.pending.remove(seq)
        if server_version <= self.server_version:
            return False
        self.server_value = server_value
        self.server_version = server_version
        if seq == self.latest_seq:
            self.ui_value = self.server_value
        return True

    def rollback(self, seq: int) -> bool:
        if seq not in self.pending:
            return False
        self.pending.remove(seq)
        if seq == self.latest_seq:
            self.ui_value = self.server_value
            return True
        return False

    def snapshot(self) -> dict[str, object]:
        return {
            "ui_value": self.ui_value,
            "server_value": self.server_value,
            "server_version": self.server_version,
            "pending_count": len(self.pending),
        }
`,
      },
      js: {
        starter: `class OptimisticDocStore {
  constructor(initialValue, initialVersion = 0) {
    this.serverValue = initialValue;
    this.serverVersion = initialVersion;
    this.uiValue = initialValue;
    this.latestSeq = 0;
    this.pending = new Set();
  }

  applyOptimistic(nextValue) {
    // TODO: 分配递增 seq，加入 pending 并更新 uiValue
    this.uiValue = nextValue;
    return 1;
  }

  commit(seq, serverValue, serverVersion) {
    // TODO: 缺少 pending、单调 serverVersion 与 latestSeq 守卫
    this.serverValue = serverValue;
    this.serverVersion = serverVersion;
    this.uiValue = serverValue;
    return true;
  }

  rollback(seq) {
    // TODO: 缺少 latestSeq 守卫，直接回滚会造成僵尸覆盖
    this.uiValue = this.serverValue;
    return true;
  }

  snapshot() {
    return {
      uiValue: this.uiValue,
      serverValue: this.serverValue,
      serverVersion: this.serverVersion,
      pendingCount: this.pending.size,
    };
  }
}
`,
        tests: `const store = new OptimisticDocStore(10, 1);
const s1 = store.applyOptimistic(11);
if (store.snapshot().uiValue !== 11) throw new Error('expected optimistic uiValue 11');
if (store.commit(s1, 11, 2) !== true) throw new Error('s1 commit should pass');
if (store.snapshot().serverVersion !== 2 || store.snapshot().pendingCount !== 0) {
  throw new Error('expected committed v2');
}

const s2 = store.applyOptimistic(12);
const s3 = store.applyOptimistic(10);
if (store.snapshot().uiValue !== 10) throw new Error('expected uiValue 10');
if (store.commit(s2, 12, 3) !== true) throw new Error('s2 commit should pass');
if (store.snapshot().uiValue !== 10 || store.snapshot().serverValue !== 12) {
  throw new Error('s2 commit must keep pending s3 UI while advancing serverValue');
}
if (store.rollback(s3) !== true) throw new Error('latest s3 rollback should apply');
if (store.snapshot().uiValue !== 12 || store.snapshot().pendingCount !== 0) {
  throw new Error('s3 rollback must revert to latest serverValue 12');
}

const s4 = store.applyOptimistic(13);
const s5 = store.applyOptimistic(14);
if (store.rollback(s4) !== false) throw new Error('stale rollback s4 must not clobber s5');
if (store.snapshot().uiValue !== 14) throw new Error('uiValue must remain 14');
if (store.commit(s5, 14, 4) !== true) throw new Error('s5 commit should pass');

const s6 = store.applyOptimistic(15);
if (store.commit(s6, 99, 3) !== false) throw new Error('stale serverVersion must be rejected');
if (store.snapshot().serverValue !== 14 || store.snapshot().serverVersion !== 4) {
  throw new Error('stale server commit overwrote v4');
}
`,
        solution: `class OptimisticDocStore {
  constructor(initialValue, initialVersion = 0) {
    this.serverValue = initialValue;
    this.serverVersion = initialVersion;
    this.uiValue = initialValue;
    this.latestSeq = 0;
    this.pending = new Set();
  }

  applyOptimistic(nextValue) {
    this.latestSeq += 1;
    const seq = this.latestSeq;
    this.pending.add(seq);
    this.uiValue = nextValue;
    return seq;
  }

  commit(seq, serverValue, serverVersion) {
    if (!this.pending.has(seq)) {
      return false;
    }
    this.pending.delete(seq);
    if (serverVersion <= this.serverVersion) {
      return false;
    }
    this.serverValue = serverValue;
    this.serverVersion = serverVersion;
    if (seq === this.latestSeq) {
      this.uiValue = this.serverValue;
    }
    return true;
  }

  rollback(seq) {
    if (!this.pending.has(seq)) {
      return false;
    }
    this.pending.delete(seq);
    if (seq === this.latestSeq) {
      this.uiValue = this.serverValue;
      return true;
    }
    return false;
  }

  snapshot() {
    return {
      uiValue: this.uiValue,
      serverValue: this.serverValue,
      serverVersion: this.serverVersion,
      pendingCount: this.pending.size,
    };
  }
}
`,
      },
    },
    {
      id: 'audit-server-state-design',
      kind: 'audit',
      title: '架构判断 Audit：审查前端服务端状态与乐观更新方案',
      prompt: '对照以下产品可靠性与数据一致性约束，逐条审核设计提案（保留 / 精简 / 驳回）：',
      proposalTitle: '社交与电商平台前端状态架构提案',
      constraints: [
        '高并发下多人同时发新帖与点赞',
        '涉及点赞切换、Feed 无限滚动流与订单支付提交三个场景',
        '严禁出现虚假支付成功提示、重复分页或僵尸回滚',
      ],
      items: [
        {
          id: 'item-keep-like-guard',
          title: '点赞切换：采用带 seq 版本守卫的乐观更新 + 失败回滚，成功后失效明细计数缓存',
          proposal: '点击瞬间切图标并递增 clientSeq；若失败且无更新操作再回滚，同时刷新关联榜单。',
          verdict: 'keep',
          feedback:
            '稳健且合理！点赞属于高频低风险可逆动作，搭配版本守卫既保证手感零延迟，又彻底规避连点错乱。',
        },
        {
          id: 'item-reject-optimistic-pay',
          title: '订单确认支付：点击提交后同样启用乐观更新，直接跳转“支付成功！”页面并异步扣款',
          proposal: '为了让结账体验像点赞一样快，先展示成功收据，后台真失败了再弹窗通知回滚。',
          verdict: 'reject',
          feedback:
            '必须坚决驳回！支付扣款、删账号、发邮件属于不可逆高风险写操作，绝不能在服务端确认落库前提前向用户谎报成功！',
        },
        {
          id: 'item-simplify-offset-feed',
          title: 'Feed 无限滚动：后端继续用传统 OFFSET page*20，前端靠数组合并去重来凑',
          proposal: '前端自己维护页号 page=1,2,3 请求最省事。',
          verdict: 'simplify',
          feedback:
            '存在结构性翻页漂移且让前后端背负无谓补丁，应改换游标！实时插入新帖会导致 OFFSET 漏项或重复，改用游标分页既彻底消重又加快后端查询。',
          recommendedFix:
            '直接改成基于最后一条记录游标（如 cursorId / created_at）的游标分页，无需前端硬凑去重。',
        },
      ],
    },
    {
      id: 'recall-server-state',
      kind: 'recall',
      title: '遮蔽回忆：不用看讲解讲明服务端状态三守则',
      prompt: '开启顶部遮蔽开关，检查自己能否顺畅说出下面三题：',
      checklist: [
        '本地 UI 状态与服务端状态最大的本质差异是什么？为什么变更成功要失效相关缓存？',
        '快速连点两次乐观操作时，为什么旧请求失败不能盲目 `ui = prev` 或 `count - 1`？',
        '为什么 Feed 无限滚动流要用游标（Cursor）而不是页码 `OFFSET`？以及哪类操作绝对禁止乐观更新？',
      ],
    },
    {
      id: 'transfer-cursor-pagination',
      kind: 'transfer',
      title: '跨情境迁移：新闻流下滑加载第二页时怎么总是看到重复老文章？',
      scenario:
        '你刷一个热门新闻流：第一页请求 `GET /posts?limit=10&offset=0` 拿到最新 10 篇（ID 100 到 91）。你花了 15 秒看完准备滑到底部加载第 2 页 `offset=10`，恰巧这 15 秒内小编新发了 3 篇热文（ID 103、102、101）。结果第 2 页开头竟然又出现了刚才已经读过的 ID 93、92、91！',
      prompt: '造成这一“滑到底却重复看旧帖”现象的本质原因与正统解法是什么？',
      options: [
        {
          id: 'opt-cursor-fix',
          label:
            'OFFSET 按“从第 1 行数起跳过 N 行”计算，顶部新插入 3 行把全表整体往下挤了 3 格；改用基于末条锚点（如 ?before_id=91&limit=10）的游标分页即可根治',
          feedback:
            '一针见血！游标分页把锚点钉在具体那条记录（ID 91）之后，不管前面新插入了多少条，第 2 页永远严丝合缝地从 ID 90 开始取。',
        },
        {
          id: 'opt-clear-cache',
          label:
            '因为浏览器没有关掉 HTTP 缓存，只要加上 Cache-Control: no-store 就能解决 offset 重复',
          feedback:
            '错！即便每次都直连数据库最新数据，数据库在执行 `OFFSET 10` 时依然会把新插入的那 3 条算进去导致整页偏移。',
        },
      ],
      answer: 'opt-cursor-fix',
    },
  ],
  review: {
    prompt: '离开本课前锁定服务端状态的两道边界：',
    checklist: [
      '变更后失效相关缓存，区分 serverValue 与乐观 uiValue 并加单调版本守卫',
      '可逆低风险可用乐观 UI，高风险不可逆操作等待真实回包；流式列表选游标分页',
    ],
    questions: [
      {
        id: 'q-optimistic-scope',
        prompt: '以下哪种用户交互最适合使用乐观更新（Optimistic UI）？',
        options: [
          {
            id: 'a-todo-toggle',
            label: '待办事项勾选完成状态或文章点赞收藏（可逆、低风险、高频期待零延迟反馈）',
            feedback:
              '完全正确！即便偶发网络失败，静默回滚并轻提示重试点即可，不会造成资损或信任灾难。',
          },
          {
            id: 'a-bank-transfer',
            label: '银行大额跨行转账提交与删除线上生产数据库确认按钮',
            feedback:
              '大错特错！高风险不可逆写操作必须显式展示提交中（Submitting）并老实等待服务端权威回包。',
          },
        ],
        answer: 'a-todo-toggle',
      },
      {
        id: 'q-version-guard',
        prompt:
          '在连点触发 s1 与 s2 两次乐观更新且 s2 已先行成功后，迟到的 s1 突然携带旧版本号 `ver=2` 到达，应当如何处置？',
        options: [
          {
            id: 'a-drop-stale-ver',
            label:
              '比较 serverVersion <= 当前已确认版本，直接丢弃该过期回包，绝不倒退 serverValue 和 UI',
            feedback: '精准！单调版本号守卫确保后端状态和前端快照都只进不退。',
          },
          {
            id: 'a-overwrite-ui',
            label: '先用 s1 覆盖 uiValue，等用户下次手动刷新页面时再自动恢复',
            feedback: '这会导致画面倒流回旧数据，破坏用户对连续操作确定性的信任。',
          },
        ],
        answer: 'a-drop-stale-ver',
      },
    ],
  },
  evidence: {
    task: '跑通 Python 3 与 JS 双轨 `OptimisticDocStore` 版本守卫与并发连点回滚测试，并完成线上缓存事故定位与架构 Audit 审校。',
    checklist: [
      '连点 s2 -> s3 时 s2 先提交不覆盖未决 s3，s3 失败时正确回滚到最新确认值',
      '过期版本号 serverVersion <= current 被准确拦截',
      '能讲清游标分页防偏移原理与禁止乐观更新的业务边界',
    ],
  },
  sources: ['mdn-http', 'rfc-9110-http', 'system-design-primer'],
  updatedAt: '2026-12-17',
};

export default lesson;
