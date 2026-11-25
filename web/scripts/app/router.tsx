import { lazy } from 'react';
import { createHashRouter, type RouteObject } from 'react-router';
import { AppShell } from './shell/AppShell';
import RouteErrorPage from './RouteErrorPage';
import HomePage from './pages/HomePage';
import DomainPage from './pages/DomainPage';
import NotFoundPage from './pages/NotFoundPage';

const pages = {
  learn: lazy(() => import('./pages/LearnPage')),
  review: lazy(() => import('./pages/ReviewPage')),
  report: lazy(() => import('./pages/ReportPage')),
  project: lazy(() => import('./pages/ProjectPage')),
  method: lazy(() => import('./pages/MethodPage')),
};

export const routes: RouteObject[] = [
  {
    element: <AppShell />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'domain/:domainId', element: <DomainPage /> },
      { path: 'learn/:lessonId', element: <pages.learn /> },
      { path: 'review', element: <pages.review /> },
      { path: 'report', element: <pages.report /> },
      { path: 'project', element: <pages.project /> },
      { path: 'method', element: <pages.method /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

export const router = createHashRouter(routes);
