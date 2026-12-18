import { useState } from 'react';
import { Link } from 'react-router';
import { LESSON_MAP } from '@/course/catalog';
import { CAPSTONE } from '@/course/catalog-extras';
import { saveAdrRecord } from '@/storage/db';
import { useLearningSnapshot } from '@/storage/hooks';
import { useToast } from '../components/toast-context';

const SCAFFOLD_DOWNLOADS: Record<string, { label: string; href: string }[]> = {
  'm1-foundation-network': [
    { label: '下载 M1 说明', href: './scaffolds/m1-foundation-network.md' },
    { label: '下载 pre-commit 示例', href: './scaffolds/m1-pre-commit.sample' },
  ],
  'm2-frontend-streaming': [
    { label: '下载 M2 说明', href: './scaffolds/m2-frontend-streaming.md' },
  ],
  'm3-dsa-engine': [{ label: '下载 M3 说明', href: './scaffolds/m3-dsa-engine.md' }],
  'm4-storage-search-cache': [
    { label: '下载 M4 说明', href: './scaffolds/m4-storage-search-cache.md' },
  ],
  'm5-reliable-secure-api': [
    { label: '下载 M5 说明', href: './scaffolds/m5-reliable-secure-api.md' },
  ],
  'm6-observability-devops': [
    { label: '下载 M6 说明', href: './scaffolds/m6-observability-devops.md' },
    { label: '下载 Dockerfile 模板', href: './scaffolds/m6-Dockerfile.sample' },
    { label: '下载 Nginx 模板', href: './scaffolds/m6-nginx.conf.sample' },
    { label: '下载 CI 清单', href: './scaffolds/m6-ci-checklist.md' },
  ],
  'm7-distributed-scale': [{ label: '下载 M7 说明', href: './scaffolds/m7-distributed-scale.md' }],
  'm8-rag-agent-mcp': [{ label: '下载 M8 说明', href: './scaffolds/m8-rag-agent-mcp.md' }],
};

export function ProjectPage() {
  const { snapshot } = useLearningSnapshot();
  const { pushToast } = useToast();
  const adrMap = new Map(snapshot.adrs.map((a) => [a.milestoneId, a]));

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-line bg-surface p-6">
        <h1 className="text-2xl font-bold text-ink">{CAPSTONE.title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">{CAPSTONE.summary}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a
            href="./scaffolds/README.md"
            download
            className="rounded-lg border border-accent px-3 py-1.5 text-xs font-medium text-accent hover:bg-accent-soft"
          >
            下载脚手架总说明
          </a>
          <a
            href="./scaffolds/adr-template.md"
            download
            className="rounded-lg border border-accent px-3 py-1.5 text-xs font-medium text-accent hover:bg-accent-soft"
          >
            下载 3 行 ADR 模板
          </a>
        </div>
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
      {(SCAFFOLD_DOWNLOADS[milestone.id] ?? []).length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {(SCAFFOLD_DOWNLOADS[milestone.id] ?? []).map((item) => (
            <a
              key={item.href}
              href={item.href}
              download
              className="rounded-lg border border-line bg-surface-elevated px-2.5 py-1 text-xs text-ink hover:border-accent hover:text-accent"
            >
              {item.label}
            </a>
          ))}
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
