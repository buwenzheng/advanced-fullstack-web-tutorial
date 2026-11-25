import type { ExplainActivity } from '../../../course/schema';
import { Blocks } from '../Blocks';
import type { ActivityProps } from './types';

export function Explain({ activity, record }: ActivityProps<ExplainActivity>) {
  return (
    <>
      <Blocks blocks={activity.blocks} />
      <div className="learn-actions">
        <button
          className="btn btn--primary"
          type="button"
          onClick={() => record({ outcome: 'correct' })}
        >
          读完了，开始练习
        </button>
      </div>
    </>
  );
}
