import { lazy } from 'react';
import { createHashRouter, type RouteObject } from 'react-router';
import { AppShell } from './shell/AppShell';
import RouteErrorPage from './RouteErrorPage';
import HomePage from './pages/HomePage';
import DomainPage from './pages/DomainPage';
import NotFoundPage from './pages/NotFoundPage';

const LearnPage = lazy(() => import('./pages/LearnPage'));
const ReviewPage = lazy(() => import('./pages/ReviewPage'));
const ReportPage = lazy(() => import('./pages/ReportPage'));
const ProjectPage = lazy(() => import('./pages/ProjectPage'));
const MethodPage = lazy(() => import('./pages/MethodPage'));

export const routes: RouteObject[] = [
  {
    element: <AppShell />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'domain/:domainId', element: <DomainPage /> },
      { path: 'learn/:lessonId', element: <LearnPage /> },
      { path: 'review', element: <ReviewPage /> },
      { path: 'report', element: <ReportPage /> },
      { path: 'project', element: <ProjectPage /> },
      { path: 'method', element: <MethodPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

export const router = createHashRouter(routes);
