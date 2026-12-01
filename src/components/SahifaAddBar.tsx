/**
 * The sahifa's add-bar, attached under the top bar. Every button that adds something lives here, in three groups
 * with a fine vertical divider between them:
 *   التنظيم   — دفتر · حدث · علامة
 *   التدوين   — نص · مذكرة · رسم (the brushes drop down from it)
 *   إضافات    — صورة · ستيكر · صورة على اللوح · بطاقة
 * Nothing here is repeated on the round dials.
 */
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookPlus, Bookmark, Brush, CalendarPlus, ChevronDown, Eraser, Image as ImageIcon, ImagePlus, SquarePlus, StickyNote, Sticker, Type } from 'lucide-react';
import { PEN_KINDS, PEN_NAMES, PenKind, drawPenPreview } from '../utils/penKind';
import { toAr } from './NotebookRibbons';
import type { DialAnchor } from './SahifaDial';

const BrushPreview: React.FC<{ kind: PenKind }> = ({ kind }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    drawPenPreview(ctx, kind, '#2A2724', c.width, c.height);
  }, [kind]);
  return <canvas ref={ref} width={120} height={28} className="block shrink-0" aria-hidden="true" />;
};

export interface SahifaAddBarProps {
  onAgenda: () => void;
  onEvent: () => void;
  onBookmark: (anchor: DialAnchor) => void;
  onText: () => void;
  onNote: () => void;
  onImage: () => void;
  onSticker: () => void;
  /** On the wall board: a picture, and a card. */
  onBoardImage: () => void;
  onCard: () => void;
  /** The brush in hand (while drawing) and whether the eraser is in hand. */
  activeBrush: PenKind | null;
  erasing: boolean;
  onPickBrush: (k: PenKind) => void;
  onEraser: () => void;
}

const Btn: React.FC<{
  label: string;
  Icon: React.FC<{ className?: string }>;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  on?: boolean;
  caret?: boolean;
}> = ({ label, Icon, onClick, on, caret }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    aria-pressed={on || undefined}
    className={`flex items-center gap-1.5 h-7 px-2.5 rounded-full text-[12px] font-alexandria whitespace-nowrap cursor-pointer transition-colors ${
      on
        ? 'bg-[#1A1917] text-[#F3EFE6] dark:bg-[#C5A572] dark:text-[#141311]'
        : 'text-[#3A3A3A] dark:text-[#EAE4DA] hover:bg-black/5 dark:hover:bg-white/10'
    }`}
  >
    <Icon className="w-3.5 h-3.5" />
    <span>{label}</span>
    {caret && <ChevronDown className="w-3 h-3 opacity-60" />}
  </button>
);

const Divider: React.FC = () => <span aria-hidden="true" className="w-px h-4 bg-[#1A1917]/15 dark:bg-white/15 mx-1 shrink-0" />;

export const SahifaAddBar: React.FC<SahifaAddBarProps> = (p) => {
  const [menu, setMenu] = useState<{ left: number; top: number } | null>(null);
  const drawBtn = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const away = (e: PointerEvent) => {
      const t = e.target as Node;
      if (menuRef.current?.contains(t) || drawBtn.current?.contains(t)) return;
      setMenu(null);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(null);
    document.addEventListener('pointerdown', away, true);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      document.removeEventListener('keydown', esc);
    };
  }, [menu]);

  const anchorOf = (el: HTMLElement): DialAnchor => {
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.bottom + 6, right: r.right, dialTop: r.top };
  };

  const openMenu = () => {
    const r = drawBtn.current?.getBoundingClientRect();
    if (!r) return;
    setMenu((m) => (m ? null : { left: r.left + r.width / 2, top: r.bottom + 6 }));
  };

  return (
    <>
      <div
        dir="rtl"
        data-sahifa-dial=""
        className="hidden sm:flex fixed top-[48px] left-1/2 -translate-x-1/2 z-[49] items-center gap-0.5 px-2 py-1 rounded-full bg-[#F5F2ED] dark:bg-[#1C1A17] border border-[#D1D1D1]/45 dark:border-[#C5A572]/20 shadow-[0_4px_16px_rgba(0,0,0,0.06),0_1px_3px_rgba(0,0,0,0.05)]"
        role="toolbar"
        aria-label="إضافة إلى الصحيفة"
      >
        {/* التنظيم */}
        <div className="flex items-center" role="group" aria-label="التنظيم">
          <Btn label="دفتر" Icon={BookPlus} onClick={p.onAgenda} />
          <Btn label="حدث" Icon={CalendarPlus} onClick={p.onEvent} />
          <Btn label="علامة" Icon={Bookmark} onClick={(e) => p.onBookmark(anchorOf(e.currentTarget))} />
        </div>
        <Divider />
        {/* التدوين */}
        <div className="flex items-center" role="group" aria-label="التدوين">
          <Btn label="نص" Icon={Type} onClick={p.onText} />
          <Btn label="مذكرة" Icon={StickyNote} onClick={p.onNote} />
          <div ref={drawBtn}>
            <Btn label="رسم" Icon={Brush} on={Boolean(p.activeBrush) || p.erasing} caret onClick={openMenu} />
          </div>
        </div>
        <Divider />
        {/* إضافات */}
        <div className="flex items-center" role="group" aria-label="إضافات">
          <Btn label="صورة" Icon={ImageIcon} onClick={p.onImage} />
          <Btn label="ستيكر" Icon={Sticker} onClick={p.onSticker} />
          <Btn label="صورة على اللوح" Icon={ImagePlus} onClick={p.onBoardImage} />
          <Btn label="بطاقة" Icon={SquarePlus} onClick={p.onCard} />
        </div>
      </div>

      {menu &&
        createPortal(
          <div
            ref={menuRef}
            dir="rtl"
            data-sahifa-dial=""
            role="menu"
            aria-label="أنواع الفرش"
            className="fixed z-[60] -translate-x-1/2 w-[236px] max-h-[70vh] overflow-y-auto rounded-2xl bg-[#F5F2ED] dark:bg-[#1C1A17] border border-[#D1D1D1]/55 dark:border-[#C5A572]/25 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.35)] py-1.5"
            style={{ left: menu.left, top: menu.top }}
          >
            {PEN_KINDS.map((k, i) => {
              const on = p.activeBrush === k;
              return (
                <button
                  key={k}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    p.onPickBrush(k);
                    setMenu(null);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-1.5 text-right cursor-pointer transition-colors ${
                    on ? 'bg-black/8 dark:bg-white/12' : 'hover:bg-black/5 dark:hover:bg-white/8'
                  }`}
                >
                  <span className="w-5 text-center text-[12px] text-[#6B665D] dark:text-[#B5AEA2] font-alexandria">{toAr(i + 1)}</span>
                  <span className="flex-1 text-[12px] text-[#2A2724] dark:text-[#EAE4DA] font-alexandria">{PEN_NAMES[k]}</span>
                  <span className="dark:invert">
                    <BrushPreview kind={k} />
                  </span>
                </button>
              );
            })}
            <span aria-hidden="true" className="block h-px mx-3 my-1 bg-[#1A1917]/10 dark:bg-white/10" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                p.onEraser();
                setMenu(null);
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-1.5 text-right cursor-pointer ${
                p.erasing ? 'bg-black/8 dark:bg-white/12' : 'hover:bg-black/5 dark:hover:bg-white/8'
              }`}
            >
              <Eraser className="w-4 h-4 text-[#6B665D] dark:text-[#B5AEA2]" />
              <span className="flex-1 text-[12px] text-[#2A2724] dark:text-[#EAE4DA] font-alexandria">ممحاة</span>
            </button>
          </div>,
          document.body
        )}
    </>
  );
};
