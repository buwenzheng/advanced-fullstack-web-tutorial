import { useSyncExternalStore } from 'react';

export type CodeLanguage = 'python' | 'js';

const STORAGE_KEY = 'ai-programmer-lang-pref';
const DEFAULT_LANG: CodeLanguage = 'python';

let currentLang: CodeLanguage = readStored();
const listeners = new Set<() => void>();

function readStored(): CodeLanguage {
  if (typeof localStorage === 'undefined') return DEFAULT_LANG;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw === 'js' || raw === 'python' ? raw : DEFAULT_LANG;
  } catch {
    return DEFAULT_LANG;
  }
}

export function getPreferredLang(): CodeLanguage {
  return currentLang;
}

export function setPreferredLang(next: CodeLanguage): void {
  if (currentLang === next) return;
  currentLang = next;
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // 存储不可用时仅更新内存偏好
    }
  }
  for (const listener of listeners) listener();
}

export function resetPreferredLangForTest(): void {
  currentLang = DEFAULT_LANG;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function usePreferredLang(): CodeLanguage {
  return useSyncExternalStore(subscribe, getPreferredLang, () => DEFAULT_LANG);
}
