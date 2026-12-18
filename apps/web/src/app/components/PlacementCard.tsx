import { useEffect, useState } from 'react';
import { isLessonDone } from '@fullstack-lab/shared/learning';
import type { LessonProgressRecord, StageId, StagePlacement } from '@fullstack-lab/shared';
import { LESSON_MAP } from '@/course/catalog';
import { loadStagePlacement } from '@/course/catalog-extras';
import { markLessonsPlacedOut } from '@/storage/db';
import { useToast } from './toast-context';

export function PlacementCard({
  stageId,
  progressMap,
  onClose,
}: {
  stageId: StageId;
  progressMap: Map<string, LessonProgressRecord>;
  onClose: () => void;
}) {
  const { pushToast } = useToast();
  const [placement, setPlacement] = useState<StagePlacement | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [summaryMsg, setSummaryMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void loadStagePlacement(stageId)
      .then((res) => {
        if (active) setPlacement(res);
      })
      .catch(() => {
        if (active) setLoadError(true);
      });
    return () => {
      active = false;
    };
  }, [stageId]);

  const handleSubmit = async () => {
    if (!placement) return;
    if (placement.questions.some((q) => !answers[q.id])) {
      pushToast('请先完成本阶段全部摸底诊断题', 'info');
      return;
    }

    const passedQuestions = placement.questions.filter((q) => answers[q.id] === q.answer);
    const correctCount = passedQuestions.length;
    setSubmitted(true);

    if (correctCount < placement.passThreshold) {
      const msg = `答对 ${correctCount}/${placement.questions.length}（需答对至少 ${placement.passThreshold} 题才可跳级），建议逐节补齐薄弱基础。`;
      setSummaryMsg(msg);
      pushToast(msg, 'error');
      return;
    }

    const toPlaceIds = new Set<string>();
    for (const q of passedQuestions) {
      for (const lid of q.coversLessons) {
        if (!isLessonDone(progressMap.get(lid))) {
          toPlaceIds.add(lid);
        }
      }
    }

    const items = [...toPlaceIds]
      .map((lid) => LESSON_MAP.get(lid))
      .filter((l): l is NonNullable<typeof l> => Boolean(l))
      .map((l) => ({ lessonId: l.id, conceptId: l.concept }));

    if (items.length > 0) {
      await markLessonsPlacedOut(items);
      const msg = `已通过摸底诊断（${correctCount}/${placement.questions.length}），${items.length} 节对应基础课已标记通过并加入复习队列`;
      setSummaryMsg(msg);
      pushToast(msg, 'success');
    } else {
      const msg = `已通过摸底诊断（${correctCount}/${placement.questions.length}），对应基础课此前均已完成`;
      setSummaryMsg(msg);
      pushToast(msg, 'info');
    }
  };

  const handleRetry = () => {
    setAnswers({});
    setSubmitted(false);
    setSummaryMsg(null);
  };

  return (
    <div className="mt-5 rounded-xl border border-accent/50 bg-surface-elevated p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-ink">阶段入门摸底诊断（Placement Check）</h2>
          <p className="mt-1 text-xs text-muted">
            完成本阶段核心判断与排障诊断题；答对达标后，你已掌握题组对应的基础课时会自动标记为“摸底通过”并排入隔天交错复习队列。
          </p>
        </div>
        {placement && (
          <span className="rounded bg-accent-soft px-2 py-0.5 font-mono text-xs text-accent">
            达标线：{placement.passThreshold} / {placement.questions.length}
          </span>
        )}
      </div>

      {loadError && <p className="mt-3 text-xs text-danger">摸底题加载失败，请刷新页面后重试。</p>}
      {!loadError && !placement && (
        <p className="mt-3 text-xs text-muted">正在加载本阶段摸底诊断题...</p>
      )}

      {placement && (
        <div className="mt-4 space-y-4">
          {placement.questions.map((q, idx) => {
            const selectedId = answers[q.id];
            const selectedOpt = q.options.find((o) => o.id === selectedId);
            const isCorrect = selectedId === q.answer;
            return (
              <fieldset
                key={q.id}
                className="rounded-lg border border-line bg-surface p-3.5 text-xs"
              >
                <legend className="px-1 font-semibold text-ink">
                  第 {idx + 1} 题 · {q.prompt}
                </legend>
                {q.code && (
                  <pre className="mt-2 overflow-x-auto rounded border border-line bg-canvas p-2 font-mono text-xs text-ink">
                    {q.code}
                  </pre>
                )}
                <div className="mt-2.5 space-y-1.5">
                  {q.options.map((opt) => {
                    const inputId = `placement-${q.id}-${opt.id}`;
                    const checked = selectedId === opt.id;
                    return (
                      <label
                        key={opt.id}
                        htmlFor={inputId}
                        className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2 transition-colors ${
                          checked ? 'border-accent bg-accent-soft' : 'border-line bg-canvas'
                        }`}
                      >
                        <input
                          id={inputId}
                          type="radio"
                          name={`placement-${q.id}`}
                          value={opt.id}
                          checked={checked}
                          disabled={submitted}
                          onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: opt.id }))}
                          className="mt-0.5"
                        />
                        <span className="text-ink">{opt.label}</span>
                      </label>
                    );
                  })}
                </div>
                {submitted && selectedOpt && (
                  <div
                    className={`mt-2.5 rounded-lg border p-2 ${
                      isCorrect
                        ? 'border-success/50 bg-success-soft text-success'
                        : 'border-danger/50 bg-danger-soft text-danger'
                    }`}
                  >
                    <strong>{isCorrect ? '诊断通过：' : '仍需巩固：'}</strong>
                    {selectedOpt.feedback}
                  </div>
                )}
              </fieldset>
            );
          })}

          {summaryMsg && (
            <div className="rounded-lg border border-line bg-canvas p-3 text-xs text-ink">
              {summaryMsg}
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:text-ink"
            >
              关闭
            </button>
            {submitted ? (
              <button
                type="button"
                onClick={handleRetry}
                className="rounded-lg border border-accent px-3.5 py-1.5 text-xs font-semibold text-accent hover:bg-accent-soft"
              >
                重新作答
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSubmit()}
                className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-semibold text-canvas hover:bg-accent-hover"
              >
                提交摸底诊断
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
