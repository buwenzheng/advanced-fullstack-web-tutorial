import { useState } from 'react';
import type { DsaPanelProps } from './helpers';
import { DsaModeHeader, DsaSnapshotButton } from './shared';

export function TriePanel({ startFailure, onSnapshotToNote }: DsaPanelProps) {
  const words = ['app', 'apple', 'apply', 'banana'];
  const [mode, setMode] = useState<'normal' | 'failure'>(startFailure ? 'failure' : 'normal');
  const [prefix, setPrefix] = useState('app');
  const [steps, setSteps] = useState(0);
  const [hits, setHits] = useState<string[]>([]);

  const run = () => {
    setHits(words.filter((w) => w.startsWith(prefix)));
    setSteps(mode === 'normal' ? prefix.length : words.length);
  };

  return (
    <div className="space-y-3">
      <DsaModeHeader
        title="前缀补全：Trie O(L) vs 全表扫描"
        mode={mode}
        normalLabel="常态：沿前缀下钻"
        failureLabel="故障注入：全量 startsWith 扫描"
        onSelectMode={(next) => {
          setMode(next);
          setHits([]);
          setSteps(0);
        }}
      />
      <label className="sr-only" htmlFor="trie-prefix-input">
        前缀
      </label>
      <input
        id="trie-prefix-input"
        value={prefix}
        onChange={(e) => setPrefix(e.target.value)}
        className="w-32 rounded border border-line bg-surface px-2 py-1 font-mono text-xs text-ink"
      />
      <button
        type="button"
        onClick={run}
        className="ml-2 rounded bg-accent px-2.5 py-1 text-xs font-medium text-canvas"
      >
        查找前缀
      </button>
      <p className="text-xs text-muted">
        {mode === 'normal'
          ? `Trie 只走 ${steps} 层（前缀长度），与词库大小无关`
          : `线性扫描检查了 ${steps} 个标题`}
      </p>
      <p className="font-mono text-xs text-ink">{hits.join(', ') || '尚未查找'}</p>
      <DsaSnapshotButton
        onSnapshotToNote={onSnapshotToNote}
        buildMarkdown={() =>
          `- 模拟器：\`dsa-visualizer\`\n- 结构：trie\n- 模式：${mode}\n- 前缀：${prefix}\n- 命中：${hits.join(', ')}`
        }
      />
    </div>
  );
}
