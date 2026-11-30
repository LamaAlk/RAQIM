/**
 * «إضافة شريط»: satin ribbons that hang out of the bottom of the notebook.
 * A thin ribbon marks a page; a wider one with a name starts a section.
 * Tap a ribbon to open the book at its page; double-tap a section ribbon to rename it;
 * the small × (on hover) takes a ribbon out.
 */
import React, { useEffect, useRef, useState } from 'react';
import { NotebookBookmark } from '../types';

export const NOTEBOOK_RIBBON_EVENT = 'raqim:notebook-ribbon';
export type NotebookRibbonAction = 'page' | 'section' | 'remove';
export const requestNotebookRibbon = (action: NotebookRibbonAction) =>
  window.dispatchEvent(new CustomEvent<NotebookRibbonAction>(NOTEBOOK_RIBBON_EVENT, { detail: action }));

/** Satin colours, taken in turn. */
export const RIBBON_COLORS = ['#8E2A2A', '#2F5D50', '#B08A3E', '#2E4A7A', '#6B4A8A', '#9A5B2E'];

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
}> = ({ bookmarks, spreadIds, activeSpreadId, renameId, onRenamed, onJump, onChange }) => {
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

  // in book order; ribbons of pages that no longer exist are left out
  const placed = bookmarks
    .map((b) => ({ b, idx: spreadIds.indexOf(b.spreadId) }))
    .filter((x) => x.idx >= 0)
    .sort((a, z) => a.idx - z.idx);
  if (!placed.length) return null;

  // Spread along the bottom edge, first pages on the right (an Arabic book), clear of the spine.
  const n = placed.length;
  const slots = placed.map((_, i) => {
    const t = n === 1 ? 0.5 : i / (n - 1);
    // right page: 88% → 58%, left page: 42% → 12% (from the left edge)
    const fromLeft = n === 1 ? 72 : t <= 0.5 ? 88 - t * 2 * 30 : 42 - (t - 0.5) * 2 * 30;
    return fromLeft;
  });

  const commitName = (id: string) => {
    const name = draft.trim().slice(0, 24);
    onChange(bookmarks.map((b) => (b.id === id ? { ...b, label: name || b.label } : b)));
    setEditing(null);
  };

  return (
    <div className="notebook-ribbons absolute inset-x-0 bottom-0 h-0 z-[24]" dir="rtl">
      {placed.map(({ b, idx }, i) => {
        const section = b.kind === 'section';
        const here = b.spreadId === activeSpreadId;
        const w = section ? 22 : 13;
        const h = section ? 74 : 46;
        return (
          <div
            key={b.id}
            className="group absolute top-0 pointer-events-auto"
            style={{ left: `${slots[i]}%`, width: w, marginLeft: -w / 2 }}
          >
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
              aria-current={here ? 'page' : undefined}
              className="notebook-ribbon block cursor-pointer"
              style={
                {
                  width: w,
                  height: here ? h - 8 : h,
                  '--ribbon': b.color,
                } as React.CSSProperties
              }
            >
              {section && (
                <span
                  className="absolute inset-x-0 top-[6px] bottom-[14px] flex items-start justify-center text-[9.5px] font-alexandria font-semibold text-white/95 leading-none overflow-hidden"
                  style={{ writingMode: 'vertical-rl' }}
                >
                  {b.label}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onChange(bookmarks.filter((x) => x.id !== b.id))}
              aria-label={section ? `إزالة القسم ${b.label}` : 'إزالة الشريط'}
              title="إزالة"
              className="absolute -bottom-5 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-black/70 text-white text-[10px] leading-none flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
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
                className="absolute top-[calc(100%+6px)] left-1/2 -translate-x-1/2 w-28 h-7 px-2 rounded-full bg-white dark:bg-[#24211D] text-[11px] text-center font-alexandria outline-none border border-[#C5A572] shadow-lg"
                style={{ top: h + 6 }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
};
