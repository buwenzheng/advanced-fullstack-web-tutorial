import { useState } from 'react';
import type { SimulatorProps } from '@fullstack-lab/shared';

export default function TxConcurrencySim({
  presetId,
  initialFailureMode,
  onSnapshotToNote,
}: SimulatorProps) {
  const startLostUpdate = Boolean(initialFailureMode || presetId === 'tx-lost-update');
  const [atomicMode, setAtomicMode] = useState(!startLostUpdate);
  const [stock, setStock] = useState(1);
  const [ordersCreated, setOrdersCreated] = useState(0);
  const [trace, setTrace] = useState<string[]>([
    startLostUpdate
      ? '[故障就绪] 先 SELECT stock 再 UPDATE 的非原子读改写模型'
      : '[常态就绪] SQL 条件原子扣减: UPDATE items SET stock = stock - 1 WHERE id = ? AND stock >= 1',
  ]);

  const simulateConcurrentBuy = () => {
    setStock(1);
    if (atomicMode) {
      setStock(0);
      setOrdersCreated(1);
      setTrace([
        'Tx A 与 Tx B 同时抢购最后 1 件库存...',
        '数据库行锁/原子写保证 Tx A 先命中 stock >= 1 -> affectedRows = 1 (成交)',
        'Tx B 随后条件检查 stock >= 1 失败 -> affectedRows = 0 (优雅拒单，零超卖！)',
      ]);
    } else {
      setStock(-1);
      setOrdersCreated(2);
      setTrace([
        'Tx A 执行 SELECT stock -> 读出 1',
        'Tx B 同时执行 SELECT stock -> 也读出 1！（经典读改写窗口竞态）',
        'Tx A 和 Tx B 各自无条件写回 stock = 0 或扣成 -1 -> 售出 2 单！严重超卖丢失更新！',
      ]);
    }
  };

  const oversold = ordersCreated > 1 || stock < 0;

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-elevated p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-xs text-accent">SIMULATOR · tx-concurrency</span>
          <h4 className="text-sm font-bold text-ink">并发事务丢失更新与条件原子更新模拟器</h4>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              setAtomicMode(true);
              setStock(1);
              setOrdersCreated(0);
            }}
            aria-pressed={atomicMode}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              atomicMode
                ? 'border-success bg-success-soft font-semibold text-success'
                : 'border-line bg-surface text-muted'
            }`}
          >
            常态原子条件更新 (WHERE stock &gt;= 1)
          </button>
          <button
            type="button"
            onClick={() => {
              setAtomicMode(false);
              setStock(1);
              setOrdersCreated(0);
            }}
            aria-pressed={!atomicMode}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              !atomicMode
                ? 'border-danger bg-danger-soft font-semibold text-danger'
                : 'border-line bg-surface text-muted'
            }`}
          >
            故障注入：先读后写丢失更新
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-canvas p-3 text-xs">
        <div className="font-mono text-ink">
          当前库存：<strong>{stock}</strong> · 成交订单数：<strong>{ordersCreated}</strong>
        </div>
        <button
          type="button"
          onClick={simulateConcurrentBuy}
          className="rounded-lg bg-accent px-3 py-1 font-medium text-canvas hover:bg-accent-hover"
        >
          并发双请求抢最后 1 件库存
        </button>
      </div>

      <div
        className={`space-y-1 rounded-lg border p-3 font-mono text-xs ${
          oversold
            ? 'border-danger/60 bg-danger-soft text-danger'
            : 'border-success/60 bg-success-soft text-success'
        }`}
      >
        {trace.map((line) => (
          <div key={line} className="text-ink">
            {line}
          </div>
        ))}
      </div>

      {onSnapshotToNote && (
        <button
          type="button"
          onClick={() =>
            onSnapshotToNote(
              [
                '- 模拟器：`tx-concurrency`',
                `- 模式：${atomicMode ? '原子条件更新' : '非原子先读后写'}`,
                `- 并发压测后库存=${stock}, 订单数=${ordersCreated}`,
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
