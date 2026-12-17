import { useState } from 'react';
import type { SimulatorProps } from '@fullstack-lab/shared';

interface CommitNode {
  sha: string;
  parent: string | null;
  secondParent?: string;
  message: string;
  reachable: boolean;
}

interface GitState {
  mode: 'normal' | 'failure';
  commits: CommitNode[];
  mainSha: string;
  featureSha: string;
  headRef: 'main' | 'feature' | 'detached';
  detachedSha: string | null;
  reflog: string[];
}

function createInitialGitState(mode: 'normal' | 'failure'): GitState {
  if (mode === 'failure') {
    return {
      mode: 'failure',
      commits: [
        { sha: 'a1b2c3', parent: null, message: 'init repo & blueprint', reachable: true },
        { sha: 'd4e5f6', parent: 'a1b2c3', message: 'feat: auth middleware', reachable: true },
        {
          sha: '99dead',
          parent: 'd4e5f6',
          message: 'wip: local working commit (reset --hard lost)',
          reachable: false,
        },
      ],
      mainSha: 'd4e5f6',
      featureSha: '99dead',
      headRef: 'main',
      detachedSha: null,
      reflog: [
        'HEAD@{0}: reset --hard HEAD~1 (moved from 99dead to d4e5f6)',
        'HEAD@{1}: commit: wip: local working commit [99dead]',
        'HEAD@{2}: commit: feat: auth middleware [d4e5f6]',
      ],
    };
  }
  return {
    mode: 'normal',
    commits: [
      { sha: 'a1b2c3', parent: null, message: 'init repo', reachable: true },
      { sha: 'd4e5f6', parent: 'a1b2c3', message: 'feat: schema', reachable: true },
      { sha: 'f7e8d9', parent: 'd4e5f6', message: 'feat: search ui', reachable: true },
    ],
    mainSha: 'd4e5f6',
    featureSha: 'f7e8d9',
    headRef: 'feature',
    detachedSha: null,
    reflog: [
      'HEAD@{0}: commit on feature: feat: search ui [f7e8d9]',
      'HEAD@{1}: checkout -b feature [d4e5f6]',
    ],
  };
}

export default function GitDagSim({
  presetId,
  initialFailureMode,
  onSnapshotToNote,
}: SimulatorProps) {
  const startMode: 'normal' | 'failure' =
    initialFailureMode || presetId === 'git-detached-reset' ? 'failure' : 'normal';
  const [state, setState] = useState<GitState>(() => createInitialGitState(startMode));
  const [commitCounter, setCommitCounter] = useState(1);

  const headTargetSha =
    state.headRef === 'detached'
      ? state.detachedSha
      : state.headRef === 'main'
        ? state.mainSha
        : state.featureSha;

  const createCommitOnActiveBranch = () => {
    const newSha = `c${String(commitCounter).padStart(2, '0')}f8a`;
    setCommitCounter((c) => c + 1);
    setState((prev) => {
      const parentSha =
        prev.headRef === 'detached'
          ? prev.detachedSha
          : prev.headRef === 'main'
            ? prev.mainSha
            : prev.featureSha;
      const nextNode: CommitNode = {
        sha: newSha,
        parent: parentSha,
        message: `commit on ${prev.headRef} #${commitCounter}`,
        reachable: true,
      };
      return {
        ...prev,
        commits: [...prev.commits, nextNode],
        mainSha: prev.headRef === 'main' ? newSha : prev.mainSha,
        featureSha: prev.headRef === 'feature' ? newSha : prev.featureSha,
        detachedSha: prev.headRef === 'detached' ? newSha : prev.detachedSha,
        reflog: [`HEAD@{0}: commit (${prev.headRef}) -> ${newSha}`, ...prev.reflog].slice(0, 6),
      };
    });
  };

  const mergeFeatureIntoMain = () => {
    const mergeSha = `m${String(commitCounter).padStart(2, '0')}99b`;
    setCommitCounter((c) => c + 1);
    setState((prev) => ({
      ...prev,
      headRef: 'main',
      mainSha: mergeSha,
      commits: [
        ...prev.commits.map((c) => (c.sha === prev.featureSha ? { ...c, reachable: true } : c)),
        {
          sha: mergeSha,
          parent: prev.mainSha,
          secondParent: prev.featureSha,
          message: `Merge feature (${prev.featureSha}) into main`,
          reachable: true,
        },
      ],
      reflog: [`HEAD@{0}: merge feature into main -> ${mergeSha}`, ...prev.reflog].slice(0, 6),
    }));
  };

  const triggerHardReset = () => {
    setState((prev) => {
      const activeSha = prev.headRef === 'main' ? prev.mainSha : prev.featureSha;
      const activeCommit = prev.commits.find((c) => c.sha === activeSha);
      const parentSha = activeCommit?.parent;
      if (!parentSha) return prev;
      return {
        ...prev,
        mode: 'failure',
        mainSha: prev.headRef === 'main' ? parentSha : prev.mainSha,
        featureSha: prev.headRef === 'feature' ? parentSha : prev.featureSha,
        commits: prev.commits.map((c) => (c.sha === activeSha ? { ...c, reachable: false } : c)),
        reflog: [
          `HEAD@{0}: reset --hard HEAD~1 (moved ${activeSha} -> ${parentSha})`,
          ...prev.reflog,
        ].slice(0, 6),
      };
    });
  };

  const rescueFromReflog = () => {
    setState((prev) => {
      const lost = [...prev.commits].reverse().find((c) => !c.reachable);
      if (!lost) return prev;
      return {
        ...prev,
        mode: 'normal',
        headRef: 'feature',
        featureSha: lost.sha,
        commits: prev.commits.map((c) => (c.sha === lost.sha ? { ...c, reachable: true } : c)),
        reflog: [
          `HEAD@{0}: checkout -b rescue ${lost.sha} (recovered from reflog!)`,
          ...prev.reflog,
        ].slice(0, 6),
      };
    });
  };

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-elevated p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-xs text-accent">SIMULATOR · git-dag</span>
          <h4 className="text-sm font-bold text-ink">Git 提交快照 DAG 与 Reflog 救援模拟器</h4>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setState(createInitialGitState('normal'))}
            aria-pressed={state.mode === 'normal'}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              state.mode === 'normal'
                ? 'border-success bg-success-soft font-semibold text-success'
                : 'border-line bg-surface text-muted'
            }`}
          >
            常态分支创建与合并
          </button>
          <button
            type="button"
            onClick={() => setState(createInitialGitState('failure'))}
            aria-pressed={state.mode === 'failure'}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              state.mode === 'failure'
                ? 'border-danger bg-danger-soft font-semibold text-danger'
                : 'border-line bg-surface text-muted'
            }`}
          >
            故障注入：误 reset 丢提交
          </button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-2 rounded-lg border border-line bg-canvas p-3">
          <div className="text-xs text-muted">
            提交图与指针（分支只是指向 40 位 SHA 快照的轻指针）
          </div>
          <div className="space-y-1.5 font-mono text-xs">
            {state.commits.map((c) => {
              const badges: string[] = [];
              if (c.sha === state.mainSha) badges.push('main');
              if (c.sha === state.featureSha) badges.push('feature');
              if (c.sha === headTargetSha) badges.push(`HEAD→${state.headRef}`);
              return (
                <div
                  key={c.sha}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded border px-2.5 py-1.5 ${
                    c.reachable
                      ? 'border-line bg-surface text-ink'
                      : 'border-danger/60 bg-danger-soft text-danger'
                  }`}
                >
                  <div>
                    <span className="font-bold">{c.sha}</span>{' '}
                    <span className="text-muted">← {c.parent ?? 'ROOT'}</span>
                    {c.secondParent && <span className="text-muted"> + {c.secondParent}</span>}
                    <div className="text-muted">{c.message}</div>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {badges.map((b) => (
                      <span
                        key={b}
                        className="rounded bg-accent-soft px-1.5 py-0.5 text-xs font-semibold text-accent"
                      >
                        {b}
                      </span>
                    ))}
                    {!c.reachable && (
                      <span className="rounded bg-danger/20 px-1.5 py-0.5 text-xs font-semibold text-danger">
                        悬空 (仍在 .git)
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-2 rounded-lg border border-line bg-canvas p-3">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setState((prev) => ({ ...prev, headRef: 'main' }))}
              className="rounded border border-line bg-surface px-2 py-1 text-xs text-ink hover:border-accent"
            >
              checkout main
            </button>
            <button
              type="button"
              onClick={() => setState((prev) => ({ ...prev, headRef: 'feature' }))}
              className="rounded border border-line bg-surface px-2 py-1 text-xs text-ink hover:border-accent"
            >
              checkout feature
            </button>
            <button
              type="button"
              onClick={createCommitOnActiveBranch}
              className="rounded bg-accent px-2.5 py-1 text-xs font-medium text-canvas hover:bg-accent-hover"
            >
              git commit
            </button>
            <button
              type="button"
              onClick={mergeFeatureIntoMain}
              className="rounded border border-success px-2 py-1 text-xs text-success hover:bg-success-soft"
            >
              git merge feature
            </button>
            <button
              type="button"
              onClick={triggerHardReset}
              className="rounded border border-danger px-2 py-1 text-xs text-danger hover:bg-danger-soft"
            >
              git reset --hard HEAD~1
            </button>
            <button
              type="button"
              onClick={rescueFromReflog}
              className="rounded border border-warn px-2 py-1 text-xs text-warn hover:bg-warn-soft"
            >
              reflog 找回丢失提交
            </button>
          </div>

          <div className="text-xs font-semibold text-muted">本地 HEAD Reflog 记录：</div>
          <div aria-live="polite" className="space-y-1 font-mono text-xs text-ink">
            {state.reflog.map((entry, idx) => (
              <div key={`${idx}-${entry}`}>{entry}</div>
            ))}
          </div>
        </div>
      </div>

      {onSnapshotToNote && (
        <button
          type="button"
          onClick={() =>
            onSnapshotToNote(
              [
                '- 模拟器：`git-dag`',
                `- HEAD 状态：\`${state.headRef}\` (${headTargetSha ?? 'none'})，main=\`${state.mainSha}\`，feature=\`${state.featureSha}\``,
                `- 最新 reflog：\`${state.reflog[0] ?? ''}\``,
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
