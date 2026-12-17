import { useState } from 'react';
import type { ExplainActivity } from '@fullstack-lab/shared';
import { BlocksView } from '../Blocks';

const ACTION_BUTTON =
  'rounded-lg bg-accent px-3 py-1 text-xs font-semibold text-canvas hover:bg-accent-hover';
const DONE_BUTTON =
  'rounded-lg border border-success/60 bg-success-soft px-3 py-1 text-xs font-medium text-success';

export function ExplainActivityView({
  activity,
  masked = false,
  completed = false,
  onComplete,
}: {
  activity: ExplainActivity;
  masked?: boolean;
  completed?: boolean;
  onComplete: () => void;
}) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted">
          {masked
            ? '当前处于“无提示回忆遮蔽模式”，讲解区已暂时隐藏'
            : '结合生活类比与代价边界理解机制（可随时折叠）'}
        </span>
        {!masked && (
          <button
            type="button"
            onClick={() => {
              const next = !collapsed;
              setCollapsed(next);
              onComplete();
            }}
            className="rounded-lg border border-line px-2.5 py-1 text-xs text-muted hover:text-ink"
          >
            {collapsed ? '展开讲解' : '折叠讲解'}
          </button>
        )}
      </div>

      {masked ? (
        <div className="rounded-xl border border-warn/50 bg-warn-soft p-6 text-center text-xs text-warn">
          讲解内容已遮蔽，请先在下方“无提示回忆”区用自己的话写一遍，再取消遮蔽核对。
        </div>
      ) : !collapsed ? (
        <div className="space-y-3">
          <BlocksView blocks={activity.blocks} />
          <button
            type="button"
            onClick={onComplete}
            className={completed ? DONE_BUTTON : ACTION_BUTTON}
          >
            {completed ? '已看懂此机制' : '我已看懂此机制，继续下一步'}
          </button>
        </div>
      ) : null}
    </div>
  );
}
