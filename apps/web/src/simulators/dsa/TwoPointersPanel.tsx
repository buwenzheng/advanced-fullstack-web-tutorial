import { useState } from 'react';
import type { DsaPanelProps } from './helpers';
import { DsaModeHeader, DsaSnapshotButton } from './shared';

export function TwoPointersPanel({ startFailure, onSnapshotToNote }: DsaPanelProps) {
  const nums = [1, 2, 4, 7, 11, 15];
  const target = 15;
  const [mode, setMode] = useState<'normal' | 'failure'>(startFailure ? 'failure' : 'normal');
  const [left, setLeft] = useState(0);
  const [right, setRight] = useState(nums.length - 1);
  const [comps, setComps] = useState(0);
  const [found, setFound] = useState<string | null>(null);
  const [scanI, setScanI] = useState(0);
  const [scanJ, setScanJ] = useState(1);

  const reset = (next: 'normal' | 'failure') => {
    setMode(next);
    setLeft(0);
    setRight(nums.length - 1);
    setComps(0);
    setFound(null);
    setScanI(0);
    setScanJ(1);
  };

  const step = () => {
    if (found) return;
    if (mode === 'normal') {
      const sum = (nums[left] ?? 0) + (nums[right] ?? 0);
      setComps((c) => c + 1);
      if (sum === target) {
        setFound(`对撞命中：nums[${left}]+nums[${right}]=${target}，比较 ${comps + 1} 次`);
        return;
      }
      if (sum < target) setLeft((v) => v + 1);
      else setRight((v) => v - 1);
      return;
    }
    const sum = (nums[scanI] ?? 0) + (nums[scanJ] ?? 0);
    setComps((c) => c + 1);
    if (sum === target) {
      setFound(`双重循环命中：比较了 ${comps + 1} 次（O(n²)）`);
      return;
    }
    if (scanJ + 1 < nums.length) setScanJ((j) => j + 1);
    else {
      setScanI((i) => i + 1);
      setScanJ(scanI + 2);
    }
  };

  return (
    <div className="space-y-3">
      <DsaModeHeader
        title="有序数组两数之和：对撞双指针 vs 双重循环"
        mode={mode}
        normalLabel="常态：对撞双指针 O(n)"
        failureLabel="故障注入：双重循环 O(n²)"
        onSelectMode={reset}
      />
      <div className="flex flex-wrap gap-1.5">
        {nums.map((n, idx) => {
          const active =
            mode === 'normal' ? idx === left || idx === right : idx === scanI || idx === scanJ;
          return (
            <div
              key={`${n}-${idx}`}
              className={`rounded-lg border px-2.5 py-1 font-mono text-xs ${
                active
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-line bg-canvas text-ink'
              }`}
            >
              [{idx}]={n}
            </div>
          );
        })}
      </div>
      <p className="text-xs text-muted">
        目标 target={target} · 已比较 {comps} 次
        {mode === 'normal' ? ` · L=${left} R=${right}` : ` · i=${scanI} j=${scanJ}`}
      </p>
      {found && <p className="text-xs font-semibold text-success">{found}</p>}
      <button
        type="button"
        onClick={step}
        className="rounded bg-accent px-2.5 py-1 text-xs font-medium text-canvas hover:bg-accent-hover"
      >
        单步推进
      </button>
      <DsaSnapshotButton
        onSnapshotToNote={onSnapshotToNote}
        buildMarkdown={() =>
          `- 模拟器：\`dsa-visualizer\`\n- 结构：two-pointers\n- 模式：${mode}\n- 比较次数：${comps}\n- 结果：${found ?? '进行中'}`
        }
      />
    </div>
  );
}
