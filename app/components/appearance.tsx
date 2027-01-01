'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from '@phosphor-icons/react';

type ResolvedTheme = 'light' | 'dark';
const storageKey = 'thik-nepal-appearance';

function readResolvedTheme(): ResolvedTheme {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {}
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme(theme: ResolvedTheme, persist = false) {
  document.documentElement.dataset.theme = theme;
  if (persist) {
    document.documentElement.dataset.appearance = theme;
    try { localStorage.setItem(storageKey, theme); } catch {}
  }
}

export function AppearanceControl() {
  const [theme, setTheme] = useState<ResolvedTheme>('light');

  useEffect(() => {
    const sync = () => {
      const current = readResolvedTheme();
      setTheme(current);
      applyTheme(current, false);
    };
    const onMediaChange = () => {
      try {
        const saved = localStorage.getItem(storageKey);
        if (saved === 'dark' || saved === 'light') return;
      } catch {}
      sync();
    };
    const media = matchMedia('(prefers-color-scheme: dark)');
    sync();
    media.addEventListener('change', onMediaChange);
    window.addEventListener('storage', sync);
    window.addEventListener('thik-appearance', sync);
    return () => {
      media.removeEventListener('change', onMediaChange);
      window.removeEventListener('storage', sync);
      window.removeEventListener('thik-appearance', sync);
    };
  }, []);

  const toggle = () => {
    const current =
      document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    const next: ResolvedTheme = current === 'dark' ? 'light' : 'dark';
    setTheme(next);
    applyTheme(next, true);
    window.dispatchEvent(new Event('thik-appearance'));
  };

  const label = theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';

  return (
    <button
      type="button"
      className="appearance-control"
      onClick={toggle}
      aria-label={label}
      title={label}
      suppressHydrationWarning
    >
      <Moon size={18} className="appearance-icon-light" aria-hidden="true" />
      <Sun size={18} className="appearance-icon-dark" aria-hidden="true" />
    </button>
  );
}
