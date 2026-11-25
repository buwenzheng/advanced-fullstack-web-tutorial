import { Link } from 'react-router';
import { DOMAINS, LESSONS, prerequisiteLessons } from '../../course/blueprint';
import { lastActiveLesson, recommendNext } from '../../learning/lesson-progress';
import { buildReviewQueue, nextDueSummary } from '../../learning/review-queue';
import { formatDue, useLearningState, useNow } from '../learn/hooks';

const LOOP = [
  '预测与校准',
  '交互机制模拟',
  '排障 / Diff / 代码 SQL',
  '无提示回忆',
  '跨情境迁移',
  '隔天交错复习',
];

export default function HomePage() {
  const state = useLearningState();
  const now = useNow();
  const completed = LESSONS.filter((lesson) => state.completions[lesson.id] !== undefined).length;
  const due = buildReviewQueue(state, LESSONS, now, Number.MAX_SAFE_INTEGER).length;
  const nextDue = nextDueSummary(state, LESSONS, now);
  const active = lastActiveLesson(state, LESSONS);
  const recommended = recommendNext(state, LESSONS, prerequisiteLessons);
  const primary = active ?? recommended;

  return (
    <article className="page page--wide home">
      <section className="hero">
        <div className="hero__inner">
          <div className="eyebrow">零后端基础友好的全栈与 AI 工程实验室</div>
          <h1>
            把黑盒拆给新手看：先猜再摸，<em>隔天回忆才算会</em>
          </h1>
          <p className="hero__lede">
            专为懂一点前端（HTML/CSS/JS/fetch）、但对后端、算法与系统架构零基础的学习者设计。 默认
            Python 3 与 JS 双轨实战（搭配 CodeMirror 6 编辑器与真实 SQLite WASM 沙箱），用 10
            个交互模拟器覆盖后端入门、数据结构与算法、SQL、系统架构与 AI 工程。
          </p>
          <div className="hero__stats">
            <div className="hero__stat">
              <b>{LESSONS.length}</b>
              <span>全部实战课时</span>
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
            ) : (
              <Link className="btn btn--primary" to="/report">
                查看能力证据报告
              </Link>
            )}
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
            <p>先清到期交错复习，再推进新实验。一次只关注一个机制，做完即可退出恢复。</p>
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
                  有 <strong>{due}</strong>{' '}
                  个概念到期。复习会交替打乱不同领域，隐藏课时名先判断再作答。
                </p>
              ) : (
                <p>
                  {nextDue
                    ? `暂无到期概念，下一次复习在 ${formatDue(nextDue, now)}。`
                    : '完成一节课后，这里会出现第一次复习。'}
                </p>
              )}
              <Link className="btn btn--ghost btn--sm" to="/review">
                打开复习队列
              </Link>
            </div>
          </div>
          <div className="panel">
            <div className="panel__head">
              <h3>{active ? '继续当前实验' : '推荐下一课'}</h3>
            </div>
            <div className="panel__body">
              {primary ? (
                <>
                  <p>
                    <strong>{primary.title}</strong>
                  </p>
                  <p className="muted">{primary.lede}</p>
                  <Link className="btn btn--ghost btn--sm" to={`/learn/${primary.id}`}>
                    {active ? '回到中断的步骤' : '进入实验'}
                  </Link>
                </>
              ) : (
                <p>已完成全部 {LESSONS.length} 节实战课。到报告页查看延迟回忆与校准结果。</p>
              )}
            </div>
          </div>
          <div className="panel">
            <div className="panel__head">
              <h3>贯穿项目</h3>
            </div>
            <div className="panel__body">
              <p>
                交付一个带双语限流算法、SQLite 幂等接口、高可用架构设计、安全护栏与离线评估 RAG 的
                AI 全栈知识库。
              </p>
              <Link className="btn btn--ghost btn--sm" to="/project">
                查看 7 个里程碑
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="map-title">
        <div className="section__head">
          <div>
            <h2 id="map-title">九阶段渐进学习地图</h2>
            <p>
              全部 {LESSONS.length} 节实战课均已就绪，从零基础后端入门、数据结构与算法、SQL
              与分布式架构设计一路走到 AI 工程，无空壳占位。
            </p>
          </div>
        </div>
        <div className="stage-grid">
          {DOMAINS.map((domain) => {
            const inDomain = LESSONS.filter((lesson) => lesson.domain === domain.id);
            const done = inDomain.filter(
              (lesson) => state.completions[lesson.id] !== undefined,
            ).length;
            return (
              <Link className="stage-card" to={`/domain/${domain.id}`} key={domain.id}>
                <div className="stage-card__top">
                  <span className="stage-card__num">{domain.short}</span>
                  <span className="badge badge--muted">
                    {done}/{inDomain.length} 完成
                  </span>
                </div>
                <h3>{domain.title}</h3>
                <p>{domain.summary}</p>
                <div className="stage-card__meta">
                  <span>{inDomain.map((item) => item.focus).join(' · ')}</span>
                </div>
                <div className="stage-card__bar">
                  <i
                    style={{ width: `${inDomain.length ? (done / inDomain.length) * 100 : 0}%` }}
                  />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="section" aria-labelledby="loop-title">
        <div className="section__head">
          <div>
            <h2 id="loop-title">单课训练闭环</h2>
            <p>
              将 12 条认知科学原则固化为交互约束，说明与边界见<Link to="/method">学习方法</Link>。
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
