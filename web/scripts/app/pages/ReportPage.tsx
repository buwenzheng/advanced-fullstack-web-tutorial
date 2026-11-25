import { useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router';
import { DOMAINS, LESSONS } from '../../course/blueprint';
import { learningStore } from '../../learning/learning-store';
import { buildReport, errorPatterns, ratioText } from '../../learning/report';
import { clearDrafts } from '../learn/drafts';
import { formatDue, useLearningState, useLessonBodies, useNow } from '../learn/hooks';
import { QUALITY_LABELS } from '../learn/labels';

function DataControls() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [confirm, setConfirm] = useState(false);

  const download = () => {
    const blob = new Blob([learningStore.export()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `learning-record-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setMessage({ text: '已导出学习记录。' });
  };

  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const ok = learningStore.import(await file.text());
    setMessage(
      ok
        ? { text: '已导入学习记录。' }
        : { text: '导入失败：文件不是本站导出的学习记录，现有数据未改动。', error: true },
    );
  };

  return (
    <section className="section" aria-labelledby="data-title">
      <div className="section__head">
        <div>
          <h2 id="data-title">你的数据</h2>
          <p>作答、回忆评分、草稿和证据只保存在这台设备的浏览器里，不上传任何服务器。</p>
        </div>
      </div>
      <div className="learn-actions">
        <button className="btn btn--ghost" type="button" onClick={download}>
          导出 JSON
        </button>
        <button className="btn btn--ghost" type="button" onClick={() => fileRef.current?.click()}>
          导入 JSON
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={importFile}
          aria-label="选择要导入的学习记录"
        />
        {confirm ? (
          <>
            <button
              className="btn btn--ghost"
              type="button"
              onClick={() => {
                learningStore.reset();
                clearDrafts();
                setConfirm(false);
                setMessage({ text: '已清空全部学习记录和草稿。' });
              }}
            >
              确认清空全部
            </button>
            <button className="btn btn--ghost" type="button" onClick={() => setConfirm(false)}>
              取消
            </button>
          </>
        ) : (
          <button className="btn btn--ghost" type="button" onClick={() => setConfirm(true)}>
            清空全部记录
          </button>
        )}
      </div>
      {learningStore.persistenceFailed() ? (
        <p className="learn-feedback is-error" role="status">
          浏览器拒绝了本地存储（可能是隐私模式或空间已满）。本次学习仍可继续，但关闭页面后会丢失，请先导出。
        </p>
      ) : null}
      {message ? (
        <p className={`learn-feedback ${message.error ? 'is-error' : 'is-info'}`} role="status">
          {message.text}
        </p>
      ) : null}
    </section>
  );
}

export default function ReportPage() {
  const state = useLearningState();
  const now = useNow();
  const report = buildReport(state, LESSONS, DOMAINS, now);
  const startedIds = report.skills.map((item) => item.lesson.id);
  const { bodies } = useLessonBodies(startedIds);
  const errors = errorPatterns(state, bodies);
  const maxQuality = Math.max(1, ...report.qualityCounts);

  return (
    <article className="page">
      <header className="lesson-head">
        <div className="lesson-head__meta">
          <span className="badge badge--teal">学习报告</span>
          <span className="badge badge--muted">只统计本机记录</span>
        </div>
        <h1>学习报告</h1>
        <p className="lesson-head__lede">
          即时表现、延迟回忆、迁移和项目证据分开呈现，同时追踪预测信心校准偏差，不合成虚假的“掌握百分比”。
        </p>
      </header>

      <div className="stat-grid">
        <div className="stat">
          <b>{report.totals.started}</b>
          <span>已开始课时</span>
        </div>
        <div className="stat is-teal">
          <b>{report.totals.completed}</b>
          <span>完成一轮</span>
        </div>
        <div className="stat is-amber">
          <b>{report.totals.due}</b>
          <span>当前到期</span>
        </div>
        <div className="stat is-rose">
          <b>{report.totals.overdue}</b>
          <span>逾期超过 1 天</span>
        </div>
      </div>

      {!report.skills.length ? (
        <div className="empty-state section">
          <p>还没有学习记录。完成第一节实验课后，这里会出现你的四类证据与校准记录。</p>
          <Link className="btn btn--ghost btn--sm" to="/">
            去首页选一课
          </Link>
        </div>
      ) : (
        <>
          <section className="section" aria-labelledby="evidence-title">
            <div className="section__head">
              <h2 id="evidence-title">四类证据</h2>
            </div>
            <dl className="report-evidence">
              <div>
                <dt>即时表现</dt>
                <dd>{ratioText(report.firstTry)}</dd>
                <p>排障/Diff/代码/SQL/迁移首次作答通过数 / 总数，只代表当时理解。</p>
              </div>
              <div>
                <dt>延迟回忆</dt>
                <dd>{ratioText(report.delayedRecall)}</dd>
                <p>完成课时 20 小时后的复习中，评分“基本能说清”及以上的次数 / 总次数。</p>
              </div>
              <div>
                <dt>迁移</dt>
                <dd>{report.totals.transfers} 次</dd>
                <p>在新情境的迁移题中答对的次数。</p>
              </div>
              <div>
                <dt>项目证据</dt>
                <dd>{report.totals.evidence} 条</dd>
                <p>你为课时或项目里程碑保存的作品记录。</p>
              </div>
            </dl>
          </section>

          <section className="section" aria-labelledby="calibration-title">
            <div className="section__head">
              <div>
                <h2 id="calibration-title">预测信心校准</h2>
                <p>
                  共完成 {report.calibration.predictedTotal}{' '}
                  次课前预测，帮助识别“盲目自信”的机制盲区。
                </p>
              </div>
            </div>
            <div className="stat-grid">
              <div className="stat is-rose">
                <b>{report.calibration.highConfidenceWrong}</b>
                <span>高信心（4–5 分）却预测错</span>
              </div>
              <div className="stat is-teal">
                <b>{report.calibration.lowConfidenceRight}</b>
                <span>低信心（1–2 分）但预测对</span>
              </div>
            </div>
          </section>

          <section className="section" aria-labelledby="quality-title">
            <div className="section__head">
              <div>
                <h2 id="quality-title">回忆质量分布</h2>
                <p>课内回忆和复习的自评，共 {state.reviews.length} 次。</p>
              </div>
            </div>
            <div className="bar-list">
              {QUALITY_LABELS.map((item) => (
                <div className="bar-row" key={item.value}>
                  <span className="bar-row__label">{item.label}</span>
                  <span className="bar-row__track">
                    <i
                      style={{ width: `${(report.qualityCounts[item.value] / maxQuality) * 100}%` }}
                    />
                  </span>
                  <span className="bar-row__val">{report.qualityCounts[item.value]}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="section" aria-labelledby="skills-title">
            <div className="section__head">
              <h2 id="skills-title">按课时</h2>
            </div>
            {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- 可滚动区域需键盘聚焦（axe scrollable-region-focusable） */}
            <div className="tbl-wrap" tabIndex={0} role="region" aria-label="课时证据表">
              <table className="tbl">
                <thead>
                  <tr>
                    <th scope="col">课时</th>
                    <th scope="col">即时表现</th>
                    <th scope="col">延迟回忆</th>
                    <th scope="col">迁移</th>
                    <th scope="col">遗忘次数</th>
                    <th scope="col">下次复习</th>
                  </tr>
                </thead>
                <tbody>
                  {report.skills.map((item) => (
                    <tr key={item.lesson.id}>
                      <th scope="row">
                        <Link to={`/learn/${item.lesson.id}`}>{item.lesson.title}</Link>
                      </th>
                      <td>{ratioText(item.firstTry)}</td>
                      <td>{ratioText(item.delayedRecall)}</td>
                      <td>{item.transfers}</td>
                      <td>{item.lapses}</td>
                      <td>{item.dueAt === null ? '未完成' : formatDue(item.dueAt, now)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="section" aria-labelledby="errors-title">
            <div className="section__head">
              <div>
                <h2 id="errors-title">反复出现的错误</h2>
                <p>错误是诊断信息。重复次数多的，下次复习时多想一步“为什么不是它”。</p>
              </div>
            </div>
            {errors.length ? (
              <ul className="report-errors">
                {errors.map((item) => (
                  <li key={`${item.lessonId}-${item.label}`}>
                    <span>
                      {item.activityTitle}：{item.label}
                    </span>
                    <b>{item.count} 次</b>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">暂无错误记录。</p>
            )}
          </section>
        </>
      )}

      <section className="section" aria-labelledby="domains-title">
        <div className="section__head">
          <h2 id="domains-title">按能力域</h2>
        </div>
        <div className="bar-list">
          {report.domains.map((item) => (
            <div className="bar-row" key={item.domain.id}>
              <span className="bar-row__label">{item.domain.title}</span>
              <span className="bar-row__track">
                <i style={{ width: `${item.total ? (item.completed / item.total) * 100 : 0}%` }} />
              </span>
              <span className="bar-row__val">
                {item.completed}/{item.total}
              </span>
            </div>
          ))}
        </div>
      </section>

      <DataControls />
    </article>
  );
}
