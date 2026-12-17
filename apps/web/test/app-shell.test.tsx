import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { ToastProvider } from '../src/app/components/ToastProvider';
import { routes } from '../src/app/routes';
import { closeLabDb, DB_NAME } from '../src/storage/db';

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return render(
    <ToastProvider>
      <RouterProvider router={router} />
    </ToastProvider>,
  );
}

describe('AppShell and Phase 1 pages', () => {
  afterEach(async () => {
    cleanup();
    await closeLabDb();
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase(DB_NAME);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    });
  });

  it('renders 108-lesson overview, filters by track, and searches lessons', async () => {
    const user = userEvent.setup();
    renderAt('/');

    expect(screen.getByText('108')).toBeInTheDocument();
    expect(screen.getByText('学习阶段路径（13 个阶段）')).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: '主导航' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '交错复习队列' })).toBeInTheDocument();

    // Switch to security track
    await user.click(screen.getByRole('button', { name: '安全攻防专题' }));
    expect(screen.getByText(/当前专题共/)).toBeInTheDocument();

    // Search for SSRF
    const searchInput = screen.getByRole('combobox', { name: '搜索 108 节课程或知识点' });
    await user.type(searchInput, 'SSRF');
    await waitFor(() => {
      expect(screen.getByText(/SSRF 服务端请求伪造/)).toBeInTheDocument();
    });
  });

  it('renders DomainPage with soft prerequisites and placement check skip', async () => {
    const user = userEvent.setup();
    renderAt('/domain/dev-foundations');

    expect(screen.getByText('一、工程工具与计算机基石')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /阶段摸底跳级/ }));

    const checkboxes = screen.getAllByRole('checkbox');
    expect(checkboxes.length).toBe(7);
    await user.click(checkboxes[0]!);
    await user.click(screen.getByRole('button', { name: '确认跳过并加入复习队列' }));

    await waitFor(() => {
      expect(screen.getByText(/已将 1 节已掌握课程标记为摸底通过/)).toBeInTheDocument();
      expect(screen.getByText(/^摸底通过 ·/)).toBeInTheDocument();
    });
  });
});
