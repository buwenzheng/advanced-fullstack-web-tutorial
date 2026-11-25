import { Link, useParams } from 'react-router';
import { getDomain, lessonsInDomain, prerequisiteLessons } from '../../course/blueprint';
import { lessonStatus } from '../../learning/lesson-progress';
import { useLearningState, useNow } from '../learn/hooks';
import { STATUS_LABEL, TIER_LABEL } from '../learn/labels';
import NotFoundPage from './NotFoundPage';

export default function DomainPage() {
  const { domainId = '' } = useParams();
  const domain = getDomain(domainId);
  const state = useLearningState();
  const now = useNow();
  if (!domain) return <NotFoundPage />;
  const lessons = lessonsInDomain(domain.id);

  return (
    <article className="page">
      <header className="lesson-head">
        <div className="lesson-head__meta">
          <span className="badge badge--teal">能力域</span>
          <span className="badge badge--muted">{lessons.length} 节课时</span>
        </div>
        <h1>{domain.title}</h1>
        <p className="lesson-head__lede">{domain.summary}</p>
      </header>

      <section className="domain-exit" aria-label="能力出口">
        <div>
          <h2>学完能做</h2>
          <p>{domain.outcome}</p>
        </div>
        <div>
          <h2>证据</h2>
          <p>{domain.evidence}</p>
        </div>
        <div>
          <h2>不包括</h2>
          <p>{domain.boundary}</p>
        </div>
      </section>

      <section className="section" aria-labelledby="domain-lessons">
        <div className="section__head">
          <h2 id="domain-lessons">课时</h2>
        </div>
        <ol className="list-stack">
          {lessons.map((lesson, index) => {
            const status = lessonStatus(lesson, state, now);
            const prerequisites = prerequisiteLessons(lesson);
            const content = (
              <>
                <span className="lesson-row__num">{String(index + 1).padStart(2, '0')}</span>
                <div>
                  <div className="lesson-row__title">{lesson.title}</div>
                  <div className="lesson-row__sub">
                    {lesson.lede}
                    {prerequisites.length ? ` · 建议先修：${prerequisites.map((item) => item.title).join('、')}` : ''}
                  </div>
                </div>
                <div className="lesson-row__right">
                  <span>{TIER_LABEL[lesson.tier]}</span>
                  <span>{lesson.minutes} 分钟</span>
                  <span className={`badge ${lesson.status === 'ready' ? 'badge--teal' : 'badge--muted'}`}>
                    {lesson.status === 'ready' ? STATUS_LABEL[status] : '规划中'}
                  </span>
                </div>
              </>
            );
            return (
              <li key={lesson.id}>
                {lesson.status === 'ready' ? (
                  <Link className="lesson-row" to={`/learn/${lesson.id}`}>
                    {content}
                  </Link>
                ) : (
                  <div className="lesson-row is-planned">{content}</div>
                )}
              </li>
            );
          })}
        </ol>
      </section>
    </article>
  );
}
