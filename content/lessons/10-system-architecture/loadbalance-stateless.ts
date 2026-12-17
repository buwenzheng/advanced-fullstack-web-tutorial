import type { LessonBody } from '@fullstack-lab/shared';

const lesson: LessonBody = {
  id: 'loadbalance-stateless',
  scenario:
    '登录后把会话放在应用进程内存里。加了第二台机器后，用户一会儿显示已登录，一会儿又被踢回登录页。发布时直接杀进程，进行中的请求全部中断。',
  objectives: [
    {
      text: '把会话和上传等状态移出单机内存，让负载均衡可以把请求打到任意健康实例，并配合优雅停机',
      evidence: '判断哪些状态必须外置，以及实例下线前应先摘流量',
    },
  ],
  activities: [
    {
      id: 'predict-sticky',
      kind: 'predict',
      title: '先猜一猜：会话放在单机内存，加机器后会怎样？',
      prompt: '负载均衡把同一用户的下一次请求打到另一台实例。',
      options: [
        {
          id: 'opt-session-miss',
          label: '新实例找不到内存里的会话，用户表现为掉登录或状态丢失',
          feedback: '对。水平扩展要求请求不依赖某一台机器的本地内存。',
        },
        {
          id: 'opt-memory-shared',
          label: '多台机器会自动共享进程内存',
          feedback: '进程内存彼此隔离。',
        },
      ],
      answer: 'opt-session-miss',
    },
    {
      id: 'explain-lb',
      kind: 'explain',
      title: '机制拆解：无状态实例与流量调度',
      blocks: [
        {
          type: 'text',
          text: '负载均衡把请求分到多台实例。L4 看连接，L7 还能看 HTTP 路径和头。要让任意实例都能处理请求，会话、上传和锁应放到共享存储。粘滞会话只是临时拐杖。优雅停机要先从负载均衡摘除，等在途请求结束再退出。',
        },
        {
          type: 'compare',
          left: {
            title: '可水平扩展',
            items: ['会话放 Redis/数据库', '实例可随时替换', '停机先摘流量'],
          },
          right: {
            title: '难扩展',
            items: ['登录态只在本机内存', '上传文件只写本地盘', '发布直接杀进程'],
          },
        },
        {
          type: 'callout',
          tone: 'boundary',
          text: '反模式边界：无状态不是“什么都不存”，而是不把关键状态绑在某一台应用实例上。健康检查失败的实例必须停止接新流量。',
        },
      ],
    },
    {
      id: 'code-stateless',
      kind: 'code',
      title: '动手：会话外置与摘流判断',
      prompt:
        '实现 `route_ok(session_store, draining)` / `routeOk`：`session_store` 为 `shared` 且 `draining` 为 False 时返回 True。实现 `pick_instance(healthy)` / `pickInstance`：返回 healthy 列表的第一个名字；列表为空返回空字符串。',
      hints: ['draining 中的实例不应再接新请求。', '没有健康实例时不要编造名字。'],
      python: {
        starter: `def route_ok(session_store, draining):
    return True


def pick_instance(healthy):
    return "local"
`,
        tests: `assert route_ok("shared", False) is True
assert route_ok("memory", False) is False
assert route_ok("shared", True) is False
assert pick_instance(["a", "b"]) == "a"
assert pick_instance([]) == ""
`,
        solution: `def route_ok(session_store, draining):
    return session_store == "shared" and not draining


def pick_instance(healthy):
    if not healthy:
        return ""
    return healthy[0]
`,
      },
      js: {
        starter: `function routeOk(sessionStore, draining) {
  return true;
}

function pickInstance(healthy) {
  return 'local';
}
`,
        tests: `if (routeOk('shared', false) !== true) throw new Error('ok');
if (routeOk('memory', false) !== false) throw new Error('memory');
if (routeOk('shared', true) !== false) throw new Error('drain');
if (pickInstance(['a', 'b']) !== 'a') throw new Error('pick');
if (pickInstance([]) !== '') throw new Error('empty');
`,
        solution: `function routeOk(sessionStore, draining) {
  return sessionStore === 'shared' && !draining;
}

function pickInstance(healthy) {
  return healthy[0] || '';
}
`,
      },
    },
    {
      id: 'audit-scale',
      kind: 'audit',
      title: '审校：扩容方案',
      prompt: '按“登录态目前在单机内存”判定。',
      proposalTitle: '先加机器并打开粘滞会话',
      constraints: ['任意实例都能处理已登录请求', '发布不能硬杀在途请求', '不要把粘滞当长期方案'],
      items: [
        {
          id: 'item-shared-session',
          title: '把会话迁到共享存储',
          proposal: '实例之间不再依赖本地内存。',
          verdict: 'keep',
          feedback: '这是水平扩展的前提。',
        },
        {
          id: 'item-reject-sticky-only',
          title: '只靠粘滞会话，不迁状态',
          proposal: '先加机器再说。',
          verdict: 'reject',
          feedback: '实例宕机或发布时粘滞会失效。',
          recommendedFix: '外置会话后再扩容。',
        },
        {
          id: 'item-simplify-lb',
          title: '先用现成七层负载均衡，不必自研调度器',
          proposal: '健康检查和摘流用现成能力。',
          verdict: 'simplify',
          feedback: '小团队先用成熟组件。',
        },
      ],
    },
    {
      id: 'recall-lb',
      kind: 'recall',
      title: '遮蔽回忆：无状态到底指什么？',
      prompt: '合上讲解后回答：',
      checklist: ['为什么粘滞会话不够', '优雅停机为什么要先摘流量'],
    },
    {
      id: 'transfer-upload',
      kind: 'transfer',
      title: '迁移：多实例文件上传',
      scenario: '用户分片上传到实例 A 的本地磁盘，完成请求被打到实例 B。',
      prompt: '正确架构是？',
      options: [
        {
          id: 'opt-object-store',
          label: '分片写入共享对象存储，完成接口不依赖某一台机器的本地盘',
          feedback: '对。本地盘会把上传状态绑死在单实例。',
        },
        {
          id: 'opt-sticky-upload',
          label: '强制该用户所有上传请求都粘在实例 A',
          feedback: '实例 A 重启后分片仍然会丢。',
        },
      ],
      answer: 'opt-object-store',
    },
  ],
  review: {
    prompt: '复习负载均衡：',
    checklist: ['状态外置', '健康检查'],
    questions: [
      {
        id: 'q-l7',
        prompt: '七层负载均衡相对四层，多出来的关键能力是？',
        options: [
          {
            id: 'a-http',
            label: '可以按 HTTP 路径、主机名和头做转发',
            feedback: '正确。',
          },
          {
            id: 'a-memory',
            label: '可以自动共享各实例的进程内存',
            feedback: '负载均衡不共享应用内存。',
          },
        ],
        answer: 'a-http',
      },
    ],
  },
  evidence: {
    task: '跑通无状态路由测试，并完成扩容审校。',
    checklist: ['内存会话不能直接扩容', '排空中的实例不接新流量'],
  },
  sources: ['system-design-primer', 'redis-patterns'],
  updatedAt: '2026-12-17',
};

export default lesson;
