import { lazy } from 'react';
import type { RouteObject } from 'react-router';
import { RouteErrorPage } from './RouteErrorPage';
import { LazyView } from './components/LazyView';
import { AppShell } from './shell/AppShell';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';

/* eslint-disable react-refresh/only-export-components */
const DomainPage = lazy(() =>
  import('./pages/DomainPage').then((m) => ({ default: m.DomainPage })),
);
const LearnPage = lazy(() => import('./pages/LearnPage').then((m) => ({ default: m.LearnPage })));
const ReviewPage = lazy(() =>
  import('./pages/ReviewPage').then((m) => ({ default: m.ReviewPage })),
);
const ReportPage = lazy(() =>
  import('./pages/ReportPage').then((m) => ({ default: m.ReportPage })),
);
const ProjectPage = lazy(() =>
  import('./pages/ProjectPage').then((m) => ({ default: m.ProjectPage })),
);
const MethodPage = lazy(() =>
  import('./pages/MethodPage').then((m) => ({ default: m.MethodPage })),
);
/* eslint-enable react-refresh/only-export-components */

export const routes: RouteObject[] = [
  {
    element: <AppShell />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
      {
        path: 'domain/:domainId',
        element: (
          <LazyView>
            <DomainPage />
          </LazyView>
        ),
      },
      {
        path: 'learn/:lessonId',
        element: (
          <LazyView>
            <LearnPage />
          </LazyView>
        ),
      },
      {
        path: 'review',
        element: (
          <LazyView>
            <ReviewPage />
          </LazyView>
        ),
      },
      {
        path: 'report',
        element: (
          <LazyView>
            <ReportPage />
          </LazyView>
        ),
      },
      {
        path: 'project',
        element: (
          <LazyView>
            <ProjectPage />
          </LazyView>
        ),
      },
      {
        path: 'method',
        element: (
          <LazyView>
            <MethodPage />
          </LazyView>
        ),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
