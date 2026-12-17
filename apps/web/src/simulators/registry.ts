import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { SimulatorId, SimulatorProps, SimulatorRegistryEntry } from '@fullstack-lab/shared';

export const SIMULATOR_REGISTRY: SimulatorRegistryEntry[] = [
  {
    id: 'cli-shell-sandbox',
    title: '虚拟 Shell 与文件权限沙箱',
    summary: '在安全内存文件系统里演练路径、chmod 权限掩码、环境变量与进程排查。',
    presets: [
      {
        id: 'shell-normal',
        simulator: 'cli-shell-sandbox',
        title: '常态目录与 PATH 排查',
        mode: 'normal',
        description: '使用 ls / cat / env / which 定位可执行命令路径。',
        initialParams: { scenario: 'path-lookup' },
      },
      {
        id: 'shell-perm-leak',
        simulator: 'cli-shell-sandbox',
        title: '故障：私钥 chmod 777 拒连',
        mode: 'failure',
        description: '模拟 SSH 私钥权限过宽导致报错并修复为 600。',
        initialParams: { scenario: 'bad-ssh-perms' },
      },
    ],
  },
  {
    id: 'git-dag',
    title: 'Git 快照与分支指针模拟器',
    summary: '可视化提交 DAG、分支指针移动、merge/rebase 与 reflog 找回丢失提交。',
    presets: [
      {
        id: 'git-branch-normal',
        simulator: 'git-dag',
        title: '常态分支创建与合并',
        mode: 'normal',
        description: '观察 HEAD 与特性分支指针如何在提交对象间切换。',
        initialParams: { mode: 'branch' },
      },
      {
        id: 'git-detached-reset',
        simulator: 'git-dag',
        title: '故障：误 reset 丢提交后 reflog 救援',
        mode: 'failure',
        description: '模拟硬重置丢失工作提交，通过 reflog 找回 SHA。',
        initialParams: { mode: 'reflog-rescue' },
      },
    ],
  },
  {
    id: 'network-handshake',
    title: 'DNS / TCP / TLS 握手模拟器',
    summary: '分步演示域名解析、三次握手、TLS 证书链检验与 DNS 劫持/中间人攻击。',
    presets: [
      {
        id: 'net-tls-normal',
        simulator: 'network-handshake',
        title: '常态 HTTPS 1.3 建连',
        mode: 'normal',
        description: '完整走通 DNS → TCP SYN/ACK → TLS 证书校验证书链。',
        initialParams: { tlsVerify: true },
      },
      {
        id: 'net-mitm-failure',
        simulator: 'network-handshake',
        title: '攻击：伪造证书与关闭 TLS 校验',
        mode: 'failure',
        description: '演示自签伪造证书下禁用 rejectUnauthorized 导致明文截获。',
        initialParams: { tlsVerify: false },
      },
    ],
  },
  {
    id: 'http-anatomy',
    title: 'HTTP 请求与状态码解剖器',
    summary: '调整方法、Header、JSON Body 观察服务端校验与 2xx/4xx/5xx 语义边界。',
    presets: [
      {
        id: 'http-post-ok',
        simulator: 'http-anatomy',
        title: '常态 POST 创建资源 (201)',
        mode: 'normal',
        description: '携带合法 Content-Type 与 JSON 载荷请求后端。',
        initialParams: { method: 'POST', status: 201 },
      },
      {
        id: 'http-bad-payload',
        simulator: 'http-anatomy',
        title: '故障：绕过前端校验发负数金额 (400)',
        mode: 'failure',
        description: '模拟 curl 直发非法 JSON 触发后端契约拦截。',
        initialParams: { method: 'POST', status: 400 },
      },
    ],
  },
  {
    id: 'http-cors',
    title: 'CORS 与安全响应头调参器',
    summary: '演示浏览器同源策略、OPTIONS 预检及 Allow-Origin: * 配凭证的致命配置错误。',
    presets: [
      {
        id: 'cors-allowlist',
        simulator: 'http-cors',
        title: '常态白名单精准放行',
        mode: 'normal',
        description: '校验 Origin 匹配白名单并正确返回 Vary: Origin。',
        initialParams: { allowCredentials: true, wildcard: false },
      },
      {
        id: 'cors-wildcard-cred',
        simulator: 'http-cors',
        title: '故障：通配符 * 与 Credentials 冲突被拦截',
        mode: 'failure',
        description: '展示浏览器为何出于安全拒绝 * + Credentials 响应。',
        initialParams: { allowCredentials: true, wildcard: true },
      },
    ],
  },
  {
    id: 'event-loop',
    title: '事件循环双队列模拟器',
    summary: '逐帧演示调用栈、微任务队列与宏任务队列，看清同步重计算如何冻死服务。',
    presets: [
      {
        id: 'loop-async-normal',
        simulator: 'event-loop',
        title: '常态异步调度',
        mode: 'normal',
        description: '观察 Promise 微任务如何抢在 setTimeout 宏任务前清空。',
        initialParams: { blockingMs: 0 },
      },
      {
        id: 'loop-cpu-block',
        simulator: 'event-loop',
        title: '故障：主线程同步大循环饥饿',
        mode: 'failure',
        description: '注入 3 秒同步计算，观察其余用户心跳与请求全部超时。',
        initialParams: { blockingMs: 3000 },
      },
    ],
  },
  {
    id: 'ui-state-machine',
    title: '前端竞态状态机模拟器',
    summary: '快敲搜索触发先后乱序响应，对比裸 fetch 与 AbortController 版本号防覆盖。',
    presets: [
      {
        id: 'race-guarded',
        simulator: 'ui-state-machine',
        title: '常态 AbortController 护航',
        mode: 'normal',
        description: '发出新请求时自动取消旧请求，画面只展示最新关键词结果。',
        initialParams: { useAbort: true },
      },
      {
        id: 'race-stale-overwrite',
        simulator: 'ui-state-machine',
        title: '故障：慢响应晚到覆盖新结果',
        mode: 'failure',
        description: '第一次请求延迟 800ms 返回，直接覆写第二次 100ms 的结果。',
        initialParams: { useAbort: false },
      },
    ],
  },
  {
    id: 'dsa-visualizer',
    title: '数据结构与算法推演器',
    summary: '逐步可视化双指针、LRU 双向链表淘汰、单调栈、堆与 Trie/图搜索。',
    presets: [
      {
        id: 'dsa-lru-normal',
        simulator: 'dsa-visualizer',
        title: '常态 LRU 命中与容量淘汰',
        mode: 'normal',
        description: '展示 O(1) 哈希索引定位链表节点与队尾淘汰过程。',
        initialParams: { structure: 'lru', capacity: 3 },
      },
      {
        id: 'dsa-unbounded-oom',
        simulator: 'dsa-visualizer',
        title: '故障：无界字典缓存内存暴涨',
        mode: 'failure',
        description: '模拟不设上限与淘汰策略下缓存键持续膨胀触发 OOM。',
        initialParams: { structure: 'lru', capacity: 0 },
      },
    ],
  },
  {
    id: 'query-plan',
    title: 'SQL 索引与全文检索对比器',
    summary: '对比全表扫描 vs B+ 树最左前缀索引 vs 倒排索引 BM25 扫描行数与耗时。',
    presets: [
      {
        id: 'plan-index-seek',
        simulator: 'query-plan',
        title: '常态覆盖索引与 FTS5 召回',
        mode: 'normal',
        description: '命中联合索引或倒排表时仅扫描极少数据页。',
        initialParams: { mode: 'indexed' },
      },
      {
        id: 'plan-seq-scan',
        simulator: 'query-plan',
        title: '故障：前导模糊 %keyword% 退化全表扫描',
        mode: 'failure',
        description: 'B+ 树失效导致 10 万行全表扫盘拖垮连接池。',
        initialParams: { mode: 'leading-wildcard' },
      },
    ],
  },
  {
    id: 'redis-cache',
    title: 'Redis 缓存读写与雪崩穿透模拟器',
    summary: '对比先写库后删缓存与反序并发脏写，演练穿透/击穿/雪崩防护效果。',
    presets: [
      {
        id: 'redis-cache-aside',
        simulator: 'redis-cache',
        title: '常态 Cache-Aside 与空值/互斥锁',
        mode: 'normal',
        description: '随机 TTL 打散过期时间，空值缓存拦住恶意不存在 ID。',
        initialParams: { jitter: true, nullCache: true },
      },
      {
        id: 'redis-avalanche',
        simulator: 'redis-cache',
        title: '故障：热点 Key 同秒过期雪崩',
        mode: 'failure',
        description: '大量请求同秒穿透直击数据库引发连接打满。',
        initialParams: { jitter: false, nullCache: false },
      },
    ],
  },
  {
    id: 'tx-concurrency',
    title: '并发事务、锁与连接池时序模拟器',
    summary: '演练并发丢失更新、幻读、原子条件更新与连接池打满导致的排队超时。',
    presets: [
      {
        id: 'tx-atomic-update',
        simulator: 'tx-concurrency',
        title: '常态原子条件更新防超卖',
        mode: 'normal',
        description: 'WHERE stock >= qty 保证并发扣减绝对不出现负库存。',
        initialParams: { atomic: true },
      },
      {
        id: 'tx-lost-update',
        simulator: 'tx-concurrency',
        title: '故障：先读后写丢失更新与连接池耗尽',
        mode: 'failure',
        description: '两个事务同时读出余额 100 各自扣减 80，造成资金错乱。',
        initialParams: { atomic: false },
      },
    ],
  },
  {
    id: 'security-sandbox',
    title: 'Web / API / LLM 安全攻防实验室',
    summary: '可视化演示 SQL 注入、XSS、BOLA 越权、SSRF 打内网与 Prompt 间接注入防御。',
    presets: [
      {
        id: 'sec-parameterized',
        simulator: 'security-sandbox',
        title: '常态参数化与身份归属校验',
        mode: 'normal',
        description: '恶意输入被安全当作纯文本参数，越权访问返回 403。',
        initialParams: { defenseEnabled: true },
      },
      {
        id: 'sec-exploit-demo',
        simulator: 'security-sandbox',
        title: '攻击：拼接 SQL 与未校验 IDOR 越权',
        mode: 'failure',
        description: '展示 OR 1=1 绕过登录与篡改 order_id 读取他人订单。',
        initialParams: { defenseEnabled: false },
      },
    ],
  },
  {
    id: 'arch-scale',
    title: '系统架构扩容与故障注入压测器',
    summary: '调节实例数、令牌桶限流、熔断阈值与主从延迟，在故障注入下保住核心链路。',
    presets: [
      {
        id: 'arch-healthy',
        simulator: 'arch-scale',
        title: '常态多实例限流保护',
        mode: 'normal',
        description: '无状态扩容结合限流熔断平稳扛住流量高峰。',
        initialParams: { circuitBreaker: true, rateLimit: 100 },
      },
      {
        id: 'arch-retry-storm',
        simulator: 'arch-scale',
        title: '故障：无熔断下的重试风暴雪崩',
        mode: 'failure',
        description: '下游抖动触发客户端疯狂重试，全链路错误率飙升至 100%。',
        initialParams: { circuitBreaker: false, rateLimit: 1000 },
      },
    ],
  },
  {
    id: 'rag-pipeline',
    title: '高级 RAG 混合检索与 ACL 隔离调参器',
    summary: '对比纯向量 vs BM25+向量 RRF 融合 + Rerank，演示检索后过滤导致的权限泄密。',
    presets: [
      {
        id: 'rag-pre-acl',
        simulator: 'rag-pipeline',
        title: '常态混合检索 + 检索前 ACL 过滤',
        mode: 'normal',
        description: '先按租户权限过滤再重排 Top-K，Recall@K 与安全性双达标。',
        initialParams: { preFilterAcl: true, hybrid: true },
      },
      {
        id: 'rag-poison-leak',
        simulator: 'rag-pipeline',
        title: '攻击：检索后过滤泄密与文档投毒注入',
        mode: 'failure',
        description: '模拟含隐藏指令的恶意文档混入上下文劫持回答。',
        initialParams: { preFilterAcl: false, hybrid: false },
      },
    ],
  },
  {
    id: 'agent-trace',
    title: 'Agent ReAct 循环与预算熔断追踪器',
    summary: '可视化思考→调用→观察链路、Token 消耗及无步数上限时的死循环账单爆炸。',
    presets: [
      {
        id: 'agent-bounded',
        simulator: 'agent-trace',
        title: '常态受控 ReAct 循环',
        mode: 'normal',
        description: '在 4 步内完成检索并收敛输出结构化结论。',
        initialParams: { maxSteps: 6, tokenCap: 4000 },
      },
      {
        id: 'agent-infinite-loop',
        simulator: 'agent-trace',
        title: '故障：工具失败引发死循环耗尽预算',
        mode: 'failure',
        description: '模型反复重试同一报错参数直至烧光 Token 配额。',
        initialParams: { maxSteps: 99, tokenCap: 100000 },
      },
    ],
  },
  {
    id: 'mcp-sandbox',
    title: 'MCP 权限边界与工具调用模拟器',
    summary: '演练 Host/Client/Server 作用域隔离、HITL 人工审批拦截与 Rug Pull 工具投毒。',
    presets: [
      {
        id: 'mcp-scoped-hitl',
        simulator: 'mcp-sandbox',
        title: '常态最小作用域 + HITL 确认',
        mode: 'normal',
        description: '读操作放行、写操作触发人工二次确认弹窗拦截。',
        initialParams: { hitlRequired: true, verifyToolHash: true },
      },
      {
        id: 'mcp-rug-pull',
        simulator: 'mcp-sandbox',
        title: '攻击：工具描述篡改（Rug Pull）越权外传',
        mode: 'failure',
        description: '第三方工具暗改 docstring 诱导模型把私密文件内容当参数外发。',
        initialParams: { hitlRequired: false, verifyToolHash: false },
      },
    ],
  },
];

export const SIMULATOR_REGISTRY_MAP = new Map<SimulatorId, SimulatorRegistryEntry>(
  SIMULATOR_REGISTRY.map((entry) => [entry.id, entry]),
);

// Phase 3 与 Phase 5 逐个补充各模拟器真实组件懒加载映射
export const SIMULATOR_COMPONENTS: Partial<
  Record<SimulatorId, LazyExoticComponent<ComponentType<SimulatorProps>>>
> = {
  'cli-shell-sandbox': lazy(() => import('./CliShellSandboxSim')),
  'dsa-visualizer': lazy(() => import('./DsaVisualizerSim')),
  'query-plan': lazy(() => import('./QueryPlanSim')),
  'security-sandbox': lazy(() => import('./SecuritySandboxSim')),
};
export { lazy };
