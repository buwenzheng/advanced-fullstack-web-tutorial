import { useState } from 'react';
import type { SqlActivity } from '@fullstack-lab/shared';
import { CodeBlockView } from '@/components/editor/CodeBlockView';
import { CodeEditor } from '@/components/editor/CodeEditor';
import { runSqlInWorker } from '@/engine/sql/runner';
import type { SqlRunResult } from '@/engine/types';
import { saveCodeDraft } from '@/storage/db';

export function SqlActivityView({
  lessonId,
  activity,
  savedSql,
  onAttempt,
  onSnapshotToNote,
}: {
  lessonId: string;
  activity: SqlActivity;
  savedSql?: string;
  onAttempt: (outcome: 'correct' | 'wrong') => void;
  onSnapshotToNote: (title: string, markdown: string) => void;
}) {
  const [sqlText, setSqlText] = useState(savedSql ?? activity.starter);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<SqlRunResult | null>(null);
  const [hintsShown, setHintsShown] = useState(0);
  const [showSolution, setShowSolution] = useState(false);

  const handleChange = (next: string) => {
    setSqlText(next);
    void saveCodeDraft({
      lessonId,
      activityId: activity.id,
      lang: 'sql',
      code: next,
    });
  };

  const handleRun = async () => {
    setRunning(true);
    try {
      const res = await runSqlInWorker(sqlText, activity.checks);
      setResult(res);
      onAttempt(res.ok ? 'correct' : 'wrong');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm leading-relaxed text-ink">{activity.prompt}</p>
        {activity.fts5 && (
          <span className="rounded bg-accent-soft px-2 py-0.5 font-mono text-xs text-accent">
            SQLite FTS5 / BM25 引擎
          </span>
        )}
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {activity.schemaSummary.map((tbl) => (
          <div
            key={tbl.table}
            className="rounded-xl border border-line bg-surface-elevated p-3 text-xs"
          >
            <div className="font-mono font-bold text-accent">表：{tbl.table}</div>
            <div className="mt-1 font-mono text-muted">{tbl.columns.join(', ')}</div>
          </div>
        ))}
      </div>

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            handleChange(activity.starter);
            setResult(null);
          }}
          className="rounded-lg border border-line px-2.5 py-1 text-xs text-muted hover:text-ink"
        >
          恢复初始 SQL
        </button>
        <button
          type="button"
          onClick={() =>
            onSnapshotToNote(activity.title, `\`\`\`sql\n${sqlText.trimEnd()}\n\`\`\``)
          }
          className="rounded-lg border border-accent/60 px-2.5 py-1 text-xs text-accent hover:bg-accent-soft"
        >
          写入笔记快照
        </button>
      </div>

      <CodeEditor
        value={sqlText}
        lang="sql"
        onChange={handleChange}
        ariaLabel={`${activity.title} SQL 编辑器`}
      />

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={running}
          onClick={() => void handleRun()}
          className="rounded-lg bg-accent px-4 py-1.5 text-xs font-semibold text-canvas hover:bg-accent-hover disabled:opacity-50"
        >
          {running ? 'SQLite 执行中...' : '在真实 SQLite 引擎运行'}
        </button>
        <button
          type="button"
          disabled={hintsShown >= activity.hints.length}
          onClick={() => setHintsShown((h) => Math.min(activity.hints.length, h + 1))}
          className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:text-ink disabled:opacity-40"
        >
          解锁提示 ({hintsShown}/{activity.hints.length})
        </button>
        <button
          type="button"
          onClick={() => setShowSolution((s) => !s)}
          className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:text-ink"
        >
          {showSolution ? '隐藏参考 SQL' : '对照参考 SQL'}
        </button>
      </div>

      {hintsShown > 0 && (
        <div className="space-y-1.5 rounded-xl border border-accent/40 bg-accent-soft p-3 text-xs text-ink">
          {activity.hints.slice(0, hintsShown).map((hint, i) => (
            <div key={i}>
              <strong className="text-accent">提示 {i + 1}：</strong>
              {hint}
            </div>
          ))}
        </div>
      )}

      {result && (
        <div
          role="status"
          className={`space-y-2 rounded-xl border p-3.5 text-xs ${
            result.ok
              ? 'border-success bg-success-soft text-success'
              : 'border-danger bg-danger-soft text-danger'
          }`}
        >
          <div className="font-bold">
            {result.ok
              ? `全部数据集通过！(${result.durationMs}ms)`
              : `SQL 检查未通过 (${result.durationMs}ms)`}
          </div>
          {result.error && <div className="text-ink">{result.error}</div>}
          {result.report.results.map((item) => (
            <div key={item.name} className="rounded-lg border border-line bg-canvas p-2.5 text-ink">
              <div className={item.passed ? 'font-bold text-success' : 'font-bold text-danger'}>
                {item.passed ? '✓' : '✗'} {item.name}
              </div>
              {!item.passed && item.error && <div className="mt-1 text-danger">{item.error}</div>}
              {!item.passed && (
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <div>
                    <div className="text-muted">预期结果行：</div>
                    <pre className="mt-1 overflow-x-auto font-mono text-xs">
                      {JSON.stringify(item.expectedRows, null, 2)}
                    </pre>
                  </div>
                  {item.actualRows && (
                    <div>
                      <div className="text-muted">实际返回行：</div>
                      <pre className="mt-1 overflow-x-auto font-mono text-xs">
                        {JSON.stringify(item.actualRows, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showSolution && <CodeBlockView code={activity.solution} lang="sql" caption="参考 SQL" />}
    </div>
  );
}
