import type { Block } from '../../course/schema';
import { CodeView } from './CodeView';
import { InlineText } from './InlineText';

const CALLOUTS = {
  boundary: { icon: '!', title: '适用边界', variant: 'pitfall' },
  tip: { icon: '✓', title: '实践提示', variant: 'tip' },
  warning: { icon: '⚠', title: '注意', variant: 'note' },
} as const;

function BlockView({ block }: { block: Block }) {
  switch (block.type) {
    case 'text':
      return (
        <p className="learn-text">
          <InlineText text={block.text} />
        </p>
      );
    case 'code':
      return <CodeView code={block.code} lang={block.lang} caption={block.caption} />;
    case 'list': {
      const items = block.items.map((item, index) => (
        <li key={index}>
          <InlineText text={item} />
        </li>
      ));
      return block.ordered ? (
        <ol className="learn-list">{items}</ol>
      ) : (
        <ul className="learn-list">{items}</ul>
      );
    }
    case 'compare':
      return (
        <div className="compare">
          {[block.left, block.right].map((column) => (
            <div className="compare__col" key={column.title}>
              <h4>{column.title}</h4>
              <ul>
                {column.items.map((item, index) => (
                  <li key={index}>
                    <InlineText text={item} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      );
    case 'callout': {
      const meta = CALLOUTS[block.tone];
      return (
        <div className={`callout callout--${meta.variant}`}>
          <div className="callout__icon" aria-hidden="true">
            {meta.icon}
          </div>
          <div>
            <div className="callout__title">{meta.title}</div>
            <p>
              <InlineText text={block.text} />
            </p>
          </div>
        </div>
      );
    }
    case 'flow':
      return (
        <figure className="learn-flow">
          <ol aria-label={block.caption}>
            {block.nodes.map((node, index) => (
              <li key={index}>
                <InlineText text={node} />
              </li>
            ))}
          </ol>
          <figcaption>{block.caption}</figcaption>
        </figure>
      );
  }
}

export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <div className="learn-blocks">
      {blocks.map((block, index) => (
        <BlockView block={block} key={index} />
      ))}
    </div>
  );
}
