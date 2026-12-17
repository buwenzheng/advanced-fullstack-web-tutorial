import type { Block } from '@fullstack-lab/shared';
import { CodeBlockView } from '@/components/editor/CodeBlockView';

export function BlocksView({ blocks }: { blocks: Block[] }) {
  return (
    <div className="prose-lesson space-y-4 text-sm">
      {blocks.map((block, idx) => {
        switch (block.type) {
          case 'text':
            return (
              <p key={idx} className="leading-relaxed text-ink">
                {block.text}
              </p>
            );
          case 'code':
            return (
              <CodeBlockView
                key={idx}
                code={block.code}
                lang={block.lang}
                {...(block.caption ? { caption: block.caption } : {})}
              />
            );
          case 'list':
            return block.ordered ? (
              <ol key={idx} className="list-decimal space-y-1.5 pl-5 text-ink">
                {block.items.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ol>
            ) : (
              <ul key={idx} className="list-disc space-y-1.5 pl-5 text-ink">
                {block.items.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            );
          case 'compare':
            return (
              <div key={idx} className="grid gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-line bg-surface-elevated p-3.5">
                  <div className="text-xs font-bold text-accent">{block.left.title}</div>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-ink">
                    {block.left.items.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl border border-line bg-surface-elevated p-3.5">
                  <div className="text-xs font-bold text-warn">{block.right.title}</div>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-ink">
                    {block.right.items.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          case 'callout': {
            const style =
              block.tone === 'boundary'
                ? 'border-warn/60 bg-warn-soft text-warn'
                : block.tone === 'tradeoff'
                  ? 'border-accent/60 bg-accent-soft text-accent'
                  : block.tone === 'warning'
                    ? 'border-danger/60 bg-danger-soft text-danger'
                    : 'border-success/60 bg-success-soft text-success';
            const label =
              block.tone === 'boundary'
                ? '适用边界与反模式'
                : block.tone === 'tradeoff'
                  ? '代价权衡（Trade-off）'
                  : block.tone === 'warning'
                    ? '高危警告'
                    : '实战提示';
            return (
              <div key={idx} className={`rounded-xl border p-3.5 text-xs ${style}`}>
                <div className="font-bold">{label}</div>
                <p className="mt-1 leading-relaxed text-ink">{block.text}</p>
              </div>
            );
          }
          case 'flow':
            return (
              <div key={idx} className="rounded-xl border border-line bg-surface-elevated p-3.5">
                <div className="text-xs font-semibold text-muted">{block.caption}</div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {block.nodes.map((node, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span className="rounded-lg border border-line bg-surface px-2.5 py-1 font-mono text-xs text-ink">
                        {node}
                      </span>
                      {i < block.nodes.length - 1 && (
                        <span className="text-xs text-accent" aria-hidden="true">
                          →
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
        }
      })}
    </div>
  );
}
