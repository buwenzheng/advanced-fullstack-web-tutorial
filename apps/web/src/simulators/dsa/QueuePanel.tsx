import { useState } from 'react';
import type { DsaPanelProps } from './helpers';
import { DsaModeHeader, DsaSnapshotButton } from './shared';

export function QueuePanel({ startFailure, onSnapshotToNote }: DsaPanelProps) {
  const capacity = 4;
  const [mode, setMode] = useState<'normal' | 'failure'>(startFailure ? 'failure' : 'normal');
  const [items, setItems] = useState<string[]>(
    startFailure ? ['job-1', 'job-2', 'job-3', 'job-4', 'job-5'] : ['job-1', 'job-2'],
  );
  const [moves, setMoves] = useState(0);
  const [log, setLog] = useState(
    startFailure ? '故障注入：无界数组队列，头删会整体搬移' : '常态：容量 4 的有界环形队列',
  );

  const enqueue = () => {
    setItems((prev) => {
      if (mode === 'normal' && prev.length >= capacity) {
        setLog('队列已满，拒绝入队（背压 / 429）');
        return prev;
      }
      const next = `job-${prev.length + 1}`;
      setLog(`入队 ${next}，长度 ${prev.length + 1}`);
      return [...prev, next];
    });
  };

  const dequeue = () => {
    setItems((prev) => {
      if (prev.length === 0) {
        setLog('队列为空');
        return prev;
      }
      const head = prev[0];
      if (mode === 'failure') {
        const shifted = Math.max(prev.length - 1, 0);
        setMoves((m) => m + shifted);
        setLog(`出队 ${head}，shift() 搬移了 ${shifted} 个元素`);
      } else {
        setLog(`出队 ${head}，头指针前移 O(1)`);
      }
      return prev.slice(1);
    });
  };

  return (
    <div className="space-y-3">
      <DsaModeHeader
        title="有界环形队列 vs 无界头删"
        mode={mode}
        normalLabel="常态：有界环形队列"
        failureLabel="故障注入：无界队列头删"
        onSelectMode={(next) => {
          setMode(next);
          setItems(
            next === 'failure' ? ['job-1', 'job-2', 'job-3', 'job-4', 'job-5'] : ['job-1', 'job-2'],
          );
          setMoves(0);
          setLog(
            next === 'failure'
              ? '故障注入：无界数组队列，头删会整体搬移'
              : '常态：容量 4 的有界环形队列',
          );
        }}
      />
      <div className="flex flex-wrap gap-1.5">
        {items.map((job, idx) => (
          <div
            key={`${job}-${idx}`}
            className="rounded-lg border border-line bg-canvas px-2.5 py-1 font-mono text-xs text-ink"
          >
            {idx === 0 ? `${job} ← head` : job}
          </div>
        ))}
      </div>
      <p className="text-xs text-muted">
        长度 {items.length}
        {mode === 'normal' ? ` / 容量 ${capacity}` : ' · 无上限'} · 头删搬移 {moves} 次
      </p>
      {mode === 'failure' && items.length >= 5 && (
        <p className="text-xs font-semibold text-danger">无界积压：内存随队列长度上涨，最终 OOM</p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={enqueue}
          className="rounded border border-accent px-2.5 py-1 text-xs text-accent"
        >
          入队
        </button>
        <button
          type="button"
          onClick={dequeue}
          className="rounded bg-accent px-2.5 py-1 text-xs font-medium text-canvas"
        >
          出队
        </button>
      </div>
      <p className="text-xs text-muted">{log}</p>
      <DsaSnapshotButton
        onSnapshotToNote={onSnapshotToNote}
        buildMarkdown={() =>
          `- 模拟器：\`dsa-visualizer\`\n- 结构：queue\n- 模式：${mode}\n- 队列：${items.join(', ')}\n- 日志：${log}`
        }
      />
    </div>
  );
}
