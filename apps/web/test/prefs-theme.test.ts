import { afterEach, describe, expect, it, vi } from 'vitest';

const PREFS_KEY = 'fullstack_lab_prefs_v1';

describe('theme defaults', () => {
  afterEach(() => {
    window.localStorage.removeItem(PREFS_KEY);
    vi.resetModules();
  });

  it('uses light theme when no preference is stored', async () => {
    window.localStorage.removeItem(PREFS_KEY);
    vi.resetModules();
    const prefs = await import('../src/storage/prefs');
    expect(prefs.getPrefs().theme).toBe('light');
    prefs.applyThemeToDom(prefs.getPrefs().theme);
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('keeps an explicit saved dark theme', async () => {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify({ theme: 'dark', lang: 'py' }));
    vi.resetModules();
    const prefs = await import('../src/storage/prefs');
    expect(prefs.getPrefs().theme).toBe('dark');
  });
});
