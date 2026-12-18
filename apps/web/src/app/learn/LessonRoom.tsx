import { useState } from 'react';
import { Link } from 'react-router';
import { createSkillProgress, markTransfer } from '@fullstack-lab/shared/learning';
import type {
  Activity,
  LessonBody,
  LessonProgressRecord,
  LessonSummary,
  NoteRecord,
  SkillProgressRecord,
  Stage,
} from '@fullstack-lab/shared';
import { SOURCE_MAP } from '@/course/catalog-extras';
import {
  appendAttemptSummary,
  appendNoteSnapshot,
  completeLessonProgress,
  recordActivityCompletion,
  saveNoteMarkdown,
  saveSkillProgress,
} from '@/storage/db';
import { useToast } from '../components/toast-context';
import { AuditActivityView } from './activities/AuditActivityView';
import { CodeActivityView } from './activities/CodeActivityView';
import { DiffActivityView } from './activities/DiffActivityView';
import { ExplainActivityView } from './activities/ExplainActivityView';
import { IncidentActivityView } from './activities/IncidentActivityView';
import { PredictActivityView } from './activities/PredictActivityView';
import { RecallActivityView } from './activities/RecallActivityView';
import { SimulatorActivityView } from './activities/SimulatorActivityView';
import { SqlActivityView } from './activities/SqlActivityView';
import { TransferActivityView } from './activities/TransferActivityView';

const KIND_LABELS: Record<Activity['kind'], string> = {
  predict: '先猜再测',
  explain: '机制讲解',
  simulator: '机制模拟',
  incident: '故障排障',
  diff: 'Diff 排雷',
  audit: '方案审校',
  code: '编码实操',
  sql: 'SQL 沙箱',
  recall: '无提示回忆',
  transfer: '迁移判断',
};

export function LessonRoom({
  summary,
  stage,
  body,
  progress,
  skill,
  note,
  draftsMap,
}: {
  summary: LessonSummary;
  stage: Stage;
  body: LessonBody;
  progress: LessonProgressRecord | undefined;
  skill: SkillProgressRecord | undefined;
  note: NoteRecord | undefined;
  draftsMap: Map<string, string>;
}) {
  const { pushToast } = useToast();
  const [recallMask, setRecallMask] = useState(false);
  const [evidenceChecked, setEvidenceChecked] = useState<string[]>([]);
  const [noteText, setNoteText] = useState(note?.markdown ?? '');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const completedSet = new Set(progress?.completedActivities ?? []);

  const markActivityDone = async (activityId: string, extra?: { confidence?: number | null }) => {
    await recordActivityCompletion({
      lessonId: summary.id,
      existingProgress: progress,
      activityId,
      ...(extra?.confidence !== undefined ? { confidence: extra.confidence } : {}),
    });
  };

  const handleAttempt = async (
    activity: Activity,
    outcome: 'correct' | 'wrong',
    confidence: number | null = null,
  ) => {
    if (
      activity.kind === 'predict' ||
      activity.kind === 'simulator' ||
      activity.kind === 'incident' ||
      activity.kind === 'diff' ||
      activity.kind === 'audit' ||
      activity.kind === 'code' ||
      activity.kind === 'sql' ||
      activity.kind === 'recall' ||
      activity.kind === 'transfer'
    ) {
      await appendAttemptSummary({
        lessonId: summary.id,
        stage: stage.id,
        activityId: activity.id,
        kind: activity.kind,
        outcome,
        confidence,
        ...(summary.isSecurityFocus ? { isSecurityRelated: true } : {}),
        source: 'lesson',
      });
    }

    if (outcome === 'correct' || activity.kind === 'predict') {
      await markActivityDone(activity.id, { confidence });
    }

    if (activity.kind === 'transfer' && outcome === 'correct') {
      const ts = progress?.startedAt ?? 1;
      const base = skill ?? createSkillProgress(summary.concept, ts);
      await saveSkillProgress(markTransfer(base, Math.max(base.updatedAt, ts)));
    }
  };

  const handleSnapshotToNote = async (
    kind: 'code' | 'error' | 'simulator' | 'recall',
    title: string,
    markdown: string,
  ) => {
    await appendNoteSnapshot('lesson', summary.id, { kind, title, markdown });
    pushToast(`已将「${title}」快照写入 Obsidian 笔记`, 'success');
  };

  const handleCompleteLesson = async () => {
    await completeLessonProgress({
      lessonId: summary.id,
      conceptId: summary.concept,
      allActivityIds: body.activities.map((a) => a.id),
      existingProgress: progress,
      existingSkill: skill,
    });
    pushToast('恭喜完成本课！已安排 1 天后首次间隔复习', 'success');
  };

  return (
    <div className="space-y-6">
      {/* 真实场景与学习目标 */}
      <section className="rounded-2xl border border-line bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs font-bold text-accent">真实工程场景</span>
          <span className="font-mono text-xs text-muted">
            进度：{completedSet.size} / {body.activities.length} 步
          </span>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-ink">{body.scenario}</p>

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {body.objectives.map((obj, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-line bg-surface-elevated p-3 text-xs"
            >
              <div className="font-semibold text-ink">{obj.text}</div>
              <div className="mt-1 text-muted">验收：{obj.evidence}</div>
            </div>
          ))}
        </div>

        {/* 固定步骤条（Space 原则） */}
        <nav aria-label="本课学习步骤条" className="mt-4 flex flex-wrap gap-1.5">
          {body.activities.map((act, i) => {
            const done = completedSet.has(act.id);
            const focused = activeIndex === i;
            return (
              <button
                key={act.id}
                type="button"
                onClick={() => {
                  setActiveIndex(i);
                  const target = document.getElementById(`activity-${act.id}`);
                  if (target && typeof target.scrollIntoView === 'function') {
                    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }
                }}
                className={`rounded-lg border px-2.5 py-1 text-xs transition-colors ${
                  done
                    ? 'border-success/60 bg-success-soft text-success'
                    : focused
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-line bg-surface-elevated text-muted hover:text-ink'
                }`}
              >
                {i + 1}. {KIND_LABELS[act.kind]}
              </button>
            );
          })}
        </nav>
      </section>

      {/* 活动序列工作台 */}
      <div className="space-y-5">
        {body.activities.map((act, idx) => {
          const done = completedSet.has(act.id);
          const pyDraft = draftsMap.get(`${summary.id}:${act.id}:py`);
          const jsDraft = draftsMap.get(`${summary.id}:${act.id}:js`);
          const sqlDraft = draftsMap.get(`${summary.id}:${act.id}:sql`);
          return (
            <section
              key={act.id}
              id={`activity-${act.id}`}
              className="rounded-2xl border border-line bg-surface p-6"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-accent-soft px-2 py-0.5 font-mono text-xs font-semibold text-accent">
                    STEP {idx + 1} · {KIND_LABELS[act.kind]}
                  </span>
                  <h2 className="text-base font-bold text-ink">{act.title}</h2>
                </div>
                {done && (
                  <span className="rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-medium text-success">
                    已完成
                  </span>
                )}
              </div>

              {act.kind === 'predict' && (
                <PredictActivityView
                  activity={act}
                  onComplete={(outcome, conf) => void handleAttempt(act, outcome, conf)}
                />
              )}
              {act.kind === 'explain' && (
                <ExplainActivityView
                  activity={act}
                  masked={recallMask}
                  completed={done}
                  onComplete={() => void markActivityDone(act.id)}
                />
              )}
              {act.kind === 'simulator' && (
                <SimulatorActivityView
                  activity={act}
                  completed={done}
                  onSnapshotToNote={(title, md) =>
                    void handleSnapshotToNote('simulator', title, md)
                  }
                  onComplete={() => void handleAttempt(act, 'correct')}
                />
              )}
              {act.kind === 'incident' && (
                <IncidentActivityView
                  activity={act}
                  onAttempt={(outcome) => void handleAttempt(act, outcome)}
                />
              )}
              {act.kind === 'diff' && (
                <DiffActivityView
                  activity={act}
                  onAttempt={(outcome) => void handleAttempt(act, outcome)}
                />
              )}
              {act.kind === 'audit' && (
                <AuditActivityView
                  activity={act}
                  onAttempt={(outcome) => void handleAttempt(act, outcome)}
                />
              )}
              {act.kind === 'code' && (
                <CodeActivityView
                  lessonId={summary.id}
                  activity={act}
                  savedDrafts={{
                    ...(pyDraft !== undefined ? { py: pyDraft } : {}),
                    ...(jsDraft !== undefined ? { js: jsDraft } : {}),
                  }}
                  onAttempt={(outcome) => void handleAttempt(act, outcome)}
                  onSnapshotToNote={(title, md) => void handleSnapshotToNote('code', title, md)}
                />
              )}
              {act.kind === 'sql' && (
                <SqlActivityView
                  lessonId={summary.id}
                  activity={act}
                  {...(sqlDraft !== undefined ? { savedSql: sqlDraft } : {})}
                  onAttempt={(outcome) => void handleAttempt(act, outcome)}
                  onSnapshotToNote={(title, md) => void handleSnapshotToNote('code', title, md)}
                />
              )}
              {act.kind === 'recall' && (
                <RecallActivityView
                  activity={act}
                  masked={recallMask}
                  completed={done}
                  onToggleMask={setRecallMask}
                  onSnapshotToNote={(title, md) => void handleSnapshotToNote('recall', title, md)}
                  onComplete={() => void handleAttempt(act, 'correct')}
                />
              )}
              {act.kind === 'transfer' && (
                <TransferActivityView
                  activity={act}
                  onAttempt={(outcome) => void handleAttempt(act, outcome)}
                />
              )}
            </section>
          );
        })}
      </div>

      {/* 实战证据与收官打卡 */}
      <section className="rounded-2xl border border-line bg-surface p-6">
        <h2 className="text-base font-bold text-ink">实践验收与收官打卡</h2>
        <p className="mt-1 text-sm text-muted">{body.evidence.task}</p>
        <div className="mt-3 space-y-2">
          {body.evidence.checklist.map((item) => (
            <label key={item} className="flex cursor-pointer items-start gap-2 text-xs text-ink">
              <input
                type="checkbox"
                checked={evidenceChecked.includes(item)}
                onChange={() =>
                  setEvidenceChecked((prev) =>
                    prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item],
                  )
                }
                className="mt-0.5"
              />
              <span>{item}</span>
            </label>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void handleCompleteLesson()}
            className="rounded-xl bg-success px-4 py-2 text-xs font-bold text-canvas hover:opacity-90"
          >
            {progress?.completedAt ? '已完工（再次同步复习计划）' : '完成本课并安排隔天复习'}
          </button>
          <Link to="/review" className="text-xs text-accent hover:underline">
            前往交错复习队列 →
          </Link>
        </div>
      </section>

      {/* Obsidian 随堂笔记与快照面板 */}
      <section className="rounded-2xl border border-line bg-surface p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ink">Obsidian 随堂笔记与课堂快照</h2>
          <button
            type="button"
            onClick={() =>
              void saveNoteMarkdown('lesson', summary.id, noteText).then(() =>
                pushToast('随堂笔记已保存至 IndexedDB', 'success'),
              )
            }
            className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-canvas hover:bg-accent-hover"
          >
            保存文字笔记
          </button>
        </div>

        <textarea
          rows={5}
          value={noteText}
          onChange={(e) => setNoteText(e.target.value)}
          aria-label="Obsidian 随堂笔记编辑框"
          placeholder="记录你的核心直觉、踩坑总结或判断边界，导出 Obsidian 时将自动带上 Frontmatter 与 [[wikilinks]]..."
          className="mt-3 w-full rounded-xl border border-line bg-surface-elevated p-3 font-mono text-xs text-ink"
        />

        {note && note.snapshots.length > 0 && (
          <div className="mt-4 space-y-2">
            <div className="text-xs font-semibold text-muted">
              已采集快照（{note.snapshots.length} 条，导出将自动合并进正文）：
            </div>
            {note.snapshots.map((snap) => (
              <div
                key={snap.id}
                className="rounded-xl border border-line bg-surface-elevated p-3 text-xs"
              >
                <div className="font-semibold text-accent">
                  {snap.title} ({snap.kind})
                </div>
                <pre className="mt-1 overflow-x-auto font-mono text-xs text-ink">
                  {snap.markdown}
                </pre>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 权威参考源 */}
      <section className="rounded-xl border border-line bg-surface p-4 text-xs text-muted">
        <span className="font-semibold text-ink">权威参考与延伸标准：</span>
        {body.sources.map((sid, i) => {
          const src = SOURCE_MAP.get(sid);
          return (
            <span key={sid}>
              {i > 0 && ' · '}
              {src ? (
                <a
                  href={src.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-accent hover:underline"
                >
                  {src.title} ({src.publisher})
                </a>
              ) : (
                sid
              )}
            </span>
          );
        })}
      </section>
    </div>
  );
}
