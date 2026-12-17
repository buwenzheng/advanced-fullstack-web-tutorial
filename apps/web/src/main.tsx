import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { applyThemeToDom, getPrefs } from './storage/prefs';
import { ToastProvider } from './app/components/ToastProvider';
import { router } from './app/router';
import './styles/theme.css';

applyThemeToDom(getPrefs().theme);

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
