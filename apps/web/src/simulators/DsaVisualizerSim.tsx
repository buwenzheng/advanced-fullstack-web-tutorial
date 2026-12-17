import { useState } from 'react';
import type { SimulatorProps } from '@fullstack-lab/shared';

interface CacheEntry {
  key: string;
  value: string;
}

interface DsaState {
  mode: 'normal' | 'failure';
  capacity: number;
  entries: CacheEntry[]; // index 0 = MRU (Head), last = LRU (Tail)
  hits: number;
  misses: number;
  evictions: number;
  lastHighlightKey: string | null;
  steps: string[];
}

function createInitialDsaState(mode: 'normal' | 'failure'): DsaState {
  if (mode === 'failure') {
    return {
      mode: 'failure',
      capacity: 0,
      entries: [
        { key: 'user:101', value: 'v1' },
        { key: 'user:102', value: 'v1' },
        { key: 'user:103', value: 'v1' },
        { key: 'user:104', value: 'v1' },
      ],
      hits: 0,
      misses: 4,
      evictions: 0,
      lastHighlightKey: 'user:104',
      steps: ['[故障模式] capacity = ∞（无界字典）：永远不淘汰旧键，高并发下内存线性飙升直到 OOM'],
    };
  }
  return {
    mode: 'normal',
    capacity: 3,
    entries: [
      { key: 'post:3', value: 'BM25 Guide' },
      { key: 'post:2', value: 'HTTP Cors' },
      { key: 'post:1', value: 'Cli Path' },
    ],
    hits: 2,
    misses: 3,
    evictions: 0,
    lastHighlightKey: 'post:3',
    steps: [
      '[常态 LRU] capacity = 3：HashMap 保存 key -> Node 指针，双向链表维护 MRU(左) 到 LRU(右)',
    ],
  };
}

export default function DsaVisualizerSim({
  presetId,
  initialFailureMode,
  onSnapshotToNote,
}: SimulatorProps) {
  const startMode: 'normal' | 'failure' =
    initialFailureMode || presetId === 'dsa-unbounded-oom' ? 'failure' : 'normal';
  const [state, setState] = useState<DsaState>(() => createInitialDsaState(startMode));
  const [keyInput, setKeyInput] = useState('post:1');
  const [valInput, setValInput] = useState('Updated');
  const [burstCounter, setBurstCounter] = useState(200);

  const switchMode = (nextMode: 'normal' | 'failure') => {
    setState(createInitialDsaState(nextMode));
  };

  const runGet = (targetKey: string) => {
    const k = targetKey.trim();
    if (!k) return;
    setState((prev) => {
      const idx = prev.entries.findIndex((e) => e.key === k);
      if (idx === -1) {
        return {
          ...prev,
          misses: prev.misses + 1,
          lastHighlightKey: null,
          steps: [...prev.steps, `get("${k}") -> MISS (-1)`].slice(-8),
        };
      }
      const hitItem = prev.entries[idx];
      if (!hitItem) return prev;
      const reordered = [hitItem, ...prev.entries.filter((_, i) => i !== idx)];
      return {
        ...prev,
        entries: reordered,
        hits: prev.hits + 1,
        lastHighlightKey: k,
        steps: [
          ...prev.steps,
          `get("${k}") -> HIT("${hitItem.value}"), O(1) 拆链并移到 MRU 头部`,
        ].slice(-8),
      };
    });
  };

  const runPut = (targetKey: string, targetVal: string) => {
    const k = targetKey.trim();
    if (!k) return;
    const v = targetVal.trim() || '1';
    setState((prev) => {
      const without = prev.entries.filter((e) => e.key !== k);
      const existed = without.length !== prev.entries.length;
      const nextEntries = [{ key: k, value: v }, ...without];
      let evictedKey: string | null = null;

      if (prev.capacity > 0 && nextEntries.length > prev.capacity) {
        const popped = nextEntries.pop();
        evictedKey = popped?.key ?? null;
      }

      const trace = existed
        ? `put("${k}", "${v}") -> 命中更新值并移至 MRU 头部`
        : evictedKey
          ? `put("${k}", "${v}") -> 超出容量 ${prev.capacity}，O(1) 淘汰队尾 "${evictedKey}"`
          : `put("${k}", "${v}") -> 插入 MRU 头部（当前元素 ${nextEntries.length}）`;

      return {
        ...prev,
        entries: nextEntries,
        evictions: prev.evictions + (evictedKey ? 1 : 0),
        lastHighlightKey: k,
        steps: [...prev.steps, trace].slice(-8),
      };
    });
  };

  const injectBurst = () => {
    const start = burstCounter;
    setBurstCounter((c) => c + 5);
    setState((prev) => {
      let nextEntries = [...prev.entries];
      let newEvictions = prev.evictions;
      for (let i = 0; i < 5; i += 1) {
        const k = `burst:${start + i}`;
        nextEntries = [{ key: k, value: 'hot' }, ...nextEntries.filter((e) => e.key !== k)];
        if (prev.capacity > 0 && nextEntries.length > prev.capacity) {
          nextEntries.pop();
          newEvictions += 1;
        }
      }
      return {
        ...prev,
        entries: nextEntries,
        evictions: newEvictions,
        lastHighlightKey: `burst:${start + 4}`,
        steps: [
          ...prev.steps,
          prev.capacity === 0
            ? `[警告] 无界缓存写入 5 个新键，当前体积暴涨至 ${nextEntries.length} 项（OOM 风险！）`
            : `[限流安全] 写入 5 个新键后仍严格保持容量 <= ${prev.capacity}`,
        ].slice(-8),
      };
    });
  };

  const memoryRisk = state.capacity === 0 && state.entries.length >= 6;

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-elevated p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-xs text-accent">SIMULATOR · dsa-visualizer</span>
          <h4 className="text-sm font-bold text-ink">HashMap + 双向链表 O(1) LRU 推演器</h4>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => switchMode('normal')}
            aria-pressed={state.mode === 'normal'}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              state.mode === 'normal'
                ? 'border-success bg-success-soft font-semibold text-success'
                : 'border-line bg-surface text-muted'
            }`}
          >
            常态有界 LRU (cap=3)
          </button>
          <button
            type="button"
            onClick={() => switchMode('failure')}
            aria-pressed={state.mode === 'failure'}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              state.mode === 'failure'
                ? 'border-danger bg-danger-soft font-semibold text-danger'
                : 'border-line bg-surface text-muted'
            }`}
          >
            故障注入：无界缓存膨胀
          </button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-lg border border-line bg-canvas p-3">
          <div className="mb-2 flex items-center justify-between text-xs text-muted">
            <span>双向链表队列（MRU 热端 → LRU 淘汰端）</span>
            <span className={memoryRisk ? 'font-bold text-danger' : 'text-accent'}>
              {state.capacity === 0
                ? `无上限 (${state.entries.length})`
                : `${state.entries.length} / ${state.capacity}`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-xs text-muted">
              HEAD
            </span>
            {state.entries.map((item, idx) => (
              <div key={item.key} className="flex items-center gap-1">
                <span className="text-xs text-muted">⇄</span>
                <div
                  className={`rounded-lg border px-2.5 py-1 font-mono text-xs ${
                    item.key === state.lastHighlightKey
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-line bg-surface text-ink'
                  }`}
                >
                  <div>{item.key}</div>
                  <div className="text-muted">
                    #{idx === state.entries.length - 1 ? 'LRU' : idx}
                  </div>
                </div>
              </div>
            ))}
            <span className="text-xs text-muted">⇄</span>
            <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-xs text-muted">
              TAIL
            </span>
          </div>
          <div className="mt-3 flex gap-4 font-mono text-xs text-muted">
            <span>Hits: {state.hits}</span>
            <span>Misses: {state.misses}</span>
            <span>Evictions: {state.evictions}</span>
          </div>
        </div>

        <div className="space-y-2 rounded-lg border border-line bg-canvas p-3">
          <div className="text-xs font-semibold text-muted">操作面板与 O(1) 指针追踪</div>
          <div className="flex flex-wrap gap-2">
            <label className="sr-only" htmlFor="lru-key-input">
              缓存 Key
            </label>
            <input
              id="lru-key-input"
              type="text"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              className="w-24 rounded border border-line bg-surface px-2 py-1 font-mono text-xs text-ink"
              placeholder="key"
            />
            <label className="sr-only" htmlFor="lru-val-input">
              缓存 Value
            </label>
            <input
              id="lru-val-input"
              type="text"
              value={valInput}
              onChange={(e) => setValInput(e.target.value)}
              className="w-24 rounded border border-line bg-surface px-2 py-1 font-mono text-xs text-ink"
              placeholder="value"
            />
            <button
              type="button"
              onClick={() => runGet(keyInput)}
              className="rounded border border-accent px-2.5 py-1 text-xs text-accent hover:bg-accent-soft"
            >
              get(key)
            </button>
            <button
              type="button"
              onClick={() => runPut(keyInput, valInput)}
              className="rounded bg-accent px-2.5 py-1 text-xs font-medium text-canvas hover:bg-accent-hover"
            >
              put(key, val)
            </button>
            <button
              type="button"
              onClick={injectBurst}
              className="rounded border border-danger px-2.5 py-1 text-xs text-danger hover:bg-danger-soft"
            >
              突发写入 5 个键
            </button>
          </div>
          <div
            aria-live="polite"
            className="h-28 overflow-y-auto space-y-1 font-mono text-xs text-ink"
          >
            {state.steps.map((s, idx) => (
              <div key={`${idx}-${s}`}>{s}</div>
            ))}
          </div>
        </div>
      </div>

      {onSnapshotToNote && (
        <button
          type="button"
          onClick={() =>
            onSnapshotToNote(
              [
                '- 模拟器：`dsa-visualizer`',
                `- 模式：${state.mode} (capacity=${state.capacity || '∞'})`,
                `- 链表顺序 (MRU→LRU)：\`${state.entries.map((e) => e.key).join(' -> ')}\``,
                `- 统计：Hits=${state.hits}, Misses=${state.misses}, Evictions=${state.evictions}`,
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
