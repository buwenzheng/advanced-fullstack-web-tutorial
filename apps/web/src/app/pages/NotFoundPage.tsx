import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <div className="rounded-2xl border border-line bg-surface p-8 text-center">
      <h1 className="text-xl font-bold text-ink">页面不存在</h1>
      <p className="mt-2 text-sm text-muted">没有找到你要访问的课程或页面路径。</p>
      <Link
        to="/"
        className="mt-4 inline-block rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-canvas"
      >
        回到首页控制台
      </Link>
    </div>
  );
}
