import { useState } from 'react';
import type { SimulatorProps } from '@fullstack-lab/shared';

interface TickFrame {
  step: number;
  callStack: string;
  microtasks: string[];
  macrotasks: string[];
  output: string;
  note: string;
}

const NORMAL_FRAMES: TickFrame[] = [
  {
    step: 1,
    callStack: 'main() [sync]',
    microtasks: ['Promise.then(cb1)'],
    macrotasks: ['setTimeout(cb2, 0)'],
    output: '1. sync-start',
    note: '同步代码先占用唯一主线程调用栈，异步回调分别登记进微任务/宏任务队列。',
  },
  {
    step: 2,
    callStack: '(empty) -> drain microtasks',
    microtasks: [],
    macrotasks: ['setTimeout(cb2, 0)'],
    output: '1. sync-start\n2. microtask-promise',
    note: '调用栈一清空，事件循环必须在渲染与下一宏任务前先把全部微任务队列排空！',
  },
  {
    step: 3,
    callStack: 'cb2() [macrotask]',
    microtasks: [],
    macrotasks: [],
    output: '1. sync-start\n2. microtask-promise\n3. macrotask-timeout',
    note: '微任务清空后，才取出下一个宏任务执行并腾出帧渲染窗口。',
  },
];

const BLOCKING_FRAMES: TickFrame[] = [
  {
    step: 1,
    callStack: 'syncHeavyFib(45) [FROZEN 3000ms]',
    microtasks: ['Promise.then(heartbeat)'],
    macrotasks: ['UI Click / Healthcheck (/health)'],
    output: '(主线程被死死卡住...)',
    note: 'Node.js / 浏览器单线程同步计算死锁整个 Event Loop：心跳、超时取消、点击重绘全部饿死！',
  },
  {
    step: 2,
    callStack: 'syncHeavyFib finished after 3000ms',
    microtasks: [],
    macrotasks: ['Healthcheck TIMED OUT!'],
    output: 'ERROR: 504 Gateway Timeout on all concurrent users',
    note: '解决之道：把 CPU 密集计算/Sync fs 移出主线程（Web Worker / Worker Threads / Rust 扩展）。',
  },
];

export default function EventLoopSim({
  presetId,
  initialFailureMode,
  onSnapshotToNote,
}: SimulatorProps) {
  const startBlocked = Boolean(initialFailureMode || presetId === 'loop-cpu-block');
  const [mode, setMode] = useState<'normal' | 'failure'>(startBlocked ? 'failure' : 'normal');
  const [stepIdx, setStepIdx] = useState(0);

  const frames = mode === 'failure' ? BLOCKING_FRAMES : NORMAL_FRAMES;
  const clampedIdx = Math.min(stepIdx, frames.length - 1);
  const frame = frames[clampedIdx] ?? frames[0]!;

  const switchMode = (next: 'normal' | 'failure') => {
    setMode(next);
    setStepIdx(0);
  };

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-elevated p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-xs text-accent">SIMULATOR · event-loop</span>
          <h4 className="text-sm font-bold text-ink">事件循环双队列与主线程饥饿推演器</h4>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => switchMode('normal')}
            aria-pressed={mode === 'normal'}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              mode === 'normal'
                ? 'border-success bg-success-soft font-semibold text-success'
                : 'border-line bg-surface text-muted'
            }`}
          >
            常态微/宏任务有序调度
          </button>
          <button
            type="button"
            onClick={() => switchMode('failure')}
            aria-pressed={mode === 'failure'}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              mode === 'failure'
                ? 'border-danger bg-danger-soft font-semibold text-danger'
                : 'border-line bg-surface text-muted'
            }`}
          >
            故障注入：3 秒同步 CPU 冻死主线程
          </button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-3 text-xs">
        <div className="rounded-lg border border-line bg-canvas p-3">
          <div className="text-muted">Call Stack（单线程调用栈）</div>
          <div
            className={`mt-1.5 rounded px-2 py-1.5 font-mono font-bold ${
              mode === 'failure' && clampedIdx === 0
                ? 'bg-danger-soft text-danger'
                : 'bg-surface text-ink'
            }`}
          >
            {frame.callStack}
          </div>
        </div>
        <div className="rounded-lg border border-line bg-canvas p-3">
          <div className="text-muted">Microtask Queue（微任务优先）</div>
          <div className="mt-1.5 font-mono text-accent">
            {frame.microtasks.length > 0 ? frame.microtasks.join(', ') : '(empty)'}
          </div>
        </div>
        <div className="rounded-lg border border-line bg-canvas p-3">
          <div className="text-muted">Macrotask Queue（setTimeout / I/O）</div>
          <div className="mt-1.5 font-mono text-warn">
            {frame.macrotasks.length > 0 ? frame.macrotasks.join(', ') : '(empty)'}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-canvas p-3 text-xs">
        <div>
          <span className="font-mono font-bold text-ink">
            Tick {frame.step} / {frames.length}：
          </span>
          <span className="text-ink">{frame.note}</span>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={clampedIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            className="rounded border border-line px-2.5 py-1 text-ink disabled:opacity-40"
          >
            上一步
          </button>
          <button
            type="button"
            disabled={clampedIdx >= frames.length - 1}
            onClick={() => setStepIdx((i) => Math.min(frames.length - 1, i + 1))}
            className="rounded bg-accent px-2.5 py-1 font-medium text-canvas disabled:opacity-40"
          >
            单步推进 Tick
          </button>
        </div>
      </div>

      <pre className="rounded-lg border border-line bg-canvas p-3 font-mono text-xs text-ink">
        {frame.output}
      </pre>

      {onSnapshotToNote && (
        <button
          type="button"
          onClick={() =>
            onSnapshotToNote(
              [
                '- 模拟器：`event-loop`',
                `- 模式：${mode} (Tick ${frame.step}/${frames.length})`,
                `- 栈状态：\`${frame.callStack}\``,
                `- 结论：${frame.note}`,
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
