import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { isLessonDone, missingPrerequisites } from '@fullstack-lab/shared/learning';
import { AUTHORED_LESSON_IDS, CONCEPTS, LESSONS, STAGE_MAP } from '@/course/catalog';
import { markLessonsPlacedOut } from '@/storage/db';
import { useLearningSnapshot } from '@/storage/hooks';
import { useToast } from '../components/toast-context';

export function DomainPage() {
  const { domainId } = useParams();
  const stage = domainId ? STAGE_MAP.get(domainId as never) : undefined;
  const { snapshot } = useLearningSnapshot();
  const { pushToast } = useToast();
  const [placementOpen, setPlacementOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  if (!stage) {
    return (
      <div className="rounded-xl border border-danger bg-danger-soft p-6 text-sm text-danger">
        未找到阶段「{domainId}」，
        <Link to="/" className="underline">
          返回首页
        </Link>
        。
      </div>
    );
  }

  const stageLessons = LESSONS.filter((l) => l.stage === stage.id);
  const progressMap = new Map(snapshot.progress.map((p) => [p.lessonId, p]));

  const toggleLesson = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleConfirmPlacement = async () => {
    if (selectedIds.size === 0) {
      pushToast('请先勾选你已扎实掌握的课时', 'info');
      return;
    }
    const items = stageLessons
      .filter((l) => selectedIds.has(l.id))
      .map((l) => ({ lessonId: l.id, conceptId: l.concept }));
    await markLessonsPlacedOut(items);
    setPlacementOpen(false);
    setSelectedIds(new Set());
    pushToast(`已将 ${items.length} 节已掌握课程标记为摸底通过并加入复习队列`, 'success');
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-line bg-surface p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="font-mono text-xs font-semibold text-accent">
              STAGE {String(stage.order).padStart(2, '0')} · {stageLessons.length} 节实战微课
            </div>
            <h1 className="mt-1 text-2xl font-bold text-ink">{stage.title}</h1>
            <p className="mt-2 max-w-3xl text-sm text-muted">{stage.summary}</p>
          </div>
          <button
            type="button"
            onClick={() => setPlacementOpen((v) => !v)}
            className="rounded-xl border border-accent bg-accent-soft px-3.5 py-2 text-xs font-semibold text-accent hover:bg-accent hover:text-canvas"
          >
            {placementOpen ? '收起摸底跳级卡' : '阶段摸底跳级（已有基础可跳过）'}
          </button>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-line bg-surface-elevated p-3.5">
            <div className="text-xs font-semibold text-accent">学完你能做到</div>
            <div className="mt-1 text-xs leading-relaxed text-ink">{stage.outcome}</div>
          </div>
          <div className="rounded-xl border border-line bg-surface-elevated p-3.5">
            <div className="text-xs font-semibold text-success">主要实操载体</div>
            <div className="mt-1 text-xs leading-relaxed text-ink">{stage.primaryPractice}</div>
          </div>
          <div className="rounded-xl border border-line bg-surface-elevated p-3.5">
            <div className="text-xs font-semibold text-warn">能力边界（不教什么）</div>
            <div className="mt-1 text-xs leading-relaxed text-ink">{stage.boundary}</div>
          </div>
        </div>

        {placementOpen && (
          <div className="mt-5 rounded-xl border border-accent/50 bg-surface-elevated p-4">
            <h2 className="text-sm font-bold text-ink">阶段入门摸底核对（Placement Check）</h2>
            <p className="mt-1 text-xs text-muted">
              如果你在工作中已熟练掌握本阶段某些机制，勾选对应课时可直接标记“摸底通过”并纳入隔天交错复习队列（防止遗忘），无需重复刷基础题。
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {stageLessons.map((lesson) => {
                const alreadyDone = isLessonDone(progressMap.get(lesson.id));
                const checked = selectedIds.has(lesson.id);
                const inputId = `placement-${lesson.id}`;
                return (
                  <div
                    key={lesson.id}
                    className={`flex items-start gap-2 rounded-lg border p-2.5 text-xs ${
                      alreadyDone
                        ? 'border-line bg-surface opacity-60'
                        : checked
                          ? 'border-accent bg-accent-soft'
                          : 'border-line bg-surface'
                    }`}
                  >
                    <input
                      id={inputId}
                      type="checkbox"
                      disabled={alreadyDone}
                      checked={alreadyDone || checked}
                      onChange={() => toggleLesson(lesson.id)}
                      className="mt-0.5"
                    />
                    <label htmlFor={inputId} className="cursor-pointer">
                      <strong className="text-ink">
                        {String(lesson.order).padStart(3, '0')} · {lesson.title}
                      </strong>
                      <span className="block text-muted">{lesson.lede}</span>
                    </label>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPlacementOpen(false)}
                className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:text-ink"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmPlacement()}
                className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-semibold text-canvas hover:bg-accent-hover"
              >
                确认跳过并加入复习队列
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="space-y-3" aria-label="阶段课时列表">
        {stageLessons.map((lesson) => {
          const prog = progressMap.get(lesson.id);
          const missing = missingPrerequisites(lesson, CONCEPTS, LESSONS, progressMap);
          const authored = AUTHORED_LESSON_IDS.has(lesson.id);

          const statusLabel = prog?.completedAt
            ? '已完成'
            : prog?.placedOutAt
              ? '摸底通过'
              : prog
                ? '进行中'
                : '未开始';

          return (
            <div
              key={lesson.id}
              className="rounded-xl border border-line bg-surface p-4 transition-colors hover:border-accent"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-muted">
                      #{String(lesson.order).padStart(3, '0')}
                    </span>
                    <Link
                      to={`/learn/${lesson.id}`}
                      className="text-base font-bold text-ink hover:text-accent"
                    >
                      {lesson.title}
                    </Link>
                    {lesson.isSecurityFocus && (
                      <span className="rounded bg-danger-soft px-1.5 py-0.5 text-xs font-medium text-danger">
                        安全防线
                      </span>
                    )}
                    {lesson.isJudgmentFocus && (
                      <span className="rounded bg-warn-soft px-1.5 py-0.5 text-xs font-medium text-warn">
                        判断力/审校
                      </span>
                    )}
                    <span className="rounded bg-surface-elevated px-1.5 py-0.5 text-xs text-muted">
                      {authored ? '已实装' : '蓝图规划'}
                    </span>
                  </div>
                  <p className="text-sm text-muted">{lesson.lede}</p>
                  {missing.length > 0 && (
                    <div className="pt-1 text-xs text-warn">
                      软前置建议先看：
                      {missing.map((m, idx) => (
                        <span key={m.id}>
                          {idx > 0 && ' · '}
                          <Link to={`/learn/${m.id}`} className="underline hover:text-ink">
                            {m.title}
                          </Link>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span className="rounded-lg border border-line px-2 py-1 text-xs text-muted">
                    {statusLabel} · ~{lesson.minutes}m
                  </span>
                  <Link
                    to={`/learn/${lesson.id}`}
                    className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-canvas hover:bg-accent-hover"
                  >
                    进入课室
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
