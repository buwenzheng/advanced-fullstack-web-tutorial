import { useState } from 'react';

type LoadLevel = 'normal' | 'spike';
type ClusterMode = 'single-stateful' | 'lb-stateless';
type GuardMode = 'none' | 'protected';

export function ArchScaleSim({ onExplore }: { onExplore: () => void }) {
  const [load, setLoad] = useState<LoadLevel>('spike');
  const [cluster, setCluster] = useState<ClusterMode>('single-stateful');
  const [guard, setGuard] = useState<GuardMode>('none');

  const isSpike = load === 'spike';
  const isCluster = cluster === 'lb-stateless';
  const hasGuard = guard === 'protected';

  let dbLoad = isSpike ? (hasGuard ? 42 : 100) : 12;
  let latency = '28 ms';
  let breaker = 'CLOSED（放行）';
  let statusNote = '';
  let healthy = true;

  if (isSpike && !isCluster && !hasGuard) {
    latency = '超时崩溃 (504 / OOM)';
    breaker = '无熔断保护 · 进程雪崩';
    statusNote =
      '单机把全量 10,000 QPS 全部直接打向同一个本地进程和主数据库，CPU 与连接池秒满，全部用户请求卡死！';
    healthy = false;
  } else if (isSpike && isCluster && !hasGuard) {
    dbLoad = 98;
    latency = '4,200 ms（DB 连接池打爆）';
    breaker = 'CLOSED（但下游数据库快拖垮全集群）';
    statusNote =
      '加了 3 台负载均衡服务实例虽然分散了 HTTP 压力，但如果不做限流、缓存和读写分离，3 台机器照样同时把单台数据库冲垮！';
    healthy = false;
  } else if (isCluster && hasGuard) {
    latency = '35 ms（稳定）';
    breaker = isSpike ? 'HALF-OPEN / 限流护航（超额 20% 快速回 429）' : 'CLOSED（健康）';
    statusNote =
      '完美协同：Nginx 负载均衡到 3 台无状态实例（Session 存共享 Redis），读流量分摊给从库+缓存，超出承载的洪峰由令牌桶 429 优雅拦截，核心交易稳如泰山！';
    healthy = true;
  } else if (!isCluster && hasGuard) {
    latency = isSpike ? '190 ms（排队）' : '24 ms';
    breaker = 'CLOSED（单机受限流保护未崩溃，但扩容受限）';
    statusNote =
      '虽然有保护开关没把库打爆，但单机上限很低且一旦单点宕机全站下线；正式线上仍需无状态水平扩容。';
    healthy = !isSpike;
  } else {
    statusNote = '日常低并发阶段无论怎么搭看起来都能跑，但架构缺陷会在大促或热点爆发时瞬间暴露！';
    healthy = isCluster;
  }

  return (
    <div className="sim-box">
      <div className="sim-controls">
        <label className="sim-field">
          <span>外部流量压力</span>
          <select
            value={load}
            onChange={(e) => {
              setLoad(e.target.value as LoadLevel);
              onExplore();
            }}
          >
            <option value="normal">日常低并发 (200 QPS)</option>
            <option value="spike">突发大促洪峰 (10,000 QPS)</option>
          </select>
        </label>

        <label className="sim-field">
          <span>应用服务器形态</span>
          <select
            value={cluster}
            onChange={(e) => {
              setCluster(e.target.value as ClusterMode);
              onExplore();
            }}
          >
            <option value="single-stateful">1 台服务器 + 本地内存存 Session</option>
            <option value="lb-stateless">负载均衡 + 3 台无状态实例 + 共享 Redis</option>
          </select>
        </label>

        <label className="sim-field">
          <span>高可用护航策略</span>
          <select
            value={guard}
            onChange={(e) => {
              setGuard(e.target.value as GuardMode);
              onExplore();
            }}
          >
            <option value="none">无保护直连主库</option>
            <option value="protected">令牌桶限流 + 熔断降级 + 读写分离</option>
          </select>
        </label>
      </div>

      <div className="incident-metrics">
        <div className={`incident-metric ${dbLoad >= 90 ? 'is-error' : 'is-ok'}`}>
          <span>主数据库负载</span>
          <strong>{dbLoad}%</strong>
        </div>
        <div className={`incident-metric ${healthy ? 'is-ok' : 'is-error'}`}>
          <span>P99 接口延迟</span>
          <strong>{latency}</strong>
        </div>
        <div className="incident-metric is-ok">
          <span>断路器与网关状态</span>
          <strong>{breaker}</strong>
        </div>
      </div>

      <div className="sim-console">
        <div className={healthy ? 'is-ok' : 'is-err'}>
          <strong>架构推演诊断：</strong>
          {statusNote}
        </div>
      </div>
    </div>
  );
}
