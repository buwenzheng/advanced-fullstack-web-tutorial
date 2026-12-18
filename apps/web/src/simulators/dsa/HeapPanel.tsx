import { useState } from 'react';
import type { DsaPanelProps } from './helpers';
import { DsaModeHeader, DsaSnapshotButton } from './shared';

function siftUp(arr: number[], i: number): void {
  let idx = i;
  while (idx > 0) {
    const p = Math.floor((idx - 1) / 2);
    if ((arr[p] ?? 0) <= (arr[idx] ?? 0)) break;
    const tmp = arr[p] ?? 0;
    arr[p] = arr[idx] ?? 0;
    arr[idx] = tmp;
    idx = p;
  }
}

export function HeapPanel({ startFailure, onSnapshotToNote }: DsaPanelProps) {
  const [mode, setMode] = useState<'normal' | 'failure'>(startFailure ? 'failure' : 'normal');
  const [heap, setHeap] = useState<number[]>([1, 3, 2, 7, 6]);
  const [log, setLog] = useState('最小堆：父节点 ≤ 子节点，堆顶是门槛');

  const pushVal = (x: number) => {
    setHeap((prev) => {
      const next = [...prev, x];
      if (mode === 'normal') siftUp(next, next.length - 1);
      return next;
    });
    setLog(
      mode === 'normal' ? `push(${x}) 后上浮，堆顶仍是最小值` : `push(${x}) 仅追加，数组不再是堆`,
    );
  };

  return (
    <div className="space-y-3">
      <DsaModeHeader
        title="最小堆数组推演"
        mode={mode}
        normalLabel="常态：最小堆上浮"
        failureLabel="故障注入：退化成无序数组"
        onSelectMode={(next) => {
          setMode(next);
          setHeap([1, 3, 2, 7, 6]);
          setLog(next === 'failure' ? '故障注入：把堆当成普通数组，失去堆顶门槛' : '常态最小堆');
        }}
      />
      <div className="flex flex-wrap gap-1.5">
        {heap.map((n, idx) => (
          <div
            key={`${n}-${idx}`}
            className={`rounded-lg border px-2.5 py-1 font-mono text-xs ${
              idx === 0
                ? 'border-accent bg-accent-soft text-accent'
                : 'border-line bg-canvas text-ink'
            }`}
          >
            [{idx}]={n}
          </div>
        ))}
      </div>
      <p className="text-xs text-muted">{log}</p>
      <button
        type="button"
        onClick={() => pushVal(0)}
        className="rounded bg-accent px-2.5 py-1 text-xs font-medium text-canvas"
      >
        push(0)
      </button>
      <DsaSnapshotButton
        onSnapshotToNote={onSnapshotToNote}
        buildMarkdown={() =>
          `- 模拟器：\`dsa-visualizer\`\n- 结构：heap\n- 模式：${mode}\n- 数组：\`${heap.join(', ')}\``
        }
      />
    </div>
  );
}
