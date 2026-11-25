import { useState } from 'react';
import type { SimulatorActivity } from '../../../course/schema';
import { InlineText } from '../InlineText';
import type { ActivityProps } from '../activities/types';
import { ArchScaleSim } from './ArchScaleSim';
import { DsaVisualizerSim } from './DsaVisualizerSim';
import { EventLoopSim } from './EventLoopSim';
import { HttpAnatomySim } from './HttpAnatomySim';
import { HttpCorsSim } from './HttpCorsSim';
import { QueryPlanSim } from './QueryPlanSim';
import { RagPipelineSim } from './RagPipelineSim';
import { RedisCacheSim } from './RedisCacheSim';
import { TxConcurrencySim } from './TxConcurrencySim';
import { UiStateMachineSim } from './UiStateMachineSim';

function SimulatorBody({
  kind,
  onExplore,
}: {
  kind: SimulatorActivity['simulator'];
  onExplore: () => void;
}) {
  switch (kind) {
    case 'http-anatomy':
      return <HttpAnatomySim onExplore={onExplore} />;
    case 'http-cors':
      return <HttpCorsSim onExplore={onExplore} />;
    case 'dsa-visualizer':
      return <DsaVisualizerSim onExplore={onExplore} />;
    case 'query-plan':
      return <QueryPlanSim onExplore={onExplore} />;
    case 'redis-cache':
      return <RedisCacheSim onExplore={onExplore} />;
    case 'tx-concurrency':
      return <TxConcurrencySim onExplore={onExplore} />;
    case 'event-loop':
      return <EventLoopSim onExplore={onExplore} />;
    case 'ui-state-machine':
      return <UiStateMachineSim onExplore={onExplore} />;
    case 'arch-scale':
      return <ArchScaleSim onExplore={onExplore} />;
    case 'rag-pipeline':
      return <RagPipelineSim onExplore={onExplore} />;
  }
}

export function SimulatorLab({
  activity,
  status,
  record,
  announce,
}: ActivityProps<SimulatorActivity>) {
  const [explored, setExplored] = useState(status.done);

  return (
    <>
      <p className="learn-prompt">
        <InlineText text={activity.prompt} />
      </p>
      <p className="tiny muted">探索目标：{activity.explorationGoal}</p>
      <SimulatorBody kind={activity.simulator} onExplore={() => setExplored(true)} />
      <div className="learn-actions">
        <button
          className="btn btn--primary"
          type="button"
          disabled={!explored}
          onClick={() => {
            announce('太棒了！亲眼见过过程之后，再用小练习确认自己真懂了。', 'success');
            record({ outcome: 'correct', response: 'explored' });
          }}
        >
          {explored ? '我看懂过程了，继续下一步' : '请先点一点上方模拟器体验一下'}
        </button>
      </div>
    </>
  );
}
