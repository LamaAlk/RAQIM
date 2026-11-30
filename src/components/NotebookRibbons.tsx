/**
 * «إضافة شريط»: leather straps, cut from the same picture as the plans strap, tucked into the book.
 * A section strap carries the section's name on its head; a page strap has a plain head.
 * Inside the book only the head shows above the pages, like a tab; the strap's body (with the
 * name written along it) lies over the pages only in its own section (or on its own page).
 * On the closed book every strap lies over the cover, full length, with its name.
 * Tap a head to open the book there; double-tap a section head to rename it; × (on hover) removes it.
 */
import React, { useEffect, useRef, useState } from 'react';
// the plans strap's leather band with its printed word taken off, so each strap carries its own name
import bandUrl from '../assets/brand/strap-band-plain.webp';
import { NotebookBookmark } from '../types';

export const NOTEBOOK_RIBBON_EVENT = 'raqim:notebook-ribbon';
export type NotebookRibbonAction = 'page' | 'section' | 'remove';
export const requestNotebookRibbon = (action: NotebookRibbonAction) =>
  window.dispatchEvent(new CustomEvent<NotebookRibbonAction>(NOTEBOOK_RIBBON_EVENT, { detail: action }));

/** Leather colours, taken in turn (the strap picture is red; the others are turned from it). */
export const RIBBON_COLORS = ['#8E2A2A', '#2F5D50', '#B08A3E', '#2E4A7A', '#6B4A8A', '#9A5B2E'];
const TINT: Record<string, string> = {
  '#8E2A2A': 'none',
  '#2F5D50': 'hue-rotate(140deg) saturate(0.55) brightness(0.85)',
  '#B08A3E': 'hue-rotate(38deg) saturate(0.9) brightness(1.15)',
  '#2E4A7A': 'hue-rotate(215deg) saturate(0.7) brightness(0.9)',
  '#6B4A8A': 'hue-rotate(270deg) saturate(0.55) brightness(0.9)',
  '#9A5B2E': 'hue-rotate(20deg) saturate(0.85)',
};
/** Same proportions as the plans strap: the band is 424 of the 640-tall art, which is 0.57 of the book. */
const BAND_SHARE = 0.57 * (424 / 640);
/** How much of the head shows above the book (px). */
const HEAD_PX = 47;

const toAr = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
export const nextSectionName = (list: NotebookBookmark[]) =>
  `قسم ${toAr(list.filter((b) => b.kind === 'section').length + 1)}`;

export const NotebookRibbons: React.FC<{
  bookmarks: NotebookBookmark[];
  /** Spread ids in book order. */
  spreadIds: string[];
  activeSpreadId?: string;
  /** A ribbon just added as a section: open its name for typing. */
  renameId?: string | null;
  onRenamed?: () => void;
  onJump: (spreadIndex: number) => void;
  onChange: (next: NotebookBookmark[]) => void;
  /** The book is closed: the straps lie over its cover (the right half). */
  onCover?: boolean;
}> = ({ bookmarks, spreadIds, activeSpreadId, renameId, onRenamed, onJump, onChange, onCover = false }) => {
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!renameId) return;
    const b = bookmarks.find((x) => x.id === renameId);
    if (!b) return;
    setEditing(b.id);
    setDraft(b.label || '');
    onRenamed?.();
  }, [renameId, bookmarks, onRenamed]);
  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  // in book order; straps of pages that no longer exist are left out
  const placed = bookmarks
    .map((b) => ({ b, idx: spreadIds.indexOf(b.spreadId) }))
    .filter((x) => x.idx >= 0)
    .sort((a, z) => a.idx - z.idx);
  if (!placed.length) return null;
  const activeIdx = activeSpreadId ? spreadIds.indexOf(activeSpreadId) : -1;
  const sections = placed.filter((p) => p.b.kind === 'section');
  /** Is the open spread inside this strap's section (or on its page)? */
  const isHome = (p: (typeof placed)[number]) => {
    if (p.b.kind === 'page') return p.idx === activeIdx;
    const next = sections.find((q) => q.idx > p.idx);
    return activeIdx >= p.idx && (next ? activeIdx < next.idx : true);
  };

  // Heads along the top edge, first ones on the right (an Arabic book), clear of the plans strap
  // in the middle: right page 90% → 60%, then the left page 40% → 10% (from the left edge).
  const n = placed.length;
  const step = Math.min(7.5, 60 / Math.max(1, n));
  const slot = (i: number) => {
    if (onCover) return 92 - i * Math.min(7, 34 / Math.max(1, n)); // across the cover, 92% → 58%
    const onRight = Math.ceil(n / 2);
    return i < onRight ? 90 - i * step : 40 - (i - onRight) * step;
  };

  const commitName = (id: string) => {
    const name = draft.trim().slice(0, 24);
    onChange(bookmarks.map((b) => (b.id === id ? { ...b, label: name || b.label } : b)));
    setEditing(null);
  };

  return (
    <div
      className={`notebook-ribbons absolute inset-0 z-[24] pointer-events-none ${onCover ? 'on-cover' : ''}`}
      dir="rtl"
    >
      {placed.map((p, i) => {
        const { b, idx } = p;
        const section = b.kind === 'section';
        const home = onCover || isHome(p);
        return (
          <div
            key={b.id}
            className={`notebook-ribbon group ${home ? 'is-home' : ''}`}
            style={{ left: `${slot(i)}%`, height: `${BAND_SHARE * 100}%` }}
          >
            <img
              src={bandUrl}
              alt=""
              draggable={false}
              className="block h-full w-auto select-none pointer-events-none"
              style={{ filter: TINT[b.color] || 'none' }}
            />
            {/* the head: the part above the book, with the section's name on it */}
            <button
              type="button"
              onClick={() => onJump(idx)}
              onDoubleClick={() => {
                if (!section) return;
                setEditing(b.id);
                setDraft(b.label || '');
              }}
              title={section ? `${b.label} — ضغطة تفتحه، ضغطتين تغيّر اسمه` : `صفحة ${toAr(idx * 2 + 1)}`}
              aria-label={section ? `القسم: ${b.label}` : `شريط على صفحة ${idx * 2 + 1}`}
              aria-current={home ? 'page' : undefined}
              className="absolute inset-x-0 top-0 pointer-events-auto cursor-pointer flex items-center justify-center overflow-hidden"
              style={{ height: HEAD_PX - 4 }}
            >
            </button>
            {/* the name, written along the strap from its head down its body */}
            {section && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 top-[6px] bottom-[10%] flex justify-center overflow-hidden pointer-events-none text-[12px] font-alexandria font-bold leading-none whitespace-nowrap text-[#E9E6E1] [text-shadow:0_1px_0_rgba(40,8,6,0.55),0_-1px_0_rgba(255,255,255,0.25)]"
                style={{ writingMode: 'vertical-rl' }}
              >
                {b.label}
              </span>
            )}
            <button
              type="button"
              onClick={() => onChange(bookmarks.filter((x) => x.id !== b.id))}
              aria-label={section ? `إزالة القسم ${b.label}` : 'إزالة الشريط'}
              title="إزالة"
              className="absolute -top-3 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-black/70 text-white text-[10px] leading-none flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer pointer-events-auto"
            >
              ×
            </button>
            {editing === b.id && (
              <input
                ref={inputRef}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={() => commitName(b.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitName(b.id);
                  if (e.key === 'Escape') setEditing(null);
                }}
                aria-label="اسم القسم"
                className="absolute left-1/2 -translate-x-1/2 w-28 h-7 px-2 rounded-full bg-white dark:bg-[#24211D] text-[11px] text-center font-alexandria outline-none border border-[#C5A572] shadow-lg pointer-events-auto"
                style={{ top: -40 }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
};
