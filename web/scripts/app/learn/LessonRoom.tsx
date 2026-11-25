import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { getDomain, LESSONS, prerequisiteLessons } from '../../course/blueprint';
import type { Activity, LessonBody, LessonSummary } from '../../course/schema';
import { learningStore } from '../../learning/learning-store';
import { deriveLessonProgress, type ActivityStatus } from '../../learning/lesson-progress';
import { Blocks } from './Blocks';
import { clearDrafts } from './drafts';
import { EvidenceForm } from './EvidenceForm';
import { formatDue, useLearningState, useNow } from './hooks';
import { InlineText } from './InlineText';
import { CodeExercise } from './activities/CodeExercise';
import { DiffReviewLab } from './activities/DiffReviewLab';
import { Explain } from './activities/Explain';
import { Feedback } from './activities/Feedback';
import { IncidentLab } from './activities/IncidentLab';
import { OptionQuestion } from './activities/OptionQuestion';
import { Recall } from './activities/Recall';
import { SqlExercise } from './activities/SqlExercise';
import type { ActivityProps, RecordInput, Tone } from './activities/types';
import { SimulatorLab } from './simulators/SimulatorLab';

function ActivityView(props: ActivityProps<Activity>) {
  const { activity } = props;
  switch (activity.kind) {
    case 'predict':
    case 'transfer':
      return <OptionQuestion {...props} activity={activity} />;
    case 'explain':
      return <Explain {...props} activity={activity} />;
    case 'simulator':
      return <SimulatorLab {...props} activity={activity} />;
    case 'incident':
      return <IncidentLab {...props} activity={activity} />;
    case 'diff':
      return <DiffReviewLab {...props} activity={activity} />;
    case 'code':
      return <CodeExercise {...props} activity={activity} />;
    case 'sql':
      return <SqlExercise {...props} activity={activity} />;
    case 'recall':
      return <Recall {...props} activity={activity} />;
  }
}

function nextLesson(current: LessonSummary): LessonSummary | undefined {
  const index = LESSONS.findIndex((lesson) => lesson.id === current.id);
  return LESSONS[index + 1];
}

export function LessonRoom({ summary, body }: { summary: LessonSummary; body: LessonBody }) {
  const state = useLearningState();
  const now = useNow();
  const progress = useMemo(() => deriveLessonProgress(body, state), [body, state]);
  const [carry, setCarry] = useState<{ index: number; text: string; tone: Tone } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetEpoch, setResetEpoch] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const lastIndex = useRef(progress.currentIndex);
  const domain = getDomain(summary.domain);
  const current = body.activities[progress.currentIndex];
  const completedAt = state.completions[summary.id];
  const skill = state.skills[summary.concept];
  const explainDone = body.activities.some(
    (activity) => activity.kind === 'explain' && progress.statuses[activity.id]?.done,
  );

  useEffect(() => {
    if (progress.complete && completedAt === undefined) learningStore.completeLesson(summary.id);
  }, [completedAt, progress.complete, summary.id]);

  useEffect(() => {
    if (lastIndex.current === progress.currentIndex) return;
    lastIndex.current = progress.currentIndex;
    headingRef.current?.focus({ preventScroll: false });
  }, [progress.currentIndex]);

  const record = (activity: Activity) => (input: RecordInput) => {
    learningStore.recordAttempt({
      lessonId: summary.id,
      skillId: summary.concept,
      activityId: activity.id,
      kind: activity.kind,
      outcome: input.outcome,
      response: input.response,
      confidence: input.confidence ?? null,
      transfer: Boolean(input.transfer),
    });
  };

  const reset = () => {
    learningStore.resetLesson(summary.id, summary.concept);
    clearDrafts(`${summary.id}:`);
    setCarry(null);
    setConfirmReset(false);
    setResetEpoch((epoch) => epoch + 1);
  };

  const next = nextLesson(summary);
  const prerequisites = prerequisiteLessons(summary);

  return (
    <article className="page learn-room">
      <header className="lesson-head">
        <div className="lesson-head__meta">
          {domain ? (
            <Link className="badge badge--teal" to={`/domain/${domain.id}`}>
              {domain.title}
            </Link>
          ) : null}
          <span className="badge badge--muted">{summary.focus}</span>
          <span className="badge badge--muted">约 {summary.minutes} 分钟</span>
          <span className="badge badge--blue">本机离线档案</span>
        </div>
        <h1>{summary.title}</h1>
        <p className="lesson-head__lede">{summary.lede}</p>
      </header>

      <section className="learn-context" aria-label="情境与目标">
        <div>
          <h2>真实场景</h2>
          <p>
            <InlineText text={body.scenario} />
          </p>
        </div>
        <div>
          <h2>学完能做到</h2>
          <ul>
            {body.objectives.map((objective, index) => (
              <li key={index}>
                <InlineText text={objective.text} />
                <span className="tiny muted">证据：{objective.evidence}</span>
              </li>
            ))}
          </ul>
          {prerequisites.length ? (
            <p className="tiny muted">
              建议先修：
              {prerequisites.map((item, index) => (
                <span key={item.id}>
                  {index ? '、' : ''}
                  <Link to={`/learn/${item.id}`}>{item.title}</Link>
                </span>
              ))}
            </p>
          ) : null}
        </div>
      </section>

      <nav className="learn-steps" aria-label="学习步骤">
        <ol>
          {body.activities.map((activity, index) => {
            const done = progress.statuses[activity.id]?.done;
            const isCurrent = index === progress.currentIndex;
            return (
              <li
                key={activity.id}
                className={`${done ? 'is-done' : ''}${isCurrent ? ' is-current' : ''}`}
                aria-current={isCurrent ? 'step' : undefined}
              >
                <span aria-hidden="true">{done ? '✓' : index + 1}</span>
                <strong>{activity.title}</strong>
                <em className="sr-only">
                  {done ? '（已完成）' : isCurrent ? '（当前）' : '（未开始）'}
                </em>
              </li>
            );
          })}
        </ol>
      </nav>

      {carry && carry.index === progress.currentIndex - 1 ? (
        <Feedback text={carry.text} tone={carry.tone} />
      ) : null}

      {current ? (
        <section
          className="learn-panel"
          aria-labelledby="learn-panel-title"
          key={`${current.id}-${resetEpoch}`}
        >
          <div className="learn-panel__eyebrow">
            {String(progress.currentIndex + 1).padStart(2, '0')} / {body.activities.length}
          </div>
          <h2 id="learn-panel-title" tabIndex={-1} ref={headingRef}>
            {current.title}
          </h2>
          <ActivityView
            activity={current}
            status={progress.statuses[current.id] as ActivityStatus}
            lessonId={summary.id}
            record={record(current)}
            announce={(text, tone) => setCarry({ index: progress.currentIndex, text, tone })}
            review={(quality, confidence) =>
              learningStore.recordReview({
                skillId: summary.concept,
                quality,
                confidence,
                source: 'lesson',
              })
            }
          />
        </section>
      ) : (
        <section className="learn-panel learn-panel--complete" aria-labelledby="learn-panel-title">
          <div className="learn-panel__eyebrow">完成一轮</div>
          <h2 id="learn-panel-title" tabIndex={-1} ref={headingRef}>
            你完成了一次“预测到迁移”的工程闭环
          </h2>
          <div className="learn-result">
            <div>
              <span>主动回忆</span>
              <strong>{skill?.reviewAttempts ?? 0} 次</strong>
            </div>
            <div>
              <span>迁移证据</span>
              <strong>{skill?.transferCount ?? 0} 次</strong>
            </div>
            <div>
              <span>下次复习</span>
              <strong>{skill ? formatDue(skill.dueAt, now) : '—'}</strong>
            </div>
          </div>
          <p className="learn-prompt">
            一次做对不代表长期掌握。到期后在复习队列里不看材料重新作答，系统会按你的回忆质量调整间隔。
          </p>
          <div className="learn-actions">
            {next ? (
              <Link className="btn btn--primary" to={`/learn/${next.id}`}>
                下一课：{next.title}
              </Link>
            ) : null}
            <Link className="btn btn--ghost" to="/review">
              去复习队列
            </Link>
          </div>
          <EvidenceForm
            kind="lesson"
            targetId={summary.id}
            task={body.evidence.task}
            checklist={body.evidence.checklist}
          />
        </section>
      )}

      {explainDone ? (
        <details className="learn-recap">
          <summary>回看本课核心讲解</summary>
          {body.activities
            .filter((activity) => activity.kind === 'explain')
            .map((activity) => (
              <div key={activity.id}>
                <h3>{activity.title}</h3>
                <Blocks blocks={activity.blocks} />
              </div>
            ))}
        </details>
      ) : null}

      <footer className="learn-footer">
        <span>
          概念 ID：<code>{summary.concept}</code> · 内容更新于 {body.updatedAt}
        </span>
        {confirmReset ? (
          <span className="learn-actions learn-actions--tight">
            <span className="tiny">清空本课的作答、回忆和证据？</span>
            <button className="btn btn--ghost btn--sm" type="button" onClick={reset}>
              确认重置
            </button>
            <button
              className="btn btn--ghost btn--sm"
              type="button"
              onClick={() => setConfirmReset(false)}
            >
              取消
            </button>
          </span>
        ) : (
          <button className="text-btn" type="button" onClick={() => setConfirmReset(true)}>
            重置本课
          </button>
        )}
      </footer>
    </article>
  );
}
