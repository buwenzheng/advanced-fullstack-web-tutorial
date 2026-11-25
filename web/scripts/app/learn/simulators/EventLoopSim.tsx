import { useState } from 'react';

type Frame = {
  note: string;
  stack: string[];
  micro: string[];
  macro: string[];
  output: string[];
};

const PRESETS: Record<'basic' | 'nested', { label: string; frames: Frame[] }> = {
  basic: {
    label: 'sync + Promise + setTimeout',
    frames: [
      { note: '初始：主脚本压入调用栈', stack: ['main()'], micro: [], macro: [], output: [] },
      {
        note: '执行 console.log("A") 与 setTimeout(..., 0)',
        stack: ['main()'],
        micro: [],
        macro: ['timer(B)'],
        output: ['A'],
      },
      {
        note: 'Promise.resolve().then(C) 入微任务；同步打印 D',
        stack: ['main()'],
        micro: ['then(C)'],
        macro: ['timer(B)'],
        output: ['A', 'D'],
      },
      {
        note: '调用栈清空，先排干微任务队列：执行 then(C)',
        stack: ['then(C)'],
        micro: [],
        macro: ['timer(B)'],
        output: ['A', 'D', 'C'],
      },
      {
        note: '微任务清空（可渲染），再取下一个宏任务 timer(B)',
        stack: ['timer(B)'],
        micro: [],
        macro: [],
        output: ['A', 'D', 'C', 'B'],
      },
    ],
  },
  nested: {
    label: '微任务再派生微任务',
    frames: [
      {
        note: '同步阶段入队：micro1 与 macro1',
        stack: ['main()'],
        micro: ['micro1'],
        macro: ['macro1'],
        output: [],
      },
      {
        note: '主栈清空，执行 micro1，它又注册了 micro2',
        stack: ['micro1'],
        micro: ['micro2'],
        macro: ['macro1'],
        output: ['M1'],
      },
      {
        note: '注意：必须继续排干新产生的 micro2，macro1 仍需等待',
        stack: ['micro2'],
        micro: [],
        macro: ['macro1'],
        output: ['M1', 'M2'],
      },
      {
        note: '微任务队列彻底为空，终于取 macro1 执行',
        stack: ['macro1'],
        micro: [],
        macro: [],
        output: ['M1', 'M2', 'T1'],
      },
    ],
  },
};

export function EventLoopSim({ onExplore }: { onExplore: () => void }) {
  const [preset, setPreset] = useState<'basic' | 'nested'>('basic');
  const [step, setStep] = useState(0);
  const frames = PRESETS[preset].frames;
  const frame = frames[step] ?? frames[0]!;

  const advance = (nextStep: number) => {
    setStep(nextStep);
    onExplore();
  };

  return (
    <div className="sim-box">
      <div className="sim-controls">
        {(Object.keys(PRESETS) as Array<'basic' | 'nested'>).map((key) => (
          <button
            key={key}
            type="button"
            className={`btn btn--sm ${preset === key ? 'btn--primary' : 'btn--ghost'}`}
            onClick={() => {
              setPreset(key);
              setStep(0);
              onExplore();
            }}
          >
            {PRESETS[key].label}
          </button>
        ))}
      </div>

      <p className="sim-note" role="status">
        步骤 {step + 1}/{frames.length}：{frame.note}
      </p>

      <div className="sim-lanes">
        <div className="sim-lane">
          <h3>Call Stack</h3>
          <ul>
            {frame.stack.length ? (
              frame.stack.map((i) => <li key={i}>{i}</li>)
            ) : (
              <li className="muted">空</li>
            )}
          </ul>
        </div>
        <div className="sim-lane">
          <h3>Microtask 队列</h3>
          <ul>
            {frame.micro.length ? (
              frame.micro.map((i) => <li key={i}>{i}</li>)
            ) : (
              <li className="muted">空</li>
            )}
          </ul>
        </div>
        <div className="sim-lane">
          <h3>Macrotask 队列</h3>
          <ul>
            {frame.macro.length ? (
              frame.macro.map((i) => <li key={i}>{i}</li>)
            ) : (
              <li className="muted">空</li>
            )}
          </ul>
        </div>
      </div>

      <div className="sim-console">
        <strong>Console 输出：</strong>
        <code>{frame.output.length ? frame.output.join(' → ') : '（尚未输出）'}</code>
      </div>

      <div className="learn-actions learn-actions--tight">
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          disabled={step === 0}
          onClick={() => advance(step - 1)}
        >
          上一步
        </button>
        <button
          type="button"
          className="btn btn--primary btn--sm"
          disabled={step >= frames.length - 1}
          onClick={() => advance(step + 1)}
        >
          下一步
        </button>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => advance(0)}>
          重置
        </button>
      </div>
    </div>
  );
}
