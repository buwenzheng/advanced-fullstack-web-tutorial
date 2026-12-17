import { useMemo, useState } from 'react';
import type { SimulatorProps } from '@fullstack-lab/shared';

export default function ArchScaleSim({
  presetId,
  initialFailureMode,
  onSnapshotToNote,
}: SimulatorProps) {
  const startStorm = Boolean(initialFailureMode || presetId === 'arch-retry-storm');
  const [instances, setInstances] = useState(startStorm ? 1 : 4);
  const [circuitBreaker, setCircuitBreaker] = useState(!startStorm);
  const [rateLimitRps, setRateLimitRps] = useState(startStorm ? 1000 : 120);
  const [downstreamLatencySpike, setDownstreamLatencySpike] = useState(startStorm);

  const stats = useMemo(() => {
    const incomingRps = downstreamLatencySpike && !circuitBreaker ? 450 : 140;
    const capacityRps = instances * 45;
    const shedRps = Math.max(0, incomingRps - rateLimitRps);
    const effectiveLoad = incomingRps - shedRps;
    const overloaded = effectiveLoad > capacityRps || (downstreamLatencySpike && !circuitBreaker);

    return {
      incomingRps,
      capacityRps,
      shedRps,
      overloaded,
      errorRate: overloaded ? 96 : circuitBreaker && downstreamLatencySpike ? 12 : 0.2,
      p99Ms: overloaded ? 9500 : downstreamLatencySpike && circuitBreaker ? 180 : 38,
    };
  }, [circuitBreaker, downstreamLatencySpike, instances, rateLimitRps]);

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-elevated p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-xs text-accent">SIMULATOR · arch-scale</span>
          <h4 className="text-sm font-bold text-ink">系统扩容、限流器与熔断压测器</h4>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              setInstances(4);
              setCircuitBreaker(true);
              setRateLimitRps(120);
              setDownstreamLatencySpike(false);
            }}
            aria-pressed={!stats.overloaded}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              !stats.overloaded
                ? 'border-success bg-success-soft font-semibold text-success'
                : 'border-line bg-surface text-muted'
            }`}
          >
            常态多实例 + 限流熔断
          </button>
          <button
            type="button"
            onClick={() => {
              setInstances(1);
              setCircuitBreaker(false);
              setRateLimitRps(1000);
              setDownstreamLatencySpike(true);
            }}
            aria-pressed={stats.overloaded}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              stats.overloaded
                ? 'border-danger bg-danger-soft font-semibold text-danger'
                : 'border-line bg-surface text-muted'
            }`}
          >
            故障注入：下游抖动 + 重试风暴
          </button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2 text-xs">
        <div className="space-y-2 rounded-lg border border-line bg-canvas p-3">
          <label className="flex items-center justify-between text-ink">
            <span>无状态实例副本数：{instances}</span>
            <input
              type="range"
              min={1}
              max={6}
              value={instances}
              onChange={(e) => setInstances(Number(e.target.value))}
            />
          </label>
          <label className="flex items-center justify-between text-ink">
            <span>入口令牌桶限流 (req/s)：{rateLimitRps}</span>
            <input
              type="range"
              min={60}
              max={500}
              step={20}
              value={rateLimitRps}
              onChange={(e) => setRateLimitRps(Number(e.target.value))}
            />
          </label>
          <label className="flex cursor-pointer items-center gap-1.5 text-ink">
            <input
              type="checkbox"
              checked={circuitBreaker}
              onChange={(e) => setCircuitBreaker(e.target.checked)}
            />
            <span>启用断路器快速失败 + 退避抖动 (Circuit Breaker)</span>
          </label>
          <label className="flex cursor-pointer items-center gap-1.5 text-ink">
            <input
              type="checkbox"
              checked={downstreamLatencySpike}
              onChange={(e) => setDownstreamLatencySpike(e.target.checked)}
            />
            <span>注入下游支付/检索服务慢抖动 (RT 飙升 5s)</span>
          </label>
        </div>

        <div
          className={`rounded-lg border p-3 ${
            stats.overloaded
              ? 'border-danger/60 bg-danger-soft text-danger'
              : 'border-success/60 bg-success-soft text-success'
          }`}
        >
          <div className="font-mono font-bold">
            {stats.overloaded ? '级联雪崩进行中 (Cascading Failure)' : '核心链路受保护稳定'}
          </div>
          <div className="mt-2 space-y-1 font-mono text-ink">
            <div>
              并发入口流量：{stats.incomingRps} req/s（已限流丢弃 {stats.shedRps} req/s）
            </div>
            <div>实例总容量上限：{stats.capacityRps} req/s</div>
            <div>
              错误率：{stats.errorRate}% · P99 尾延迟：{stats.p99Ms} ms
            </div>
          </div>
        </div>
      </div>

      {onSnapshotToNote && (
        <button
          type="button"
          onClick={() =>
            onSnapshotToNote(
              [
                '- 模拟器：`arch-scale`',
                `- 配置：instances=${instances}, rateLimit=${rateLimitRps}, circuitBreaker=${String(circuitBreaker)}, spike=${String(downstreamLatencySpike)}`,
                `- 压测结果：ErrorRate=${stats.errorRate}%, P99=${stats.p99Ms}ms`,
              ].join('\n'),
            )
          }
          className="rounded-lg border border-accent px-3 py-1 text-xs font-medium text-accent hover:bg-accent-soft"
        >
          记录模拟快照到 Obsidian 笔记
        </button>
      )}
    </div>
  );
}
