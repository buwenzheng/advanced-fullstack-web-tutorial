import { useMemo, useState, type ComponentType } from 'react';
import type { SimulatorProps } from '@fullstack-lab/shared';
import { GraphPanel } from './dsa/GraphPanel';
import { HashPanel } from './dsa/HashPanel';
import { HeapPanel } from './dsa/HeapPanel';
import { LruPanel } from './dsa/LruPanel';
import { QueuePanel } from './dsa/QueuePanel';
import { StackPanel } from './dsa/StackPanel';
import { TriePanel } from './dsa/TriePanel';
import { TwoPointersPanel } from './dsa/TwoPointersPanel';
import {
  FAILURE_PRESET_IDS,
  resolveStructure,
  STRUCTURE_LABELS,
  type DsaPanelProps,
  type DsaStructure,
} from './dsa/helpers';

const PANEL_COMPONENTS: Record<Exclude<DsaStructure, 'lru'>, ComponentType<DsaPanelProps>> = {
  'two-pointers': TwoPointersPanel,
  hash: HashPanel,
  stack: StackPanel,
  queue: QueuePanel,
  heap: HeapPanel,
  trie: TriePanel,
  graph: GraphPanel,
};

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
    initialFailureMode || (presetId && FAILURE_PRESET_IDS.has(presetId)),
  );

  const ActivePanel = structure === 'lru' ? null : PANEL_COMPONENTS[structure];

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
      {ActivePanel && (
        <ActivePanel
          startFailure={startFailure && initialStructure === structure}
          onSnapshotToNote={onSnapshotToNote}
        />
      )}
    </div>
  );
}
