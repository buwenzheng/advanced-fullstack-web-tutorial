import { DOMAINS, LESSONS } from '../../course/blueprint';

export type SearchHit = { href: string; title: string; sub: string };

type Doc = SearchHit & { haystack: string };

const DOCS: Doc[] = [
  ...DOMAINS.map((domain) => ({
    href: `/domain/${domain.id}`,
    title: domain.title,
    sub: `能力域 · ${domain.summary}`,
    haystack: `${domain.title} ${domain.short} ${domain.summary} ${domain.outcome}`.toLowerCase(),
  })),
  ...LESSONS.map((lesson) => {
    const domain = DOMAINS.find((item) => item.id === lesson.domain);
    return {
      href: `/learn/${lesson.id}`,
      title: lesson.title,
      sub: `${domain?.title ?? ''} · ${lesson.focus} · ${lesson.lede}`,
      haystack:
        `${lesson.title} ${lesson.lede} ${lesson.concept} ${lesson.focus} ${domain?.title ?? ''}`.toLowerCase(),
    };
  }),
];

export function searchCourse(query: string, limit = 8): SearchHit[] {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  return DOCS.map((doc) => ({
    doc,
    score: terms.reduce(
      (total, term) =>
        doc.haystack.includes(term)
          ? total + (doc.title.toLowerCase().includes(term) ? 3 : 1)
          : -Infinity,
      0,
    ),
  }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ doc }) => ({ href: doc.href, title: doc.title, sub: doc.sub }));
}
