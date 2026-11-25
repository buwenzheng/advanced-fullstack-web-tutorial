import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { SqlActivity } from '../../../course/schema';
import { executeSqlChecks } from '../../../engine/sql/runner';
import type { QueryOutcome } from '../../../engine/sql/index';
import type { RunResult } from '../../../engine/runner/protocol';
import { CodeView } from '../CodeView';
import { readDraft, writeDraft } from '../drafts';
import { InlineText } from '../InlineText';
import type { ActivityProps } from './types';

const CodeEditor = lazy(() => import('../CodeEditor'));

export function SqlExercise({
  activity,
  status,
  lessonId,
  record,
  announce,
}: ActivityProps<SqlActivity>) {
  const draftKey = `${lessonId}:${activity.id}`;
  const [query, setQuery] = useState(() => readDraft(draftKey) ?? activity.starter);
  const [result, setResult] = useState<(RunResult & { preview?: QueryOutcome }) | null>(null);
  const [running, setRunning] = useState(false);
  const [hints, setHints] = useState(0);
  const [showSolution, setShowSolution] = useState(false);
  const failedRuns = status.attempts.filter((attempt) => attempt.outcome !== 'correct').length;

  const runSeqRef = useRef(0);
  useEffect(() => {
    return () => {
      runSeqRef.current += 1;
    };
  }, []);

  const updateQuery = (next: string) => {
    setQuery(next);
    writeDraft(draftKey, next);
  };

  const run = async () => {
    const seq = ++runSeqRef.current;
    setRunning(true);
    const outcome = await executeSqlChecks(query, activity.checks, activity.schemaSummary);
    if (runSeqRef.current !== seq) return;
    setRunning(false);
    setResult(outcome);
    const passed = outcome.ok && outcome.results.length > 0;
    if (passed) announce('SQL 断言全部通过！已通过真实 SQLite 引擎验证。', 'success');
    record({ outcome: passed ? 'correct' : 'incorrect', response: query.slice(0, 4000) });
  };

  const editorFallback = (
    <textarea
      aria-label="SQL 编辑器"
      spellCheck={false}
      value={query}
      onChange={(event) => updateQuery(event.target.value)}
    />
  );

  return (
    <>
      <p className="learn-prompt">
        <InlineText text={activity.prompt} />
      </p>
      <div className="sql-schemas" aria-label="数据表结构">
        {activity.schemaSummary.map((table) => (
          <div className="sql-schema-chip" key={table.table}>
            <strong>{table.table}</strong>
            <span>({table.columns.join(', ')})</span>
          </div>
        ))}
      </div>
      <div className="code-editor">
        <div className="code-editor__bar">
          <span>query.sql</span>
          <span>SQLite WASM（sql.js）真实数据库引擎 · 离线运行</span>
        </div>
        <Suspense fallback={editorFallback}>
          <CodeEditor value={query} onChange={updateQuery} language="sql" ariaLabel="SQL 编辑器" />
        </Suspense>
        <div className="code-editor__foot">
          <div className="learn-actions learn-actions--tight">
            <button
              className="btn btn--primary btn--sm"
              type="button"
              disabled={running}
              onClick={() => void run()}
            >
              {running ? '执行 SQL 中...' : '运行 SQL 验证'}
            </button>
            <button
              className="btn btn--ghost btn--sm"
              type="button"
              disabled={hints >= activity.hints.length}
              onClick={() => setHints((count) => count + 1)}
            >
              {hints >= activity.hints.length
                ? '提示已全部显示'
                : `显示提示（${hints}/${activity.hints.length}）`}
            </button>
            <button
              className="btn btn--ghost btn--sm"
              type="button"
              onClick={() => {
                updateQuery(activity.starter);
                setResult(null);
              }}
            >
              恢复起始 SQL
            </button>
            {(hints > 0 || failedRuns > 0 || status.done) && (
              <button
                className="btn btn--ghost btn--sm"
                type="button"
                onClick={() => setShowSolution((open) => !open)}
              >
                {showSolution ? '收起参考 SQL' : '看参考 SQL'}
              </button>
            )}
          </div>
          <span className="tiny muted">支持标准 SQLite：JOIN / GROUP BY / COALESCE / 子查询</span>
        </div>
      </div>

      {result?.preview && result.preview.columns.length > 0 ? (
        <div
          className="tbl-wrap sql-preview"
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- 可滚动表格容器需键盘聚焦
          tabIndex={0}
          role="region"
          aria-label="首个数据集查询预览"
        >
          <table className="tbl">
            <thead>
              <tr>
                {result.preview.columns.map((col) => (
                  <th key={col} scope="col">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {result.preview.rows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {result.preview!.columns.map((col) => (
                    <td key={col}>
                      {row[col] === null || row[col] === undefined ? (
                        <span className="muted">NULL</span>
                      ) : (
                        String(row[col])
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {hints > 0 ? (
        <ol className="learn-hints" aria-label="提示">
          {activity.hints.slice(0, hints).map((hint, index) => (
            <li key={index}>{hint}</li>
          ))}
        </ol>
      ) : null}

      {showSolution ? (
        <div className="learn-solution">
          <CodeView code={activity.solution} lang="sql" caption="参考查询" />
        </div>
      ) : null}

      {result ? (
        <ul className="test-list" aria-live="polite">
          {result.results.map((item, index) => (
            <li
              className={`test-item ${item.ok ? 'is-pass' : 'is-fail'}`}
              key={`${index}:${item.name}`}
            >
              <span className="test-item__icon" aria-hidden="true">
                {item.ok ? '✓' : '✕'}
              </span>
              <div>
                <span className="test-item__name">
                  {item.ok ? '通过：' : '未通过：'}
                  {item.name}
                </span>
                {item.error ? <span className="test-item__msg">{item.error}</span> : null}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
