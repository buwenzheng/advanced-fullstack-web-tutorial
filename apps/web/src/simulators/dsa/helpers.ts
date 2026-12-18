export type DsaStructure =
  'lru' | 'two-pointers' | 'hash' | 'stack' | 'queue' | 'heap' | 'trie' | 'graph';

export interface DsaPanelProps {
  startFailure: boolean;
  onSnapshotToNote?: ((markdownSnippet: string) => void) | undefined;
}

export const STRUCTURE_LABELS: Record<DsaStructure, string> = {
  lru: 'LRU 缓存',
  'two-pointers': '双指针',
  hash: '哈希表',
  stack: '栈 / 单调栈',
  queue: '队列 / 环形缓冲',
  heap: '二叉堆',
  trie: '前缀树',
  graph: '图遍历',
};

export const FAILURE_PRESET_IDS = new Set([
  'dsa-unbounded-oom',
  'dsa-quadratic-scan',
  'dsa-stack-overflow',
  'dsa-heap-linear',
  'dsa-trie-scan',
  'dsa-graph-cycle',
  'dsa-hash-flood',
  'dsa-queue-unbounded',
]);

export function resolveStructure(presetId?: string, failureMode?: string): DsaStructure {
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
