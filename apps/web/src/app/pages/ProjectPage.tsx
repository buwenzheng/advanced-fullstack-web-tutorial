import { useState } from 'react';
import { Link } from 'react-router';
import { CAPSTONE, LESSON_MAP } from '@/course/catalog';
import { saveAdrRecord } from '@/storage/db';
import { useLearningSnapshot } from '@/storage/hooks';
import { useToast } from '../components/toast-context';

export function ProjectPage() {
  const { snapshot } = useLearningSnapshot();
  const { pushToast } = useToast();
  const adrMap = new Map(snapshot.adrs.map((a) => [a.milestoneId, a]));

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-line bg-surface p-6">
        <h1 className="text-2xl font-bold text-ink">{CAPSTONE.title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">{CAPSTONE.summary}</p>
      </section>

      <div className="space-y-4">
        {CAPSTONE.milestones.map((m) => {
          const saved = adrMap.get(m.id);
          return (
            <MilestoneCard
              key={`${m.id}:${saved?.version ?? 0}`}
              milestone={m}
              savedAdr={saved}
              onSave={async (draft) => {
                await saveAdrRecord(draft);
                pushToast(`已保存「${m.title}」的 ADR 与验收记录`, 'success');
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

function MilestoneCard({
  milestone,
  savedAdr,
  onSave,
}: {
  milestone: (typeof CAPSTONE.milestones)[number];
  savedAdr: ReturnType<typeof useLearningSnapshot>['snapshot']['adrs'][number] | undefined;
  onSave: (draft: {
    milestoneId: string;
    chosen: string;
    tradeoffRejected: string;
    evolutionTrigger: string;
    checkedItems: string[];
    evidenceSummary: string;
  }) => Promise<void>;
}) {
  const [chosen, setChosen] = useState(savedAdr?.chosen ?? '');
  const [tradeoffRejected, setTradeoffRejected] = useState(savedAdr?.tradeoffRejected ?? '');
  const [evolutionTrigger, setEvolutionTrigger] = useState(savedAdr?.evolutionTrigger ?? '');
  const [checkedItems, setCheckedItems] = useState<string[]>(savedAdr?.checkedItems ?? []);
  const [evidenceSummary, setEvidenceSummary] = useState(savedAdr?.evidenceSummary ?? '');

  const toggleItem = (item: string) => {
    setCheckedItems((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item],
    );
  };

  return (
    <section className="rounded-2xl border border-line bg-surface p-6">
      <h2 className="text-lg font-bold text-ink">{milestone.title}</h2>
      <p className="mt-1 text-sm text-muted">{milestone.deliverable}</p>
      {milestone.localScaffoldNote && (
        <div className="mt-2 rounded-lg bg-warn-soft px-3 py-1.5 text-xs text-warn">
          本地实操脚手架：{milestone.localScaffoldNote}
        </div>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="space-y-2 rounded-xl border border-line bg-surface-elevated p-4">
          <div className="text-xs font-semibold text-ink">功能与安全验收清单</div>
          {milestone.checklist.map((item) => (
            <label key={item} className="flex cursor-pointer items-start gap-2 text-xs text-ink">
              <input
                type="checkbox"
                checked={checkedItems.includes(item)}
                onChange={() => toggleItem(item)}
                className="mt-0.5"
              />
              <span>{item}</span>
            </label>
          ))}
          <div className="pt-2 text-xs text-muted">
            关联课程：
            {milestone.lessons.map((lid, idx) => {
              const l = LESSON_MAP.get(lid);
              return (
                <span key={lid}>
                  {idx > 0 && ' · '}
                  <Link to={`/learn/${lid}`} className="text-accent hover:underline">
                    {l?.title ?? lid}
                  </Link>
                </span>
              );
            })}
          </div>
        </div>

        <div className="space-y-2.5 rounded-xl border border-line bg-surface-elevated p-4">
          <div className="text-xs font-semibold text-accent">
            3 行轻量 ADR（{milestone.adrPrompt.decisionFocus}）
          </div>
          <input
            type="text"
            value={chosen}
            onChange={(e) => setChosen(e.target.value)}
            aria-label={`${milestone.title}：选择了什么方案`}
            placeholder="1. 我选择了什么方案？"
            className="w-full rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-ink"
          />
          <input
            type="text"
            value={tradeoffRejected}
            onChange={(e) => setTradeoffRejected(e.target.value)}
            aria-label={`${milestone.title}：拒绝了什么替代方案`}
            placeholder={`2. ${milestone.adrPrompt.rejectedAlternativeHint}`}
            className="w-full rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-ink"
          />
          <input
            type="text"
            value={evolutionTrigger}
            onChange={(e) => setEvolutionTrigger(e.target.value)}
            aria-label={`${milestone.title}：触发架构演进的边界条件`}
            placeholder={`3. ${milestone.adrPrompt.evolutionTriggerHint}`}
            className="w-full rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-ink"
          />
          <textarea
            rows={2}
            value={evidenceSummary}
            onChange={(e) => setEvidenceSummary(e.target.value)}
            aria-label={`${milestone.title}：本地实操验证输出摘要`}
            placeholder="本地实操/验证输出摘要（导出 Obsidian 时自动归档）"
            className="w-full rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-ink"
          />
          <button
            type="button"
            onClick={() =>
              void onSave({
                milestoneId: milestone.id,
                chosen,
                tradeoffRejected,
                evolutionTrigger,
                checkedItems,
                evidenceSummary,
              })
            }
            className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-canvas hover:bg-accent-hover"
          >
            保存 ADR 与验收状态
          </button>
        </div>
      </div>
    </section>
  );
}
