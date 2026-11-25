import { useState } from 'react';

type Mode = 'naive' | 'atomic' | 'idempotent';

const TIMELINES: Record<
  Mode,
  {
    label: string;
    steps: { title: string; balance: number; ledger: number; note: string; broken?: boolean }[];
  }
> = {
  naive: {
    label: '无保护 Read-Modify-Write',
    steps: [
      {
        title: '初始状态',
        balance: 100,
        ledger: 0,
        note: '账户初始 100 元，准备并发扣除两笔 30 元',
      },
      {
        title: 'T1: 事务 A 与 B 同时 SELECT',
        balance: 100,
        ledger: 0,
        note: 'Read Committed 下，A 和 B 都读到 balance = 100',
      },
      {
        title: 'T2: A 执行 UPDATE balance = 70',
        balance: 70,
        ledger: 1,
        note: 'A 写入 70 并提交，释放行锁',
      },
      {
        title: 'T3: B 执行 UPDATE balance = 70',
        balance: 70,
        ledger: 2,
        note: '灾难：B 用旧值算出 70 覆盖写入，扣了 2 笔钱只减了 30 元（丢失更新）！',
        broken: true,
      },
    ],
  },
  atomic: {
    label: '原子条件 UPDATE',
    steps: [
      {
        title: '初始状态',
        balance: 100,
        ledger: 0,
        note: '两条并发请求执行 UPDATE ... SET balance = balance - 30 WHERE balance >= 30',
      },
      { title: 'T1: A 拿到行锁并原子扣款', balance: 70, ledger: 1, note: 'B 等待同一行的排他行锁' },
      {
        title: 'T2: B 获得最新提交行后再扣 30',
        balance: 40,
        ledger: 2,
        note: '基于提交后的 70 减去 30，最终余额 40 元，账实相符！',
      },
    ],
  },
  idempotent: {
    label: 'Idempotency-Key 超时重试',
    steps: [
      {
        title: '初始状态',
        balance: 100,
        ledger: 0,
        note: '客户端带 Idempotency-Key: pay-881 发起 30 元扣款',
      },
      {
        title: 'T1: 首次执行成功但回包超时',
        balance: 70,
        ledger: 1,
        note: '事务已提交且同一事务写下幂等记录 pay-881 -> { balance: 70 }',
      },
      {
        title: 'T2: 客户端带相同 Key 重试',
        balance: 70,
        ledger: 1,
        note: '命中幂等表，直接返回缓存响应 { balance: 70 }，绝不再次扣款！',
      },
    ],
  },
};

export function TxConcurrencySim({ onExplore }: { onExplore: () => void }) {
  const [mode, setMode] = useState<Mode>('naive');
  const [step, setStep] = useState(0);
  const steps = TIMELINES[mode].steps;
  const current = steps[step] ?? steps[0]!;

  const go = (next: number) => {
    setStep(next);
    onExplore();
  };

  return (
    <div className="sim-box">
      <div className="sim-controls">
        {(Object.keys(TIMELINES) as Mode[]).map((key) => (
          <button
            key={key}
            type="button"
            className={`btn btn--sm ${mode === key ? 'btn--primary' : 'btn--ghost'}`}
            onClick={() => {
              setMode(key);
              setStep(0);
              onExplore();
            }}
          >
            {TIMELINES[key].label}
          </button>
        ))}
      </div>

      <div className="incident-metrics">
        <div className={`incident-metric ${current.broken ? 'is-error' : 'is-ok'}`}>
          <span>账户余额</span>
          <strong>{current.balance} 元</strong>
        </div>
        <div className="incident-metric is-ok">
          <span>账本扣款流水</span>
          <strong>{current.ledger} 笔</strong>
        </div>
      </div>

      <p className={`sim-note ${current.broken ? 'is-err' : ''}`} role="status">
        {current.title}：{current.note}
      </p>

      <div className="learn-actions learn-actions--tight">
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          disabled={step === 0}
          onClick={() => go(step - 1)}
        >
          上一步
        </button>
        <button
          type="button"
          className="btn btn--primary btn--sm"
          disabled={step >= steps.length - 1}
          onClick={() => go(step + 1)}
        >
          推进并发时间线
        </button>
      </div>
    </div>
  );
}
