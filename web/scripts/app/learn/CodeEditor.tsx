import { useEffect, useRef } from 'react';
import { EditorState, Compartment, type Extension } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, highlightActiveLine } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { bracketMatching, indentOnInput } from '@codemirror/language';
import { closeBrackets } from '@codemirror/autocomplete';
import { oneDark } from '@codemirror/theme-one-dark';

export type EditorLanguage = 'python' | 'js' | 'sql';

async function loadLanguageExtension(lang: EditorLanguage): Promise<Extension> {
  switch (lang) {
    case 'python': {
      const mod = await import('@codemirror/lang-python');
      return mod.python();
    }
    case 'sql': {
      const mod = await import('@codemirror/lang-sql');
      return mod.sql();
    }
    case 'js': {
      const mod = await import('@codemirror/lang-javascript');
      return mod.javascript();
    }
  }
}

export interface CodeEditorProps {
  value: string;
  onChange: (next: string) => void;
  language: EditorLanguage;
  ariaLabel: string;
}

export default function CodeEditor({ value, onChange, language, ariaLabel }: CodeEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const langCompartmentRef = useRef(new Compartment());
  const onChangeRef = useRef(onChange);
  const syncingRef = useRef(false);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const langComp = langCompartmentRef.current;

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        history(),
        bracketMatching(),
        indentOnInput(),
        closeBrackets(),
        oneDark,
        EditorView.lineWrapping,
        keymap.of([indentWithTab, ...defaultKeymap, ...historyKeymap]),
        EditorView.contentAttributes.of({
          'aria-label': ariaLabel,
          spellcheck: 'false',
        }),
        langComp.of([]),
        EditorView.updateListener.of((update) => {
          if (!update.docChanged || syncingRef.current) return;
          onChangeRef.current(update.state.doc.toString());
        }),
      ],
    });

    const view = new EditorView({ state, parent: host });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ariaLabel]);

  useEffect(() => {
    let cancelled = false;
    void loadLanguageExtension(language)
      .then((ext) => {
        if (cancelled) return;
        const view = viewRef.current;
        if (!view) return;
        view.dispatch({
          effects: langCompartmentRef.current.reconfigure(ext),
        });
      })
      .catch(() => {
        // 语言语法分片加载失败时静默退回纯文本高亮，保证可继续编辑
      });
    return () => {
      cancelled = true;
    };
  }, [language]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current === value) return;
    syncingRef.current = true;
    view.dispatch({
      changes: { from: 0, to: current.length, insert: value },
    });
    syncingRef.current = false;
  }, [value]);

  return <div ref={hostRef} className="cm-host" />;
}
