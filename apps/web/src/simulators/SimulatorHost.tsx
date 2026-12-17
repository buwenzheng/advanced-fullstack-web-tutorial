import { Suspense, useState } from 'react';
import type { SimulatorId } from '@fullstack-lab/shared';
import { SIMULATOR_COMPONENTS, SIMULATOR_REGISTRY_MAP } from './registry';

export function SimulatorHost({
  simulatorId,
  presetId,
  failureMode,
  onSnapshotToNote,
}: {
  simulatorId: SimulatorId;
  presetId?: string;
  failureMode?: string;
  onSnapshotToNote?: (markdownSnippet: string) => void;
}) {
  const entry = SIMULATOR_REGISTRY_MAP.get(simulatorId);
  const LazySim = SIMULATOR_COMPONENTS[simulatorId];
  const initialMode = failureMode ? 'failure' : 'normal';
  const [activeMode, setActiveMode] = useState<'normal' | 'failure'>(initialMode);

  if (LazySim) {
    return (
      <Suspense fallback={<div className="p-4 text-xs text-muted">正在加载交互模拟器...</div>}>
        <LazySim
          {...(presetId ? { presetId } : {})}
          {...(failureMode ? { initialFailureMode: failureMode } : {})}
          {...(onSnapshotToNote ? { onSnapshotToNote } : {})}
        />
      </Suspense>
    );
  }

  const activePreset =
    entry?.presets.find((p) => p.id === (activeMode === 'failure' ? failureMode : presetId)) ??
    entry?.presets.find((p) => p.mode === activeMode) ??
    entry?.presets[0];

  return (
    <div className="rounded-xl border border-line bg-surface-elevated p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-xs text-accent">SIMULATOR · {simulatorId}</span>
          <h4 className="text-sm font-bold text-ink">{entry?.title ?? simulatorId}</h4>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setActiveMode('normal')}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              activeMode === 'normal'
                ? 'border-success bg-success-soft font-semibold text-success'
                : 'border-line bg-surface text-muted'
            }`}
          >
            常态推演
          </button>
          <button
            type="button"
            onClick={() => setActiveMode('failure')}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              activeMode === 'failure'
                ? 'border-danger bg-danger-soft font-semibold text-danger'
                : 'border-line bg-surface text-muted'
            }`}
          >
            故障/攻击注入
          </button>
        </div>
      </div>

      <p className="mt-2 text-xs text-muted">{entry?.summary}</p>

      {activePreset && (
        <div
          className={`mt-3 rounded-lg border p-3 text-xs ${
            activePreset.mode === 'failure'
              ? 'border-danger/50 bg-danger-soft text-danger'
              : 'border-success/50 bg-success-soft text-success'
          }`}
        >
          <div className="font-semibold">
            当前预设：{activePreset.title} ({activePreset.mode})
          </div>
          <p className="mt-1 text-ink">{activePreset.description}</p>
          <pre className="mt-2 overflow-x-auto rounded bg-canvas p-2 font-mono text-xs text-ink">
            {JSON.stringify(activePreset.initialParams, null, 2)}
          </pre>
        </div>
      )}

      {onSnapshotToNote && activePreset && (
        <button
          type="button"
          onClick={() =>
            onSnapshotToNote(
              `- 模拟器：\`${simulatorId}\`\n- 模式：${activePreset.title} (${activePreset.mode})\n- 观察：${activePreset.description}`,
            )
          }
          className="mt-3 rounded-lg border border-accent px-3 py-1 text-xs font-medium text-accent hover:bg-accent-soft"
        >
          记录模拟快照到 Obsidian 笔记
        </button>
      )}
    </div>
  );
}
