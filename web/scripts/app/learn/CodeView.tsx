import { highlightCode } from './highlight';

const HIGHLIGHT_LANG: Record<string, string> = {
  js: 'javascript',
  ts: 'javascript',
  py: 'python',
  sql: 'sql',
};

export function CodeView({
  code,
  lang = 'js',
  caption,
}: {
  code: string;
  lang?: string;
  caption?: string;
}) {
  const highlighted = HIGHLIGHT_LANG[lang];
  return (
    <figure className="codeblock">
      <figcaption className="codeblock__bar">
        <span className="codeblock__lang">{lang}</span>
        {caption ? <span>{caption}</span> : null}
      </figcaption>
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- 可滚动区域需键盘聚焦（axe scrollable-region-focusable） */}
      <pre tabIndex={0} aria-label={caption ? `代码：${caption}` : '代码'}>
        {highlighted ? (
          <code dangerouslySetInnerHTML={{ __html: highlightCode(code, highlighted) }} />
        ) : (
          <code>{code}</code>
        )}
      </pre>
    </figure>
  );
}
