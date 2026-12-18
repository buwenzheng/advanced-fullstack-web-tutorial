import { useState } from 'react';
import type { DsaPanelProps } from './helpers';
import { DsaModeHeader, DsaSnapshotButton } from './shared';

export function HashPanel({ startFailure, onSnapshotToNote }: DsaPanelProps) {
  const keys = ['api', 'toString', 'user:1', 'constructor', 'api'];
  const [mode, setMode] = useState<'normal' | 'failure'>(startFailure ? 'failure' : 'normal');
  const [inserted, setInserted] = useState<string[]>([]);

  const bucketOf = (key: string, flood: boolean) => {
    if (flood) return 0;
    let hash = 0;
    for (const ch of key) hash = (hash + ch.charCodeAt(0)) % 4;
    return hash;
  };

  const comps = inserted.reduce((total, key, idx) => {
    const flood = mode === 'failure';
    const bucket = bucketOf(key, flood);
    const collisions = inserted.slice(0, idx).filter((k) => bucketOf(k, flood) === bucket).length;
    return total + collisions + 1;
  }, 0);

  const insertNext = () => {
    setInserted((prev) => {
      const next = keys[prev.length];
      return next ? [...prev, next] : prev;
    });
  };

  const flood = mode === 'failure' && inserted.length >= 3;

  return (
    <div className="space-y-3">
      <DsaModeHeader
        title="哈希分桶与碰撞：均摊 O(1) vs Hash Flooding"
        mode={mode}
        normalLabel="常态：均匀分桶"
        failureLabel="故障注入：全撞进一个桶"
        onSelectMode={(next) => {
          setMode(next);
          setInserted([]);
        }}
      />
      <div className="grid gap-1.5 sm:grid-cols-2">
        {[0, 1, 2, 3].map((bucket) => (
          <div key={bucket} className="rounded-lg border border-line bg-canvas p-2">
            <div className="font-mono text-xs text-accent">bucket {bucket}</div>
            <div className="mt-1 font-mono text-xs text-ink">
              {inserted.filter((key) => bucketOf(key, mode === 'failure') === bucket).join(', ') ||
                '空'}
            </div>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted">
        已插入 {inserted.length} 个键 · 探测比较 {comps} 次
      </p>
      {flood && (
        <p className="text-xs font-semibold text-danger">
          Hash Flooding：全部键挤进 bucket 0，查找退化成链表线性扫描
        </p>
      )}
      <button
        type="button"
        onClick={insertNext}
        className="rounded bg-accent px-2.5 py-1 text-xs font-medium text-canvas"
      >
        插入下一个键
      </button>
      <DsaSnapshotButton
        onSnapshotToNote={onSnapshotToNote}
        buildMarkdown={() =>
          `- 模拟器：\`dsa-visualizer\`\n- 结构：hash\n- 模式：${mode}\n- 键：${inserted.join(', ')}\n- 比较：${comps}`
        }
      />
    </div>
  );
}
