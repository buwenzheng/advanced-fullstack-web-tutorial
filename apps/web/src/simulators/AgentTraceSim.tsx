import { useState } from 'react';
import type { SimulatorProps } from '@fullstack-lab/shared';

interface AgentStep {
  step: number;
  thought: string;
  action: string;
  observation: string;
  tokens: number;
}

export default function AgentTraceSim({
  presetId,
  initialFailureMode,
  onSnapshotToNote,
}: SimulatorProps) {
  const startInfinite = Boolean(initialFailureMode || presetId === 'agent-infinite-loop');
  const [maxSteps, setMaxSteps] = useState(startInfinite ? 50 : 4);
  const [tokenCap, setTokenCap] = useState(startInfinite ? 100000 : 4000);
  const [dedupeErrors, setDedupeErrors] = useState(!startInfinite);
  const [simulatedRunCount, setSimulatedRunCount] = useState(startInfinite ? 12 : 3);

  const trace: AgentStep[] = [];
  let totalTokens = 0;
  let haltedReason = '正常收敛：结构化提取完成';

  const stepsToRun = Math.min(maxSteps, dedupeErrors ? 3 : 12);
  for (let i = 1; i <= stepsToRun; i += 1) {
    const cost = i === 1 ? 650 : 900;
    if (totalTokens + cost > tokenCap) {
      haltedReason = `触发预算熔断：Token 达到上限 ${tokenCap}`;
      break;
    }
    totalTokens += cost;
    if (dedupeErrors && i === 3) {
      trace.push({
        step: i,
        thought: '检索失败后切换备用只读查询并汇总结果',
        action: 'search_docs({ q: "fts5", limit: 3 })',
        observation: '200 OK -> 命中 3 条精准条目，中止循环输出 JSON。',
        tokens: cost,
      });
      break;
    }
    trace.push({
      step: i,
      thought: dedupeErrors
        ? '读取索引并校正参数'
        : `重复以完全相同错误入参重试工具 (${i}/${stepsToRun})`,
      action: 'query_db({ sql: "bad" })',
      observation: '400 Bad Request: syntax error',
      tokens: cost,
    });
  }

  if (!dedupeErrors && maxSteps >= 12 && totalTokens < tokenCap) {
    haltedReason = '失控警告：未设防抖/熔断，连续 12 次无效循环白烧 $ 费用！';
  }

  const runaway = haltedReason.includes('失控') || (!dedupeErrors && simulatedRunCount > 6);

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-elevated p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-xs text-accent">SIMULATOR · agent-trace</span>
          <h4 className="text-sm font-bold text-ink">Agent ReAct 循环与预算熔断追踪器</h4>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              setMaxSteps(4);
              setTokenCap(4000);
              setDedupeErrors(true);
              setSimulatedRunCount(3);
            }}
            aria-pressed={!runaway}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              !runaway
                ? 'border-success bg-success-soft font-semibold text-success'
                : 'border-line bg-surface text-muted'
            }`}
          >
            常态受控 ReAct 循环
          </button>
          <button
            type="button"
            onClick={() => {
              setMaxSteps(50);
              setTokenCap(100000);
              setDedupeErrors(false);
              setSimulatedRunCount(12);
            }}
            aria-pressed={runaway}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              runaway
                ? 'border-danger bg-danger-soft font-semibold text-danger'
                : 'border-line bg-surface text-muted'
            }`}
          >
            故障注入：工具报错死循环烧钱
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 rounded-lg border border-line bg-canvas p-3 text-xs">
        <label className="flex items-center gap-1.5 text-ink">
          <span>最大步数上限 maxSteps:</span>
          <input
            type="number"
            min={1}
            max={99}
            value={maxSteps}
            onChange={(e) => setMaxSteps(Number(e.target.value) || 1)}
            className="w-16 rounded border border-line bg-surface px-2 py-0.5 font-mono text-ink"
          />
        </label>
        <label className="flex items-center gap-1.5 text-ink">
          <span>Token 预算熔断线:</span>
          <input
            type="number"
            min={500}
            step={500}
            value={tokenCap}
            onChange={(e) => setTokenCap(Number(e.target.value) || 500)}
            className="w-24 rounded border border-line bg-surface px-2 py-0.5 font-mono text-ink"
          />
        </label>
        <label className="flex cursor-pointer items-center gap-1.5 text-ink">
          <input
            type="checkbox"
            checked={dedupeErrors}
            onChange={(e) => setDedupeErrors(e.target.checked)}
          />
          <span>连续报错去重与降级止损</span>
        </label>
      </div>

      <div
        className={`rounded-lg border p-3 text-xs ${
          runaway
            ? 'border-danger/60 bg-danger-soft text-danger'
            : 'border-success/60 bg-success-soft text-success'
        }`}
      >
        <div className="font-mono font-bold">
          {haltedReason} · 累计步数：{trace.length} · 消耗：{totalTokens.toLocaleString()} Tokens
        </div>
      </div>

      <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-lg border border-line bg-canvas p-3 font-mono text-xs text-ink">
        {trace.map((item) => (
          <div key={item.step} className="rounded bg-surface p-2">
            <div>
              Step #{item.step} (+{item.tokens} tok): {item.action}
            </div>
            <div className="text-muted">Obs: {item.observation}</div>
          </div>
        ))}
      </div>

      {onSnapshotToNote && (
        <button
          type="button"
          onClick={() =>
            onSnapshotToNote(
              [
                '- 模拟器：`agent-trace`',
                `- 上限：maxSteps=${maxSteps}, tokenCap=${tokenCap}, 报错止损=${String(dedupeErrors)}`,
                `- 追踪结果：执行 ${trace.length} 步，耗费 ${totalTokens} tokens — ${haltedReason}`,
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
