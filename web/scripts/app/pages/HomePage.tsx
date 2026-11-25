import { Link } from 'react-router';
import { DOMAINS, LESSONS, prerequisiteLessons } from '../../course/blueprint';
import { lastActiveLesson, recommendNext } from '../../learning/lesson-progress';
import { buildReviewQueue, nextDueSummary } from '../../learning/review-queue';
import { formatDue, useLearningState, useNow } from '../learn/hooks';

const LOOP = ['预测', '最小讲解', '练习与纠错', '无提示回忆', '迁移', '隔天复习'];

export default function HomePage() {
  const state = useLearningState();
  const now = useNow();
  const ready = LESSONS.filter((lesson) => lesson.status === 'ready');
  const completed = ready.filter((lesson) => state.completions[lesson.id] !== undefined).length;
  const due = buildReviewQueue(state, LESSONS, now, Number.MAX_SAFE_INTEGER).length;
  const nextDue = nextDueSummary(state, LESSONS, now);
  const active = lastActiveLesson(state, LESSONS);
  const recommended = recommendNext(state, LESSONS, prerequisiteLessons);
  const primary = active ?? recommended;

  return (
    <article className="page page--wide home">
      <section className="hero">
        <div className="hero__inner">
          <div className="eyebrow">AI 时代程序员能力训练</div>
          <h1>
            先预测，再练习，<em>隔天再回忆</em>
          </h1>
          <p className="hero__lede">
            全栈、计算机与 Web 基础、算法、后端数据、测试安全、生产工程、AI Coding 与 LLM 工程。每节课都是一轮可中断的练习循环，掌握看的是延迟回忆和迁移证据，而不是读完了多少页。
          </p>
          <div className="hero__stats">
            <div className="hero__stat">
              <b>{ready.length}</b>
              <span>可学课时 / 共 {LESSONS.length}</span>
            </div>
            <div className="hero__stat">
              <b>{completed}</b>
              <span>已完成一轮</span>
            </div>
            <div className="hero__stat">
              <b>{due}</b>
              <span>今日待复习</span>
            </div>
          </div>
          <div className="hero__cta">
            {primary ? (
              <Link className="btn btn--primary" to={`/learn/${primary.id}`}>
                {active ? `继续：${active.title}` : `开始：${primary.title}`}
              </Link>
            ) : null}
            <Link className="btn btn--ghost" to="/review">
              {due ? `复习 ${due} 个到期概念` : '查看复习队列'}
            </Link>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="today-title">
        <div className="section__head">
          <div>
            <h2 id="today-title">今天</h2>
            <p>先清到期复习，再推进新课。复习只需几分钟，却决定一周后还记得多少。</p>
          </div>
        </div>
        <div className="home-today">
          <div className="panel">
            <div className="panel__head">
              <h3>今日复习</h3>
            </div>
            <div className="panel__body">
              {due ? (
                <p>
                  有 <strong>{due}</strong> 个概念到期。复习会交错出题，先判断用哪种思路，再作答。
                </p>
              ) : (
                <p>
                  {nextDue ? `暂无到期概念，下一次复习在 ${formatDue(nextDue, now)}。` : '完成一节课后，这里会出现第一次复习。'}
                </p>
              )}
              <Link className="btn btn--ghost btn--sm" to="/review">
                打开复习队列
              </Link>
            </div>
          </div>
          <div className="panel">
            <div className="panel__head">
              <h3>{active ? '继续当前课时' : '推荐下一课'}</h3>
            </div>
            <div className="panel__body">
              {primary ? (
                <>
                  <p>
                    <strong>{primary.title}</strong>
                  </p>
                  <p className="muted">{primary.lede}</p>
                  <Link className="btn btn--ghost btn--sm" to={`/learn/${primary.id}`}>
                    {active ? '回到中断的步骤' : '开始这一课'}
                  </Link>
                </>
              ) : (
                <p>已完成全部可学课时。到报告页看看哪些概念需要再练。</p>
              )}
            </div>
          </div>
          <div className="panel">
            <div className="panel__head">
              <h3>贯穿项目</h3>
            </div>
            <div className="panel__body">
              <p>把课上的能力用在一个自己的全栈 + AI 应用里，按里程碑记录证据。</p>
              <Link className="btn btn--ghost btn--sm" to="/project">
                查看里程碑
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="map-title">
        <div className="section__head">
          <div>
            <h2 id="map-title">能力地图</h2>
            <p>十个能力域没有硬性先后；课时页会提示建议先修。</p>
          </div>
        </div>
        <div className="stage-grid">
          {DOMAINS.map((domain) => {
            const inDomain = LESSONS.filter((lesson) => lesson.domain === domain.id);
            const readyInDomain = inDomain.filter((lesson) => lesson.status === 'ready');
            const done = readyInDomain.filter((lesson) => state.completions[lesson.id] !== undefined).length;
            return (
              <Link className="stage-card" to={`/domain/${domain.id}`} key={domain.id}>
                <div className="stage-card__top">
                  <span className="stage-card__num">{domain.short}</span>
                  <span className="badge badge--muted">
                    {readyInDomain.length}/{inDomain.length} 可学
                  </span>
                </div>
                <h3>{domain.title}</h3>
                <p>{domain.summary}</p>
                <div className="stage-card__meta">
                  <span>已完成 {done}</span>
                </div>
                <div className="stage-card__bar">
                  <i style={{ width: `${readyInDomain.length ? (done / readyInDomain.length) * 100 : 0}%` }} />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="section" aria-labelledby="loop-title">
        <div className="section__head">
          <div>
            <h2 id="loop-title">每节课的循环</h2>
            <p>
              教学编排参考了认知科学的研究结论，具体做法和边界见<Link to="/method">学习方法</Link>。
            </p>
          </div>
        </div>
        <ol className="learn-flow learn-flow--inline" aria-label="单课学习循环">
          {LOOP.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>
    </article>
  );
}
