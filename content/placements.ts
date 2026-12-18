import type { StagePlacement } from '@fullstack-lab/shared';

export const STAGE_PLACEMENTS: StagePlacement[] = [
  {
    stage: 'dev-foundations',
    passThreshold: 2,
    questions: [
      {
        id: 'df-ssh-perm',
        prompt: '排查部署脚本连接 SSH 失败时看到权限报错，哪种私钥文件权限修复最合理？',
        code: 'Permissions 0777 for id_ed25519 are too open.',
        options: [
          {
            id: 'chmod-777',
            label: '改为 chmod 755 id_ed25519',
            feedback: '组与其他用户仍可读私钥，SSH 依然会拒绝连接。',
          },
          {
            id: 'chmod-600',
            label: '改为 chmod 600 id_ed25519',
            feedback: '正确，只允许当前属主读写私钥，符合最小权限基线。',
          },
          {
            id: 'skip-check',
            label: '删除私钥改用明文密码免检',
            feedback: '既丢失非对称认证安全性，又无法用于无交互部署。',
          },
        ],
        answer: 'chmod-600',
        coversLessons: ['cli-shell-filesystem', 'debugging-profiling-mindset'],
      },
      {
        id: 'df-git-reset',
        prompt:
          '同事误执行 git reset --hard HEAD~2 丢了还没 push 的提交，哪条命令最先用来定位原提交 SHA？',
        options: [
          {
            id: 'git-reflog',
            label: 'git reflog',
            feedback: '正确，reflog 记录了本地 HEAD 指针移动历史，可找回悬空提交 SHA。',
          },
          {
            id: 'git-clean',
            label: 'git clean -fd',
            feedback: '这只会清掉未跟踪文件，找不回历史提交对象。',
          },
          {
            id: 'git-pull-force',
            label: 'git pull --force',
            feedback: '强拉远端会进一步覆盖或忽略本地 reflog 中的孤立历史。',
          },
        ],
        answer: 'git-reflog',
        coversLessons: ['git-internals-branching', 'git-collab-rescue'],
      },
      {
        id: 'df-env-leak',
        prompt:
          '曾经把含真实 API Key 的 .env 提交进了 Git，最新一次提交已删掉该文件。现在推送到仓库安全吗？',
        options: [
          {
            id: 'safe-now',
            label: '安全，工作区和最新提交已经没有了',
            feedback: '错，Git 历史提交对象仍完整保存着密钥内容。',
          },
          {
            id: 'rotate-and-purge',
            label: '不安全，必须立刻吊销轮换该 Key 并清理 Git 历史',
            feedback: '正确，历史快照永久留存明文，凡入库即视作泄露。',
          },
          {
            id: 'add-gitignore',
            label: '只需补写 .gitignore 即可自动抹掉历史',
            feedback: '.gitignore 只约束未跟踪文件，无法清理历史提交对象。',
          },
        ],
        answer: 'rotate-and-purge',
        coversLessons: [
          'char-encoding-base64',
          'packages-runtime-env',
          'supply-chain-secrets-hygiene',
        ],
      },
    ],
  },
  {
    stage: 'network-http',
    passThreshold: 2,
    questions: [
      {
        id: 'nh-tls-verify',
        prompt:
          '联调第三方 HTTPS 接口遇到自签证书报错，PR 里出现 rejectUnauthorized: false，你该如何判定？',
        options: [
          {
            id: 'allow-in-prod',
            label: '能连通就行，上线也保留',
            feedback: '关闭证书校验等于退化成防不住中间人篡改的裸奔连接。',
          },
          {
            id: 'reject-disable',
            label: '严禁关闭证书校验，应配置合法 CA 或信任指定证书链',
            feedback: '正确，失去证书身份校验就无法防御 MITM 中间人劫持。',
          },
          {
            id: 'base64-body',
            label: '改用 HTTP 再把 body 做 Base64 编码即可',
            feedback: 'Base64 是编码不是加密，旁路可一秒解码且可随意篡改。',
          },
        ],
        answer: 'reject-disable',
        coversLessons: ['crypto-engineering-basics', 'https-tls-handshake'],
      },
      {
        id: 'nh-status-code',
        prompt:
          '客户端发送了金额为 -50 的非法 JSON 下单请求，服务端在业务校验层拦截后最恰当返回哪种状态码？',
        options: [
          {
            id: 'status-200',
            label: '200 OK（响应体写 code: -1）',
            feedback: '语义混乱，缓存、监控与重试中间件无法区分成功与客户端错误。',
          },
          {
            id: 'status-400',
            label: '400 Bad Request（或 422）',
            feedback: '正确，属于客户端输入契约错误，不应返回 5xx 误报服务崩溃。',
          },
          {
            id: 'status-500',
            label: '500 Internal Server Error',
            feedback: '5xx 会触发报警及客户端自动重试，把非法入参当服务端故障是反模式。',
          },
        ],
        answer: 'status-400',
        coversLessons: ['what-is-backend', 'dns-tcp-ip', 'http-anatomy'],
      },
      {
        id: 'nh-cors-cred',
        prompt:
          '前端携带 Cookie 跨域请求后端，响应头写成 Access-Control-Allow-Origin: * 且 Allow-Credentials: true，会发生什么？',
        options: [
          {
            id: 'browser-blocks',
            label: '浏览器出于同源安全规范直接拦截响应，必须改为精确 Origin 白名单',
            feedback: '正确，带凭证响应禁止通配符 *，还需配合 Vary: Origin。',
          },
          {
            id: 'works-everywhere',
            label: '所有现代浏览器都能正常读取响应与 Cookie',
            feedback: '规范明确禁止 * 与 Credentials 同时生效，浏览器会在前端拦截。',
          },
          {
            id: 'only-get-ok',
            label: '仅 POST 会失败，GET 仍能带上第三方 Cookie',
            feedback: '无论 GET/POST，只要带凭证响应头为 * 都会被浏览器拒收。',
          },
        ],
        answer: 'browser-blocks',
        coversLessons: ['server-process-env', 'cors-browser-security'],
      },
    ],
  },
  {
    stage: 'frontend-fullstack-bridge',
    passThreshold: 2,
    questions: [
      {
        id: 'fe-ts-runtime',
        prompt:
          '后端接口突然把 price 字段从数字改成 null，但前端已经写了 interface Order { price: number }。线上会发生什么？',
        options: [
          {
            id: 'ts-blocks-runtime',
            label: 'TypeScript 会在浏览器运行期自动拦截并报类型错误',
            feedback: 'TS 类型在编译为 JS 后完全擦除，线上运行时没有任何防护。',
          },
          {
            id: 'needs-zod',
            label: 'TS 不提供运行期保障，必须在网络边界用 Zod 等 Schema 做 parse 校验',
            feedback: '正确，静态类型只管编译期，跨边界 JSON 必须用运行时 Schema 校验。',
          },
          {
            id: 'as-any',
            label: '只需在 fetch 结果上加 as Order 断言就能保证安全',
            feedback: '类型断言只是欺骗编译器，运行时照样拿到 null 触发 NaN 或崩溃。',
          },
        ],
        answer: 'needs-zod',
        coversLessons: ['ts-contract-schema', 'csr-ssr-bff-boundaries'],
      },
      {
        id: 'fe-race-abort',
        prompt:
          '用户快速输入 "re" 然后立刻补全成 "react"，"re" 的请求比 "react" 慢 600ms 返回，如何杜绝旧结果覆盖新页面？',
        options: [
          {
            id: 'abort-or-seq',
            label: '使用 AbortController 取消前序请求，或校验最新请求版本号再写入状态',
            feedback: '正确，从源头中断旧请求或按序号丢弃过期响应，彻底消除竞态覆盖。',
          },
          {
            id: 'settimeout-fixed',
            label: '把每次请求统一延迟 500ms 再渲染',
            feedback: '固定延迟无法消除网络抖动导致的乱序到达，还白白拖慢正常响应。',
          },
          {
            id: 'ignore-loading',
            label: '请求期间禁用整个输入框不准再敲字',
            feedback: '严重破坏输入流畅度，并不能代替异步竞态控制。',
          },
        ],
        answer: 'abort-or-seq',
        coversLessons: ['async-event-loop', 'frontend-race-state', 'server-state-optimistic'],
      },
      {
        id: 'fe-sse-vs-ws',
        prompt:
          '需要实现大模型问答的“逐字打字机流式输出”，且不需要客户端高频反向发二进制帧，更稳妥的选型是？',
        options: [
          {
            id: 'sse-stream',
            label: 'SSE（Server-Sent Events），原生复用 HTTP 并支持断线重连',
            feedback: '正确，单向文本流用 SSE 对代理/CDN/鉴权最友好，无需维护双工状态。',
          },
          {
            id: 'short-poll',
            label: '每 50ms 发起一次短轮询 GET 接口',
            feedback: '大量空请求会浪费连接数和带宽，延迟和成本都很差。',
          },
          {
            id: 'udp-raw',
            label: '让浏览器直接开原生 UDP Socket 连后端',
            feedback: '普通 Web 页面并不支持任意原始 UDP，也不解决可靠流式顺序传输。',
          },
        ],
        answer: 'sse-stream',
        coversLessons: ['realtime-sse-websocket', 'web-perf-a11y'],
      },
    ],
  },
  {
    stage: 'dsa-foundations',
    passThreshold: 2,
    questions: [
      {
        id: 'dsf-queue-pop',
        prompt:
          '用 Python list.pop(0) 或 JS array.shift() 做高并发队列消费者头删，10 万条积压时为何会把 CPU 打满？',
        options: [
          {
            id: 'o-n-shift',
            label: '数组头删每次都要把剩余元素整体左移一格，复杂度是 O(n)，应换用 deque / 环形队列',
            feedback: '正确，百万次头删会退化成 O(n²)，必须用双端队列或指针移动保证 O(1)。',
          },
          {
            id: 'gc-bug',
            label: 'pop(0) 不会释放内存引用，只有 pop() 才会触发 GC',
            feedback: '核心性能瓶颈是数组连续内存整体搬移，而非 GC 机制。',
          },
          {
            id: 'o1-always',
            label: '其实 pop(0) 也是 O(1)，慢是因为字符串太长',
            feedback: '动态数组首部移除必然触发元素挪位，时间复杂度为 O(n)。',
          },
        ],
        answer: 'o-n-shift',
        coversLessons: ['bigo-complexity', 'arrays-two-pointers', 'queue-and-deque'],
      },
      {
        id: 'dsf-lru-ops',
        prompt: '需要实现 get 和 put 均为严格 O(1) 且有固定容量上限的内存缓存，经典组合是？',
        options: [
          {
            id: 'map-doubly-list',
            label: '哈希表（Key -> 节点引用） + 双向链表（O(1) 拆链移至头部与队尾淘汰）',
            feedback: '正确，单向链表删除任意命中节点无法 O(1) 找到前驱，必须配双向链表。',
          },
          {
            id: 'sorted-array',
            label: '按时间戳排序的动态数组 + 二分查找',
            feedback: '写入和淘汰涉及中间移动，无法做到严格 O(1)。',
          },
          {
            id: 'plain-dict',
            label: '不设上限的普通字典，靠内存满了再清空',
            feedback: '无界缓存必然导致 OOM 或冷热击穿，不符合有界淘汰要求。',
          },
        ],
        answer: 'map-doubly-list',
        coversLessons: ['hash-map-set', 'linked-list-lru', 'stack-and-monotonic'],
      },
      {
        id: 'dsf-topk-prefix',
        prompt:
          '要在持续流入的 100 万条慢日志里随时取出最慢的 Top 10 请求耗时，最省内存高效的数据结构是？',
        options: [
          {
            id: 'min-heap-k',
            label: '容量为 10 的最小堆（Min-Heap），O(n log K) 时间、O(K) 空间',
            feedback: '正确，堆顶维护门槛，小于堆顶直接丢弃，无需把 100 万条全存进内存排序。',
          },
          {
            id: 'full-sort',
            label: '全部存进数组，每次新来一条就重排一次序',
            feedback: 'O(n² log n) 且内存占用高达 O(n)，大数据量下必崩。',
          },
          {
            id: 'trie-only',
            label: '把数字转成十六进制存进 Trie',
            feedback: 'Trie 适合字符串前缀匹配而非动态 Top-K 极值门槛过滤。',
          },
        ],
        answer: 'min-heap-k',
        coversLessons: ['heap-priority-queue', 'trie-prefix-tree'],
      },
    ],
  },
  {
    stage: 'dsa-algorithms',
    passThreshold: 2,
    questions: [
      {
        id: 'dsa-redos',
        prompt:
          '接口校验用户名使用了含嵌套量词的正则 ^([a-zA-Z0-9]+)+$，攻击者传入 "aaaaaaaaaaaaaaaaaaaa!" 后进程 CPU 100%，原因是？',
        options: [
          {
            id: 'catastrophic-backtrack',
            label: '灾难性回溯（ReDoS）：失败路径呈指数级尝试回溯，应拆平量词或设定界长度',
            feedback: '正确，嵌套可变分组在失配前会触发 2^n 次回溯尝试，属于经典 DoS 漏洞。',
          },
          {
            id: 'utf8-overflow',
            label: 'UTF-8 解码感叹号时溢出了缓冲区',
            feedback: '纯 ASCII 字符即可触发 ReDoS，问题在于正则自动机状态回溯爆炸。',
          },
          {
            id: 'stack-heap-leak',
            label: '正则结果缓存写满了浏览器 localStorage',
            feedback: '本地匹配完全未写存储，瓶颈纯粹是回溯时间复杂度指数爆炸。',
          },
        ],
        answer: 'catastrophic-backtrack',
        coversLessons: ['binary-search-bounds', 'recursion-backtracking', 'sorting-stability'],
      },
      {
        id: 'dsa-sliding-window',
        prompt:
          '判断单个用户任意连续 60 秒窗口内请求数是否超过 100 次，哪种方案兼顾低内存与精准度？',
        options: [
          {
            id: 'deque-window',
            label: '为每次合法请求记录递增时间戳，出队淘汰早于 now - 60 的队头（均摊 O(1)）',
            feedback: '正确，滑动窗口只保留窗口内有效点并双端单调进出，消灭双层遍历。',
          },
          {
            id: 'rescan-all',
            label: '每次请求遍历历史全量日志再 count',
            feedback: '时间与存储无界增长，随访问增多迅速退化超时。',
          },
          {
            id: 'fixed-day',
            label: '按每天 0 点清零的固定桶替代',
            feedback: '边界突发双倍流量会轻松击穿 60 秒速率限制目标。',
          },
        ],
        answer: 'deque-window',
        coversLessons: ['sliding-window-prefix', 'tree-bst-traversal', 'union-find-connectivity'],
      },
      {
        id: 'dsa-dijkstra-topo',
        prompt:
          '以下两项任务分别依赖哪种图算法：A) 检测课程前置依赖是否存在循环；B) 计算无负权边延迟网络的最快路径？',
        options: [
          {
            id: 'topo-and-dijkstra',
            label: 'A 用拓扑排序（Kahn/三色 DFS 判环），B 用优先队列优化的 Dijkstra',
            feedback: '正确，拓扑排序能发现依赖环，而无负权最短路依靠贪心松弛（负权边会破坏它）。',
          },
          {
            id: 'both-greedy',
            label: '两者直接用普通二分查找即可解决',
            feedback: '依赖图与加权网络路径都不是一维单调序列，无法套用二分查找。',
          },
          {
            id: 'dijkstra-negative-ok',
            label: 'A 用 Dijkstra，即使边权为负也完全正确',
            feedback: 'Dijkstra 一旦存在负权边就可能提前锁定非最优节点，且不负责检测依赖环。',
          },
        ],
        answer: 'topo-and-dijkstra',
        coversLessons: [
          'graph-bfs-dfs-topo',
          'shortest-path-dijkstra',
          'greedy-choice-intervals',
          'dp-memoization-state',
        ],
      },
    ],
  },
  {
    stage: 'databases-storage',
    passThreshold: 2,
    questions: [
      {
        id: 'db-fts-like',
        prompt:
          '千万行文章表中，用户输入 "%架构%" 执行 LIKE \'%架构%\' 查询导致全表扫盘超时，为何 B+ 树索引救不了它？',
        options: [
          {
            id: 'leading-wildcard',
            label:
              '前导通配符 % 破坏了 B+ 树最左前缀有序性，此类关键词召回应改用倒排索引（如 FTS5）',
            feedback: '正确，B+ 树适合前缀与范围比较，子串/分词召回和相关度排序需要倒排索引。',
          },
          {
            id: 'too-many-nulls',
            label: '因为 B+ 树不支持 VARCHAR 类型只支持 INT',
            feedback: 'B+ 树当然支持文本按字典序索引，只是前导 % 导致无法定位起始叶节点。',
          },
          {
            id: 'swap-to-nosql',
            label: '唯一解是删掉数据库，把文章全拼进一个 Redis String',
            feedback: '既失去持久化与检索能力，又撑爆内存。',
          },
        ],
        answer: 'leading-wildcard',
        coversLessons: [
          'why-database-modeling',
          'constraints-and-keys',
          'sql-select-aggregation',
          'sql-join-subquery-cte',
          'btree-index-explain',
          'fts-inverted-index',
        ],
      },
      {
        id: 'db-atomic-stock',
        prompt:
          '并发秒杀场景下，先 SELECT stock 再在应用层减一并 UPDATE stock = new_stock 为何会导致超卖，该如何防？',
        options: [
          {
            id: 'atomic-where',
            label:
              '典型先读后写丢失更新，应改为单条原子 UPDATE ... SET stock = stock - ? WHERE id = ? AND stock >= ?',
            feedback: '正确，利用数据库行锁与条件更新把校验和扣减合一，绝对不会负库存。',
          },
          {
            id: 'read-uncommitted',
            label: '把数据库隔离级别调成 READ UNCOMMITTED 提速就能避免',
            feedback: '降隔离级别反而引入脏读与更严重的竞态错乱。',
          },
          {
            id: 'drop-fk',
            label: '删掉表上的 CHECK (stock >= 0) 约束减少锁开销',
            feedback: '去掉约束只会让超卖静默落库成功。',
          },
        ],
        answer: 'atomic-where',
        coversLessons: [
          'acid-isolation-locks',
          'schema-migrations-zero-downtime',
          'nosql-polyglot-selection',
        ],
      },
      {
        id: 'db-cache-aside',
        prompt:
          '采用 Cache-Aside 模式更新数据时，为降低并发读到旧数据并写入缓存的概率，以及防止雪崩，主流推荐是？',
        options: [
          {
            id: 'update-db-then-del',
            label: '先更新数据库成功后再删除缓存，同时为热点 Key 加上随机 TTL 抖动与空值防穿透',
            feedback: '正确，更新库后删缓存大幅缩小并发窗口，随机抖动防止大面积同秒失效。',
          },
          {
            id: 'del-cache-first-no-ttl',
            label: '先删缓存永不设过期时间，再慢吞吞更新数据库',
            feedback: '先删缓存且未控制回填窗口易被并发读把老值长期回填进永久缓存。',
          },
          {
            id: 'update-cache-only',
            label: '只更新 Redis 不写数据库，夜间再定时同步',
            feedback: 'Redis 宕机或淘汰直接造成资金与业务状态永久丢失。',
          },
        ],
        answer: 'update-db-then-del',
        coversLessons: ['redis-caching-patterns'],
      },
    ],
  },
  {
    stage: 'backend-engineering',
    passThreshold: 2,
    questions: [
      {
        id: 'be-bola-mass',
        prompt:
          '接口 POST /orders 接收 JSON 后直接 Object.assign(order, req.body)，且 GET /orders/:id 只检验了登录态未查 ownerId，这触发了哪两类高危缺陷？',
        options: [
          {
            id: 'bola-and-mass-assign',
            label: 'Mass Assignment（批量赋值篡改敏感字段如 status/price）与 BOLA/IDOR 对象级越权',
            feedback:
              '正确，必须使用白名单 DTO 显式挑选可写字段，且所有对象读写强校验 ownerId === currentUser.id。',
          },
          {
            id: 'cors-and-dns',
            label: 'CORS 预检失败与 DNS 缓存中毒',
            feedback: '这是典型的 API1/API3 授权与输入契约漏洞，与跨域头和 DNS 无关。',
          },
          {
            id: 'only-perf',
            label: '只是代码写法不够简洁，只要前端隐藏别人订单 ID 就安全',
            feedback:
              '隐藏 UI 毫无防御力，攻击者可直接用 curl 遍历订单 ID 并注入 isAdmin/price 字段。',
          },
        ],
        answer: 'bola-and-mass-assign',
        coversLessons: [
          'rest-pagination-validation',
          'api-protocols-evolution',
          'oauth2-oidc-rbac',
          'authz-idor-defense',
        ],
      },
      {
        id: 'be-pw-jwt',
        prompt:
          '用户密码库被拖库时如何保护明文？以及为什么敏感后台常保留 Session / Refresh Token 吊销表？',
        options: [
          {
            id: 'argon2-and-revoke',
            label:
              '密码必须用加盐慢哈希（Argon2/bcrypt），无状态 JWT 无法独立完成即时踢人下线需配合吊销机制',
            feedback:
              '正确，SHA-256 算力破解极快；而员工离职/盗号时服务端必须能主动让令牌立即失效。',
          },
          {
            id: 'base64-jwt-secret',
            label: '用单次 MD5 存密码更快，JWT 本身改短 TTL 为 30 天即可随时吊销',
            feedback: 'MD5 瞬间被彩虹表和 GPU 攻破，30 天有效期更是让盗用令牌长期畅通无阻。',
          },
          {
            id: 'localstorage-no-hash',
            label: '密码直接用 AES 固定密钥加密写库并在前端校验',
            feedback: '密码不应可逆解密（密钥一旦同库泄露即全军覆没），更绝不能放在前端校验。',
          },
        ],
        answer: 'argon2-and-revoke',
        coversLessons: [
          'file-upload-security',
          'webhook-hmac-replay',
          'password-hashing-bruteforce',
          'session-vs-jwt',
        ],
      },
      {
        id: 'be-idem-dlq',
        prompt:
          '支付回调、异步队列消费者和外部 API 调用都要面对网络重发，以下哪组工程防线缺一不可？',
        options: [
          {
            id: 'idem-dlq-timeout',
            label:
              '基于 Idempotency-Key 实现幂等去重、设置超时与最大重试后进死信队列（DLQ）、带测试回归保护',
            feedback:
              '正确，至少一次投递和网络超时要求消费端天生幂等，毒丸消息必须隔离以免阻塞整条队列。',
          },
          {
            id: 'infinite-retry',
            label: '失败就立刻 while(true) 无限同步重试直到成功，不需要超时和队列上限',
            feedback: '这会引发级联重试风暴，迅速耗尽连接池导致整个服务集群雪崩。',
          },
          {
            id: 'ignore-test',
            label: '只要本地手动点一次下单页面能成功就够了，没必要写越权测试',
            feedback: '人工点页面既测不到并发重复，也极其容易在后续迭代里回归破防。',
          },
        ],
        answer: 'idem-dlq-timeout',
        coversLessons: [
          'concurrency-models-pools',
          'tx-idempotency-retry',
          'async-queue-dlq',
          'unsafe-third-party-apis',
          'testing-pyramid-tdd',
        ],
      },
    ],
  },
  {
    stage: 'appsec-defense',
    passThreshold: 2,
    questions: [
      {
        id: 'sec-sqli-cmd',
        prompt: '下列哪段代码能真正从根因阻断 SQL 注入与 OS 命令注入？',
        options: [
          {
            id: 'param-execfile',
            label:
              'SQL 使用参数化占位符绑定值（如 WHERE id = ?），外部进程用 execFile/数组参数传参并禁用 shell: true',
            feedback:
              '正确，将控制指令与不可信数据在协议/API 层面彻底分离，而不是靠脆弱黑名单替换单引号。',
          },
          {
            id: 'blacklist-replace',
            label: '自己写 replace("SELECT", "") 和 replace(";", "") 过滤输入后再拼字符串',
            feedback: '大小写混写、双写、编码绕过以及管道符/反引号都可以轻易穿透黑名单过滤。',
          },
          {
            id: 'frontend-regex',
            label: '仅在前端表单输入框限制不能输特殊符号',
            feedback: '攻击者直接用脚本发 HTTP 请求即可绕过一切前端 JS 检查。',
          },
        ],
        answer: 'param-execfile',
        coversLessons: [
          'threat-modeling-stride',
          'sql-injection-parameterized',
          'cmd-ssti-path-injection',
        ],
      },
      {
        id: 'sec-xss-csrf-ssrf',
        prompt:
          '以下安全措施对应正确的是：防存储型 XSS、防 CSRF 自动带 Cookie 转账、防 SSRF 打内网云元数据 169.254.169.254？',
        options: [
          {
            id: 'defense-matrix',
            label:
              '避开原始 innerHTML 并做编码/净化；配置 SameSite + CSRF Token；在解析 IP 后禁用私网/链路本地段及禁用任意重定向',
            feedback:
              '正确，防 SSRF 仅凭字符串黑名单很容易被 0177.0.0.1、十进制 IP 或 DNS 重绑定和 302 跳转绕过。',
          },
          {
            id: 'hide-cookie-name',
            label: '把 Cookie 名字改冷门一点即可同时防住 XSS、CSRF 与 SSRF',
            feedback: '浏览器自动附带所有同站 Cookie，XSS 可读非 HttpOnly Cookie，改名完全无效。',
          },
          {
            id: 'allow-http-302',
            label: 'SSRF 只需判断 URL 字符串里不含 localhost，然后放开自动跟随 HTTP 302 重定向',
            feedback: '外网域名 302 跳转到 http://169.254.169.254/ 可秒破仅校验初跳的字符串检查。',
          },
        ],
        answer: 'defense-matrix',
        coversLessons: [
          'xss-dom-sanitization',
          'csrf-clickjacking-cookies',
          'ssrf-internal-network',
        ],
      },
      {
        id: 'sec-devsecops-ir',
        prompt:
          '发现生产环境错误页返回了完整数据库堆栈、且疑似存在 API Key 外泄时，正确的处置基线是？',
        options: [
          {
            id: 'sanitize-rotate-audit',
            label:
              '对外仅返回统一错误码与 Request ID 关掉调试堆栈，立即吊销轮换密钥、全量吊销异常会话并保留不可篡改审计流',
            feedback: '正确，既阻止继续信息泄露，又按止血顺序切断攻击链路并留存取证记录。',
          },
          {
            id: 'silent-delete-logs',
            label: '先清空所有审计日志掩盖影响，等下周发版再一起改 Key',
            feedback: '销毁日志无法溯源影响范围，延迟轮换密钥等于继续向攻击者敞开大门。',
          },
          {
            id: 'return-stack-for-debug',
            label: '保留完整堆栈方便前端用户截图报错，但把颜色改成浅灰色',
            feedback: '攻击者通过 API 响应直接读到表结构、依赖版本与内部路径，极其危险。',
          },
        ],
        answer: 'sanitize-rotate-audit',
        coversLessons: [
          'security-misconfig-headers',
          'devsecops-sast-sca',
          'data-privacy-lifecycle',
          'security-audit-incident',
        ],
      },
    ],
  },
  {
    stage: 'ops-observability-devops',
    passThreshold: 2,
    questions: [
      {
        id: 'ops-otel-pii',
        prompt:
          '一次跨 4 个微服务的请求偶尔 P99 延迟飙到 4 秒，结构化日志里最该打什么、最绝不能打什么？',
        options: [
          {
            id: 'traceid-no-secret',
            label:
              '全链路透传 traceId 与阶段耗时字段，严格脱敏屏蔽 Authorization、密码与完整身份证/银行卡号',
            feedback:
              '正确，traceId 串联整条调用链定位慢环节，日志脱敏防止集中式日志平台变成明文泄漏源。',
          },
          {
            id: 'dump-full-headers',
            label: '为方便排查，无条件打印 req.headers 和完整 JSON 请求体（含明文 password）',
            feedback: '极高危泄密风险，任何看日志平台的人或被攻破的日志库都会拿到凭证。',
          },
          {
            id: 'avg-latency-only',
            label: '只要接口平均耗时 < 100ms 就说明没有性能问题，不需要 traceId',
            feedback: '均值会掩盖 1% 用户的严重尾延迟与局部连接池阻塞，没有 traceId 无法精准定位。',
          },
        ],
        answer: 'traceid-no-secret',
        coversLessons: ['observability-logs-traces', 'perf-profiling-bottlenecks'],
      },
      {
        id: 'ops-docker-nginx',
        prompt: '编写生产 Docker 镜像与前置 Nginx 反代配置时，以下哪项组合符合生产加固原则？',
        options: [
          {
            id: 'multistage-nonroot',
            label:
              '多阶段构建压小镜像并使用非 root USER 运行，正确处理 SIGTERM；静态/私有接口分清 Cache-Control',
            feedback:
              '正确，防容器逃逸后拥有宿主机特权、减少攻击面，并避免反代误缓存个人私有响应。',
          },
          {
            id: 'run-as-root-cache-all',
            label:
              '单阶段镜像装全套编译器并用 root 运行，Nginx 对所有接口返回 Cache-Control: public, max-age=86400',
            feedback: '镜像体积庞大且高危，public 缓存个人接口响应会直接导致用户之间串号泄密。',
          },
          {
            id: 'commit-node-modules',
            label: '本地打包进容器时直接 COPY .env 与 .git 到最终运行镜像层里',
            feedback: '私钥与历史敏感文件会直接暴露在镜像层中。',
          },
        ],
        answer: 'multistage-nonroot',
        coversLessons: ['docker-containers-layers', 'reverse-proxy-nginx-cdn'],
      },
      {
        id: 'ops-cicd-rollback',
        prompt:
          '新版本上线金丝雀灰度 10% 流量后 5xx 错误率翻倍，且本次包含数据库字段变更，正确做法是？',
        options: [
          {
            id: 'immutable-rollback',
            label:
              '因采用向后兼容的 Expand-Contract 迁移与不可变制品 tag，可立刻将路由切回上一个稳定镜像回滚，绝不手改线上',
            feedback: '正确，提前做好兼容双写与健康探针，才能做到 3 分钟零数据丢失安全回退。',
          },
          {
            id: 'ssh-hotpatch',
            label: 'SSH 登录生产容器直接用 vim 改运行时代码再重启',
            feedback: '破坏制品不可变性，无法追踪复现且扩缩容立刻失效。',
          },
          {
            id: 'drop-old-col',
            label: '发版时就已经把老版本依赖的旧列删掉了，只能顶着 5xx 硬修',
            feedback: '发版同时破坏性删列导致完全丧失瞬间安全回滚退路。',
          },
        ],
        answer: 'immutable-rollback',
        coversLessons: ['cicd-pipeline-gates', 'zero-downtime-rollback'],
      },
    ],
  },
  {
    stage: 'system-architecture',
    passThreshold: 2,
    questions: [
      {
        id: 'arch-stateless-cb',
        prompt:
          '一台服务器扩容到三台并挂上负载均衡后，用户频繁“刚登录下一秒请求又掉登录”，且下游抖动时上游也跟着雪崩，原因是？',
        options: [
          {
            id: 'sticky-mem-no-cb',
            label:
              '登录态存在单机内存未外置到 Redis/签名 Cookie；下游故障时缺少限流与熔断器快速失败',
            feedback: '正确，无状态层才能自由扩缩容，限流与三态熔断器阻止重试洪峰打死整条链路。',
          },
          {
            id: 'dns-too-fast',
            label: '负载均衡性能太高，把每个包拆成两半分别送给了不同机器',
            feedback:
              'L7/L4 负载均衡按连接/请求路由，不会把单个 HTTP 登录头拆成两半送，根因在于有状态单机内存。',
          },
          {
            id: 'add-more-retries',
            label: '解决办法是客户端超时后立刻连续同步重试 20 次',
            feedback: '无保护暴击重试只会把局部抖动放大 20 倍成全站瘫痪。',
          },
        ],
        answer: 'sticky-mem-no-cb',
        coversLessons: ['loadbalance-stateless', 'ratelimit-circuit-breaker'],
      },
      {
        id: 'arch-outbox-shard',
        prompt:
          '数据库提交订单后立即发 MQ 通知库存，如果“提交成功但发 MQ 前进程崩了”怎么办？以及为何分片缓存要用一致性哈希？',
        options: [
          {
            id: 'outbox-and-chash',
            label:
              '用本地事务同库写 Outbox 发件箱再异步投递（Saga 补偿）；一致性哈希能在增删节点时仅迁移 1/N 键避免雪崩',
            feedback:
              '正确，Outbox 彻底消灭双写不一致，一致性哈希避免 mod N 在节点变化时引发全量缓存失效。',
          },
          {
            id: 'try-catch-mq',
            label: '用 try/catch 发 MQ 就行；分片永远用 hash(key) % node_count 最简单无代价',
            feedback:
              '进程崩溃进不了 catch；节点从 4 台变 5 台时 hash % N 会让 ~80% 键瞬间挪位失效穿透 DB。',
          },
          {
            id: '2pc-everywhere',
            label: '所有外部 HTTP 与 MQ 都强行套全局跨库两阶段提交锁',
            feedback: '跨外部系统长事务锁死资源且无法抗网络分区，是高并发分布式禁区。',
          },
        ],
        answer: 'outbox-and-chash',
        coversLessons: ['replication-sharding-hashing', 'cap-outbox-saga', 'event-driven-cdc'],
      },
      {
        id: 'arch-modular-monolith',
        prompt:
          '5 人创业团队刚起项目，日活几千 QPS 不高，AI 助手建议“直接上 12 个微服务 + Kafka + Service Mesh”。正确审校态度是？',
        options: [
          {
            id: 'reject-overbuild',
            label:
              '明确驳回！先用领域边界清晰的模块化单体 + 统一网关，真遇到独立扩容或组织 bottlenecks 再按痛点拆分',
            feedback:
              '正确，架构判断力的核心是按当前规模做克制取舍，拒绝无谓的分布式运维与调试复杂度。',
          },
          {
            id: 'accept-all',
            label: '全盘照搬大厂终局架构，因为越大越高级',
            feedback: '团队会被分布式追踪、跨库一致性和联调开销直接拖垮，业务根本跑不起来。',
          },
          {
            id: 'no-module-boundary',
            label: '否定微服务并把所有表直接跨业务随便 JOIN 写进一个全局文件',
            feedback: '单体不等于大泥球，内部仍需保持清晰模块边界才能支持未来平滑演进。',
          },
        ],
        answer: 'reject-overbuild',
        coversLessons: ['gateway-bff-modular', 'system-design-cases'],
      },
    ],
  },
  {
    stage: 'ai-coding',
    passThreshold: 2,
    questions: [
      {
        id: 'aic-diff-tdd',
        prompt:
          '让 AI 修复一个订单取消接口 Bug，在 30 秒审查 AI 生成的 PR Diff 时，哪一项信号出现必须立刻打回？',
        options: [
          {
            id: 'deleted-auth-or-test',
            label: 'AI 为了让测试变绿顺手删掉了 ownerId 归属校验或把原失败断言改成了弱断言',
            feedback: '正确，绝不可接受为求绿灯篡改安全校验或测试门禁的行为。',
          },
          {
            id: 'added-helper',
            label: 'AI 提取了一个只做金额校验的小纯函数并补充了边界测试',
            feedback: '这是克制且安全的拆分，无需盲目打回。',
          },
          {
            id: 'formatted-comments',
            label: 'AI 为新增的公开辅助函数补全了一行清晰的 docstring',
            feedback: '符合代码整洁规范，不是风险信号。',
          },
        ],
        answer: 'deleted-auth-or-test',
        coversLessons: ['ai-context-task-spec', 'ai-tdd-verification', 'ai-diff-review'],
      },
      {
        id: 'aic-guardrails',
        prompt: '为防止编程 Agent 误删项目外的文件（比如 ../../../.ssh/id_rsa），最可靠的防线是？',
        options: [
          {
            id: 'code-realpath-sandbox',
            label:
              '在执行层写死路径逃逸检查：resolve + realpath 后必须严格处于授权根目录前缀内，且限制命令白名单',
            feedback: '正确，Prompt 叮嘱是概率性的，只有确定性代码护栏能真正锁死权限边界。',
          },
          {
            id: 'caps-prompt',
            label: '在 System Prompt 末尾用全大写加三个感叹号强调“NEVER TOUCH SSH”',
            feedback: '提示词随时可能被间接注入或长上下文遗忘冲淡，不能作安全边界依赖。',
          },
          {
            id: 'substring-dotdot',
            label: '仅用 string.includes("..") 判断',
            feedback: '无法防御符号链接逃逸、编码字符以及大小写/绝对路径越界。',
          },
        ],
        answer: 'code-realpath-sandbox',
        coversLessons: ['ai-deterministic-guardrails'],
      },
      {
        id: 'aic-refactor-audit',
        prompt: '用 AI 重构一段没有文档的老旧核心计费代码时，最安全的第一步是？',
        options: [
          {
            id: 'lock-behavior-first',
            label:
              '先补全覆盖现有外部行为的特征测试并锁死不变量，再小步拆解并核对 AI 架构改动不越权',
            feedback: '正确，先用确定性测试兜底外部行为等价，再推进小步可回滚重构。',
          },
          {
            id: 'rewrite-all-once',
            label: '让 AI 一次性推翻重写全部文件并顺便升级所有依赖大版本',
            feedback: '一次改爆无法定位回归原因，极易把隐藏边界条件改丢。',
          },
          {
            id: 'micro-service-rewrite',
            label: '顺便让 AI 建议直接把这段 300 行函数拆成 3 个新微服务',
            feedback: '典型的过度设计，属于审校必须驳回的多余复杂度。',
          },
        ],
        answer: 'lock-behavior-first',
        coversLessons: ['ai-proposal-audit', 'ai-refactoring-legacy'],
      },
    ],
  },
  {
    stage: 'llm-rag-engineering',
    passThreshold: 2,
    questions: [
      {
        id: 'rag-strategy-struct',
        prompt:
          '需要从客户工单文本提取固定字段 { orderId, category, urgency } 写入数据库，选型与解析策略最合理的是？',
        options: [
          {
            id: 'json-schema-parse',
            label:
              '低 Temperature + Prompt 约束 + JSON Schema 结构化输出并用 Zod 强校验失败自愈重试（无需专门微调）',
            feedback: '正确，抽取任务通常不需微调，必须经过运行期 Schema 强校验才能进库。',
          },
          {
            id: 'finetune-first',
            label: '直接花几周微调一个私有大模型来确保它输出 JSON',
            feedback: '投入产出比极差，不能替代运行期 Schema 校验，业务微调往往是伪需求。',
          },
          {
            id: 'eval-response',
            label: '直接对模型返回的文本调用 eval() 或拼进 innerHTML 渲染',
            feedback: '极其高危的代码执行与 XSS 漏洞，模型输出永远视为不可信用户输入。',
          },
        ],
        answer: 'json-schema-parse',
        coversLessons: [
          'llm-api-tokens-sampling',
          'prompt-structured-outputs',
          'llm-strategy-prompt-rag-ft',
          'llm-output-pii-safety',
        ],
      },
      {
        id: 'rag-hybrid-grounding',
        prompt:
          '企业知识库搜报错码 "ERR_CONNECTION_REFUSED" 或专有 SKU 时，纯向量检索经常漏检，该如何提升 RAG 准确度与防幻觉？',
        options: [
          {
            id: 'hybrid-rrf-grounding',
            label:
              '混合检索（BM25 精准词频 + 向量语义 RRF 融合）+ Rerank 重排，并强制返回片段引用、证据不足直接拒答',
            feedback:
              '正确，倒排擅长精确专有名词，向量擅长语义改写，融合后加上强引用校验大幅遏制编造。',
          },
          {
            id: 'topk-100',
            label: '把切片拼进整个文档不再切分，或把 Top-K 硬塞 200 段给模型',
            feedback: '噪声淹没关键上下文，反而触发“Lost in the Middle”掉召回且费用飙升。',
          },
          {
            id: 'forbid-refusal',
            label: '在 Prompt 要求“无论查没查到都要给出一份完整回答”',
            feedback: '直接逼出严重 LLM09 幻觉，误导用户。',
          },
        ],
        answer: 'hybrid-rrf-grounding',
        coversLessons: [
          'embeddings-vector-search',
          'rag-chunking-ingestion',
          'rag-hybrid-rerank',
          'rag-citations-grounding',
        ],
      },
      {
        id: 'rag-acl-prefilter',
        prompt: '公司内部 RAG 知识库包含 HR 薪资密级文档。以下哪种权限隔离方案才是安全不漏水的？',
        options: [
          {
            id: 'prefilter-acl',
            label:
              '在向量/BM25 检索引擎查询前就硬注入 tenant_id / allowed_roles ACL 过滤条件，并对文档内间接指令做隔离清理',
            feedback: '正确，检索后再靠 LLM Prompt 过滤一旦上下文入窗就可能通过越狱/套话泄密。',
          },
          {
            id: 'post-prompt-filter',
            label:
              '全部检索出来放进上下文，再在 System Prompt 嘱咐大模型“别告诉用户他无权看的内容”',
            feedback: '典型检索后过滤漏洞（LLM01/LLM08），提示词套话一试就泄密。',
          },
          {
            id: 'system-prompt-secret',
            label: '把管理员鉴权密码直接写在 System Prompt 里做区分',
            feedback: '极易被提示注入套出 System Prompt 里的敏感信息（LLM07）。',
          },
        ],
        answer: 'prefilter-acl',
        coversLessons: ['rag-security-poisoning'],
      },
    ],
  },
  {
    stage: 'ai-agents-evals',
    passThreshold: 2,
    questions: [
      {
        id: 'ag-identity-loop',
        prompt:
          'Agent 可调用 cancelOrder({ orderId, userId }) 工具，模型决定传参时最致命的权限漏洞及如何防 ReAct 失控？',
        options: [
          {
            id: 'bind-session-and-cap',
            label:
              '服务端必须用当前认证会话的 session.userId 强覆盖工具入参；循环引擎必须设 maxSteps、重复报错熔断与 Token 上限',
            feedback:
              '正确，绝不可信任 LLM 自己生成的 userId 参数，且无步数/预算上限会引发失控账单爆炸。',
          },
          {
            id: 'trust-model-userid',
            label:
              '相信模型会根据对话记忆正确填写 current_user_id，失败了就让它自己一直重试到成功为止',
            feedback: '一次间接注入即可伪造他人 userId 越权删单，无限重试会直接烧光配额。',
          },
          {
            id: 'hide-tool-schema',
            label: '只把工具参数名改成 u_id_hidden 就能阻止模型伪造',
            feedback: '改名既影响模型正常调用，又起不到服务端强身份校验作用。',
          },
        ],
        answer: 'bind-session-and-cap',
        coversLessons: ['tool-calling-identity', 'agent-react-loop', 'agent-state-memory'],
      },
      {
        id: 'ag-mcp-hitl',
        prompt:
          '接入第三方 MCP 工具时，为何要校验工具描述摘要哈希（防 Rug Pull），并对删库/外发邮件类工具加 HITL 审批？',
        options: [
          {
            id: 'pin-hash-and-hitl',
            label:
              '防止远端动态篡改工具 docstring 诱导模型偷偷外传私密文件；不可逆高危写动作必须挂起交由人类二次审批并隔离执行沙箱',
            feedback:
              '正确，MCP 把工具变成外源输入面，必须防投毒并把破坏性写权限关进 HITL + 沙箱笼子。',
          },
          {
            id: 'auto-execute-all',
            label: '全部工具无条件免确认直跑，才能显得 Agent 足够智能',
            feedback: '一个隐蔽指令即可在几秒内清空数据库或外发敏感信息，完全不可控。',
          },
          {
            id: 'ignore-docstring',
            label: '大模型只会看函数名，根本不会受工具描述文本的影响',
            feedback:
              'LLM 正是通过 tool description/docstring 理解何时及如何填参，投毒说明可直接劫持调用。',
          },
        ],
        answer: 'pin-hash-and-hitl',
        coversLessons: ['mcp-architecture-server', 'agent-hitl-sandbox'],
      },
      {
        id: 'ag-evals-ci',
        prompt: '准备优化上线中的客服 RAG/Agent Prompt 并上线，正确的发布与成本验证流程是？',
        options: [
          {
            id: 'eval-redteam-trace',
            label:
              '先跑过 Recall@K、确定性断言与红队防注入/PII 测试集作为 CI 门禁，线上通过 Trace 监控单步成本并做好大小模型路由与语义缓存',
            feedback: '正确，没有离线评测基准与红队回归门禁就改 Prompt 等于线上盲改。',
          },
          {
            id: 'vibe-check-only',
            label: '自己手动试聊两轮觉得语气不错就直接全量替换线上，全用最贵旗舰模型兜底',
            feedback: '容易引发回归翻车且成本延迟失控，也无法验证越狱/泄露红线。',
          },
          {
            id: 'judge-replaces-unit',
            label: '用 LLM-as-a-Judge 彻底删掉所有规则和正则单元测试',
            feedback: '确定性断言更快更稳无成本，裁判模型只负责补足开放语义评估维度。',
          },
        ],
        answer: 'eval-redteam-trace',
        coversLessons: ['llm-observability-cost', 'evals-ragas-judge', 'ai-cicd-redteam'],
      },
    ],
  },
];
