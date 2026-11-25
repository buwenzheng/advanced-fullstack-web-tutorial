import { Link } from 'react-router';
import { getDomain, getLesson } from '../../course/blueprint';
import { CAPSTONE } from '../../course/project';
import { lessonStatus } from '../../learning/lesson-progress';
import { EvidenceForm } from '../learn/EvidenceForm';
import { useLearningState, useNow } from '../learn/hooks';
import { STATUS_LABEL } from '../learn/labels';

export default function ProjectPage() {
  const state = useLearningState();
  const now = useNow();
  const saved = new Set(state.evidence.filter((item) => item.kind === 'milestone').map((item) => item.targetId));

  return (
    <article className="page">
      <header className="lesson-head">
        <div className="lesson-head__meta">
          <span className="badge badge--teal">贯穿项目</span>
          <span className="badge badge--muted">
            {saved.size}/{CAPSTONE.milestones.length} 个里程碑有证据
          </span>
        </div>
        <h1>{CAPSTONE.title}</h1>
        <p className="lesson-head__lede">{CAPSTONE.summary}</p>
      </header>

      {CAPSTONE.milestones.map((milestone, index) => (
        <section className="project-milestone" key={milestone.id} aria-labelledby={`milestone-${milestone.id}`}>
          <div className="learn-panel__eyebrow">
            里程碑 {index + 1} · {getDomain(milestone.domain)?.title}
          </div>
          <h2 id={`milestone-${milestone.id}`}>{milestone.title}</h2>
          <p className="learn-prompt">{milestone.deliverable}</p>
          <ul className="project-milestone__lessons" aria-label="相关课时">
            {milestone.lessons.map((lessonId) => {
              const lesson = getLesson(lessonId);
              if (!lesson) return null;
              return (
                <li key={lessonId}>
                  {lesson.status === 'ready' ? <Link to={`/learn/${lesson.id}`}>{lesson.title}</Link> : <span>{lesson.title}</span>}
                  <span className="tiny muted">
                    {lesson.status === 'ready' ? STATUS_LABEL[lessonStatus(lesson, state, now)] : '规划中'}
                  </span>
                </li>
              );
            })}
          </ul>
          <EvidenceForm
            kind="milestone"
            targetId={milestone.id}
            task={`交付物：${milestone.deliverable}`}
            checklist={milestone.checklist}
            title="里程碑证据"
          />
        </section>
      ))}
    </article>
  );
}
