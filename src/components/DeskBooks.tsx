/**
 * The far side of the sahifa desk: three free books in a pile — a square one, a tall one and a wide one.
 * Drag the top book aside and let go: it slides to the bottom of the pile and the next one comes up.
 * Double-click (or «فتح») opens the top book to write in it.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import { DeskBook, DeskBookShape } from '../types';
import { playPaperRustleSound } from './ProjectNotebookView';
import { playSettle, RubHandle, startRub } from '../utils/deskSounds';
import { READY_COVERS, READY_TEXTURES, readyCoverById, readyTextureById } from '../utils/readyTextures';
import { compressImageDataUrl } from '../cloud/cloud';

/** Each desk book has its own material unless she chose another. */
const DEFAULT_MATERIAL: Record<string, Pick<DeskBook, 'coverPicture' | 'coverTexture'>> = {
  'desk-square': { coverTexture: 'grain-1' },
  'desk-portrait': { coverTexture: 'fur-2' },
  'desk-landscape': { coverPicture: 'cow-1' },
};
const materialOf = (b: DeskBook) =>
  b.coverPicture || b.coverTexture || b.coverImageUrl ? b : { ...b, ...DEFAULT_MATERIAL[b.id] };

/** Cover look: colour, then a picture, then a lit texture blended over it. */
export const coverStyle = (b: DeskBook): React.CSSProperties => {
  const m = materialOf(b);
  const pic = m.coverImageUrl || readyCoverById(m.coverPicture)?.url;
  return {
    backgroundColor: b.color,
    backgroundImage: pic ? `url(${pic})` : `linear-gradient(135deg, ${b.color}, ${b.color}DD)`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
  };
};
const CoverTexture: React.FC<{ book: DeskBook }> = ({ book }) => {
  const tex = readyTextureById(materialOf(book).coverTexture);
  if (!tex) return null;
  return (
    <span
      aria-hidden="true"
      className="absolute inset-0 rounded-[inherit] pointer-events-none"
      style={{ backgroundImage: `url(${tex.shade})`, backgroundSize: '320px', mixBlendMode: 'soft-light', opacity: 0.95 }}
    />
  );
};

/** Width ÷ height of each book. All three share the sahifa notebook's height. */
const SHAPE: Record<DeskBookShape, { ratio: number; label: string }> = {
  square: { ratio: 1, label: 'مربّع' },
  portrait: { ratio: 1 / 1.5, label: 'مستطيل بالطول' },
  landscape: { ratio: 1.5, label: 'مستطيل بالعرض' },
};

/** The sahifa notebook's height on this screen (same formula as .desk-open-book in index.css). */
const notebookHeight = () =>
  typeof window === 'undefined'
    ? 480
    : Math.min(0.8 * (window.innerHeight - 40), 0.68 * window.innerHeight) + 30;

const useNotebookHeight = () => {
  const [h, setH] = useState(notebookHeight);
  useEffect(() => {
    const on = () => setH(notebookHeight());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return h;
};

/** Where each layer of the pile rests (a slightly untidy stack), as a share of the book height. */
const REST = [
  { x: 0, y: 0, r: -1.5 },
  { x: 0.035, y: 0.02, r: 2 },
  { x: -0.03, y: 0.04, r: -3 },
];

export const DEFAULT_DESK_BOOKS: DeskBook[] = [
  { id: 'desk-square', shape: 'square', title: 'كتاب مربّع', color: '#6B4F3A', pages: ['', ''] },
  { id: 'desk-portrait', shape: 'portrait', title: 'كتاب طولي', color: '#2F4A3A', pages: ['', ''] },
  { id: 'desk-landscape', shape: 'landscape', title: 'كتاب عرضي', color: '#3A4A6B', pages: ['', ''] },
];

const SEND_AWAY_PX = 110;
const OPEN_MS = 760;
const OPEN_EASE = 'cubic-bezier(0.45, 0.05, 0.25, 1)';

export const DeskBooks: React.FC<{
  books: DeskBook[] | undefined;
  onChange: (books: DeskBook[]) => void;
  isDark: boolean;
  /** Paper and leather sounds (follows the notebook's sound setting). */
  soundOn?: boolean;
}> = ({ books: booksProp, onChange, isDark, soundOn = true }) => {
  const books = booksProp && booksProp.length ? booksProp : DEFAULT_DESK_BOOKS;
  const H = useNotebookHeight();
  const sizeOf = (shape: DeskBookShape) => ({ w: Math.round(H * SHAPE[shape].ratio), h: Math.round(H) });
  const rub = useRef<RubHandle | null>(null);
  const lastMove = useRef<{ x: number; y: number; t: number } | null>(null);
  const [drag, setDrag] = useState<{ id: string; dx: number; dy: number } | null>(null);
  const [leaving, setLeaving] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [closingId, setClosingId] = useState<string | null>(null);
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
    lastMove.current = { x: e.clientX, y: e.clientY, t: performance.now() };
    rub.current?.stop();
    rub.current = startRub(soundOn);
    setDrag({ id, dx: 0, dy: 0 });
  };
  const onMove = (e: React.PointerEvent) => {
    if (!start.current) return;
    e.stopPropagation();
    const now = performance.now();
    if (lastMove.current) {
      const dt = Math.max(1, now - lastMove.current.t);
      const speed = Math.hypot(e.clientX - lastMove.current.x, e.clientY - lastMove.current.y) / dt;
      rub.current?.update(speed);
    }
    lastMove.current = { x: e.clientX, y: e.clientY, t: now };
    setDrag({ id: start.current.id, dx: e.clientX - start.current.x, dy: e.clientY - start.current.y });
  };
  const onUp = (e: React.PointerEvent) => {
    if (!start.current) return;
    e.stopPropagation();
    const d = drag;
    start.current = null;
    lastMove.current = null;
    setDrag(null);
    if (d && Math.hypot(d.dx, d.dy) > SEND_AWAY_PX) {
      // slide under the pile: drop its layer first, then move it to the end
      rub.current?.update(1.2);
      setLeaving(d.id);
      window.setTimeout(() => {
        rub.current?.stop();
        rub.current = null;
        playSettle(soundOn);
        sendTopToBottom();
        setLeaving(null);
      }, 300);
    } else {
      rub.current?.stop();
      rub.current = null;
    }
  };

  useEffect(() => () => rub.current?.stop(), []);

  const open = books.find((b) => b.id === openId) || null;
  const openBook = (id: string) => {
    playPaperRustleSound(soundOn);
    setOpenId(id);
  };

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
            const size = sizeOf(b.shape);
            const restShare = REST[Math.min(layer, REST.length - 1)];
            const rest = { x: restShare.x * H, y: restShare.y * H, r: restShare.r };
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
                onDoubleClick={() => isTop && openBook(b.id)}
                onKeyDown={(e) => {
                  if (!isTop) return;
                  if (e.key === 'Enter') openBook(b.id);
                  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                    playSettle(soundOn);
                    sendTopToBottom();
                  }
                }}
                className={`absolute rounded-[6px] ${isTop ? 'cursor-grab active:cursor-grabbing' : ''}`}
                style={{
                  // the opened book is lifted out of the pile (it is drawn by the opening view)
                  visibility: openId === b.id ? 'hidden' : 'visible',
                  width: size.w,
                  height: size.h,
                  left: -size.w / 2,
                  top: -size.h / 2,
                  zIndex: isLeaving ? 0 : 10 - layer,
                  transform: `translate(${rest.x + dx}px, ${rest.y + dy}px) rotate(${rest.r + (dragging ? dx / 40 : 0)}deg)`,
                  transition: dragging ? 'none' : 'transform 320ms cubic-bezier(0.22,1,0.36,1)',
                  ...coverStyle(b),
                  boxShadow: dragging
                    ? '0 26px 40px -14px rgba(0,0,0,0.45)'
                    : '0 10px 22px -10px rgba(0,0,0,0.4), 0 2px 4px rgba(0,0,0,0.15)',
                  touchAction: 'none',
                }}
              >
                <CoverTexture book={b} />
                {/* pages showing at the edge */}
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 bottom-1.5 -right-[3px] w-[5px] rounded-r-sm bg-[repeating-linear-gradient(to_bottom,#F4EFE6_0_2px,#D9D1C3_2px_3px)]"
                />
                {/* spine */}
                <span aria-hidden="true" className="absolute top-0 bottom-0 left-0 w-[14px] rounded-l-[6px] bg-black/20" />
                <span className="absolute inset-x-6 top-1/2 -translate-y-1/2 text-center [text-shadow:0_1px_3px_rgba(0,0,0,0.6)]">
                  <span className="block text-[#F4EFE6] font-alexandria font-bold text-[18px] leading-snug drop-shadow-sm">
                    {b.title}
                  </span>
                  <span className="block mt-1 text-[#F4EFE6]/70 text-[11px]">{SHAPE[b.shape].label}</span>
                </span>
                {isTop && !dragging && (
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => openBook(b.id)}
                    className="absolute bottom-3 left-1/2 -translate-x-1/2 h-6 px-3 rounded-full bg-[#F4EFE6]/90 text-[#1A1917] text-[10px] font-alexandria font-semibold cursor-pointer hover:bg-white"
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
          height={H}
          soundOn={soundOn}
          closing={closingId === open.id}
          onClose={() => {
            playPaperRustleSound(soundOn);
            setClosingId(open.id);
          }}
          onClosed={() => {
            setClosingId(null);
            setOpenId(null);
          }}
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
  /** The notebook's height; the open pages use it, shrunk only if they would not fit. */
  height: number;
  soundOn: boolean;
  /** Being closed: the cover swings back, then onClosed. */
  closing: boolean;
  onClose: () => void;
  onClosed: () => void;
  onChange: (b: DeskBook) => void;
}> = ({ book, height, soundOn, closing, onClose, onClosed, onChange }) => {
  // Physical opening: the closed book lies where the pile was; its cover swings over on the spine.
  const [isOpen, setIsOpen] = useState(false);
  const [leafGone, setLeafGone] = useState(false);
  useEffect(() => {
    const r = requestAnimationFrame(() => requestAnimationFrame(() => setIsOpen(true)));
    const t = window.setTimeout(() => setLeafGone(true), OPEN_MS + 40);
    return () => {
      cancelAnimationFrame(r);
      window.clearTimeout(t);
    };
  }, []);
  useEffect(() => {
    if (!closing) return;
    setLeafGone(false);
    const r = requestAnimationFrame(() => requestAnimationFrame(() => setIsOpen(false)));
    const t = window.setTimeout(onClosed, OPEN_MS + 60);
    return () => {
      cancelAnimationFrame(r);
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closing]);
  const boxRef = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState<{ w: number; h: number }>({ w: 900, h: 600 });
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setRoom({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setRoom({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);
  const spread = book.spread ?? 0;
  const pages = useMemo(() => {
    const p = [...book.pages];
    while (p.length < (spread + 1) * 2) p.push('');
    return p;
  }, [book.pages, spread]);
  // Each page has the book's shape at the notebook's height; shrink both pages together only if needed.
  const ratio = SHAPE[book.shape].ratio;
  const fit = Math.min(1, (room.w - 48) / (2 * height * ratio + 14), (room.h - 150) / height);
  const ph = Math.round(height * fit);
  const pw = Math.round(height * ratio * fit);
  const lastSpread = Math.max(0, Math.ceil(pages.length / 2) - 1);

  const setPage = (i: number, text: string) => {
    const next = [...pages];
    next[i] = text;
    onChange({ ...book, pages: next, spread });
  };
  const goTo = (s: number) => {
    playPaperRustleSound(soundOn);
    onChange({ ...book, pages, spread: Math.max(0, s) });
  };

  const page = (i: number, side: 'right' | 'left') => (
    <textarea
      key={i}
      value={pages[i] || ''}
      onChange={(e) => setPage(i, e.target.value)}
      onPointerDown={(e) => e.stopPropagation()}
      aria-label={`صفحة ${i + 1}`}
      placeholder={i === 0 ? 'اكتب هنا…' : ''}
      className={`relative z-[1] resize-none border-0 outline-none p-4 text-[13px] leading-[26px] text-[#2A2520] bg-[#FBF8F1] ${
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
      ref={boxRef}
      className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 transition-colors duration-500"
      style={{ backgroundColor: isOpen && !closing ? 'rgba(0,0,0,0.10)' : 'rgba(0,0,0,0)' }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        className="flex flex-col items-center gap-2 transition-opacity duration-300"
        style={{ opacity: isOpen && !closing ? 1 : 0, pointerEvents: isOpen && !closing ? 'auto' : 'none' }}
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
        <MaterialPicker book={book} onChange={onChange} />
      </div>

      {/* The book: closed it shows only its cover (left half); the cover swings over on the spine */}
      <div style={{ perspective: 1800 }}>
        <div
          dir="rtl"
          className="relative flex rounded-[6px] p-[6px]"
          style={{
            ...coverStyle(book),
            boxShadow: '0 22px 40px -16px rgba(0,0,0,0.45)',
            transformStyle: 'preserve-3d',
            clipPath: isOpen ? 'inset(-60px -60px -60px -60px)' : 'inset(-60px calc(50% - 1px) -60px -60px)',
            transform: isOpen ? 'translateX(0)' : `translateX(${pw / 2 + 4}px)`,
            transition: `transform ${OPEN_MS}ms ${OPEN_EASE}, clip-path ${OPEN_MS}ms ${OPEN_EASE}`,
          }}
        >
          <CoverTexture book={book} />
          {page(spread * 2, 'right')}
          <span aria-hidden="true" className="relative z-[1] w-[2px] bg-black/25" />
          {page(spread * 2 + 1, 'left')}

          {/* the front cover, hinged on the spine */}
          {!leafGone && (
            <div
              aria-hidden="true"
              className="absolute z-[5] pointer-events-none"
              style={{
                left: 6,
                top: 6,
                width: pw,
                height: ph,
                transformOrigin: 'right center',
                transformStyle: 'preserve-3d',
                transform: isOpen ? 'rotateY(180deg)' : 'rotateY(0deg)',
                transition: `transform ${OPEN_MS}ms ${OPEN_EASE}`,
              }}
            >
              <div
                className="absolute inset-[-6px] rounded-l-[6px] overflow-hidden"
                style={{ ...coverStyle(book), backfaceVisibility: 'hidden', boxShadow: 'inset -10px 0 14px -8px rgba(0,0,0,0.35)' }}
              >
                <CoverTexture book={book} />
                <span className="absolute inset-x-6 top-1/2 -translate-y-1/2 text-center text-[#F4EFE6] font-alexandria font-bold text-[18px] [text-shadow:0_1px_3px_rgba(0,0,0,0.6)]">
                  {book.title}
                </span>
              </div>
              <div
                className="absolute inset-0 rounded-r-[4px]"
                style={{
                  backfaceVisibility: 'hidden',
                  transform: 'rotateY(180deg)',
                  background: '#FBF8F1',
                  backgroundImage: 'repeating-linear-gradient(to bottom, transparent 0 25px, rgba(120,100,80,0.18) 25px 26px)',
                  backgroundPosition: '0 14px',
                  boxShadow: 'inset 12px 0 16px -10px rgba(0,0,0,0.18)',
                }}
              />
            </div>
          )}
        </div>
      </div>

      <div
        className="flex items-center gap-2 text-[11px] text-[#57534E] dark:text-[#CFC8BC] transition-opacity duration-300"
        style={{ opacity: isOpen && !closing ? 1 : 0, pointerEvents: isOpen && !closing ? 'auto' : 'none' }}
      >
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

/** Pick this book's own cover material. */
const MaterialPicker: React.FC<{ book: DeskBook; onChange: (b: DeskBook) => void }> = ({ book, onChange }) => {
  const m = materialOf(book);
  const set = (patch: Partial<DeskBook>) =>
    onChange({ ...book, coverPicture: undefined, coverTexture: undefined, coverImageUrl: undefined, ...patch });
  const chip = 'w-6 h-6 rounded-md cursor-pointer border shrink-0 bg-cover bg-center';
  const ring = (on: boolean) => (on ? 'border-[#C5A572] ring-2 ring-[#C5A572]/60' : 'border-white/60');
  return (
    <div
      dir="rtl"
      role="group"
      aria-label="خامة غلاف الكتاب"
      className="flex items-center gap-1 px-2 py-1 rounded-full bg-black/55 backdrop-blur-sm max-w-[95%] overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <label className={`${chip} ${ring(false)} relative overflow-hidden`} title="لون الغلاف" style={{ background: book.color }}>
        <input
          type="color"
          value={book.color}
          onChange={(e) => onChange({ ...book, color: e.target.value })}
          className="absolute inset-0 opacity-0 cursor-pointer"
          aria-label="لون الغلاف"
        />
      </label>
      <span className="w-px h-4 bg-white/25 mx-0.5" />
      {READY_COVERS.map((c) => (
        <button
          key={c.id}
          type="button"
          onClick={() => set({ coverPicture: c.id })}
          title={c.label}
          aria-label={`خلفية: ${c.label}`}
          aria-pressed={m.coverPicture === c.id}
          className={`${chip} ${ring(m.coverPicture === c.id)}`}
          style={{ backgroundImage: `url(${c.url})` }}
        />
      ))}
      <span className="w-px h-4 bg-white/25 mx-0.5" />
      {READY_TEXTURES.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => set({ coverTexture: t.id })}
          title={t.label}
          aria-label={`ملمس: ${t.label}`}
          aria-pressed={m.coverTexture === t.id}
          className={`${chip} ${ring(m.coverTexture === t.id)}`}
          style={{ backgroundImage: `url(${t.shade})`, backgroundColor: book.color, backgroundBlendMode: 'soft-light' }}
        />
      ))}
      <span className="w-px h-4 bg-white/25 mx-0.5" />
      <label
        className={`${chip} ${ring(!!m.coverImageUrl)} flex items-center justify-center text-white text-[13px] leading-none`}
        title="صورة من جهازك"
        style={m.coverImageUrl ? { backgroundImage: `url(${m.coverImageUrl})` } : undefined}
      >
        {!m.coverImageUrl && '+'}
        <input
          type="file"
          accept="image/*"
          className="hidden"
          aria-label="صورة غلاف من جهازك"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            const fr = new FileReader();
            fr.onload = async () => {
              const raw = String(fr.result || '');
              const small = await compressImageDataUrl(raw, 900, 0.8).catch(() => raw);
              set({ coverImageUrl: small });
            };
            fr.readAsDataURL(f);
          }}
        />
      </label>
    </div>
  );
};
