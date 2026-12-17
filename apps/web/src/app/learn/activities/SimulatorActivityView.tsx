import type { SimulatorActivity } from '@fullstack-lab/shared';
import { SimulatorHost } from '@/simulators/SimulatorHost';

export function SimulatorActivityView({
  activity,
  completed = false,
  onSnapshotToNote,
  onComplete,
}: {
  activity: SimulatorActivity;
  completed?: boolean;
  onSnapshotToNote: (title: string, markdown: string) => void;
  onComplete: () => void;
}) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink">{activity.prompt}</p>
      <div className="rounded-lg border border-accent/40 bg-accent-soft px-3 py-2 text-xs text-accent">
        探索目标：{activity.explorationGoal}
      </div>

      <SimulatorHost
        simulatorId={activity.simulator}
        {...(activity.presetId ? { presetId: activity.presetId } : {})}
        {...(activity.failureMode ? { failureMode: activity.failureMode } : {})}
        onSnapshotToNote={(md) => onSnapshotToNote(activity.title, md)}
      />

      <button
        type="button"
        onClick={onComplete}
        className={
          completed
            ? 'rounded-lg border border-success/60 bg-success-soft px-3 py-1.5 text-xs font-medium text-success'
            : 'rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-canvas hover:bg-accent-hover'
        }
      >
        {completed ? '已完成常态与故障演练' : '完成常态与故障演练，标记通关'}
      </button>
    </div>
  );
}
