import { useState } from 'react';
import type { RecallActivity } from '@fullstack-lab/shared';

export function RecallActivityView({
  activity,
  masked,
  onToggleMask,
  onSnapshotToNote,
  onComplete,
  completed = false,
}: {
  activity: RecallActivity;
  masked: boolean;
  onToggleMask: (next: boolean) => void;
  onSnapshotToNote: (title: string, markdown: string) => void;
  onComplete: () => void;
  completed?: boolean;
}) {
  const [text, setText] = useState('');
  const [checked, setChecked] = useState<string[]>([]);
  const [revealed, setRevealed] = useState(false);

  const toggleCheck = (item: string) => {
    setChecked((prev) => (prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink">{activity.prompt}</p>
        <button
          type="button"
          onClick={() => onToggleMask(!masked)}
          className={`rounded-lg border px-3 py-1 text-xs font-medium ${
            masked
              ? 'border-warn bg-warn-soft text-warn'
              : 'border-accent bg-accent-soft text-accent'
          }`}
        >
          {masked ? '取消遮蔽讲解（核对要点）' : '遮蔽上方讲解开始回忆'}
        </button>
      </div>

      <textarea
        rows={4}
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label="无提示自由回忆作答框"
        placeholder="用自己的大白话写出核心机制、它解决什么问题、以及什么时候绝不能用..."
        className="w-full rounded-xl border border-line bg-surface-elevated p-3 text-sm text-ink"
      />

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setRevealed(true)}
          className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-semibold text-canvas hover:bg-accent-hover"
        >
          写完了，对照核对要点
        </button>
        {text.trim().length > 0 && (
          <button
            type="button"
            onClick={() =>
              onSnapshotToNote(
                '我的无提示回忆',
                `${text.trim()}\n\n核对清单：${checked.length}/${activity.checklist.length}`,
              )
            }
            className="rounded-lg border border-accent/60 px-3 py-1.5 text-xs text-accent hover:bg-accent-soft"
          >
            转存回忆到 Obsidian 笔记
          </button>
        )}
      </div>

      {revealed && (
        <div className="space-y-2 rounded-xl border border-line bg-surface-elevated p-4">
          <div className="text-xs font-bold text-ink">
            核对以下关键点（漏掉的取消遮蔽再看一眼）：
          </div>
          {activity.checklist.map((item) => (
            <label key={item} className="flex cursor-pointer items-start gap-2 text-xs text-ink">
              <input
                type="checkbox"
                checked={checked.includes(item)}
                onChange={() => toggleCheck(item)}
                className="mt-0.5"
              />
              <span>{item}</span>
            </label>
          ))}
          <button
            type="button"
            onClick={() => {
              onToggleMask(false);
              onComplete();
            }}
            className={
              completed
                ? 'mt-2 rounded-lg border border-success/60 bg-success-soft px-3 py-1 text-xs font-medium text-success'
                : 'mt-2 rounded-lg bg-accent px-3 py-1 text-xs font-semibold text-canvas hover:bg-accent-hover'
            }
          >
            {completed ? '自检已确认通过' : '完成自检并确认通过'}
          </button>
        </div>
      )}
    </div>
  );
}
