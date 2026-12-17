import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { ToastProvider } from '../src/app/components/ToastProvider';
import { routes } from '../src/app/routes';
import { closeLabDb, DB_NAME } from '../src/storage/db';

describe('Project scaffolds', () => {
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

  it('exposes downloadable scaffold notes for all eight milestones', async () => {
    const router = createMemoryRouter(routes, { initialEntries: ['/project'] });
    render(
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>,
    );

    expect(await screen.findByRole('heading', { name: /贯穿毕业项目/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '下载脚手架总说明' })).toHaveAttribute(
      'href',
      './scaffolds/README.md',
    );
    expect(screen.getByRole('link', { name: '下载 3 行 ADR 模板' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '下载 M1 说明' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '下载 M8 说明' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '下载 Dockerfile 模板' })).toBeInTheDocument();
  });
});
