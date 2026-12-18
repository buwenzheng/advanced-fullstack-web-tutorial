export function DsaModeHeader({
  title,
  mode,
  normalLabel,
  failureLabel,
  onSelectMode,
  showPressed,
}: {
  title: string;
  mode: 'normal' | 'failure';
  normalLabel: string;
  failureLabel: string;
  onSelectMode: (next: 'normal' | 'failure') => void;
  showPressed?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h4 className="text-sm font-bold text-ink">{title}</h4>
      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={() => onSelectMode('normal')}
          {...(showPressed ? { 'aria-pressed': mode === 'normal' } : {})}
          className={`rounded-lg border px-2.5 py-1 text-xs ${
            mode === 'normal'
              ? 'border-success bg-success-soft font-semibold text-success'
              : 'border-line bg-surface text-muted'
          }`}
        >
          {normalLabel}
        </button>
        <button
          type="button"
          onClick={() => onSelectMode('failure')}
          {...(showPressed ? { 'aria-pressed': mode === 'failure' } : {})}
          className={`rounded-lg border px-2.5 py-1 text-xs ${
            mode === 'failure'
              ? 'border-danger bg-danger-soft font-semibold text-danger'
              : 'border-line bg-surface text-muted'
          }`}
        >
          {failureLabel}
        </button>
      </div>
    </div>
  );
}

export function DsaSnapshotButton({
  onSnapshotToNote,
  buildMarkdown,
}: {
  onSnapshotToNote?: ((markdownSnippet: string) => void) | undefined;
  buildMarkdown: () => string;
}) {
  if (!onSnapshotToNote) return null;
  return (
    <button
      type="button"
      onClick={() => onSnapshotToNote(buildMarkdown())}
      className="rounded-lg border border-accent px-3 py-1 text-xs font-medium text-accent hover:bg-accent-soft"
    >
      记录模拟快照到 Obsidian 笔记
    </button>
  );
}
