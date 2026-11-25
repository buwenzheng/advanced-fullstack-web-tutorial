import { useState } from 'react';

export function UiStateMachineSim({ onExplore }: { onExplore: () => void }) {
  const [guarded, setGuarded] = useState(false);
  const [activeId, setActiveId] = useState(0);
  const [uiText, setUiText] = useState('尚未搜索');
  const [inFlight, setInFlight] = useState<{ id: number; query: string }[]>([]);
  const [log, setLog] = useState(
    '先点“发慢请求 re”，再紧接着点“发快请求 react”，然后依次触发返回。',
  );

  const fire = (query: string) => {
    const nextId = activeId + 1;
    setActiveId(nextId);
    setInFlight((prev) => [...prev, { id: nextId, query }]);
    setUiText(`加载中（req#${nextId}: "${query}"）`);
    setLog(`发出请求 #${nextId}（"${query}"）`);
    onExplore();
  };

  const resolveReq = (req: { id: number; query: string }) => {
    setInFlight((prev) => prev.filter((item) => item.id !== req.id));
    if (guarded && req.id !== activeId) {
      setLog(`拦截并丢弃过期响应 #${req.id}（"${req.query}"），当前最新为 #${activeId}。`);
    } else {
      setUiText(`展示结果：["${req.query}-guide", "${req.query}-api"]（来自 #${req.id}）`);
      setLog(
        req.id !== activeId
          ? `缺陷复现：过期请求 #${req.id}（"${req.query}"）覆盖了更新的搜索状态！`
          : `正常更新界面为 #${req.id}（"${req.query}"）的结果。`,
      );
    }
    onExplore();
  };

  const reset = (nextGuarded: boolean) => {
    setGuarded(nextGuarded);
    setActiveId(0);
    setInFlight([]);
    setUiText('尚未搜索');
    setLog(
      nextGuarded ? '已开启 Abort + reqId 校验。' : '当前为无防护模式：任意请求到达都会覆盖 UI。',
    );
    onExplore();
  };

  return (
    <div className="sim-box">
      <div className="sim-controls">
        <button
          type="button"
          className={`btn btn--sm ${!guarded ? 'btn--primary' : 'btn--ghost'}`}
          onClick={() => reset(false)}
        >
          无防护模式
        </button>
        <button
          type="button"
          className={`btn btn--sm ${guarded ? 'btn--primary' : 'btn--ghost'}`}
          onClick={() => reset(true)}
        >
          开启 reqId + Abort 防护
        </button>
      </div>

      <div className="learn-actions learn-actions--tight">
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => fire('re')}>
          1. 发慢请求 &quot;re&quot;
        </button>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => fire('react')}>
          2. 紧接着发快请求 &quot;react&quot;
        </button>
        {inFlight.map((req) => (
          <button
            key={req.id}
            type="button"
            className="btn btn--primary btn--sm"
            onClick={() => resolveReq(req)}
          >
            让 #{req.id} ({req.query}) 返回
          </button>
        ))}
      </div>

      <div className="sim-console">
        <div>
          <strong>当前 UI 视图：</strong>
          {uiText}
        </div>
        <div>
          <strong>事件记录：</strong>
          {log}
        </div>
      </div>
    </div>
  );
}
