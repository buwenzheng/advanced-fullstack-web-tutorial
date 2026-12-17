import { Link } from 'react-router';
import {
  buildReviewQueue,
  filterLessonsByTrack,
  isLessonDone,
  lastActiveLesson,
  nextDueTimestamp,
  recommendNextLesson,
} from '@fullstack-lab/shared/learning';
import type { TrackId } from '@fullstack-lab/shared';
import { AUTHORED_LESSON_IDS, CONCEPTS, LESSONS, STAGES } from '@/course/catalog';
import { useLearningSnapshot, useNow } from '@/storage/hooks';
import { updatePrefs, usePrefs } from '@/storage/prefs';

const TRACK_LABELS: { id: TrackId; label: string; desc: string }[] = [
  {
    id: 'fullstack-core',
    label: '完整全栈 AI 主线（108 课）',
    desc: '从工程基石一路打通到 Agents 与 Evals',
  },
  { id: 'security', label: '安全攻防专题', desc: 'OWASP Top 10 / API 安全 / LLM 红队全链路' },
  { id: 'architecture', label: '系统架构专题', desc: '存储内核 / 并发锁 / 分布式高可用演进' },
  { id: 'ai-engineering', label: 'AI 工程专题', desc: 'AI 协作护栏 / 高级 RAG / MCP 与评估门禁' },
];

function formatFutureTime(targetMs: number, now: number): string {
  const diffMin = Math.max(1, Math.round((targetMs - now) / 60_000));
  if (diffMin < 60) return `${diffMin} 分钟后`;
  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 24) return `${diffHours} 小时后`;
  return `${Math.round(diffHours / 24)} 天后`;
}

export function HomePage() {
  const prefs = usePrefs();
  const { snapshot } = useLearningSnapshot();
  const now = useNow();

  const progressMap = new Map(snapshot.progress.map((p) => [p.lessonId, p]));
  const skillMap = new Map(snapshot.reviews.map((s) => [s.skillId, s]));

  const trackLessons = filterLessonsByTrack(LESSONS, prefs.activeTrack);
  const completedCount = LESSONS.filter((l) => isLessonDone(progressMap.get(l.id))).length;
  const dueQueue = buildReviewQueue(LESSONS, progressMap, skillMap, now, 100);
  const nextDue = nextDueTimestamp(LESSONS, progressMap, skillMap, now);

  const active = lastActiveLesson(LESSONS, progressMap);
  const recommended = recommendNextLesson(LESSONS, CONCEPTS, progressMap, prefs.activeTrack);
  const primary = active ?? recommended;

  const visibleStages = STAGES.filter((s) =>
    prefs.activeTrack === 'fullstack-core' ? true : s.tracks.includes(prefs.activeTrack),
  );

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
        <div className="inline-flex items-center rounded-full bg-accent-soft px-3 py-1 text-xs font-medium text-accent">
          零基础到高级全栈 · 安全攻防 · AI 工程实验室
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          先猜再看机制，动手排雷后隔天回忆才算真正学会
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted sm:text-base">
          面向懂基础前端（HTML/CSS/JS/fetch）的学习者，用生活类比、16 个故障注入模拟器、Python 3 /
          JS 双语沙箱、SQLite FTS5 与 Obsidian 双向笔记，练出 AI
          时代稀缺的判断力、架构权衡、系统工程与安全防线。
        </p>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-line bg-surface-elevated p-3.5">
            <div className="font-mono text-2xl font-bold text-ink">{LESSONS.length}</div>
            <div className="text-xs text-muted">
              蓝图总课时（已实装 {AUTHORED_LESSON_IDS.size}）
            </div>
          </div>
          <div className="rounded-xl border border-line bg-surface-elevated p-3.5">
            <div className="font-mono text-2xl font-bold text-success">{completedCount}</div>
            <div className="text-xs text-muted">已完成 / 摸底通过</div>
          </div>
          <div className="rounded-xl border border-line bg-surface-elevated p-3.5">
            <div className="font-mono text-2xl font-bold text-warn">{dueQueue.length}</div>
            <div className="text-xs text-muted">今日到期交错复习</div>
          </div>
          <div className="rounded-xl border border-line bg-surface-elevated p-3.5">
            <div className="font-mono text-2xl font-bold text-accent">{snapshot.notes.length}</div>
            <div className="text-xs text-muted">Obsidian 随堂笔记</div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          {primary ? (
            <Link
              to={`/learn/${primary.id}`}
              className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-canvas hover:bg-accent-hover"
            >
              {active ? `继续：${active.title}` : `开始下一课：${primary.title}`}
            </Link>
          ) : (
            <Link
              to="/report"
              className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-canvas hover:bg-accent-hover"
            >
              查看能力证据报告
            </Link>
          )}
          <Link
            to="/review"
            className="rounded-xl border border-line bg-surface-elevated px-4 py-2 text-sm font-medium text-ink hover:border-accent"
          >
            {dueQueue.length > 0 ? `复习 ${dueQueue.length} 个到期概念` : '查看交错复习队列'}
          </Link>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface p-5">
          <h2 className="text-base font-bold text-ink">今日节奏</h2>
          <p className="mt-2 text-sm text-muted">
            {dueQueue.length > 0
              ? `当前有 ${dueQueue.length} 个概念到期，系统已跨阶段打乱顺序隐藏课名，先判断场景再作答。`
              : nextDue
                ? `暂无到期概念，下一次间隔复习在 ${formatFutureTime(nextDue, now)}。`
                : '完成任意一课或通过阶段摸底后，这里会自动安排 10 分钟/1 天/3 天/7 天/14 天复习。'}
          </p>
          <Link
            to="/review"
            className="mt-3 inline-block text-sm font-medium text-accent hover:underline"
          >
            前往交错复习队列 →
          </Link>
        </div>

        <div className="rounded-xl border border-line bg-surface p-5">
          <h2 className="text-base font-bold text-ink">专题学习视角（降压防劝退）</h2>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="学习专题筛选">
            {TRACK_LABELS.map((track) => (
              <button
                key={track.id}
                type="button"
                onClick={() => updatePrefs({ activeTrack: track.id })}
                className={`rounded-lg border px-2.5 py-1 text-xs transition-colors ${
                  prefs.activeTrack === track.id
                    ? 'border-accent bg-accent-soft font-semibold text-accent'
                    : 'border-line bg-surface-elevated text-muted hover:text-ink'
                }`}
              >
                {track.label}
              </button>
            ))}
          </div>
          <p className="mt-2.5 text-xs text-muted">
            当前专题共 {trackLessons.length} 节精选课程；前置关系仅作软提示，可随时跨阶段切入学习。
          </p>
        </div>
      </section>

      <section aria-labelledby="stages-heading" className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 id="stages-heading" className="text-lg font-bold text-ink">
            学习阶段路径（{visibleStages.length} 个阶段）
          </h2>
          <Link to="/project" className="text-sm text-accent hover:underline">
            查看 8 里程碑毕业项目 →
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {visibleStages.map((stage) => {
            const stageLessons = trackLessons.filter((l) => l.stage === stage.id);
            const done = stageLessons.filter((l) => isLessonDone(progressMap.get(l.id))).length;
            return (
              <Link
                key={stage.id}
                to={`/domain/${stage.id}`}
                className="group flex flex-col justify-between rounded-xl border border-line bg-surface p-5 transition-colors hover:border-accent"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-accent">
                      STAGE {String(stage.order).padStart(2, '0')}
                    </span>
                    <span className="font-mono text-xs text-muted">
                      {done} / {stageLessons.length} 课
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-base font-bold text-ink group-hover:text-accent">
                    {stage.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-muted">{stage.summary}</p>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-muted">
                  <span>实操载体：{stage.primaryPractice}</span>
                  <span className="text-accent">进入阶段 / 摸底跳级 →</span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
