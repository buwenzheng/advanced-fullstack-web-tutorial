import { lazy, Suspense, useState } from 'react';
import { buildCourseReport } from '@fullstack-lab/shared/learning';
import { LESSONS, STAGES } from '@/course/catalog';
import { CAPSTONE } from '@/course/catalog-extras';
import { useLearningSnapshot, useNow } from '@/storage/hooks';

const ObsidianExportModal = lazy(() =>
  import('../components/ObsidianExportModal').then((m) => ({ default: m.ObsidianExportModal })),
);

function formatRatio(r: { success: number; total: number }): string {
  if (r.total === 0) return '—';
  return `${Math.round((r.success / r.total) * 100)}% (${r.success}/${r.total})`;
}

export function ReportPage() {
  const { snapshot } = useLearningSnapshot();
  const now = useNow();
  const [modalOpen, setModalOpen] = useState(false);

  const report = buildCourseReport({
    stages: STAGES,
    lessons: LESSONS,
    milestones: CAPSTONE.milestones,
    progress: snapshot.progress,
    skills: snapshot.reviews,
    attempts: snapshot.attempts,
    notes: snapshot.notes,
    adrs: snapshot.adrs,
    now,
  });

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-6">
        <div>
          <h1 className="text-2xl font-bold text-ink">能力证据报告</h1>
          <p className="mt-1 text-sm text-muted">
            追踪首次命中、延迟回忆（20 小时后）、信心校准、AI 方案审校判断力与安全防线表现。
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-canvas hover:bg-accent-hover"
        >
          导出 Obsidian / JSON 备份
        </button>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-line bg-surface p-4">
          <div className="text-xs text-muted">总完成 / 摸底通过</div>
          <div className="mt-1 font-mono text-2xl font-bold text-ink">
            {report.totals.completed + report.totals.placedOut} / {report.totals.totalLessons}
          </div>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <div className="text-xs text-muted">首次尝试准确率</div>
          <div className="mt-1 font-mono text-2xl font-bold text-accent">
            {formatRatio(report.firstTry)}
          </div>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <div className="text-xs text-muted">20 小时后延迟回忆</div>
          <div className="mt-1 font-mono text-2xl font-bold text-success">
            {formatRatio(report.delayedRecall)}
          </div>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <div className="text-xs text-muted">毕业项目 ADR 完成</div>
          <div className="mt-1 font-mono text-2xl font-bold text-warn">
            {report.totals.adrsCompleted} / {report.totals.totalMilestones}
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-line bg-surface p-4">
          <div className="text-xs text-muted">AI 方案审校（Audit）准确率</div>
          <div className="mt-1 font-mono text-xl font-bold text-ink">
            {formatRatio(report.judgment.audit)}
          </div>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <div className="text-xs text-muted">Diff 高危排雷命中率</div>
          <div className="mt-1 font-mono text-xl font-bold text-ink">
            {formatRatio(report.judgment.diff)}
          </div>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <div className="text-xs text-muted">安全攻防题目表现</div>
          <div className="mt-1 font-mono text-xl font-bold text-danger">
            {formatRatio(report.judgment.security)}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-6">
        <h2 className="text-base font-bold text-ink">直觉校准（预测把握度 vs 实际结果）</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3 text-xs">
          <div className="rounded-xl border border-line bg-surface-elevated p-3.5">
            <div className="text-muted">累计预激活预测</div>
            <div className="mt-1 font-mono text-lg font-bold text-ink">
              {report.calibration.predictedTotal} 题
            </div>
          </div>
          <div className="rounded-xl border border-line bg-surface-elevated p-3.5">
            <div className="text-muted">高信心误判（把握 ≥ 4 但答错）</div>
            <div className="mt-1 font-mono text-lg font-bold text-danger">
              {report.calibration.highConfidenceWrong} 次
            </div>
          </div>
          <div className="rounded-xl border border-line bg-surface-elevated p-3.5">
            <div className="text-muted">低信心蒙对（把握 ≤ 2 但答对）</div>
            <div className="mt-1 font-mono text-lg font-bold text-warn">
              {report.calibration.lowConfidenceRight} 次
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-6">
        <h2 className="text-base font-bold text-ink">13 阶段进度分布</h2>
        <div className="mt-4 space-y-3">
          {report.stages.map((s) => {
            const done = s.completed + s.placedOut;
            const pct = s.total > 0 ? Math.round((done / s.total) * 100) : 0;
            return (
              <div key={s.stage.id} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-ink">{s.stage.title}</span>
                  <span className="font-mono text-muted">
                    {done}/{s.total} ({pct}%)
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-surface-elevated">
                  <div className="h-full bg-accent transition-all" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {modalOpen && (
        <Suspense fallback={null}>
          <ObsidianExportModal open={modalOpen} onClose={() => setModalOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}
