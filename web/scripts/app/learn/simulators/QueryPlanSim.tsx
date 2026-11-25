import { useState } from 'react';

type Scenario = 'prefix-hit' | 'prefix-skip' | 'high-ratio';

const PLANS: Record<
  Scenario,
  Record<
    'none' | 'composite',
    { node: string; rowsScanned: string; lookups: string; reason: string; fast: boolean }
  >
> = {
  'prefix-hit': {
    none: {
      node: 'Seq Scan on orders',
      rowsScanned: '2,000,000 行（100%）',
      lookups: '0 次回表（全表顺序扫）',
      reason: '没有任何可用索引，被迫扫描整张 200 万行大表。',
      fast: false,
    },
    composite: {
      node: 'Index Scan using idx_tenant_created',
      rowsScanned: '180 行（0.009%）',
      lookups: '180 次回表',
      reason: '等值条件 tenant_id=7 定位到连续区间，再按有序 created_at 倒序取前 200 条。',
      fast: true,
    },
  },
  'prefix-skip': {
    none: {
      node: 'Seq Scan on orders',
      rowsScanned: '2,000,000 行',
      lookups: '0',
      reason: '无索引，直接全表扫描。',
      fast: false,
    },
    composite: {
      node: 'Seq Scan on orders（索引未命中前缀）',
      rowsScanned: '2,000,000 行（100%）',
      lookups: '—',
      reason:
        '查询跳过了最左列 tenant_id 只查 created_at，B-Tree 中 created_at 仅在各租户内部有序，全局无序。',
      fast: false,
    },
  },
  'high-ratio': {
    none: {
      node: 'Seq Scan on orders',
      rowsScanned: '2,000,000 行',
      lookups: '0',
      reason: '高比例扫描直接顺序读磁盘块反而最省 I/O。',
      fast: true,
    },
    composite: {
      node: 'Seq Scan on orders（优化器放弃索引）',
      rowsScanned: '2,000,000 行（命中约 45% 行）',
      lookups: '避免约 900,000 次随机回表',
      reason: '命中行数占比过高时，大量随机回表的 I/O 成本远高于顺序全表扫描，优化器主动弃用索引。',
      fast: true,
    },
  },
};

export function QueryPlanSim({ onExplore }: { onExplore: () => void }) {
  const [scenario, setScenario] = useState<Scenario>('prefix-hit');
  const [indexMode, setIndexMode] = useState<'none' | 'composite'>('composite');
  const plan = PLANS[scenario][indexMode];

  return (
    <div className="sim-box">
      <div className="sim-grid">
        <label className="sim-field">
          <span>查询条件（表共 2,000,000 行）</span>
          <select
            value={scenario}
            onChange={(e) => {
              setScenario(e.target.value as Scenario);
              onExplore();
            }}
          >
            <option value="prefix-hit">
              WHERE tenant_id = 7 AND created_at &gt;= &apos;2026-11-01&apos;
            </option>
            <option value="prefix-skip">
              WHERE created_at &gt;= &apos;2026-11-01&apos;（跳过 tenant_id）
            </option>
            <option value="high-ratio">WHERE tenant_id = 1（大租户占全表 45% 行）</option>
          </select>
        </label>
        <label className="sim-field">
          <span>索引配置</span>
          <select
            value={indexMode}
            onChange={(e) => {
              setIndexMode(e.target.value as 'none' | 'composite');
              onExplore();
            }}
          >
            <option value="composite">复合索引 (tenant_id, created_at)</option>
            <option value="none">无索引</option>
          </select>
        </label>
      </div>

      <div className="sim-console">
        <div className={plan.fast ? 'is-ok' : 'is-err'}>
          <strong>执行节点：</strong>
          <code>{plan.node}</code>
        </div>
        <div>
          <strong>预计扫描行数：</strong>
          {plan.rowsScanned} · <strong>回表：</strong>
          {plan.lookups}
        </div>
        <div>
          <strong>优化器判断：</strong>
          {plan.reason}
        </div>
      </div>
    </div>
  );
}
