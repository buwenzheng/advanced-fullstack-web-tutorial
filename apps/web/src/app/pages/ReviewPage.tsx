import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { applyReview, buildReviewQueue } from '@fullstack-lab/shared/learning';
import type { LessonBody, RecallQuality } from '@fullstack-lab/shared';
import { LESSONS, loadLessonBody, STAGE_MAP } from '@/course/catalog';
import { recordReviewDecision } from '@/storage/db';
import { useLearningSnapshot, useNow } from '@/storage/hooks';
import { useToast } from '../components/toast-context';
import { AuditActivityView } from '../learn/activities/AuditActivityView';
import { DiffActivityView } from '../learn/activities/DiffActivityView';
import { OptionQuestion } from '../learn/activities/OptionQuestion';

const QUALITY_OPTIONS: { quality: RecallQuality; label: string; hint: string }[] = [
  { quality: 0, label: '0 · 完全忘了', hint: '10 分钟后重试' },
  { quality: 1, label: '1 · 模糊想起', hint: '1 小时后重试' },
  { quality: 2, label: '2 · 费力想起', hint: '维持当前间隔' },
  { quality: 3, label: '3 · 清晰想起', hint: '拉长间隔' },
  { quality: 4, label: '4 · 秒答迁移', hint: '大幅拉长间隔' },
];

async function persistReviewDecision(input: {
  skill: Parameters<typeof applyReview>[0];
  quality: RecallQuality;
  lessonId: string;
  stage: (typeof LESSONS)[number]['stage'];
  activityId: string;
  isSecurityFocus?: boolean;
}) {
  const scoreAt = Date.now();
  const nextSkill = applyReview(input.skill, input.quality, scoreAt);
  await recordReviewDecision({
    nextSkill,
    lessonId: input.lessonId,
    stage: input.stage,
    activityId: input.activityId,
    outcome: input.quality >= 2 ? 'correct' : 'wrong',
    ...(input.isSecurityFocus ? { isSecurityRelated: true } : {}),
    createdAt: scoreAt,
  });
}

export function ReviewPage() {
  const { snapshot } = useLearningSnapshot();
  const now = useNow();
  const { pushToast } = useToast();

  const progressMap = new Map(snapshot.progress.map((p) => [p.lessonId, p]));
  const skillMap = new Map(snapshot.reviews.map((s) => [s.skillId, s]));
  const queue = buildReviewQueue(LESSONS, progressMap, skillMap, now, 20);
  const current = queue[0];
  const currentLessonId = current?.lesson.id ?? null;

  const [loaded, setLoaded] = useState<{
    id: string;
    body: LessonBody | null;
    error: string | null;
  } | null>(null);
  const [revealedTitle, setRevealedTitle] = useState(false);

  useEffect(() => {
    let active = true;
    if (!currentLessonId) return;
    void loadLessonBody(currentLessonId)
      .then((body) => {
        if (active) setLoaded({ id: currentLessonId, body, error: null });
      })
      .catch((err: unknown) => {
        if (!active) return;
        setLoaded({
          id: currentLessonId,
          body: null,
          error: err instanceof Error ? err.message : String(err),
        });
      });
    return () => {
      active = false;
    };
  }, [currentLessonId]);

  if (!current) {
    return (
      <div className="space-y-4">
        <section className="rounded-2xl border border-line bg-surface p-6">
          <h1 className="text-2xl font-bold text-ink">隔天交错复习队列</h1>
          <p className="mt-2 text-sm text-muted">
            当前没有到期需要复习的概念！去完成新课或从阶段目录做摸底跳级后，这里会跨阶段打乱排课。
          </p>
        </section>
      </div>
    );
  }

  const stage = STAGE_MAP.get(current.lesson.stage);
  const currentLoad = loaded?.id === current.lesson.id ? loaded : null;
  const loadError = currentLoad?.error ?? null;
  const loadingBody = currentLoad === null;
  const body = currentLoad?.body ?? null;
  const reviewQ = body?.review.questions[0];
  const diffAct = body?.activities.find((a) => a.kind === 'diff');
  const auditAct = body?.activities.find((a) => a.kind === 'audit');

  const handleScore = async (quality: RecallQuality) => {
    await persistReviewDecision({
      skill: current.skill,
      quality,
      lessonId: current.lesson.id,
      stage: current.lesson.stage,
      activityId: reviewQ?.id ?? 'recall-self',
      ...(current.lesson.isSecurityFocus ? { isSecurityFocus: true } : {}),
    });
    setRevealedTitle(false);
    pushToast(`已记录复习质量 ${quality} 分，切换下一题`, 'success');
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-line bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold text-ink">交错辨别复习（剩余 {queue.length} 题）</h1>
            <p className="mt-1 text-xs text-muted">
              为防止靠课名作弊猜答案，来源课题默认隐藏；先独立判断场景，再核对课名与评分。
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRevealedTitle((v) => !v)}
            className="rounded-lg border border-line px-3 py-1 text-xs text-muted hover:text-ink"
          >
            {revealedTitle ? '隐藏来源课题' : '查看来源课题'}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded bg-accent-soft px-2 py-0.5 text-accent">
            领域线索：{stage?.short ?? current.lesson.stage}
          </span>
          <span className="rounded bg-surface-elevated px-2 py-0.5 text-muted">
            连续掌握 {current.skill.streak} 次 · 遗忘 {current.skill.lapses} 次
          </span>
          {revealedTitle && (
            <Link
              to={`/learn/${current.lesson.id}`}
              className="font-semibold text-accent underline"
            >
              来源：{current.lesson.title} →
            </Link>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-6 space-y-5">
        {loadingBody ? (
          <p className="text-sm text-muted">正在加载复习题目...</p>
        ) : loadError ? (
          <p className="text-sm text-danger">复习题目加载失败：{loadError}</p>
        ) : reviewQ ? (
          <OptionQuestion
            key={`${current.lesson.id}:${reviewQ.id}`}
            prompt={reviewQ.prompt}
            {...(reviewQ.code ? { code: reviewQ.code } : {})}
            options={reviewQ.options}
            answer={reviewQ.answer}
          />
        ) : auditAct && auditAct.kind === 'audit' ? (
          <AuditActivityView
            key={`${current.lesson.id}:${auditAct.id}`}
            activity={auditAct}
            onAttempt={() => {}}
          />
        ) : diffAct && diffAct.kind === 'diff' ? (
          <DiffActivityView
            key={`${current.lesson.id}:${diffAct.id}`}
            activity={diffAct}
            onAttempt={() => {}}
          />
        ) : (
          <div className="space-y-2 text-sm text-ink">
            <div className="font-semibold">口述/心智回忆检查：</div>
            <p className="text-muted">
              {revealedTitle
                ? `回想「${current.lesson.title}」的核心机制与反模式边界：`
                : '回想本课的核心机制与反模式边界（先自行复述，需要线索可点右上角查看来源）：'}
              {current.lesson.lede}
            </p>
          </div>
        )}

        {body && (
          <div className="rounded-xl border border-line bg-surface-elevated p-4 text-xs">
            <div className="font-semibold text-ink">核对核心要点：</div>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-muted">
              {body.review.checklist.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="border-t border-line pt-4">
          <div className="text-xs font-semibold text-ink">
            给自己本次提取打分（决定下次间隔复习时间）：
          </div>
          <div className="mt-2.5 grid gap-2 sm:grid-cols-5">
            {QUALITY_OPTIONS.map((opt) => (
              <button
                key={opt.quality}
                type="button"
                onClick={() => void handleScore(opt.quality)}
                className="rounded-xl border border-line bg-surface-elevated p-2.5 text-left transition-colors hover:border-accent"
              >
                <div className="text-xs font-bold text-ink">{opt.label}</div>
                <div className="mt-0.5 text-xs text-muted">{opt.hint}</div>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
