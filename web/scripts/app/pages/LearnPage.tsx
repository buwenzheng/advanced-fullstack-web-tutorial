import { useParams } from 'react-router';
import { getLesson } from '../../course/blueprint';
import { LessonRoom } from '../learn/LessonRoom';
import { useLessonBodies } from '../learn/hooks';
import NotFoundPage from './NotFoundPage';

export default function LearnPage() {
  const { lessonId = '' } = useParams();
  const summary = getLesson(lessonId);
  const { bodies, loading, error } = useLessonBodies(summary ? [summary.id] : []);
  if (!summary) return <NotFoundPage />;

  const body = bodies[0];
  if (!body) {
    return (
      <article className="page">
        <header className="lesson-head">
          <h1>{summary.title}</h1>
        </header>
        <div className="empty-state" role="status">
          {loading
            ? '正在加载实验课…'
            : error
              ? '课时内容加载失败，请刷新重试。'
              : '课时内容缺失。'}
        </div>
      </article>
    );
  }
  return <LessonRoom key={summary.id} summary={summary} body={body} />;
}
