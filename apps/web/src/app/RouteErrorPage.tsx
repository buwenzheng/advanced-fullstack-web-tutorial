import { Link, useRouteError } from 'react-router';

export function RouteErrorPage() {
  const error = useRouteError();
  const message = error instanceof Error ? error.message : '页面渲染发生未知错误';

  return (
    <div className="mx-auto my-12 max-w-lg rounded-2xl border border-danger bg-surface p-6">
      <h1 className="text-lg font-bold text-danger">实验台运行遇到异常</h1>
      <p className="mt-2 text-sm text-muted">{message}</p>
      <Link
        to="/"
        className="mt-4 inline-block rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-canvas"
      >
        返回首页
      </Link>
    </div>
  );
}
