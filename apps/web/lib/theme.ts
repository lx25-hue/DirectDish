'use client';

export type ThemeMode = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'directdish_theme';

export function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode | null;
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
    if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {}
  return 'light';
}

export function applyTheme(theme: ThemeMode): void {
  if (typeof window === 'undefined') return;
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
    window.dispatchEvent(new CustomEvent('directdish_theme_change', { detail: theme }));
  } catch {}
}

export function toggleTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  const isDark = document.documentElement.classList.contains('dark');
  const nextTheme: ThemeMode = isDark ? 'light' : 'dark';
  applyTheme(nextTheme);
  return nextTheme;
}
