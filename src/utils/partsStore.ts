import { useEffect, useState } from 'react';
import type { ScreenMargins } from './screenFrame';

/**
 * The named parts of the scene, and their single look. One store, one generated stylesheet:
 * nothing else in the code may paint these parts.
 */
export type PartKey =
  | 'notebook-cover'
  | 'notebook-paper'
  | 'notebook-binding'
  | 'calendar-paper'
  | 'calendar-leather'
  | 'whiteboard'
  | 'board-frame'
  | 'pins'
  | 'notes'
  | 'table'
  | 'wall';

export interface PartDef {
  key: PartKey;
  label: string;
  def: string;
  /** where the part is painted; empty = colour only (used as a default by the code) */
  sel: string;
  /** the part can take a picture, texture and shadow (else colour only) */
  surface: boolean;
  /** this part's space is set by screen margins */
  frame?: 'calendar' | 'timeline' | 'books';
  view: 'top' | 'front';
}

export const PARTS: PartDef[] = [
  { key: 'notebook-cover', label: 'غلاف الدفتر', def: '#1F6FE0', sel: '.cover-flat, .closed-book-page-edge, .front-cover', surface: true, view: 'top' },
  { key: 'notebook-paper', label: 'ورق الدفتر', def: '#FF8A00', sel: '[data-part="notebook-paper"], .paper-flat, .book-paper-block-left, .book-paper-block-right, .page-stack-left, .page-stack-right', surface: true, view: 'top' },
  { key: 'notebook-binding', label: 'تجليدة الدفتر', def: '#E02020', sel: '[data-part="notebook-binding"], .stitched-leather-spine, .book-spine-valley-cradle', surface: true, view: 'top' },
  { key: 'calendar-paper', label: 'ورق التقويم', def: '#4FC3F7', sel: '.calendar-backdrop-panel', surface: true, frame: 'calendar', view: 'top' },
  { key: 'calendar-leather', label: 'جلد التقويم', def: '#8A3FD1', sel: '[data-part="calendar-leather"]', surface: true, frame: 'calendar', view: 'top' },
  { key: 'whiteboard', label: 'السبورة', def: '#00C2B8', sel: '[data-part="whiteboard"]', surface: true, view: 'front' },
  { key: 'board-frame', label: 'اطار السبورة', def: '#3A2A1C', sel: '', surface: false, view: 'front' },
  { key: 'pins', label: 'الوان الدبابيس', def: '#B23A2E', sel: '', surface: false, view: 'front' },
  { key: 'notes', label: 'الملاحظات', def: '#E2E0DC', sel: '', surface: false, view: 'front' },
  { key: 'table', label: 'الطاولة', def: '#FFD400', sel: '[data-part="table"], [data-material-surface="workspace"]', surface: true, view: 'top' },
  { key: 'wall', label: 'الجدر', def: '#2FB34A', sel: '[data-part="wall"]', surface: true, view: 'front' },
];

/** `parent`: the part the others in the group belong to (drawn nested under it); none = separate parts. */
export const PART_GROUPS: Array<{ label: string; tone: 'dark' | 'light' | 'blue'; keys: PartKey[]; parent?: PartKey }> = [
  { label: 'الدفتر', tone: 'dark', keys: ['notebook-cover', 'notebook-paper', 'notebook-binding'], parent: 'notebook-cover' },
  { label: 'التقويم', tone: 'light', keys: ['calendar-paper', 'calendar-leather'], parent: 'calendar-leather' },
  { label: 'السبورة', tone: 'dark', keys: ['whiteboard', 'board-frame', 'pins', 'notes'], parent: 'whiteboard' },
  { label: 'الغرفة', tone: 'blue', keys: ['table', 'wall'] },
];

export interface PartShadow {
  opacity: number; // 0..100
  size: number; // spread px
  blur: number;
  x: number;
  y: number;
  color: string;
}

export interface PartLook {
  /** a picture as the surface (data URL) */
  img?: string;
  /** picture size in % of the part (smaller = more repeats) */
  scale?: number;
  /** a texture read as shading, multiplied over the colour/picture */
  bump?: string;
  rough?: number; // 0..100 grain
  sharp?: number; // 50..150 (contrast %)
  vignette?: number; // 0..80 px of darkened edges
  shadow?: PartShadow;
  radius?: number; // soft corners, px
}

export interface PartsState {
  colors: Record<string, string>;
  looks?: Record<string, PartLook>;
  frames?: { calendar?: ScreenMargins; timeline?: ScreenMargins; books?: ScreenMargins };
  wallGapVh?: number;
  /** @deprecated kept so earlier saves still load */
  booksFrame?: ScreenMargins;
  showFrames?: boolean;
}

export const BOOKS_FRAME_DEFAULT: ScreenMargins = { t: 6, r: 4, b: 6, l: 4 };
export const CALENDAR_FRAME_DEFAULT: ScreenMargins = { t: 10, r: 15, b: 20, l: 35 };
export const TIMELINE_FRAME_DEFAULT: ScreenMargins = { t: 15, r: 1.5, b: 4, l: 80 };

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
  if (cache.booksFrame && !cache.frames?.books) cache.frames = { ...cache.frames, books: cache.booksFrame };
  return cache;
};

export const partColor = (k: PartKey, s: PartsState = readParts()) => s.colors[k] || PARTS.find((p) => p.key === k)!.def;

const grain = (amt: number) =>
  `url("data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 ${(amt / 100).toFixed(2)} 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>`,
  )}")`;

const hexA = (hex: string, a: number) => {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
};

/** The one stylesheet the parts are painted from. */
export const buildPartsCss = (s: PartsState = readParts()): string => {
  const out: string[] = [];
  for (const p of PARTS) {
    if (!p.sel) continue;
    const L = s.looks?.[p.key] || {};
    const d: string[] = [`background-color: var(--part-${p.key}) !important`];
    const layers: string[] = [];
    const sizes: string[] = [];
    const blends: string[] = [];
    if (L.rough) {
      layers.push(grain(L.rough));
      sizes.push('160px 160px');
      blends.push('multiply');
    }
    if (L.bump) {
      layers.push(`url("${L.bump}")`);
      sizes.push(`${L.scale ?? 100}%`);
      blends.push('multiply');
    }
    if (L.img) {
      layers.push(`url("${L.img}")`);
      sizes.push(`${L.scale ?? 100}%`);
      blends.push('normal');
    }
    d.push(`background-image: ${layers.length ? layers.join(', ') : 'none'} !important`);
    if (layers.length) {
      d.push(`background-size: ${sizes.join(', ')} !important`, 'background-repeat: repeat !important', `background-blend-mode: ${blends.join(', ')} !important`);
    }
    const shadows: string[] = [];
    if (L.shadow) {
      const sh = L.shadow;
      shadows.push(`${sh.x}px ${sh.y}px ${sh.blur}px ${sh.size}px ${hexA(sh.color, sh.opacity / 100)}`);
    }
    if (L.vignette) shadows.push(`inset 0 0 ${L.vignette}px rgba(0,0,0,0.85)`);
    if (shadows.length) d.push(`box-shadow: ${shadows.join(', ')} !important`);
    if (L.sharp && L.sharp !== 100) d.push(`filter: contrast(${L.sharp}%) !important`);
    if (L.radius != null) d.push(`border-radius: ${L.radius}px !important`);
    out.push(`${p.sel} { ${d.join('; ')}; }`);
  }
  return out.join('\n');
};

export const applyParts = (s: PartsState = readParts()) => {
  if (typeof document === 'undefined') return;
  const root = document.documentElement.style;
  for (const p of PARTS) root.setProperty(`--part-${p.key}`, partColor(p.key, s));
  let tag = document.getElementById('raqim-parts-css') as HTMLStyleElement | null;
  if (!tag) {
    tag = document.createElement('style');
    tag.id = 'raqim-parts-css';
    document.head.appendChild(tag);
  }
  tag.textContent = buildPartsCss(s);
};
/** old name */
export const applyPartColors = applyParts;

export const writeParts = (patch: Partial<PartsState>): boolean => {
  const next = { ...readParts(), ...patch };
  cache = next;
  let saved = true;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    saved = false; // too big (pictures) or blocked: it still applies for this visit
  }
  applyParts(next);
  window.dispatchEvent(new Event(EVT));
  return saved;
};

export const writeLook = (k: PartKey, patch: Partial<PartLook>) => {
  const s = readParts();
  return writeParts({ looks: { ...s.looks, [k]: { ...s.looks?.[k], ...patch } } });
};

export const resetParts = () => writeParts({ colors: {}, looks: {}, frames: {}, booksFrame: undefined, wallGapVh: undefined });

export function useParts(): PartsState {
  const [s, set] = useState(readParts);
  useEffect(() => {
    const on = () => set({ ...readParts() });
    window.addEventListener(EVT, on);
    return () => window.removeEventListener(EVT, on);
  }, []);
  return s;
}
