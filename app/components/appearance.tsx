'use client';

import { useEffect, useState } from 'react';
import { Desktop, Moon, Sun } from '@phosphor-icons/react';

type Appearance = 'light' | 'dark' | 'system';
const storageKey = 'thik-nepal-appearance';
const normalize = (value: string | null): Appearance =>
  value === 'light' || value === 'dark' ? value : 'system';

function applyAppearance(mode: Appearance) {
  const dark = mode === 'dark' || (mode === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.appearance = mode;
}

export function AppearanceControl() {
  const [mode, setMode] = useState<Appearance>('system');

  useEffect(() => {
    const read = () => {
      try { return normalize(localStorage.getItem(storageKey)); } catch { return 'system' as const; }
    };
    const sync = () => { const current = read(); setMode(current); applyAppearance(current); };
    const media = matchMedia('(prefers-color-scheme: dark)');
    sync();
    media.addEventListener('change', sync);
    window.addEventListener('storage', sync);
    window.addEventListener('thik-appearance', sync);
    return () => {
      media.removeEventListener('change', sync);
      window.removeEventListener('storage', sync);
      window.removeEventListener('thik-appearance', sync);
    };
  }, []);

  const Icon = mode === 'dark' ? Moon : mode === 'light' ? Sun : Desktop;
  return (
    <label className="appearance-control" title="Appearance">
      <Icon size={18} aria-hidden="true"/>
      <span className="appearance-label">Appearance</span>
      <select aria-label="Appearance" value={mode} onChange={event => {
        const next = normalize(event.target.value);
        try { localStorage.setItem(storageKey, next); } catch {}
        setMode(next);
        applyAppearance(next);
        window.dispatchEvent(new Event('thik-appearance'));
      }}>
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  );
}
