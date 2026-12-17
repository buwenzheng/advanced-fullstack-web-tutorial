import { useMemo, useState } from 'react';
import type { SimulatorProps } from '@fullstack-lab/shared';

type QueryStrategy = 'fts5-bm25' | 'btree-leftmost' | 'like-leading-wildcard';

interface SampleDoc {
  id: number;
  title: string;
  body: string;
}

const SAMPLE_CORPUS: SampleDoc[] = [
  {
    id: 1,
    title: 'SQLite FTS5 Inverted Index',
    body: 'inverted index avoids full table scan with bm25 ranking',
  },
  {
    id: 2,
    title: 'B+Tree Composite Index',
    body: 'leftmost prefix rule optimizes range query and equality',
  },
  {
    id: 3,
    title: 'Hybrid RAG Retrieval',
    body: 'combine fts5 bm25 keyword score with vector similarity',
  },
  {
    id: 4,
    title: 'Parameterize SQL Queries',
    body: 'never concatenate untrusted strings into sql templates',
  },
];

const POSTING_LIST: Record<string, number[]> = {
  bm25: [1, 3],
  fts5: [1, 3],
  inverted: [1],
  index: [1, 2],
  sql: [4],
};

export default function QueryPlanSim({
  presetId,
  initialFailureMode,
  onSnapshotToNote,
}: SimulatorProps) {
  const startStrategy: QueryStrategy =
    initialFailureMode || presetId === 'plan-seq-scan' ? 'like-leading-wildcard' : 'fts5-bm25';
  const [strategy, setStrategy] = useState<QueryStrategy>(startStrategy);
  const [rowCount, setRowCount] = useState<10000 | 100000>(100000);
  const [searchTerm, setSearchTerm] = useState('bm25');

  const analysis = useMemo(() => {
    const term = searchTerm.trim().toLowerCase() || 'bm25';
    const hits = POSTING_LIST[term] ?? [];

    if (strategy === 'like-leading-wildcard') {
      return {
        isFailure: true,
        planSummary: `SCAN TABLE docs (~${rowCount.toLocaleString()} rows checked)`,
        scannedRows: rowCount,
        latencyMs: rowCount === 100000 ? 410 : 45,
        sqlPreview: `SELECT id, title FROM docs WHERE body LIKE '%${term}%';`,
        why: '前导 % 通配符破坏了 B+ 树的字典序前缀特性，数据库被迫逐行解码文本并全表扫描。',
        postingHits: hits,
      };
    }

    if (strategy === 'btree-leftmost') {
      return {
        isFailure: false,
        planSummary: 'SEARCH docs USING INDEX idx_tenant_created (tenant_id=? AND created_at>?)',
        scannedRows: Math.max(12, Math.round(rowCount * 0.004)),
        latencyMs: 2.1,
        sqlPreview: `SELECT id, title FROM docs WHERE tenant_id = 42 AND created_at >= '2026-01-01';`,
        why: '满足联合索引最左前缀（tenant_id 在前且为等值条件），B+ 树直接二分定位叶子页范围。',
        postingHits: hits,
      };
    }

    return {
      isFailure: false,
      planSummary: `SCAN docs_fts VIRTUAL TABLE INDEX 0:fulltext (${hits.length || 2} posting entries -> BM25 sort)`,
      scannedRows: Math.max(2, hits.length * Math.round(rowCount / 25000)),
      latencyMs: 1.4,
      sqlPreview: `SELECT d.id, d.title, bm25(docs_fts) AS rank FROM docs_fts JOIN docs d ON d.id = docs_fts.rowid WHERE docs_fts MATCH '${term}' ORDER BY rank;`,
      why: 'FTS5 倒排表提前把每个词映射为有序 docId 列表（Posting List），查询 O(命中文档数) 并按 BM25 词频逆文档频率打分。',
      postingHits: hits,
    };
  }, [rowCount, searchTerm, strategy]);

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-elevated p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-xs text-accent">SIMULATOR · query-plan</span>
          <h4 className="text-sm font-bold text-ink">SQL 索引、执行计划与 FTS5 倒排表对比器</h4>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setStrategy('fts5-bm25')}
            aria-pressed={strategy === 'fts5-bm25'}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              strategy === 'fts5-bm25'
                ? 'border-success bg-success-soft font-semibold text-success'
                : 'border-line bg-surface text-muted'
            }`}
          >
            常态：FTS5 倒排 + BM25
          </button>
          <button
            type="button"
            onClick={() => setStrategy('btree-leftmost')}
            aria-pressed={strategy === 'btree-leftmost'}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              strategy === 'btree-leftmost'
                ? 'border-accent bg-accent-soft font-semibold text-accent'
                : 'border-line bg-surface text-muted'
            }`}
          >
            B+ 树最左前缀
          </button>
          <button
            type="button"
            onClick={() => setStrategy('like-leading-wildcard')}
            aria-pressed={strategy === 'like-leading-wildcard'}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              strategy === 'like-leading-wildcard'
                ? 'border-danger bg-danger-soft font-semibold text-danger'
                : 'border-line bg-surface text-muted'
            }`}
          >
            故障注入：%keyword% 全表扫描
          </button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-2 rounded-lg border border-line bg-canvas p-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label htmlFor="qp-rows" className="text-muted">
              数据规模：
            </label>
            <select
              id="qp-rows"
              value={rowCount}
              onChange={(e) => setRowCount(Number(e.target.value) as 10000 | 100000)}
              className="rounded border border-line bg-surface px-2 py-1 text-xs text-ink"
            >
              <option value={10000}>10,000 行</option>
              <option value={100000}>100,000 行</option>
            </select>
            <label htmlFor="qp-term" className="text-muted">
              检索词：
            </label>
            <input
              id="qp-term"
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-28 rounded border border-line bg-surface px-2 py-1 font-mono text-xs text-ink"
            />
          </div>

          {/* 长 SQL 会横向滚动，需要进入 Tab 顺序，键盘用户才能左右查看。 */}
          <pre
            /* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- 可滚动区域需要键盘焦点 */
            tabIndex={0}
            aria-label="当前查询计划 SQL"
            className="overflow-x-auto rounded bg-surface p-2 font-mono text-xs text-ink"
          >
            {analysis.sqlPreview}
          </pre>

          <div
            className={`rounded border p-2.5 text-xs ${
              analysis.isFailure
                ? 'border-danger/60 bg-danger-soft text-danger'
                : 'border-success/60 bg-success-soft text-success'
            }`}
          >
            <div className="font-mono font-semibold">{analysis.planSummary}</div>
            <p className="mt-1 text-ink">{analysis.why}</p>
          </div>
        </div>

        <div className="space-y-2 rounded-lg border border-line bg-canvas p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted">扫描行数与预估耗时</span>
            <span
              className={analysis.isFailure ? 'font-bold text-danger' : 'font-bold text-success'}
            >
              {analysis.scannedRows.toLocaleString()} 行 · {analysis.latencyMs} ms
            </span>
          </div>
          <div className="text-xs font-semibold text-muted">示例语料倒排表（Token → DocIDs）</div>
          <div className="space-y-1 font-mono text-xs">
            {Object.entries(POSTING_LIST).map(([token, docIds]) => (
              <div
                key={token}
                className={`flex items-center justify-between rounded px-2 py-1 ${
                  token === searchTerm.trim().toLowerCase()
                    ? 'border border-accent bg-accent-soft text-accent'
                    : 'bg-surface text-ink'
                }`}
              >
                <span>"{token}"</span>
                <span>[{docIds.join(', ')}]</span>
              </div>
            ))}
          </div>
          <div className="text-xs text-muted">
            命中文档预览：
            {analysis.postingHits.length > 0
              ? SAMPLE_CORPUS.filter((d) => analysis.postingHits.includes(d.id))
                  .map((d) => `#${d.id} ${d.title}`)
                  .join('；')
              : '样本倒排表未命中该词（可尝试 bm25 / fts5 / inverted / index）'}
          </div>
        </div>
      </div>

      {onSnapshotToNote && (
        <button
          type="button"
          onClick={() =>
            onSnapshotToNote(
              [
                '- 模拟器：`query-plan`',
                `- 策略：\`${strategy}\` (${rowCount.toLocaleString()} 行)`,
                `- 执行计划：\`${analysis.planSummary}\`（扫描 ${analysis.scannedRows.toLocaleString()} 行，${analysis.latencyMs} ms）`,
                `- 结论：${analysis.why}`,
              ].join('\n'),
            )
          }
          className="rounded-lg border border-accent px-3 py-1 text-xs font-medium text-accent hover:bg-accent-soft"
        >
          记录模拟快照到 Obsidian 笔记
        </button>
      )}
    </div>
  );
}
