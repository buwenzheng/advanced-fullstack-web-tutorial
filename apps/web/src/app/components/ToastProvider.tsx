import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ToastContext, type ToastItem } from './toast-context';

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const t of timers) clearTimeout(t);
      timers.clear();
    };
  }, []);

  const pushToast = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setItems((prev) => [...prev, { id, message, tone }]);
    const timer = setTimeout(() => {
      timersRef.current.delete(timer);
      setItems((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
    timersRef.current.add(timer);
  }, []);

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div className="fixed right-4 bottom-4 z-50 flex max-w-sm flex-col gap-2" aria-live="polite">
        {items.map((item) => {
          const style =
            item.tone === 'success'
              ? 'border-success bg-success-soft text-success'
              : item.tone === 'error'
                ? 'border-danger bg-danger-soft text-danger'
                : 'border-accent bg-surface-elevated text-ink';
          return (
            <div
              key={item.id}
              role="status"
              className={`rounded-lg border px-4 py-2.5 text-sm shadow-lg ${style}`}
            >
              {item.message}
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
