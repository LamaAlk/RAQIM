/**
 * Experimental: how worn the notebook paper looks, read from the real reading log.
 * Wear = distinct Quran pages read so far ÷ 604. Nothing is punished: missed days change nothing.
 * Behind the flag `raqim.exp.paperWear` (set to '1' in localStorage). Off by default.
 */
import type { SessionRecord } from '../types';

export const QURAN_PAGES = 604;
export const PAPER_WEAR_FLAG = 'raqim.exp.paperWear';

export function paperWearEnabled(): boolean {
  try {
    return localStorage.getItem(PAPER_WEAR_FLAG) === '1';
  } catch {
    return false;
  }
}

/** Fraction of the Quran's pages with at least one reading session, from 0 to 1. */
export function paperWearFromSessions(sessions: SessionRecord[]): number {
  const read = new Set<number>();
  for (const s of sessions) {
    if (s.type !== 'quran') continue;
    const from = Math.max(1, Math.min(s.startPoint ?? s.page ?? 0, s.endPoint ?? s.page ?? 0));
    const to = Math.min(QURAN_PAGES, Math.max(s.startPoint ?? 0, s.endPoint ?? s.page ?? 0));
    if (from < 1 || to < from) continue;
    for (let p = from; p <= to; p++) read.add(p);
  }
  return Math.min(1, read.size / QURAN_PAGES);
}

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mixHex = (a: string, b: string, t: number) => {
  const A = hex(a), B = hex(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
};

/** Material changes for the paper at a given wear. Tints the base colour; never replaces it. */
export function paperWearLook(baseColor: string, wear: number) {
  const t = Math.max(0, Math.min(1, wear));
  return {
    color: mixHex(baseColor, '#b98f57', 0.3 * t),
    roughness: 0.9 + 0.05 * t,
    bumpScale: 0.02 + 0.04 * t,
  };
}
