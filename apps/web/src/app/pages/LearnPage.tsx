import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { missingPrerequisites } from '@fullstack-lab/shared/learning';
import type { LessonBody } from '@fullstack-lab/shared';
import { CONCEPTS, LESSON_MAP, LESSONS, loadLessonBody, STAGE_MAP } from '@/course/catalog';
import { saveNoteMarkdown } from '@/storage/db';
import { useLearningSnapshot } from '@/storage/hooks';
import { copyLessonObsidianNote, downloadLessonObsidianNote } from '@/storage/obsidian-vault';
import { useToast } from '../components/toast-context';
import { LessonRoom } from '../learn/LessonRoom';

function BlueprintOnlyNote({
  lessonId,
  initialMarkdown,
}: {
  lessonId: string;
  initialMarkdown: string;
}) {
  const { pushToast } = useToast();
  const [noteText, setNoteText] = useState(initialMarkdown);

  return (
    <section className="rounded-2xl border border-line bg-surface p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-ink">Obsidian 随堂笔记（预记）</h2>
        <button
          type="button"
          onClick={() =>
            void saveNoteMarkdown('lesson', lessonId, noteText).then(() =>
              pushToast('随堂笔记已保存至 IndexedDB', 'success'),
            )
          }
          className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-canvas hover:bg-accent-hover"
        >
          保存笔记
        </button>
      </div>
      <textarea
        rows={4}
        value={noteText}
        onChange={(e) => setNoteText(e.target.value)}
        aria-label="课程预习笔记编辑框"
        placeholder="可提前记录个人预习思考..."
        className="mt-3 w-full rounded-xl border border-line bg-surface-elevated p-3 font-mono text-xs text-ink"
      />
    </section>
  );
}

export function LearnPage() {
  const { lessonId } = useParams();
  const summary = lessonId ? LESSON_MAP.get(lessonId) : undefined;
  const stage = summary ? STAGE_MAP.get(summary.stage) : undefined;
  const { snapshot, loading: snapshotLoading } = useLearningSnapshot();
  const { pushToast } = useToast();

  const [loaded, setLoaded] = useState<{
    id: string;
    body: LessonBody | null;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    let active = true;
    if (!lessonId) return;
    void loadLessonBody(lessonId)
      .then((body) => {
        if (active) {
          setLoaded({ id: lessonId, body, error: null });
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        setLoaded({
          id: lessonId,
          body: null,
          error: err instanceof Error ? err.message : String(err),
        });
      });
    return () => {
      active = false;
    };
  }, [lessonId]);

  if (!summary || !stage) {
    return (
      <div className="rounded-xl border border-danger bg-danger-soft p-6 text-sm text-danger">
        未找到课程「{lessonId}」，
        <Link to="/" className="underline">
          返回首页
        </Link>
        。
      </div>
    );
  }

  const currentLoad = loaded?.id === summary.id ? loaded : null;
  const loadError = currentLoad?.error ?? null;
  const loadingBody = (currentLoad === null || snapshotLoading) && loadError === null;
  const body = currentLoad?.body ?? null;
  const progressMap = new Map(snapshot.progress.map((p) => [p.lessonId, p]));
  const progress = progressMap.get(summary.id);
  const skill = snapshot.reviews.find((s) => s.skillId === summary.concept);
  const note = snapshot.notes.find((n) => n.targetType === 'lesson' && n.targetId === summary.id);
  const draftsMap = new Map(
    snapshot.drafts.filter((d) => d.lessonId === summary.id).map((d) => [d.key, d.code]),
  );
  const missing = missingPrerequisites(summary, CONCEPTS, LESSONS, progressMap);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-line bg-surface p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-accent">
              <Link to={`/domain/${stage.id}`} className="hover:underline">
                {stage.title}
              </Link>{' '}
              · 第 {summary.order} 课 · ~{summary.minutes} 分钟
            </div>
            <h1 className="mt-1 text-2xl font-bold text-ink">{summary.title}</h1>
            <p className="mt-2 text-sm text-muted">{summary.lede}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                void copyLessonObsidianNote(summary.id)
                  .then(() => pushToast('已复制 Obsidian Markdown 笔记到剪贴板', 'success'))
                  .catch((e) => pushToast(String(e), 'error'))
              }
              className="rounded-lg border border-accent bg-accent-soft px-3 py-1.5 text-xs font-medium text-accent"
            >
              复制 Obsidian 笔记
            </button>
            <button
              type="button"
              onClick={() =>
                void downloadLessonObsidianNote(summary.id)
                  .then((name) => pushToast(`已下载 ${name}`, 'success'))
                  .catch((e: unknown) =>
                    pushToast(e instanceof Error ? e.message : String(e), 'error'),
                  )
              }
              className="rounded-lg border border-line bg-surface-elevated px-3 py-1.5 text-xs font-medium text-ink hover:border-accent"
            >
              下载 .md
            </button>
          </div>
        </div>

        {missing.length > 0 && (
          <div className="mt-4 rounded-xl border border-warn/40 bg-warn-soft px-4 py-2.5 text-xs text-warn">
            软前置提示：建议先看{' '}
            {missing.map((m, idx) => (
              <span key={m.id}>
                {idx > 0 && '、'}
                <Link to={`/learn/${m.id}`} className="font-semibold underline">
                  {m.title}
                </Link>
              </span>
            ))}
          </div>
        )}
      </section>

      {loadingBody ? (
        <div className="rounded-2xl border border-line bg-surface p-6 text-sm text-muted">
          正在加载课室交互模块...
        </div>
      ) : loadError ? (
        <div className="rounded-2xl border border-danger bg-danger-soft p-6 text-sm text-danger">
          课室模块加载失败：{loadError}
        </div>
      ) : body ? (
        <LessonRoom
          key={summary.id}
          summary={summary}
          stage={stage}
          body={body}
          progress={progress}
          skill={skill}
          note={note}
          draftsMap={draftsMap}
        />
      ) : (
        <>
          <section className="rounded-2xl border border-line bg-surface p-6">
            <div className="text-sm font-semibold text-ink">
              课程正文待编写（已在 108 课蓝图中注册）
            </div>
            <p className="mt-1 text-xs text-muted">
              可通过 <code>pnpm lesson:new {summary.id}</code> 生成该课标准模板并由{' '}
              <code>pnpm validate:lesson {summary.id}</code> 校验。
            </p>
          </section>
          <BlueprintOnlyNote
            key={`${summary.id}:${note?.version ?? 0}`}
            lessonId={summary.id}
            initialMarkdown={note?.markdown ?? ''}
          />
        </>
      )}
    </div>
  );
}
