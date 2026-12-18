import { useState } from 'react';
import type { DsaPanelProps } from './helpers';
import { DsaModeHeader, DsaSnapshotButton } from './shared';

export function GraphPanel({ startFailure, onSnapshotToNote }: DsaPanelProps) {
  const [mode, setMode] = useState<'normal' | 'failure'>(startFailure ? 'failure' : 'normal');
  const [visited, setVisited] = useState<string[]>([]);
  const order = mode === 'failure' ? ['A', 'B', 'C', 'A'] : ['A', 'B', 'C', 'D'];

  const walk = () => {
    setVisited((prev) => {
      const next = order[prev.length];
      return next ? [...prev, next] : prev;
    });
  };

  const cycle = mode === 'failure' && visited.filter((n) => n === 'A').length >= 2;

  return (
    <div className="space-y-3">
      <DsaModeHeader
        title="依赖图遍历与成环检测"
        mode={mode}
        normalLabel="常态：DAG 拓扑推进"
        failureLabel="故障注入：循环依赖成环"
        onSelectMode={(next) => {
          setMode(next);
          setVisited([]);
        }}
      />
      <p className="font-mono text-xs text-ink">访问序列：{visited.join(' → ') || '尚未开始'}</p>
      {cycle && (
        <p className="text-xs font-semibold text-danger">检测到回到 A，依赖成环，无法拓扑排序</p>
      )}
      <button
        type="button"
        onClick={walk}
        className="rounded bg-accent px-2.5 py-1 text-xs font-medium text-canvas"
      >
        访问下一节点
      </button>
      <DsaSnapshotButton
        onSnapshotToNote={onSnapshotToNote}
        buildMarkdown={() =>
          `- 模拟器：\`dsa-visualizer\`\n- 结构：graph\n- 模式：${mode}\n- 序列：${visited.join(' -> ')}`
        }
      />
    </div>
  );
}
