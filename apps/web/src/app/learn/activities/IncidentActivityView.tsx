import type { IncidentActivity } from '@fullstack-lab/shared';
import { OptionQuestion } from './OptionQuestion';

export function IncidentActivityView({
  activity,
  onAttempt,
}: {
  activity: IncidentActivity;
  onAttempt: (outcome: 'correct' | 'wrong') => void;
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-line bg-surface-elevated p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs font-bold text-danger">
            INCIDENT · 服务 {activity.service}
          </span>
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {activity.metrics.map((m) => {
            const cls =
              m.tone === 'error'
                ? 'border-danger/60 bg-danger-soft text-danger'
                : m.tone === 'warn'
                  ? 'border-warn/60 bg-warn-soft text-warn'
                  : 'border-line bg-surface text-ink';
            return (
              <div key={m.label} className={`rounded-lg border px-3 py-2 text-xs ${cls}`}>
                <div className="text-muted">{m.label}</div>
                <div className="mt-0.5 font-mono text-sm font-bold">{m.value}</div>
              </div>
            );
          })}
        </div>

        <div className="mt-3 rounded-lg border border-line bg-canvas p-3 font-mono text-xs">
          {activity.logs.map((log, i) => {
            const levelCls =
              log.level === 'ERROR'
                ? 'text-danger'
                : log.level === 'WARN'
                  ? 'text-warn'
                  : 'text-success';
            return (
              <div key={i} className="py-0.5 leading-relaxed">
                <span className="text-muted">{log.time}</span>{' '}
                <span className={`font-bold ${levelCls}`}>[{log.level}]</span>{' '}
                <span className="text-ink">{log.message}</span>
              </div>
            );
          })}
        </div>
      </div>

      <OptionQuestion
        prompt={activity.prompt}
        options={activity.options}
        answer={activity.answer}
        onAttempt={(outcome) => onAttempt(outcome)}
      />
    </div>
  );
}
