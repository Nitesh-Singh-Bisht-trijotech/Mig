import { useCallback, useEffect, useState } from 'react';

export type ThemePref = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'agent-sandbox-theme';

function getStoredTheme(): ThemePref {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  } catch {
    /* ignore storage errors */
  }
  return 'system';
}

function resolveDark(pref: ThemePref): boolean {
  if (pref === 'dark') return true;
  if (pref === 'light') return false;
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function applyTheme(pref: ThemePref) {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', resolveDark(pref));
}

export function useTheme() {
  const [theme, setThemeState] = useState<ThemePref>(getStoredTheme);
  const [isDark, setIsDark] = useState<boolean>(() => resolveDark(getStoredTheme()));

  const setTheme = useCallback((next: ThemePref) => {
    setThemeState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore storage errors */
    }
    applyTheme(next);
    setIsDark(resolveDark(next));
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(isDark ? 'light' : 'dark');
  }, [isDark, setTheme]);

  useEffect(() => {
    applyTheme(theme);
    setIsDark(resolveDark(theme));
    if (theme !== 'system' || typeof window === 'undefined') return;
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      applyTheme('system');
      setIsDark(mql.matches);
    };
    mql.addEventListener?.('change', onChange);
    return () => mql.removeEventListener?.('change', onChange);
  }, [theme]);

  return { theme, isDark, setTheme, toggleTheme };
}
