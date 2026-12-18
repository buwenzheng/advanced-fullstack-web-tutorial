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

  it('renders DomainPage with soft prerequisites and diagnostic placement grading', async () => {
    const user = userEvent.setup();
    renderAt('/domain/dev-foundations');

    expect(await screen.findByText('一、工程工具与计算机基石')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /阶段摸底跳级/ }));

    expect(await screen.findByText(/第 1 题/)).toBeInTheDocument();

    // Fail below threshold first: wrong answers must NOT skip lessons
    await user.click(screen.getByRole('radio', { name: '改为 chmod 755 id_ed25519' }));
    await user.click(screen.getByRole('radio', { name: 'git clean -fd' }));
    await user.click(screen.getByRole('radio', { name: /安全，工作区/ }));
    await user.click(screen.getByRole('button', { name: '提交摸底诊断' }));

    await waitFor(() => {
      expect(screen.getAllByText(/需答对至少 2 题才可跳级/).length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.queryByText(/^摸底通过 ·/)).not.toBeInTheDocument();

    // Retry with passing answers: covered lessons become placedOut
    await user.click(screen.getByRole('button', { name: '重新作答' }));
    await user.click(screen.getByRole('radio', { name: '改为 chmod 600 id_ed25519' }));
    await user.click(screen.getByRole('radio', { name: 'git reflog' }));
    await user.click(screen.getByRole('radio', { name: /安全，工作区/ }));
    await user.click(screen.getByRole('button', { name: '提交摸底诊断' }));

    await waitFor(() => {
      expect(screen.getAllByText(/已通过摸底诊断（2\/3）/).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText(/^摸底通过 ·/).length).toBe(4);
    });
  });
});
