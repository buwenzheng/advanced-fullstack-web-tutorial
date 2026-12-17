import { Link } from 'react-router';
import { buildReviewQueue } from '@fullstack-lab/shared/learning';
import { LESSONS, STAGE_MAP } from '@/course/catalog';
import { useLearningSnapshot, useNow } from '@/storage/hooks';

export function ReviewPage() {
  const { snapshot } = useLearningSnapshot();
  const now = useNow();
  const progressMap = new Map(snapshot.progress.map((p) => [p.lessonId, p]));
  const skillMap = new Map(snapshot.reviews.map((s) => [s.skillId, s]));
  const queue = buildReviewQueue(LESSONS, progressMap, skillMap, now, 20);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-line bg-surface p-6">
        <h1 className="text-2xl font-bold text-ink">隔天交错复习队列</h1>
        <p className="mt-2 text-sm text-muted">
          按 10 分钟 / 1 小时（失败重试）与 1 / 3 / 7 / 14 天间隔调度，跨阶段打乱出题，Phase 2
          将接通完整交互作答与 0–4 回忆质量评级。
        </p>
      </section>

      {queue.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface p-6 text-sm text-muted">
          当前没有到期需要复习的概念。先去完成几节实战课，或通过阶段入口的“摸底跳级”将已掌握知识加入队列。
        </div>
      ) : (
        <div className="space-y-3">
          {queue.map((item) => {
            const stage = STAGE_MAP.get(item.lesson.stage);
            return (
              <div
                key={item.skill.skillId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-4"
              >
                <div>
                  <div className="text-xs text-accent">
                    {stage?.short ?? item.lesson.stage} · 连续掌握 {item.skill.streak} 次 · 遗忘{' '}
                    {item.skill.lapses} 次
                  </div>
                  <div className="mt-0.5 text-sm font-bold text-ink">{item.lesson.title}</div>
                </div>
                <Link
                  to={`/learn/${item.lesson.id}`}
                  className="rounded-lg border border-accent px-3 py-1.5 text-xs font-medium text-accent hover:bg-accent-soft"
                >
                  打开复习
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
