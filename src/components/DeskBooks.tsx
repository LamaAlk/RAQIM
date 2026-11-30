/**
 * The far side of the sahifa desk: three free books in a pile — a square one, a tall one and a wide one.
 * Drag the top book aside and let go: it slides to the bottom of the pile and the next one comes up.
 * Double-click (or «فتح») opens the top book to write in it.
 */
import React, { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import { DeskBook, DeskBookShape } from '../types';

/** Book sizes on the desk (px). Height ÷ width: square 1, tall 1.5, wide ⅔. */
const SIZE: Record<DeskBookShape, { w: number; h: number; label: string }> = {
  square: { w: 250, h: 250, label: 'مربّع' },
  portrait: { w: 210, h: 315, label: 'مستطيل بالطول' },
  landscape: { w: 330, h: 220, label: 'مستطيل بالعرض' },
};

/** Where each layer of the pile rests (a slightly untidy stack). */
const REST = [
  { x: 0, y: 0, r: -2 },
  { x: 16, y: 10, r: 3 },
  { x: -14, y: 18, r: -5 },
];

export const DEFAULT_DESK_BOOKS: DeskBook[] = [
  { id: 'desk-square', shape: 'square', title: 'كتاب مربّع', color: '#6B4F3A', pages: ['', ''] },
  { id: 'desk-portrait', shape: 'portrait', title: 'كتاب طولي', color: '#2F4A3A', pages: ['', ''] },
  { id: 'desk-landscape', shape: 'landscape', title: 'كتاب عرضي', color: '#3A4A6B', pages: ['', ''] },
];

const SEND_AWAY_PX = 110;

export const DeskBooks: React.FC<{
  books: DeskBook[] | undefined;
  onChange: (books: DeskBook[]) => void;
  isDark: boolean;
}> = ({ books: booksProp, onChange, isDark }) => {
  const books = booksProp && booksProp.length ? booksProp : DEFAULT_DESK_BOOKS;
  const [drag, setDrag] = useState<{ id: string; dx: number; dy: number } | null>(null);
  const [leaving, setLeaving] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const start = useRef<{ x: number; y: number; id: string } | null>(null);

  const top = books[0];

  const sendTopToBottom = () => {
    if (books.length < 2) return;
    onChange([...books.slice(1), books[0]]);
  };

  const onDown = (e: React.PointerEvent, id: string) => {
    if (id !== top.id) return;
    e.stopPropagation();
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      /* not a live pointer */
    }
    start.current = { x: e.clientX, y: e.clientY, id };
    setDrag({ id, dx: 0, dy: 0 });
  };
  const onMove = (e: React.PointerEvent) => {
    if (!start.current) return;
    e.stopPropagation();
    setDrag({ id: start.current.id, dx: e.clientX - start.current.x, dy: e.clientY - start.current.y });
  };
  const onUp = (e: React.PointerEvent) => {
    if (!start.current) return;
    e.stopPropagation();
    const d = drag;
    start.current = null;
    setDrag(null);
    if (d && Math.hypot(d.dx, d.dy) > SEND_AWAY_PX) {
      // slide under the pile: drop its layer first, then move it to the end
      setLeaving(d.id);
      window.setTimeout(() => {
        sendTopToBottom();
        setLeaving(null);
      }, 260);
    }
  };

  const open = books.find((b) => b.id === openId) || null;

  return (
    <div dir="rtl" className="absolute inset-0 select-none">
      <p className="absolute top-3 inset-x-0 text-center text-[10px] text-[#8A8378] dark:text-[#9A9285] pointer-events-none">
        اسحب الكتاب اللي فوق على جنب ينزل تحت الكومة · ضغطتين تفتحه
      </p>

      {/* The pile */}
      <div className="absolute left-1/2 top-1/2" style={{ width: 0, height: 0 }}>
        {books
          .map((b, layer) => ({ b, layer }))
          .reverse() // draw the bottom first
          .map(({ b, layer }) => {
            const size = SIZE[b.shape];
            const rest = REST[Math.min(layer, REST.length - 1)];
            const isTop = layer === 0;
            const dragging = drag?.id === b.id;
            const isLeaving = leaving === b.id;
            const dx = dragging ? drag!.dx : 0;
            const dy = dragging ? drag!.dy : 0;
            return (
              <div
                key={b.id}
                role={isTop ? 'button' : undefined}
                tabIndex={isTop ? 0 : -1}
                aria-label={isTop ? `${b.title} — اسحبه على جنب أو اضغط مرتين لفتحه` : b.title}
                onPointerDown={(e) => onDown(e, b.id)}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={onUp}
                onDoubleClick={() => isTop && setOpenId(b.id)}
                onKeyDown={(e) => {
                  if (!isTop) return;
                  if (e.key === 'Enter') setOpenId(b.id);
                  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') sendTopToBottom();
                }}
                className={`absolute rounded-[6px] ${isTop ? 'cursor-grab active:cursor-grabbing' : ''}`}
                style={{
                  width: size.w,
                  height: size.h,
                  left: -size.w / 2,
                  top: -size.h / 2,
                  zIndex: isLeaving ? 0 : 10 - layer,
                  transform: `translate(${rest.x + dx}px, ${rest.y + dy}px) rotate(${rest.r + (dragging ? dx / 40 : 0)}deg)`,
                  transition: dragging ? 'none' : 'transform 320ms cubic-bezier(0.22,1,0.36,1)',
                  background: `linear-gradient(135deg, ${b.color}, ${b.color}DD)`,
                  boxShadow: dragging
                    ? '0 26px 40px -14px rgba(0,0,0,0.45)'
                    : '0 10px 22px -10px rgba(0,0,0,0.4), 0 2px 4px rgba(0,0,0,0.15)',
                  touchAction: 'none',
                }}
              >
                {/* pages showing at the edge */}
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 bottom-1.5 -right-[3px] w-[5px] rounded-r-sm bg-[repeating-linear-gradient(to_bottom,#F4EFE6_0_2px,#D9D1C3_2px_3px)]"
                />
                {/* spine */}
                <span aria-hidden="true" className="absolute top-0 bottom-0 left-0 w-[14px] rounded-l-[6px] bg-black/20" />
                <span className="absolute inset-x-6 top-1/2 -translate-y-1/2 text-center">
                  <span className="block text-[#F4EFE6] font-alexandria font-bold text-[15px] leading-snug drop-shadow-sm">
                    {b.title}
                  </span>
                  <span className="block mt-1 text-[#F4EFE6]/70 text-[10px]">{size.label}</span>
                </span>
                {isTop && !dragging && (
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => setOpenId(b.id)}
                    className="absolute bottom-2 left-1/2 -translate-x-1/2 h-6 px-3 rounded-full bg-[#F4EFE6]/90 text-[#1A1917] text-[10px] font-alexandria font-semibold cursor-pointer hover:bg-white"
                  >
                    فتح
                  </button>
                )}
              </div>
            );
          })}
      </div>

      {open && (
        <OpenDeskBook
          book={open}
          isDark={isDark}
          onClose={() => setOpenId(null)}
          onChange={(next) => onChange(books.map((b) => (b.id === next.id ? next : b)))}
        />
      )}
    </div>
  );
};

/** An opened desk book: two pages side by side, each in the book's shape. */
const OpenDeskBook: React.FC<{
  book: DeskBook;
  isDark: boolean;
  onClose: () => void;
  onChange: (b: DeskBook) => void;
}> = ({ book, onClose, onChange }) => {
  const spread = book.spread ?? 0;
  const pages = useMemo(() => {
    const p = [...book.pages];
    while (p.length < (spread + 1) * 2) p.push('');
    return p;
  }, [book.pages, spread]);
  const size = SIZE[book.shape];
  // open pages: a bit larger than the closed book, same proportions
  const scale = book.shape === 'landscape' ? 1.05 : 1.25;
  const pw = Math.round(size.w * scale);
  const ph = Math.round(size.h * scale);
  const lastSpread = Math.max(0, Math.ceil(pages.length / 2) - 1);

  const setPage = (i: number, text: string) => {
    const next = [...pages];
    next[i] = text;
    onChange({ ...book, pages: next, spread });
  };
  const goTo = (s: number) => onChange({ ...book, pages, spread: Math.max(0, s) });

  const page = (i: number, side: 'right' | 'left') => (
    <textarea
      key={i}
      value={pages[i] || ''}
      onChange={(e) => setPage(i, e.target.value)}
      onPointerDown={(e) => e.stopPropagation()}
      aria-label={`صفحة ${i + 1}`}
      placeholder={i === 0 ? 'اكتب هنا…' : ''}
      className={`resize-none border-0 outline-none p-4 text-[13px] leading-[26px] text-[#2A2520] bg-[#FBF8F1] ${
        side === 'right' ? 'rounded-r-[4px]' : 'rounded-l-[4px]'
      }`}
      style={{
        width: pw,
        height: ph,
        backgroundImage: 'repeating-linear-gradient(to bottom, transparent 0 25px, rgba(120,100,80,0.18) 25px 26px)',
        backgroundPosition: '0 14px',
      }}
    />
  );

  return (
    <div
      className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-black/10"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center gap-2">
        <input
          value={book.title}
          onChange={(e) => onChange({ ...book, title: e.target.value.slice(0, 40) })}
          aria-label="اسم الكتاب"
          className="h-7 px-3 rounded-full bg-white/90 dark:bg-[#24211D] text-[12px] font-alexandria font-bold text-center text-[#1A1917] dark:text-[#F3EFE6] border border-[#E5E1D8] dark:border-[#2C2A26] outline-none"
        />
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق الكتاب"
          className="w-7 h-7 rounded-full bg-white/90 dark:bg-[#24211D] flex items-center justify-center cursor-pointer border border-[#E5E1D8] dark:border-[#2C2A26]"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div
        dir="rtl"
        className="flex rounded-[6px] p-[6px]"
        style={{ background: book.color, boxShadow: '0 22px 40px -16px rgba(0,0,0,0.45)' }}
      >
        {page(spread * 2, 'right')}
        <span aria-hidden="true" className="w-[2px] bg-black/25" />
        {page(spread * 2 + 1, 'left')}
      </div>

      <div className="flex items-center gap-2 text-[11px] text-[#57534E] dark:text-[#CFC8BC]">
        <button
          type="button"
          onClick={() => goTo(spread - 1)}
          disabled={spread === 0}
          aria-label="الصفحتان السابقتان"
          className="w-7 h-7 rounded-full bg-white/90 dark:bg-[#24211D] flex items-center justify-center cursor-pointer disabled:opacity-40"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
        <span>
          {spread * 2 + 1}–{spread * 2 + 2}
        </span>
        <button
          type="button"
          onClick={() => goTo(spread + 1)}
          aria-label={spread >= lastSpread ? 'صفحتان جديدتان' : 'الصفحتان التاليتان'}
          className="w-7 h-7 rounded-full bg-white/90 dark:bg-[#24211D] flex items-center justify-center cursor-pointer"
        >
          {spread >= lastSpread ? <Plus className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
        </button>
      </div>
    </div>
  );
};
