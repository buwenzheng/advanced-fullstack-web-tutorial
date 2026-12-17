import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { applyThemeToDom, getPrefs } from './storage/prefs';
import { ToastProvider } from './app/components/ToastProvider';
import { router } from './app/router';
import './styles/theme.css';

applyThemeToDom(getPrefs().theme);

if (import.meta.env.PROD && typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const base = import.meta.env.BASE_URL ?? './';
  const swUrl = `${base.endsWith('/') ? base : `${base}/`}sw.js`;
  void navigator.serviceWorker.register(swUrl).catch(() => {
    // ignore SW registration failure in restricted environments
  });
}

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('缺少 #root 挂载节点');
}

createRoot(rootEl).render(
  <StrictMode>
    <ToastProvider>
      <RouterProvider router={router} />
    </ToastProvider>
  </StrictMode>,
);
