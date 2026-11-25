import { useState } from 'react';
import { matchPath, NavLink, useLocation } from 'react-router';
import { DOMAINS, getLesson, LESSONS } from '../../course/blueprint';
import { lessonStatus } from '../../learning/lesson-progress';
import { buildReviewQueue } from '../../learning/review-queue';
import { useLearningState, useNow } from '../learn/hooks';

const RAIL = [
  { to: '/review', label: '今日复习', icon: 'M4 10a6 6 0 1 0 2-4.5M4 4v3h3' },
  { to: '/project', label: '贯穿项目', icon: 'M10 3l7 4v6l-7 4-7-4V7zM10 17v-6' },
  { to: '/report', label: '学习报告', icon: 'M4 16V9M8 16V5M12 16v-4M16 16V7' },
  { to: '/method', label: '学习方法', icon: 'M5 4h10v12H5zM8 8h4M8 11h4' },
] as const;

export default function Sidebar({ open }: { open: boolean }) {
  const { pathname } = useLocation();
  const state = useLearningState();
  const now = useNow();
  const lessonMatch = matchPath('/learn/:lessonId', pathname);
  const domainMatch = matchPath('/domain/:domainId', pathname);
  const activeLessonId = lessonMatch?.params.lessonId ?? '';
  const activeDomain = domainMatch?.params.domainId ?? getLesson(activeLessonId)?.domain;
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const due = buildReviewQueue(state, LESSONS, now, Number.MAX_SAFE_INTEGER).length;

  return (
    <aside className={`sidebar${open ? ' is-open' : ''}`} id="sidebar" aria-label="课程目录">
      <nav className="sidebar__scroll" aria-label="能力域与课时">
        <div className="rail-section">
          {RAIL.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `rail-link${isActive ? ' is-current' : ''}`}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d={item.icon} />
              </svg>
              <span>{item.label}</span>
              {item.to === '/review' && due ? <span className="badge badge--amber tiny">{due}</span> : null}
            </NavLink>
          ))}
        </div>

        <div className="rail-head">
          <h2>能力域</h2>
        </div>
        {DOMAINS.map((domain) => {
          const lessons = LESSONS.filter((lesson) => lesson.domain === domain.id);
          const ready = lessons.filter((lesson) => lesson.status === 'ready');
          const done = ready.filter((lesson) => state.completions[lesson.id] !== undefined).length;
          const expanded = toggled[domain.id] ?? domain.id === activeDomain;
          return (
            <div
              key={domain.id}
              data-domain={domain.id}
              className={`stage-node${expanded ? ' is-open' : ''}${domain.id === activeDomain ? ' is-active' : ''}`}
            >
              <button
                className="stage-node__head"
                type="button"
                aria-expanded={expanded}
                onClick={() => setToggled((current) => ({ ...current, [domain.id]: !expanded }))}
              >
                <span className="stage-node__pip" aria-hidden="true">
                  {domain.short.slice(0, 2)}
                </span>
                <span className="stage-node__title">{domain.title}</span>
                <span className="badge badge--muted tiny">
                  {done}/{ready.length}
                </span>
                <span className="stage-node__chevron" aria-hidden="true" />
              </button>
              <ul className="stage-node__lessons">
                <li>
                  <NavLink className="lesson-link" to={`/domain/${domain.id}`} end>
                    <span>领域总览</span>
                  </NavLink>
                </li>
                {lessons.map((lesson) => {
                  const status = lessonStatus(lesson, state, now);
                  const current = lesson.id === activeLessonId;
                  if (lesson.status !== 'ready') {
                    return (
                      <li key={lesson.id}>
                        <span className="lesson-link is-planned">
                          <span>{lesson.title}</span>
                          <span className="badge badge--muted tiny">规划中</span>
                        </span>
                      </li>
                    );
                  }
                  return (
                    <li key={lesson.id}>
                      <NavLink
                        className={`lesson-link${status === 'complete' || status === 'review-due' ? ' is-done' : ''}${current ? ' is-current' : ''}`}
                        data-lesson={lesson.id}
                        to={`/learn/${lesson.id}`}
                      >
                        <span className="lesson-link__mark" aria-hidden="true">
                          <svg viewBox="0 0 20 20">
                            <path d="M4 10.5l4 4 8-9" />
                          </svg>
                        </span>
                        <span>{lesson.title}</span>
                        {status === 'review-due' ? <span className="badge badge--amber tiny">待复习</span> : null}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
