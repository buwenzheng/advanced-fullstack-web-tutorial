import type { TraceActivity } from '../../../course/schema';
import { revealedTraceSteps, TRACE_DONE, traceStepResponse } from '../../../learning/lesson-progress';
import { CodeView } from '../CodeView';
import { InlineText } from '../InlineText';
import type { ActivityProps } from './types';

export function Trace({ activity, status, record }: ActivityProps<TraceActivity>) {
  const revealed = revealedTraceSteps(status.attempts);
  const current = revealed > 0 ? activity.steps[revealed - 1] : undefined;
  const [start, end] = current?.highlight ?? [-1, -1];

  return (
    <>
      <p className="learn-prompt">
        <InlineText text={activity.prompt} />
      </p>
      <div className="learn-trace" aria-live="polite">
        {activity.frame ? (
          <div className="learn-trace__frame" role="group" aria-label="当前状态">
            {activity.frame.map((value, index) => (
              <span className={index >= start && index <= end ? 'is-active' : ''} key={index}>
                {value}
              </span>
            ))}
          </div>
        ) : null}
        {current ? (
          <>
            <strong>{current.title}</strong>
            <p>
              <InlineText text={current.body} />
            </p>
            {current.code ? <CodeView code={current.code} /> : null}
          </>
        ) : (
          <p>先想一想第一步会发生什么，再点击显示。</p>
        )}
        <div className="learn-trace__meta">
          已显示 {revealed}/{activity.steps.length} 步
        </div>
      </div>
      <div className="learn-actions">
        {revealed < activity.steps.length ? (
          <button
            className="btn btn--primary"
            type="button"
            onClick={() => record({ outcome: 'correct', response: traceStepResponse(revealed) })}
          >
            显示下一步
          </button>
        ) : (
          <button
            className="btn btn--primary"
            type="button"
            onClick={() => record({ outcome: 'correct', response: TRACE_DONE })}
          >
            看完了，继续
          </button>
        )}
      </div>
    </>
  );
}
