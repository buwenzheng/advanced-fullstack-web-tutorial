import { useState } from 'react';

type Action = 'read-cold' | 'read-hot' | 'write-bad' | 'write-good';

const STATES: Record<
  Action,
  {
    label: string;
    cacheValue: string;
    dbValue: string;
    clientGets: string;
    note: string;
    ok: boolean;
  }
> = {
  'read-cold': {
    label: '1. 第一次读取（缓存未命中）',
    cacheValue: '（空）',
    dbValue: '库存 = 50',
    clientGets: '50（顺便把 50 写入缓存，设 TTL=60s）',
    note: '桌面便利贴上没有，只能去档案室（数据库）查一次，查完顺手抄到便利贴上。',
    ok: true,
  },
  'read-hot': {
    label: '2. 紧接着 1 万次读取（命中缓存）',
    cacheValue: '库存 = 50（剩余 52s）',
    dbValue: '库存 = 50（没被惊动）',
    clientGets: '50（0.5ms 内存直出）',
    note: '1 万个请求全从内存便利贴拿走，数据库 CPU 纹丝不动！',
    ok: true,
  },
  'write-bad': {
    label: '3. 运营改库存为 30，却忘了删缓存',
    cacheValue: '库存 = 50（陈旧脏数据！）',
    dbValue: '库存 = 30（新值）',
    clientGets: '50（用户看到假库存，下单才发现没货）',
    note: '灾难：数据库已经改成 30 了，但缓存便利贴没撕掉，在 TTL 过期前所有人都在看假数据。',
    ok: false,
  },
  'write-good': {
    label: '4. 正确姿势：先改库，再删缓存（Cache-Aside）',
    cacheValue: '（已删除，下次读会自动回填 30）',
    dbValue: '库存 = 30（新值）',
    clientGets: '30（下次请求穿透回库拿到新值）',
    note: '别尝试同时“改库+改缓存”（并发下容易写乱顺序），最稳的策略是：更新数据库后直接把缓存删掉！',
    ok: true,
  },
};

export function RedisCacheSim({ onExplore }: { onExplore: () => void }) {
  const [action, setAction] = useState<Action>('read-cold');
  const current = STATES[action];

  return (
    <div className="sim-box">
      <div className="sim-controls">
        {(Object.keys(STATES) as Action[]).map((key) => (
          <button
            key={key}
            type="button"
            className={`btn btn--sm ${action === key ? 'btn--primary' : 'btn--ghost'}`}
            onClick={() => {
              setAction(key);
              onExplore();
            }}
          >
            {STATES[key].label}
          </button>
        ))}
      </div>

      <div className="incident-metrics">
        <div className={`incident-metric ${current.ok ? 'is-ok' : 'is-error'}`}>
          <span>Redis 内存便利贴</span>
          <strong>{current.cacheValue}</strong>
        </div>
        <div className="incident-metric is-ok">
          <span>数据库档案室（真相）</span>
          <strong>{current.dbValue}</strong>
        </div>
      </div>

      <div className="sim-console">
        <div className={current.ok ? 'is-ok' : 'is-err'}>
          <strong>用户拿到：</strong>
          {current.clientGets}
        </div>
        <div>
          <strong>原理解释：</strong>
          {current.note}
        </div>
      </div>
    </div>
  );
}
