import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  AUTHORED_LESSON_IDS,
  filterSearchEntries,
  loadSearchIndex,
  STAGE_MAP,
  type SearchEntry,
} from '@/course/catalog';

export function SearchBox() {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<SearchEntry[] | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const ensureLoaded = () => {
    if (entries !== null) return;
    void loadSearchIndex().then((loaded) => setEntries(loaded));
  };

  const results = useMemo(
    () => (entries ? filterSearchEntries(entries, query, 8) : []),
    [entries, query],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        !(document.activeElement instanceof HTMLElement && document.activeElement.isContentEditable)
      ) {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      } else if (e.key === 'Escape' && open) {
        setOpen(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  return (
    <div ref={containerRef} className="relative w-full max-w-sm">
      <label htmlFor="global-lesson-search" className="sr-only">
        搜索 108 节课程或知识点
      </label>
      <input
        id="global-lesson-search"
        ref={inputRef}
        type="search"
        role="combobox"
        aria-expanded={open && query.trim().length > 0}
        aria-controls="global-lesson-search-results"
        aria-autocomplete="list"
        value={query}
        onFocus={() => {
          ensureLoaded();
          setOpen(true);
        }}
        onChange={(e) => {
          ensureLoaded();
          setQuery(e.target.value);
          setOpen(true);
        }}
        placeholder="搜索课程、漏洞、算法或概念（按 / 聚焦）"
        className="w-full rounded-lg border border-line bg-surface-elevated px-3 py-1.5 text-sm text-ink placeholder:text-muted focus:border-accent"
      />
      {open && query.trim().length > 0 && (
        <div
          id="global-lesson-search-results"
          role="listbox"
          aria-label="课程搜索结果"
          className="absolute right-0 left-0 z-40 mt-1.5 max-h-96 overflow-y-auto rounded-xl border border-line bg-surface p-1.5 shadow-xl"
        >
          {entries === null ? (
            <div className="px-3 py-2 text-xs text-muted">正在加载索引...</div>
          ) : results.length === 0 ? (
            <div className="px-3 py-2 text-xs text-muted">未找到匹配的课程或知识点</div>
          ) : (
            results.map((entry) => {
              const stage = STAGE_MAP.get(entry.stage);
              const authored = AUTHORED_LESSON_IDS.has(entry.id);
              return (
                <button
                  key={entry.id}
                  type="button"
                  role="option"
                  aria-selected="false"
                  onClick={() => {
                    setOpen(false);
                    void navigate(`/learn/${entry.id}`);
                  }}
                  className="flex w-full flex-col gap-0.5 rounded-lg px-3 py-2 text-left transition-colors hover:bg-surface-elevated"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-ink">
                      {String(entry.order).padStart(3, '0')} · {entry.title}
                    </span>
                    <span className="shrink-0 rounded bg-accent-soft px-1.5 py-0.5 text-xs text-accent">
                      {authored ? '可实战' : '蓝图'}
                    </span>
                  </div>
                  <span className="text-xs text-muted">
                    {stage?.short ?? entry.stage} · {entry.focus}
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
