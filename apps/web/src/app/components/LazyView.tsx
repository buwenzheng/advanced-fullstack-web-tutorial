import { Suspense, type ReactNode } from 'react';

export function LazyView({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-muted">页面加载中...</div>}>
      {children}
    </Suspense>
  );
}
