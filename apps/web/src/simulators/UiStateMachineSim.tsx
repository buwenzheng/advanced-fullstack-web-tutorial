import { useState } from 'react';
import type { SimulatorProps } from '@fullstack-lab/shared';

export default function UiStateMachineSim({
  presetId,
  initialFailureMode,
  onSnapshotToNote,
}: SimulatorProps) {
  const startUnprotected = Boolean(initialFailureMode || presetId === 'race-stale-overwrite');
  const [useAbort, setUseAbort] = useState(!startUnprotected);
  const [latestReqId, setLatestReqId] = useState(0);
  const [queryTyped, setQueryTyped] = useState('re');
  const [displayedResult, setDisplayedResult] = useState<string>('等待触发连续搜索...');
  const [events, setEvents] = useState<string[]>([]);

  const runOutOfOrderRace = () => {
    const id1 = latestReqId + 1;
    const id2 = latestReqId + 2;
    setLatestReqId(id2);

    const log: string[] = [
      `[t=0ms] 输入 "r" -> 发出请求 #${id1} (网络慢：预计 800ms)`,
      `[t=50ms] 快敲改成 "react" -> 发出请求 #${id2} (网络快：预计 100ms)${
        useAbort ? `，同时 abort(#${id1})！` : '（未取消旧请求！）'
      }`,
      `[t=150ms] 请求 #${id2} ("react") 率先返回并渲染。`,
    ];

    if (useAbort) {
      log.push(
        `[t=800ms] 旧请求 #${id1} 已被 AbortController 拦截抛 AbortError，画面稳稳停在 "react"。`,
      );
      setQueryTyped('react');
      setDisplayedResult('最新正确结果：[react hooks / react 19]');
    } else {
      log.push(
        `[t=800ms] 竞态覆盖！迟到的旧请求 #${id1} ("r") 直接 setState，把屏幕上用户要的 "react" 覆盖成旧词结果！`,
      );
      setQueryTyped('react');
      setDisplayedResult('错乱过期结果：[ruby / rust / random ("r")] ← 被旧响应覆盖！');
    }

    setEvents(log);
  };

  const staleBroken = !useAbort && displayedResult.includes('错乱');

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-elevated p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-xs text-accent">SIMULATOR · ui-state-machine</span>
          <h4 className="text-sm font-bold text-ink">
            异步请求竞态与 AbortController 状态机模拟器
          </h4>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              setUseAbort(true);
              setEvents([]);
              setDisplayedResult('等待触发连续搜索...');
            }}
            aria-pressed={useAbort}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              useAbort
                ? 'border-success bg-success-soft font-semibold text-success'
                : 'border-line bg-surface text-muted'
            }`}
          >
            常态 AbortController 护航
          </button>
          <button
            type="button"
            onClick={() => {
              setUseAbort(false);
              setEvents([]);
              setDisplayedResult('等待触发连续搜索...');
            }}
            aria-pressed={!useAbort}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              !useAbort
                ? 'border-danger bg-danger-soft font-semibold text-danger'
                : 'border-line bg-surface text-muted'
            }`}
          >
            故障注入：裸 fetch 乱序覆盖
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-canvas p-3 text-xs">
        <span className="text-muted">当前输入框关键词：</span>
        <code className="rounded bg-surface px-2 py-0.5 font-mono text-ink">{queryTyped}</code>
        <button
          type="button"
          onClick={runOutOfOrderRace}
          className="rounded-lg bg-accent px-3 py-1 font-medium text-canvas hover:bg-accent-hover"
        >
          重现快敲搜索乱序响应 (800ms vs 100ms)
        </button>
      </div>

      <div
        className={`rounded-lg border p-3 text-xs ${
          staleBroken
            ? 'border-danger/60 bg-danger-soft text-danger'
            : 'border-success/60 bg-success-soft text-success'
        }`}
      >
        <div className="font-bold">用户当前看到的画面：</div>
        <div className="mt-1 font-mono text-ink">{displayedResult}</div>
      </div>

      {events.length > 0 && (
        <div className="space-y-1 rounded-lg border border-line bg-canvas p-3 font-mono text-xs text-ink">
          {events.map((line) => (
            <div key={line}>{line}</div>
          ))}
        </div>
      )}

      {onSnapshotToNote && (
        <button
          type="button"
          onClick={() =>
            onSnapshotToNote(
              [
                '- 模拟器：`ui-state-machine`',
                `- 防护开启 (AbortController)=${String(useAbort)}`,
                `- 界面最终结果：${displayedResult}`,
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
