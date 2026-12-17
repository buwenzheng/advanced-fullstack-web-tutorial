import { useMemo, useState } from 'react';
import type { SimulatorProps } from '@fullstack-lab/shared';

type DsaStructure = 'lru' | 'two-pointers' | 'hash' | 'stack' | 'queue' | 'heap' | 'trie' | 'graph';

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

const STRUCTURE_LABELS: Record<DsaStructure, string> = {
  lru: 'LRU 缓存',
  'two-pointers': '双指针',
  hash: '哈希表',
  stack: '栈 / 单调栈',
  queue: '队列 / 环形缓冲',
  heap: '二叉堆',
  trie: '前缀树',
  graph: '图遍历',
};

function resolveStructure(presetId?: string, failureMode?: string): DsaStructure {
  const key = `${presetId ?? ''} ${failureMode ?? ''}`;
  if (key.includes('two-pointers') || key.includes('quadratic') || key.includes('bigo')) {
    return 'two-pointers';
  }
  if (key.includes('hash')) return 'hash';
  if (key.includes('stack')) return 'stack';
  if (key.includes('queue')) return 'queue';
  if (key.includes('heap')) return 'heap';
  if (key.includes('trie')) return 'trie';
  if (key.includes('graph')) return 'graph';
  return 'lru';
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

function LruPanel({ presetId, initialFailureMode, onSnapshotToNote }: SimulatorProps) {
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
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-ink">HashMap + 双向链表 O(1) LRU 推演器</h4>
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
            className="h-28 space-y-1 overflow-y-auto font-mono text-xs text-ink"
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

function TwoPointersPanel({
  startFailure,
  onSnapshotToNote,
}: {
  startFailure: boolean;
  onSnapshotToNote?: (markdownSnippet: string) => void;
}) {
  const nums = [1, 2, 4, 7, 11, 15];
  const target = 15;
  const [mode, setMode] = useState<'normal' | 'failure'>(startFailure ? 'failure' : 'normal');
  const [left, setLeft] = useState(0);
  const [right, setRight] = useState(nums.length - 1);
  const [comps, setComps] = useState(0);
  const [found, setFound] = useState<string | null>(null);
  const [scanI, setScanI] = useState(0);
  const [scanJ, setScanJ] = useState(1);

  const reset = (next: 'normal' | 'failure') => {
    setMode(next);
    setLeft(0);
    setRight(nums.length - 1);
    setComps(0);
    setFound(null);
    setScanI(0);
    setScanJ(1);
  };

  const step = () => {
    if (found) return;
    if (mode === 'normal') {
      const sum = (nums[left] ?? 0) + (nums[right] ?? 0);
      setComps((c) => c + 1);
      if (sum === target) {
        setFound(`对撞命中：nums[${left}]+nums[${right}]=${target}，比较 ${comps + 1} 次`);
        return;
      }
      if (sum < target) setLeft((v) => v + 1);
      else setRight((v) => v - 1);
      return;
    }
    const sum = (nums[scanI] ?? 0) + (nums[scanJ] ?? 0);
    setComps((c) => c + 1);
    if (sum === target) {
      setFound(`双重循环命中：比较了 ${comps + 1} 次（O(n²)）`);
      return;
    }
    if (scanJ + 1 < nums.length) setScanJ((j) => j + 1);
    else {
      setScanI((i) => i + 1);
      setScanJ(scanI + 2);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-ink">有序数组两数之和：对撞双指针 vs 双重循环</h4>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => reset('normal')}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              mode === 'normal'
                ? 'border-success bg-success-soft font-semibold text-success'
                : 'border-line bg-surface text-muted'
            }`}
          >
            常态：对撞双指针 O(n)
          </button>
          <button
            type="button"
            onClick={() => reset('failure')}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              mode === 'failure'
                ? 'border-danger bg-danger-soft font-semibold text-danger'
                : 'border-line bg-surface text-muted'
            }`}
          >
            故障注入：双重循环 O(n²)
          </button>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {nums.map((n, idx) => {
          const active =
            mode === 'normal' ? idx === left || idx === right : idx === scanI || idx === scanJ;
          return (
            <div
              key={`${n}-${idx}`}
              className={`rounded-lg border px-2.5 py-1 font-mono text-xs ${
                active
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-line bg-canvas text-ink'
              }`}
            >
              [{idx}]={n}
            </div>
          );
        })}
      </div>
      <p className="text-xs text-muted">
        目标 target={target} · 已比较 {comps} 次
        {mode === 'normal' ? ` · L=${left} R=${right}` : ` · i=${scanI} j=${scanJ}`}
      </p>
      {found && <p className="text-xs font-semibold text-success">{found}</p>}
      <button
        type="button"
        onClick={step}
        className="rounded bg-accent px-2.5 py-1 text-xs font-medium text-canvas hover:bg-accent-hover"
      >
        单步推进
      </button>
      {onSnapshotToNote && (
        <button
          type="button"
          onClick={() =>
            onSnapshotToNote(
              `- 模拟器：\`dsa-visualizer\`\n- 结构：two-pointers\n- 模式：${mode}\n- 比较次数：${comps}\n- 结果：${found ?? '进行中'}`,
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

function HashPanel({
  startFailure,
  onSnapshotToNote,
}: {
  startFailure: boolean;
  onSnapshotToNote?: (markdownSnippet: string) => void;
}) {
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-ink">哈希分桶与碰撞：均摊 O(1) vs Hash Flooding</h4>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              setMode('normal');
              setInserted([]);
            }}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              mode === 'normal'
                ? 'border-success bg-success-soft font-semibold text-success'
                : 'border-line bg-surface text-muted'
            }`}
          >
            常态：均匀分桶
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('failure');
              setInserted([]);
            }}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              mode === 'failure'
                ? 'border-danger bg-danger-soft font-semibold text-danger'
                : 'border-line bg-surface text-muted'
            }`}
          >
            故障注入：全撞进一个桶
          </button>
        </div>
      </div>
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
      {onSnapshotToNote && (
        <button
          type="button"
          onClick={() =>
            onSnapshotToNote(
              `- 模拟器：\`dsa-visualizer\`\n- 结构：hash\n- 模式：${mode}\n- 键：${inserted.join(', ')}\n- 比较：${comps}`,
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

function QueuePanel({
  startFailure,
  onSnapshotToNote,
}: {
  startFailure: boolean;
  onSnapshotToNote?: (markdownSnippet: string) => void;
}) {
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-ink">有界环形队列 vs 无界头删</h4>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              setMode('normal');
              setItems(['job-1', 'job-2']);
              setMoves(0);
              setLog('常态：容量 4 的有界环形队列');
            }}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              mode === 'normal'
                ? 'border-success bg-success-soft font-semibold text-success'
                : 'border-line bg-surface text-muted'
            }`}
          >
            常态：有界环形队列
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('failure');
              setItems(['job-1', 'job-2', 'job-3', 'job-4', 'job-5']);
              setMoves(0);
              setLog('故障注入：无界数组队列，头删会整体搬移');
            }}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              mode === 'failure'
                ? 'border-danger bg-danger-soft font-semibold text-danger'
                : 'border-line bg-surface text-muted'
            }`}
          >
            故障注入：无界队列头删
          </button>
        </div>
      </div>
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
      {onSnapshotToNote && (
        <button
          type="button"
          onClick={() =>
            onSnapshotToNote(
              `- 模拟器：\`dsa-visualizer\`\n- 结构：queue\n- 模式：${mode}\n- 队列：${items.join(', ')}\n- 日志：${log}`,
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

function StackPanel({
  startFailure,
  onSnapshotToNote,
}: {
  startFailure: boolean;
  onSnapshotToNote?: (markdownSnippet: string) => void;
}) {
  const [mode, setMode] = useState<'normal' | 'failure'>(startFailure ? 'failure' : 'normal');
  const [stack, setStack] = useState<string[]>(
    startFailure ? ['(', '(', '(', '(', '(', '('] : ['('],
  );
  const [log, setLog] = useState(
    startFailure ? '故障注入：无深度上限的嵌套输入' : '栈顶保存最近未闭合括号',
  );

  const push = (ch: string) => {
    if (mode === 'failure' && stack.length >= 6) {
      setLog('故障：未限制深度，继续压栈将触发 Stack Overflow DoS');
      return;
    }
    setStack((s) => [...s, ch]);
    setLog(`push('${ch}')，深度 ${stack.length + 1}`);
  };

  const pop = () => {
    if (stack.length === 0) {
      setLog('栈空，无法 pop');
      return;
    }
    const top = stack[stack.length - 1];
    setStack((s) => s.slice(0, -1));
    setLog(`pop() -> ${top}`);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-ink">括号匹配栈推演</h4>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              setMode('normal');
              setStack(['(']);
              setLog('常态：限制最大深度，超限拒绝');
            }}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              mode === 'normal'
                ? 'border-success bg-success-soft font-semibold text-success'
                : 'border-line bg-surface text-muted'
            }`}
          >
            常态：有界栈
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('failure');
              setStack(['(', '(', '(', '(', '(', '(']);
              setLog('故障注入：无深度上限的嵌套输入');
            }}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              mode === 'failure'
                ? 'border-danger bg-danger-soft font-semibold text-danger'
                : 'border-line bg-surface text-muted'
            }`}
          >
            故障注入：无界嵌套爆栈
          </button>
        </div>
      </div>
      <div className="flex flex-col-reverse gap-1">
        {stack.map((ch, idx) => (
          <div
            key={`${ch}-${idx}`}
            className="rounded border border-line bg-canvas px-2 py-1 font-mono text-xs text-ink"
          >
            [{idx}] {ch}
            {idx === stack.length - 1 ? ' ← top' : ''}
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => push('(')}
          className="rounded border border-accent px-2.5 py-1 text-xs text-accent"
        >
          push (
        </button>
        <button
          type="button"
          onClick={pop}
          className="rounded bg-accent px-2.5 py-1 text-xs font-medium text-canvas"
        >
          pop
        </button>
      </div>
      <p className="text-xs text-muted">{log}</p>
      {onSnapshotToNote && (
        <button
          type="button"
          onClick={() =>
            onSnapshotToNote(
              `- 模拟器：\`dsa-visualizer\`\n- 结构：stack\n- 模式：${mode}\n- 栈：\`${stack.join(' ')}\`\n- 日志：${log}`,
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

function HeapPanel({
  startFailure,
  onSnapshotToNote,
}: {
  startFailure: boolean;
  onSnapshotToNote?: (markdownSnippet: string) => void;
}) {
  const [mode, setMode] = useState<'normal' | 'failure'>(startFailure ? 'failure' : 'normal');
  const [heap, setHeap] = useState<number[]>([1, 3, 2, 7, 6]);
  const [log, setLog] = useState('最小堆：父节点 ≤ 子节点，堆顶是门槛');

  const siftUp = (arr: number[], i: number) => {
    let idx = i;
    while (idx > 0) {
      const p = Math.floor((idx - 1) / 2);
      if ((arr[p] ?? 0) <= (arr[idx] ?? 0)) break;
      const tmp = arr[p] ?? 0;
      arr[p] = arr[idx] ?? 0;
      arr[idx] = tmp;
      idx = p;
    }
  };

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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-ink">最小堆数组推演</h4>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              setMode('normal');
              setHeap([1, 3, 2, 7, 6]);
              setLog('常态最小堆');
            }}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              mode === 'normal'
                ? 'border-success bg-success-soft font-semibold text-success'
                : 'border-line bg-surface text-muted'
            }`}
          >
            常态：最小堆上浮
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('failure');
              setHeap([1, 3, 2, 7, 6]);
              setLog('故障注入：把堆当成普通数组，失去堆顶门槛');
            }}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              mode === 'failure'
                ? 'border-danger bg-danger-soft font-semibold text-danger'
                : 'border-line bg-surface text-muted'
            }`}
          >
            故障注入：退化成无序数组
          </button>
        </div>
      </div>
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
      {onSnapshotToNote && (
        <button
          type="button"
          onClick={() =>
            onSnapshotToNote(
              `- 模拟器：\`dsa-visualizer\`\n- 结构：heap\n- 模式：${mode}\n- 数组：\`${heap.join(', ')}\``,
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

function TriePanel({
  startFailure,
  onSnapshotToNote,
}: {
  startFailure: boolean;
  onSnapshotToNote?: (markdownSnippet: string) => void;
}) {
  const words = ['app', 'apple', 'apply', 'banana'];
  const [mode, setMode] = useState<'normal' | 'failure'>(startFailure ? 'failure' : 'normal');
  const [prefix, setPrefix] = useState('app');
  const [steps, setSteps] = useState(0);
  const [hits, setHits] = useState<string[]>([]);

  const run = () => {
    if (mode === 'normal') {
      const matched = words.filter((w) => w.startsWith(prefix));
      setHits(matched);
      setSteps(prefix.length);
      return;
    }
    setHits(words.filter((w) => w.startsWith(prefix)));
    setSteps(words.length);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-ink">前缀补全：Trie O(L) vs 全表扫描</h4>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              setMode('normal');
              setHits([]);
              setSteps(0);
            }}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              mode === 'normal'
                ? 'border-success bg-success-soft font-semibold text-success'
                : 'border-line bg-surface text-muted'
            }`}
          >
            常态：沿前缀下钻
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('failure');
              setHits([]);
              setSteps(0);
            }}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              mode === 'failure'
                ? 'border-danger bg-danger-soft font-semibold text-danger'
                : 'border-line bg-surface text-muted'
            }`}
          >
            故障注入：全量 startsWith 扫描
          </button>
        </div>
      </div>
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
      {onSnapshotToNote && (
        <button
          type="button"
          onClick={() =>
            onSnapshotToNote(
              `- 模拟器：\`dsa-visualizer\`\n- 结构：trie\n- 模式：${mode}\n- 前缀：${prefix}\n- 命中：${hits.join(', ')}`,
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

function GraphPanel({
  startFailure,
  onSnapshotToNote,
}: {
  startFailure: boolean;
  onSnapshotToNote?: (markdownSnippet: string) => void;
}) {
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-ink">依赖图遍历与成环检测</h4>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              setMode('normal');
              setVisited([]);
            }}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              mode === 'normal'
                ? 'border-success bg-success-soft font-semibold text-success'
                : 'border-line bg-surface text-muted'
            }`}
          >
            常态：DAG 拓扑推进
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('failure');
              setVisited([]);
            }}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              mode === 'failure'
                ? 'border-danger bg-danger-soft font-semibold text-danger'
                : 'border-line bg-surface text-muted'
            }`}
          >
            故障注入：循环依赖成环
          </button>
        </div>
      </div>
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
      {onSnapshotToNote && (
        <button
          type="button"
          onClick={() =>
            onSnapshotToNote(
              `- 模拟器：\`dsa-visualizer\`\n- 结构：graph\n- 模式：${mode}\n- 序列：${visited.join(' -> ')}`,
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

export default function DsaVisualizerSim({
  presetId,
  initialFailureMode,
  onSnapshotToNote,
}: SimulatorProps) {
  const initialStructure = useMemo(
    () => resolveStructure(presetId, initialFailureMode),
    [presetId, initialFailureMode],
  );
  const [structure, setStructure] = useState<DsaStructure>(initialStructure);
  const startFailure = Boolean(
    initialFailureMode ||
    presetId === 'dsa-unbounded-oom' ||
    presetId === 'dsa-quadratic-scan' ||
    presetId === 'dsa-stack-overflow' ||
    presetId === 'dsa-heap-linear' ||
    presetId === 'dsa-trie-scan' ||
    presetId === 'dsa-graph-cycle' ||
    presetId === 'dsa-hash-flood' ||
    presetId === 'dsa-queue-unbounded',
  );

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-elevated p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-xs text-accent">SIMULATOR · dsa-visualizer</span>
        <div className="flex flex-wrap gap-1">
          {(Object.keys(STRUCTURE_LABELS) as DsaStructure[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setStructure(id)}
              aria-pressed={structure === id}
              className={`rounded-lg border px-2 py-1 text-xs ${
                structure === id
                  ? 'border-accent bg-accent-soft font-semibold text-accent'
                  : 'border-line bg-surface text-muted'
              }`}
            >
              {STRUCTURE_LABELS[id]}
            </button>
          ))}
        </div>
      </div>

      {structure === 'lru' && (
        <LruPanel
          {...(initialStructure === 'lru' && presetId ? { presetId } : {})}
          {...(initialStructure === 'lru' && initialFailureMode ? { initialFailureMode } : {})}
          {...(onSnapshotToNote ? { onSnapshotToNote } : {})}
        />
      )}
      {structure === 'two-pointers' && (
        <TwoPointersPanel
          startFailure={startFailure && initialStructure === 'two-pointers'}
          {...(onSnapshotToNote ? { onSnapshotToNote } : {})}
        />
      )}
      {structure === 'hash' && (
        <HashPanel
          startFailure={startFailure && initialStructure === 'hash'}
          {...(onSnapshotToNote ? { onSnapshotToNote } : {})}
        />
      )}
      {structure === 'stack' && (
        <StackPanel
          startFailure={startFailure && initialStructure === 'stack'}
          {...(onSnapshotToNote ? { onSnapshotToNote } : {})}
        />
      )}
      {structure === 'queue' && (
        <QueuePanel
          startFailure={startFailure && initialStructure === 'queue'}
          {...(onSnapshotToNote ? { onSnapshotToNote } : {})}
        />
      )}
      {structure === 'heap' && (
        <HeapPanel
          startFailure={startFailure && initialStructure === 'heap'}
          {...(onSnapshotToNote ? { onSnapshotToNote } : {})}
        />
      )}
      {structure === 'trie' && (
        <TriePanel
          startFailure={startFailure && initialStructure === 'trie'}
          {...(onSnapshotToNote ? { onSnapshotToNote } : {})}
        />
      )}
      {structure === 'graph' && (
        <GraphPanel
          startFailure={startFailure && initialStructure === 'graph'}
          {...(onSnapshotToNote ? { onSnapshotToNote } : {})}
        />
      )}
    </div>
  );
}
