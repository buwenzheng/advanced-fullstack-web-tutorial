import { useState } from 'react';
import type { SimulatorProps } from '@fullstack-lab/shared';

export default function RedisCacheSim({
  presetId,
  initialFailureMode,
  onSnapshotToNote,
}: SimulatorProps) {
  const startAvalanche = Boolean(initialFailureMode || presetId === 'redis-avalanche');
  const [jitterTtl, setJitterTtl] = useState(!startAvalanche);
  const [nullCache, setNullCache] = useState(!startAvalanche);
  const [singleflightLock, setSingleflightLock] = useState(!startAvalanche);
  const [dbQps, setDbQps] = useState(startAvalanche ? 12000 : 12);
  const [lastScenario, setLastScenario] = useState(
    startAvalanche ? '初始雪崩场景：热点 Key 同秒失效' : '常态 Cache-Aside 稳态保护中',
  );

  const runPenetrationAttack = () => {
    if (nullCache) {
      setDbQps(25);
      setLastScenario(
        '缓存穿透防御成功：布隆/空值短 TTL 拦住 10,000 次不存在 ID=-999 查询，DB 无压力。',
      );
    } else {
      setDbQps(9800);
      setLastScenario(
        '缓存穿透打爆 DB：不存在 ID=-999 从不在缓存命中，10,000 次请求全部穿透直击数据库！',
      );
    }
  };

  const runHotkeyExpiry = () => {
    if (jitterTtl && singleflightLock) {
      setDbQps(30);
      setLastScenario(
        '击穿+雪崩免疫：TTL 随机抖动错峰过期，Singleflight 仅放 1 个回源请求重建热点。',
      );
    } else {
      setDbQps(15400);
      setLastScenario(
        '缓存雪崩发生：批量 Key 整点同秒失效且无互斥锁，并发回源直接打满 DB 连接池！',
      );
    }
  };

  const overloaded = dbQps > 1000;

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-elevated p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-xs text-accent">SIMULATOR · redis-cache</span>
          <h4 className="text-sm font-bold text-ink">
            Redis Cache-Aside 与雪崩/穿透/击穿防护模拟器
          </h4>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              setJitterTtl(true);
              setNullCache(true);
              setSingleflightLock(true);
              setDbQps(12);
              setLastScenario('切换至常态全防护配置（Jitter + 空值缓存 + 互斥单飞锁）');
            }}
            aria-pressed={!overloaded}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              !overloaded
                ? 'border-success bg-success-soft font-semibold text-success'
                : 'border-line bg-surface text-muted'
            }`}
          >
            常态 Cache-Aside 防护
          </button>
          <button
            type="button"
            onClick={() => {
              setJitterTtl(false);
              setNullCache(false);
              setSingleflightLock(false);
              setDbQps(14000);
              setLastScenario('故障注入：全部防护关闭，海量热点同秒失效打死主库');
            }}
            aria-pressed={overloaded}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              overloaded
                ? 'border-danger bg-danger-soft font-semibold text-danger'
                : 'border-line bg-surface text-muted'
            }`}
          >
            故障注入：热点同秒雪崩
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 rounded-lg border border-line bg-canvas p-3 text-xs">
        <label className="flex cursor-pointer items-center gap-1.5 text-ink">
          <input
            type="checkbox"
            checked={jitterTtl}
            onChange={(e) => setJitterTtl(e.target.checked)}
          />
          <span>随机 TTL 抖动（防同秒雪崩）</span>
        </label>
        <label className="flex cursor-pointer items-center gap-1.5 text-ink">
          <input
            type="checkbox"
            checked={nullCache}
            onChange={(e) => setNullCache(e.target.checked)}
          />
          <span>空值短缓存 / 布隆（防穿透）</span>
        </label>
        <label className="flex cursor-pointer items-center gap-1.5 text-ink">
          <input
            type="checkbox"
            checked={singleflightLock}
            onChange={(e) => setSingleflightLock(e.target.checked)}
          />
          <span>回源单飞互斥锁（防击穿）</span>
        </label>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={runPenetrationAttack}
          className="rounded border border-accent px-3 py-1 text-xs text-accent hover:bg-accent-soft"
        >
          模拟 1 万次不存在 ID 穿透攻击
        </button>
        <button
          type="button"
          onClick={runHotkeyExpiry}
          className="rounded border border-warn px-3 py-1 text-xs text-warn hover:bg-warn-soft"
        >
          模拟热点 Key 整点集体过期
        </button>
      </div>

      <div
        className={`rounded-lg border p-3 text-xs ${
          overloaded
            ? 'border-danger/60 bg-danger-soft text-danger'
            : 'border-success/60 bg-success-soft text-success'
        }`}
      >
        <div className="font-mono font-bold">
          数据库瞬时承载 QPS：{dbQps.toLocaleString()} req/s (
          {overloaded ? '连接池打满雪崩！' : '健康平稳'})
        </div>
        <p className="mt-1 text-ink">{lastScenario}</p>
      </div>

      {onSnapshotToNote && (
        <button
          type="button"
          onClick={() =>
            onSnapshotToNote(
              [
                '- 模拟器：`redis-cache`',
                `- 策略：jitter=${String(jitterTtl)}, nullCache=${String(nullCache)}, singleflight=${String(singleflightLock)}`,
                `- 压测结论：DB QPS=${dbQps} — ${lastScenario}`,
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
