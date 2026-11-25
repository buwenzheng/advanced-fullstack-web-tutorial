import type { Source } from './schema.js';

const CHECKED = '2026-11-25';

function source(
  id: string,
  title: string,
  publisher: string,
  url: string,
  kind: Source['kind'],
): Source {
  return { id, title, publisher, url, kind, checkedAt: CHECKED };
}

export const SOURCES: Source[] = [
  source('git-book', 'Pro Git', 'git-scm.com', 'https://git-scm.com/book/en/v2', 'book'),
  source('git-bisect', 'git-bisect Documentation', 'git-scm.com', 'https://git-scm.com/docs/git-bisect', 'doc'),
  source('mdn-event-loop', 'JavaScript execution model', 'MDN', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Event_loop', 'doc'),
  source('html-event-loop', 'HTML Standard: Event loops', 'WHATWG', 'https://html.spec.whatwg.org/multipage/webappapis.html#event-loops', 'spec'),
  source('rfc9110', 'RFC 9110: HTTP Semantics', 'IETF', 'https://www.rfc-editor.org/rfc/rfc9110', 'spec'),
  source('rfc9111', 'RFC 9111: HTTP Caching', 'IETF', 'https://www.rfc-editor.org/rfc/rfc9111', 'spec'),
  source('mdn-cors', 'Cross-Origin Resource Sharing (CORS)', 'MDN', 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS', 'doc'),
  source('mdn-cookies', 'Using HTTP cookies', 'MDN', 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies', 'doc'),
  source('mdn-unicode', 'String: length', 'MDN', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/length', 'doc'),
  source('ieee754-guide', 'What Every Programmer Should Know About Floating-Point Arithmetic', 'floating-point-gui.de', 'https://floating-point-gui.de/', 'article'),
  source('web-dev-rendering', 'Rendering performance', 'web.dev', 'https://web.dev/articles/rendering-performance', 'article'),
  source('web-vitals', 'Web Vitals', 'web.dev', 'https://web.dev/articles/vitals', 'article'),
  source('mdn-memory', 'Memory management', 'MDN', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Memory_management', 'doc'),
  source('clrs', 'Introduction to Algorithms, 4th Edition', 'MIT Press', 'https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/', 'book'),
  source('postgres-docs', 'PostgreSQL Documentation', 'PostgreSQL', 'https://www.postgresql.org/docs/current/', 'doc'),
  source('postgres-isolation', 'Transaction Isolation', 'PostgreSQL', 'https://www.postgresql.org/docs/current/transaction-iso.html', 'doc'),
  source('postgres-explain', 'Using EXPLAIN', 'PostgreSQL', 'https://www.postgresql.org/docs/current/using-explain.html', 'doc'),
  source('owasp-top10', 'OWASP Top 10', 'OWASP', 'https://owasp.org/www-project-top-ten/', 'doc'),
  source('owasp-asvs', 'Application Security Verification Standard', 'OWASP', 'https://owasp.org/www-project-application-security-verification-standard/', 'spec'),
  source('owasp-threat-modeling', 'Threat Modeling Cheat Sheet', 'OWASP', 'https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html', 'doc'),
  source('owasp-xss', 'Cross Site Scripting Prevention Cheat Sheet', 'OWASP', 'https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html', 'doc'),
  source('owasp-llm', 'OWASP Top 10 for LLM Applications', 'OWASP', 'https://genai.owasp.org/llm-top-10/', 'doc'),
  source('slsa', 'Supply-chain Levels for Software Artifacts', 'OpenSSF', 'https://slsa.dev/', 'spec'),
  source('sre-slo', 'Service Level Objectives', 'Google SRE Book', 'https://sre.google/sre-book/service-level-objectives/', 'book'),
  source('sre-postmortem', 'Postmortem Culture', 'Google SRE Book', 'https://sre.google/sre-book/postmortem-culture/', 'book'),
  source('otel-concepts', 'Observability primer', 'OpenTelemetry', 'https://opentelemetry.io/docs/concepts/observability-primer/', 'doc'),
  source('aws-backoff', 'Timeouts, retries, and backoff with jitter', 'Amazon Builders’ Library', 'https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/', 'article'),
  source('stripe-idempotency', 'Idempotent requests', 'Stripe', 'https://docs.stripe.com/api/idempotent_requests', 'doc'),
  source('wai-apg', 'ARIA Authoring Practices Guide', 'W3C WAI', 'https://www.w3.org/WAI/ARIA/apg/', 'doc'),
  source('wcag22', 'Web Content Accessibility Guidelines 2.2', 'W3C', 'https://www.w3.org/TR/WCAG22/', 'spec'),
  source('mdn-sse', 'Using server-sent events', 'MDN', 'https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events', 'doc'),
  source('adr-nygard', 'Documenting Architecture Decisions', 'Cognitect', 'https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions', 'article'),
  source('google-code-review', 'Google Engineering Practices: Code Review', 'Google', 'https://google.github.io/eng-practices/review/', 'doc'),
  source('ddia', 'Designing Data-Intensive Applications', 'O’Reilly', 'https://dataintensive.net/', 'book'),
  source('json-schema', 'JSON Schema', 'JSON Schema', 'https://json-schema.org/', 'spec'),
  source('mcp-spec', 'Model Context Protocol Specification', 'Model Context Protocol', 'https://modelcontextprotocol.io/specification', 'spec'),
  source('rag-paper', 'Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks', 'arXiv', 'https://arxiv.org/abs/2005.11401', 'paper'),
  source('ragas-paper', 'RAGAS: Automated Evaluation of Retrieval Augmented Generation', 'arXiv', 'https://arxiv.org/abs/2309.15217', 'paper'),
  source('react-paper', 'ReAct: Synergizing Reasoning and Acting in Language Models', 'arXiv', 'https://arxiv.org/abs/2210.03629', 'paper'),
  source('test-pyramid', 'The Practical Test Pyramid', 'martinfowler.com', 'https://martinfowler.com/articles/practical-test-pyramid.html', 'article'),
  source('clean-architecture-deps', 'The Dependency Inversion Principle', 'martinfowler.com', 'https://martinfowler.com/articles/dipInTheWild.html', 'article'),
];
