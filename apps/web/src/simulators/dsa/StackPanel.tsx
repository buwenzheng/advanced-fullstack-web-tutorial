import { useState } from 'react';
import type { DsaPanelProps } from './helpers';
import { DsaModeHeader, DsaSnapshotButton } from './shared';

export function StackPanel({ startFailure, onSnapshotToNote }: DsaPanelProps) {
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
      <DsaModeHeader
        title="括号匹配栈推演"
        mode={mode}
        normalLabel="常态：有界栈"
        failureLabel="故障注入：无界嵌套爆栈"
        onSelectMode={(next) => {
          setMode(next);
          setStack(next === 'failure' ? ['(', '(', '(', '(', '(', '('] : ['(']);
          setLog(
            next === 'failure' ? '故障注入：无深度上限的嵌套输入' : '常态：限制最大深度，超限拒绝',
          );
        }}
      />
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
      <DsaSnapshotButton
        onSnapshotToNote={onSnapshotToNote}
        buildMarkdown={() =>
          `- 模拟器：\`dsa-visualizer\`\n- 结构：stack\n- 模式：${mode}\n- 栈：\`${stack.join(' ')}\`\n- 日志：${log}`
        }
      />
    </div>
  );
}
