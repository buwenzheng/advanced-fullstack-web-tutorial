import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { searchCourse } from './search';

export default function SearchBox() {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const hits = useMemo(() => searchCourse(query), [query]);

  useEffect(() => {
    const onDocumentClick = (event: MouseEvent) => {
      const target = event.target;
      if (target instanceof Node && rootRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener('click', onDocumentClick);
    return () => document.removeEventListener('click', onDocumentClick);
  }, []);

  const close = () => {
    setOpen(false);
    setActive(-1);
  };

  const pick = (href: string) => {
    setQuery('');
    close();
    inputRef.current?.blur();
    navigate(href);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!hits.length) return;
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      setActive((prev) => (prev + delta + hits.length) % hits.length);
      return;
    }
    if (event.key === 'Enter') {
      const target = hits[active] ?? hits[0];
      if (!target) return;
      event.preventDefault();
      pick(target.href);
      return;
    }
    if (event.key === 'Escape') close();
  };

  return (
    <div className="topbar__search" ref={rootRef}>
      <svg className="topbar__search-icon" viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="9" cy="9" r="5.5" />
        <path d="M13 13l4 4" />
      </svg>
      <input
        ref={inputRef}
        id="search-input"
        type="search"
        placeholder="搜索课时、概念或能力域…"
        autoComplete="off"
        aria-label="搜索课程"
        aria-expanded={open}
        aria-controls="search-results"
        role="combobox"
        aria-autocomplete="list"
        aria-activedescendant={open && active >= 0 ? `search-hit-${active}` : undefined}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(Boolean(event.target.value.trim()));
          setActive(-1);
        }}
        onFocus={() => {
          if (query) setOpen(true);
        }}
        onKeyDown={onKeyDown}
      />
      <div className="search-results" id="search-results" role="listbox" hidden={!open}>
        {open && hits.length === 0 ? (
          <div className="search-empty">没有匹配的课时</div>
        ) : (
          hits.map((hit, index) => (
            <Link
              key={hit.href}
              id={`search-hit-${index}`}
              className={`search-hit${index === active ? ' is-active' : ''}`}
              to={hit.href}
              role="option"
              aria-selected={index === active}
              onClick={(event) => {
                event.preventDefault();
                pick(hit.href);
              }}
            >
              <strong>{hit.title}</strong>
              <span>{hit.sub}</span>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
