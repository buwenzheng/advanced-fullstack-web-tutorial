import { useState } from 'react';
import { Link } from 'react-router';
import { getDomain, LESSONS } from '../../course/blueprint';
import type { LessonBody } from '../../course/schema';
import { learningStore } from '../../learning/learning-store';
import {
  buildReviewQueue,
  nextDueSummary,
  pickQuestion,
  REVIEW_RATINGS,
  type ReviewCard,
} from '../../learning/review-queue';
import { CodeView } from '../learn/CodeView';
import { InlineText } from '../learn/InlineText';
import { formatDue, useLearningState, useLessonBodies, useNow } from '../learn/hooks';

function ReviewCardView({
  card,
  body,
  position,
  total,
  onDone,
}: {
  card: ReviewCard;
  body: LessonBody;
  position: number;
  total: number;
  onDone: () => void;
}) {
  const [question] = useState(() => pickQuestion(body, card.skill));
  const [selected, setSelected] = useState('');
  const [answered, setAnswered] = useState<string | null>(null);
  const domain = getDomain(card.lesson.domain);
  const chosen = question.options.find((option) => option.id === answered);
  const correct = answered === question.answer;

  const rate = (quality: 0 | 1 | 2 | 3 | 4) => {
    learningStore.recordReview({ skillId: card.lesson.concept, quality, source: 'review' });
    onDone();
  };

  return (
    <section className="learn-panel" aria-labelledby="review-card-title">
      <div className="learn-panel__eyebrow">
        第 {position}/{total} 题 · {domain?.title}
        {card.lapsed ? ' · 上次没想起' : card.overdue ? ' · 已逾期' : ''}
      </div>
      <h2 id="review-card-title">
        <InlineText text={question.prompt} />
      </h2>
      {question.code ? <CodeView code={question.code} /> : null}
      <fieldset className="learn-options">
        <legend>不看材料，先判断</legend>
        {question.options.map((option) => (
          <label
            className={`learn-option${selected === option.id ? ' is-selected' : ''}`}
            key={option.id}
          >
            <input
              type="radio"
              name="review-option"
              checked={selected === option.id}
              disabled={answered !== null}
              onChange={() => setSelected(option.id)}
            />
            <span>
              <InlineText text={option.label} />
            </span>
          </label>
        ))}
      </fieldset>
      {answered === null ? (
        <div className="learn-actions">
          <button
            className="btn btn--primary"
            type="button"
            disabled={!selected}
            onClick={() => setAnswered(selected)}
          >
            提交
          </button>
        </div>
      ) : (
        <>
          <p className={`learn-feedback is-${correct ? 'success' : 'error'}`} role="status">
            {chosen ? <InlineText text={chosen.feedback} /> : null}
          </p>
          <div className="learn-review-recall">
            <p>
              <strong>来自：</strong>
              {card.lesson.title}
            </p>
            <p>
              <strong>再口头说一遍：</strong>
              <InlineText text={body.review.prompt} />
            </p>
            <ul>
              {body.review.checklist.map((item, index) => (
                <li key={index}>
                  <InlineText text={item} />
                </li>
              ))}
            </ul>
          </div>
          <fieldset className="learn-rating">
            <legend>这次回忆怎么样？它决定下一次复习的间隔</legend>
            <div className="learn-actions learn-actions--tight">
              {REVIEW_RATINGS[correct ? 'correct' : 'incorrect'].map((rating) => (
                <button
                  className="btn btn--ghost btn--sm"
                  type="button"
                  key={rating.quality}
                  onClick={() => rate(rating.quality)}
                >
                  {rating.label}
                </button>
              ))}
            </div>
          </fieldset>
        </>
      )}
    </section>
  );
}

export default function ReviewPage() {
  const state = useLearningState();
  const now = useNow();
  const [session, setSession] = useState(() =>
    buildReviewQueue(learningStore.get(), LESSONS, Date.now()),
  );
  const [index, setIndex] = useState(0);
  const { bodies, loading, error } = useLessonBodies(session.map((card) => card.lesson.id));
  const card = session[index];
  const body = card ? bodies.find((item) => item.id === card.lesson.id) : undefined;
  const nextDue = nextDueSummary(state, LESSONS, now);
  const remaining = buildReviewQueue(state, LESSONS, now, Number.MAX_SAFE_INTEGER).length;

  const startNextRound = () => {
    setSession(buildReviewQueue(learningStore.get(), LESSONS, Date.now()));
    setIndex(0);
  };

  return (
    <article className="page">
      <header className="lesson-head">
        <div className="lesson-head__meta">
          <span className="badge badge--teal">交错复习</span>
          <span className="badge badge--muted">不同领域交替出题</span>
        </div>
        <h1>今日复习</h1>
        <p className="lesson-head__lede">
          复习不是重读。每张卡先不看材料作答，再口头回忆要点，最后按真实感受评分；评分越低，下次来得越早。
        </p>
      </header>

      {!session.length ? (
        <div className="empty-state" role="status">
          <p>
            {nextDue
              ? `现在没有到期的概念。下一次复习在 ${formatDue(nextDue, now)}。`
              : '还没有可复习的概念。完成一节课后，它会按间隔回到这里。'}
          </p>
          <Link className="btn btn--ghost btn--sm" to="/">
            回到首页
          </Link>
        </div>
      ) : card ? (
        body ? (
          <ReviewCardView
            key={`${card.lesson.id}-${index}`}
            card={card}
            body={body}
            position={index + 1}
            total={session.length}
            onDone={() => setIndex((value) => value + 1)}
          />
        ) : (
          <div className="empty-state" role="status">
            {loading
              ? '正在准备复习卡…'
              : error
                ? '复习卡加载失败，请刷新重试。'
                : '这张卡的课时内容缺失。'}
          </div>
        )
      ) : (
        <section className="learn-panel learn-panel--complete" aria-labelledby="review-done-title">
          <h2 id="review-done-title">本轮复习完成</h2>
          <p className="learn-prompt">
            完成 {session.length} 张卡。
            {remaining
              ? `还有 ${remaining} 个概念到期，可以再来一轮。`
              : nextDue
                ? `下一次复习在 ${formatDue(nextDue, now)}。`
                : ''}
          </p>
          <div className="learn-actions">
            {remaining ? (
              <button className="btn btn--primary" type="button" onClick={startNextRound}>
                继续下一轮复习（剩余 {remaining} 个）
              </button>
            ) : null}
            <Link className={remaining ? 'btn btn--ghost' : 'btn btn--primary'} to="/report">
              查看学习报告
            </Link>
            <Link className="btn btn--ghost" to="/">
              回到首页
            </Link>
          </div>
        </section>
      )}
    </article>
  );
}
