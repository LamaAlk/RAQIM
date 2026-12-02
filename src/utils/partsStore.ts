import { useEffect, useState } from 'react';
import type { ScreenMargins } from './screenFrame';

/** The named parts of the scene. Each has ONE colour, kept here and written to a CSS variable (--part-*). */
export const PARTS: Array<{ key: string; label: string; def: string }> = [
  { key: 'table', label: 'الطاولة', def: '#FFD400' },
  { key: 'wall', label: 'الجدار', def: '#2FB34A' },
  { key: 'notebook-paper', label: 'ورق الدفتر', def: '#FF8A00' },
  { key: 'notebook-cover', label: 'غلاف الدفتر', def: '#1F6FE0' },
  { key: 'notebook-binding', label: 'جلدة تجليدة الدفتر', def: '#E02020' },
  { key: 'calendar-paper', label: 'ورق التقويم', def: '#4FC3F7' },
  { key: 'calendar-leather', label: 'جلدة التقويم', def: '#8A3FD1' },
  { key: 'whiteboard', label: 'السبورة', def: '#00C2B8' },
];

export const BOOKS_FRAME_DEFAULT: ScreenMargins = { t: 6, r: 4, b: 6, l: 4 };

export interface PartsState {
  colors: Record<string, string>;
  booksFrame?: ScreenMargins;
  showFrames?: boolean;
}

const KEY = 'raqim_parts_v1';
const EVT = 'raqim-parts-change';

let cache: PartsState | null = null;
export const readParts = (): PartsState => {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    cache = raw ? (JSON.parse(raw) as PartsState) : { colors: {} };
  } catch {
    cache = { colors: {} };
  }
  if (!cache.colors) cache.colors = {};
  return cache;
};

export const applyPartColors = (s: PartsState = readParts()) => {
  if (typeof document === 'undefined') return;
  const root = document.documentElement.style;
  for (const p of PARTS) root.setProperty(`--part-${p.key}`, s.colors[p.key] || p.def);
};

export const writeParts = (patch: Partial<PartsState>) => {
  const next = { ...readParts(), ...patch };
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage full or blocked: the change still applies for this visit */
  }
  applyPartColors(next);
  window.dispatchEvent(new Event(EVT));
};

export const resetParts = () => writeParts({ colors: {}, booksFrame: undefined });

export function useParts(): PartsState {
  const [s, set] = useState(readParts);
  useEffect(() => {
    const on = () => set({ ...readParts() });
    window.addEventListener(EVT, on);
    return () => window.removeEventListener(EVT, on);
  }, []);
  return s;
}
