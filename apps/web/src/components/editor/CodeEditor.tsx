import { lazy, Suspense } from 'react';
import type { CodeEditorProps } from './CodeEditorInner';

const LazyCodeEditorInner = lazy(() =>
  import('./CodeEditorInner').then((m) => ({ default: m.CodeEditorInner })),
);

export function CodeEditor(props: CodeEditorProps) {
  return (
    <Suspense
      fallback={
        <textarea
          aria-label={props.ariaLabel}
          value={props.value}
          readOnly={props.readOnly}
          onChange={(e) => props.onChange(e.target.value)}
          rows={9}
          className="w-full rounded-xl border border-line bg-canvas p-3 font-mono text-sm text-ink"
        />
      }
    >
      <LazyCodeEditorInner {...props} />
    </Suspense>
  );
}
