import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { Prec, type Extension } from '@codemirror/state';
import { oneDarkTheme } from '@codemirror/theme-one-dark';
import { EditorView } from '@codemirror/view';
import { tags } from '@lezer/highlight';

/** One Dark 原色在 #282c34 上达不到 WCAG AA 4.5:1，暗色编辑器改用这两档可读色。 */
export const ONE_DARK_READABLE_COMMENT = '#a8b0be';
export const ONE_DARK_READABLE_NAME = '#f0a0a6';
export const ONE_DARK_BACKGROUND = '#282c34';

const chalky = '#e5c07b';
const cyan = '#56b6c2';
const invalid = '#ffffff';
const ivory = '#abb2bf';
const malibu = '#61afef';
const sage = '#98c379';
const whiskey = '#d19a66';
const violet = '#c678dd';

const readableGutterTheme = EditorView.theme(
  {
    '.cm-gutters': {
      color: ONE_DARK_READABLE_COMMENT,
    },
  },
  { dark: true },
);

const readableHighlightStyle = HighlightStyle.define([
  { tag: tags.keyword, color: violet },
  {
    tag: [tags.name, tags.deleted, tags.character, tags.propertyName, tags.macroName],
    color: ONE_DARK_READABLE_NAME,
  },
  { tag: [tags.function(tags.variableName), tags.labelName], color: malibu },
  { tag: [tags.color, tags.constant(tags.name), tags.standard(tags.name)], color: whiskey },
  { tag: [tags.definition(tags.name), tags.separator], color: ivory },
  {
    tag: [
      tags.typeName,
      tags.className,
      tags.number,
      tags.changed,
      tags.annotation,
      tags.modifier,
      tags.self,
      tags.namespace,
    ],
    color: chalky,
  },
  {
    tag: [
      tags.operator,
      tags.operatorKeyword,
      tags.url,
      tags.escape,
      tags.regexp,
      tags.link,
      tags.special(tags.string),
    ],
    color: cyan,
  },
  { tag: [tags.meta, tags.comment], color: ONE_DARK_READABLE_COMMENT },
  { tag: tags.strong, fontWeight: 'bold' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: tags.strikethrough, textDecoration: 'line-through' },
  { tag: tags.link, color: ONE_DARK_READABLE_COMMENT, textDecoration: 'underline' },
  { tag: tags.heading, fontWeight: 'bold', color: ONE_DARK_READABLE_NAME },
  { tag: [tags.atom, tags.bool, tags.special(tags.variableName)], color: whiskey },
  { tag: [tags.processingInstruction, tags.string, tags.inserted], color: sage },
  { tag: tags.invalid, color: invalid },
]);

/** 保留 One Dark 外观，但把注释、行号和标识符提升到 AA 对比度。 */
export const oneDarkReadable: Extension = [
  oneDarkTheme,
  Prec.highest(readableGutterTheme),
  syntaxHighlighting(readableHighlightStyle),
];
