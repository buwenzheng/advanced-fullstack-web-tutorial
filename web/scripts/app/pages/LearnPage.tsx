import { Link, useParams } from 'react-router';
import { getDomain, getLesson, prerequisiteLessons } from '../../course/blueprint';
import { LessonRoom } from '../learn/LessonRoom';
import { useLessonBodies } from '../learn/hooks';
import { TIER_LABEL } from '../learn/labels';
import NotFoundPage from './NotFoundPage';

export default function LearnPage() {
  const { lessonId = '' } = useParams();
  const summary = getLesson(lessonId);
  const ids = summary?.status === 'ready' ? [summary.id] : [];
  const { bodies, loading, error } = useLessonBodies(ids);
  if (!summary) return <NotFoundPage />;
  const domain = getDomain(summary.domain);

  if (summary.status === 'planned') {
    return (
      <article className="page">
        <header className="lesson-head">
          <div className="lesson-head__meta">
            <span className="badge badge--muted">规划中</span>
            <span className="badge badge--muted">{TIER_LABEL[summary.tier]}</span>
          </div>
          <h1>{summary.title}</h1>
          <p className="lesson-head__lede">{summary.lede}</p>
        </header>
        <p className="learn-prompt">
          这节课已进入课程蓝图，正文还在编写中。先完成同领域的其他课时，或回到
          {domain ? <Link to={`/domain/${domain.id}`}>{domain.title}</Link> : '能力地图'}。
        </p>
        {prerequisiteLessons(summary).length ? (
          <p className="tiny muted">建议先修：{prerequisiteLessons(summary).map((item) => item.title).join('、')}</p>
        ) : null}
      </article>
    );
  }

  const body = bodies[0];
  if (!body) {
    return (
      <article className="page">
        <header className="lesson-head">
          <h1>{summary.title}</h1>
        </header>
        <div className="empty-state" role="status">
          {loading ? '正在加载课时…' : error ? '课时内容加载失败，请刷新重试。' : '课时内容缺失。'}
        </div>
      </article>
    );
  }
  return <LessonRoom key={summary.id} summary={summary} body={body} />;
}
