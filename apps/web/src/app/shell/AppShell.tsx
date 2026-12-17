import { lazy, Suspense, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { isLessonDone } from '@fullstack-lab/shared/learning';
import { LESSONS, STAGES } from '@/course/catalog';
import { useLearningSnapshot } from '@/storage/hooks';
import { updatePrefs, usePrefs } from '@/storage/prefs';
import { getGitHubLoginUrl, logoutSync, syncNow, useSyncStatus } from '@/storage/sync-client';
import { SearchBox } from '../components/SearchBox';

const ObsidianExportModal = lazy(() =>
  import('../components/ObsidianExportModal').then((m) => ({ default: m.ObsidianExportModal })),
);

export function AppShell() {
  const prefs = usePrefs();
  const syncState = useSyncStatus();
  const { snapshot } = useLearningSnapshot();
  const [vaultModalOpen, setVaultModalOpen] = useState(false);

  const progressMap = new Map(snapshot.progress.map((p) => [p.lessonId, p]));

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center justify-between rounded-lg px-3 py-1.5 text-sm transition-colors ${
      isActive
        ? 'bg-accent-soft font-semibold text-accent'
        : 'text-muted hover:bg-surface-elevated hover:text-ink'
    }`;

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => updatePrefs({ sidebarCollapsed: !prefs.sidebarCollapsed })}
              aria-label={prefs.sidebarCollapsed ? '展开课程导航' : '折叠课程导航'}
              className="rounded-lg border border-line px-2.5 py-1 text-xs text-muted hover:text-ink"
            >
              {prefs.sidebarCollapsed ? '目录' : '收起'}
            </button>
            <Link to="/" className="text-sm font-bold tracking-tight text-ink sm:text-base">
              全栈·安全·AI 工程实验台
            </Link>
          </div>

          <SearchBox />

          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="默认编程语言偏好"
              className="flex overflow-hidden rounded-lg border border-line bg-surface-elevated text-xs"
            >
              <button
                type="button"
                onClick={() => updatePrefs({ lang: 'py' })}
                className={`px-2.5 py-1 ${
                  prefs.lang === 'py' ? 'bg-accent font-semibold text-canvas' : 'text-muted'
                }`}
              >
                Python 3
              </button>
              <button
                type="button"
                onClick={() => updatePrefs({ lang: 'js' })}
                className={`px-2.5 py-1 ${
                  prefs.lang === 'js' ? 'bg-accent font-semibold text-canvas' : 'text-muted'
                }`}
              >
                JS
              </button>
            </div>

            <button
              type="button"
              onClick={() => setVaultModalOpen(true)}
              className="rounded-lg border border-accent/60 bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent hover:border-accent"
            >
              Obsidian / 备份
            </button>

            {syncState.configured && (
              <div className="flex items-center gap-1.5">
                {syncState.user ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void syncNow()}
                      disabled={syncState.mode === 'syncing'}
                      className="rounded-lg border border-success/60 bg-success-soft px-2.5 py-1 text-xs font-medium text-success disabled:opacity-50"
                      title={`已登录 ${syncState.user.login}`}
                    >
                      {syncState.mode === 'syncing'
                        ? '同步中...'
                        : syncState.mode === 'offline-queued'
                          ? `离线待同步 (${syncState.dirtyCount})`
                          : `同步 (${syncState.user.login})`}
                    </button>
                    <button
                      type="button"
                      onClick={() => void logoutSync()}
                      className="rounded-lg border border-line px-2 py-1 text-xs text-muted hover:text-ink"
                    >
                      退出
                    </button>
                  </>
                ) : (
                  <a
                    href={getGitHubLoginUrl() ?? '#'}
                    className="rounded-lg border border-line bg-surface-elevated px-2.5 py-1 text-xs text-ink hover:border-accent"
                  >
                    {syncState.mode === 'offline-queued'
                      ? `离线本地 (${syncState.dirtyCount} 待传)`
                      : 'GitHub 云同步'}
                  </a>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => updatePrefs({ theme: prefs.theme === 'dark' ? 'light' : 'dark' })}
              aria-label="切换明暗主题"
              className="rounded-lg border border-line px-2.5 py-1 text-xs text-muted hover:text-ink"
            >
              {prefs.theme === 'dark' ? '浅色' : '深色'}
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 lg:flex-row">
        {!prefs.sidebarCollapsed && (
          <aside className="flex w-full shrink-0 flex-col gap-5 lg:w-64" aria-label="主导航">
            <nav className="space-y-1 rounded-xl border border-line bg-surface p-2">
              <NavLink to="/" end className={navLinkClass}>
                <span>首页控制台</span>
              </NavLink>
              <NavLink to="/review" className={navLinkClass}>
                <span>交错复习队列</span>
              </NavLink>
              <NavLink to="/report" className={navLinkClass}>
                <span>能力证据报告</span>
              </NavLink>
              <NavLink to="/project" className={navLinkClass}>
                <span>毕业项目（8 ADR）</span>
              </NavLink>
              <NavLink to="/method" className={navLinkClass}>
                <span>教学法与沙箱</span>
              </NavLink>
            </nav>

            <div className="rounded-xl border border-line bg-surface p-2">
              <div className="px-3 py-1.5 text-xs font-semibold tracking-wider text-muted uppercase">
                13 阶段 · {LESSONS.length} 课
              </div>
              <nav className="mt-1 space-y-0.5" aria-label="课程阶段目录">
                {STAGES.map((stage) => {
                  const stageLessons = LESSONS.filter((l) => l.stage === stage.id);
                  const done = stageLessons.filter((l) =>
                    isLessonDone(progressMap.get(l.id)),
                  ).length;
                  return (
                    <NavLink key={stage.id} to={`/domain/${stage.id}`} className={navLinkClass}>
                      <span className="truncate">{stage.short}</span>
                      <span className="shrink-0 font-mono text-xs">
                        {done}/{stageLessons.length}
                      </span>
                    </NavLink>
                  );
                })}
              </nav>
            </div>
          </aside>
        )}

        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>

      {vaultModalOpen && (
        <Suspense fallback={null}>
          <ObsidianExportModal open={vaultModalOpen} onClose={() => setVaultModalOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}
