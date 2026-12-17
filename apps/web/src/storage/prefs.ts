import { useSyncExternalStore } from 'react';
import type { TrackId } from '@fullstack-lab/shared';

export type ThemeMode = 'dark' | 'light';
export type CodeLangPref = 'py' | 'js';

export interface UiPrefs {
  theme: ThemeMode;
  lang: CodeLangPref;
  sidebarCollapsed: boolean;
  activeTrack: TrackId;
}

const PREFS_KEY = 'fullstack_lab_prefs_v1';

const DEFAULT_PREFS: UiPrefs = {
  theme: 'dark',
  lang: 'py',
  sidebarCollapsed: false,
  activeTrack: 'fullstack-core',
};

let currentPrefs: UiPrefs = loadInitialPrefs();
const listeners = new Set<() => void>();

function loadInitialPrefs(): UiPrefs {
  if (typeof window === 'undefined' || !window.localStorage) {
    return DEFAULT_PREFS;
  }
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<UiPrefs>;
    return {
      theme: parsed.theme === 'light' ? 'light' : 'dark',
      lang: parsed.lang === 'js' ? 'js' : 'py',
      sidebarCollapsed: Boolean(parsed.sidebarCollapsed),
      activeTrack:
        parsed.activeTrack === 'security' ||
        parsed.activeTrack === 'architecture' ||
        parsed.activeTrack === 'ai-engineering'
          ? parsed.activeTrack
          : 'fullstack-core',
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function applyThemeToDom(theme: ThemeMode): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = theme;
  }
}

export function getPrefs(): UiPrefs {
  return currentPrefs;
}

export function updatePrefs(patch: Partial<UiPrefs>): UiPrefs {
  currentPrefs = { ...currentPrefs, ...patch };
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(currentPrefs));
    } catch {
      // ignore quota/private mode failures for lightweight UI prefs
    }
  }
  if (patch.theme) {
    applyThemeToDom(patch.theme);
  }
  for (const listener of listeners) {
    listener();
  }
  return currentPrefs;
}

export function subscribePrefs(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function usePrefs(): UiPrefs {
  return useSyncExternalStore(subscribePrefs, getPrefs, () => DEFAULT_PREFS);
}
