import { useState } from 'react';
import type React from 'react';
import './interactiveBook.css';

export type BookInteraction = 'hardcover' | 'paperback' | 'flipping' | 'turntable' | 'still';
export type BookStage = 'wood' | 'linen' | 'paper' | 'sand' | 'night';
export type CoverDecoration = 'none' | 'frame' | 'corners' | 'band' | 'emboss';
export type Ruling = 'plain' | 'lines' | 'dots' | 'grid';
export type CoverItem = { id: string; src: string; x: number; y: number; w: number; rot?: number };

export const BOOK_INTERACTIONS: { id: BookInteraction; label: string; hint: string }[] = [
  { id: 'hardcover', label: 'غلاف صلب ينفتح', hint: 'المسي الكتاب فينفتح غلافه وتتفرّق صفحاته' },
  { id: 'paperback', label: 'غلاف ليّن', hint: 'غلاف رقيق لامع ينثني أبعد وتنفرد الصفحات' },
  { id: 'flipping', label: 'صفحات تتقلّب', hint: 'الكتاب مفتوح وصفحاته تتقلّب باستمرار' },
  { id: 'turntable', label: 'يستدير ليُظهر الكعب', hint: 'المسيه فيستدير ويظهر كعبه وعنوانه' },
  { id: 'still', label: 'ثابت', hint: 'بلا حركة' },
];
export const BOOK_STAGES: { id: BookStage; label: string }[] = [
  { id: 'wood', label: 'خشب' }, { id: 'linen', label: 'كتّان' }, { id: 'paper', label: 'ورق' }, { id: 'sand', label: 'رملي' }, { id: 'night', label: 'ليلي' },
];
export const COVER_DECORATIONS: { id: CoverDecoration; label: string }[] = [
  { id: 'none', label: 'بلا زينة' }, { id: 'frame', label: 'إطار مزدوج' }, { id: 'corners', label: 'زوايا' }, { id: 'band', label: 'شريط قرب الكعب' }, { id: 'emboss', label: 'عنوان بارز' },
];

/** The ruling as a small vector tile in her chosen colour: lines, a grid or dots. */
export function rulingTile(kind: Ruling, color: string, spacing = 12) {
  if (kind === 'plain') return 'none';
  const s = Math.max(6, Math.min(30, spacing));
  const c = /^#[0-9a-f]{3,8}$/i.test(color) ? color : '#b5a99a';
  const body = kind === 'lines' ? `<path d="M0 ${s - .5}H${s}" stroke="${c}" stroke-width="1"/>`
    : kind === 'grid' ? `<path d="M0 ${s - .5}H${s}M${s - .5} 0V${s}" stroke="${c}" stroke-width=".8"/>`
    : `<circle cx="${s / 2}" cy="${s / 2}" r="1.1" fill="${c}"/>`;
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}">${body}</svg>`)}")`;
}

export type InteractiveBookProps = {
  title: string; cover: string; coverImage?: string; paper?: string;
  ruling?: Ruling; ink?: string; spacing?: number;
  interaction?: BookInteraction; stage?: BookStage; decoration?: CoverDecoration; decorationColor?: string;
  strap?: string | null; pages?: number; font?: string; items?: CoverItem[];
  shape?: 'square' | 'portrait' | 'landscape';
  onDropItem?: (src: string, x: number, y: number) => void;
};

const SIZE = { portrait: [150, 206], square: [176, 176], landscape: [210, 150] } as const;
const toAr = (n: number) => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);

/** A CSS 3D book in one of several interactive styles. Hover or tap opens it; the keyboard opens it with Enter. */
export function InteractiveBook(p: InteractiveBookProps) {
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState(false);
  const interaction = p.interaction ?? 'hardcover';
  const [w, h] = SIZE[p.shape ?? 'portrait'];
  const pages = p.pages ?? 120;
  const depth = Math.round(Math.max(8, Math.min(34, pages / 12)));
  const style = {
    '--ib-w': w + 'px', '--ib-h': h + 'px', '--ib-d': depth + 'px',
    '--ib-cover': p.cover, '--ib-paper': p.paper ?? '#fbf6ea', '--ib-deco': p.decorationColor ?? '#d8b56a',
    '--ib-ruling': rulingTile(p.ruling ?? 'lines', p.ink ?? '#b5a99a', p.spacing),
    '--ib-strap': p.strap ?? undefined, '--ib-font': p.font,
  } as React.CSSProperties;
  const coverStyle: React.CSSProperties = p.coverImage ? { backgroundImage: `url("${p.coverImage}")`, backgroundSize: 'cover', backgroundPosition: 'center' } : {};
  const isOpen = open || hover;
  const dropHandlers = p.onDropItem ? {
    onDragOver: (e: React.DragEvent) => { if (e.dataTransfer.types.includes('application/x-raqim-cover-item')) e.preventDefault(); },
    onDrop: (e: React.DragEvent) => {
      const src = e.dataTransfer.getData('application/x-raqim-cover-item');
      if (!src) return;
      e.preventDefault();
      const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
      p.onDropItem!(src, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    },
  } : {};
  return (
    <div className={`ib-stage ib-stage-${p.stage ?? 'wood'}`} style={{ perspective: 1100 }}>
      <span className="ib-stage-shadow" aria-hidden="true" />
      <div role="button" tabIndex={0} aria-pressed={isOpen} aria-label={`${p.title || 'دفتر'} — ${BOOK_INTERACTIONS.find(i => i.id === interaction)?.label}`}
        className={`ib-book ib-${interaction}${isOpen ? ' is-open' : ''}`} style={style}
        onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
        onClick={() => setOpen(v => !v)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(v => !v); } }}>
        <div className="ib-back"><div className="ib-face outside" /><div className="ib-face inside" /></div>
        <div className="ib-pages">{[0, 1, 2, 3, 4].map(i => <div key={i} className="ib-page" style={{ '--i': i } as React.CSSProperties} />)}</div>
        <div className="ib-front">
          <div className={`ib-face outside ib-deco-${p.decoration ?? 'frame'}`} style={coverStyle} {...dropHandlers}>
            {p.decoration === 'frame' || p.decoration == null ? <span className="ib-deco-frame" /> : null}
            {p.decoration === 'band' && <span className="ib-deco-band" />}
            {!p.coverImage && <span className="ib-title">{p.title}</span>}
            <span className="ib-pages-note">{toAr(pages)} صفحة</span>
            {p.strap && <span className="ib-strap" />}
            <span className="ib-items">{(p.items ?? []).map(it => <img key={it.id} src={it.src} alt="" draggable={false}
              style={{ left: it.x * 100 + '%', top: it.y * 100 + '%', width: it.w * 100 + '%', transform: `translate(-50%,-50%) rotate(${it.rot ?? 0}deg)` }} />)}</span>
          </div>
          <div className="ib-face inside" />
        </div>
        <div className="ib-spine"><span>{p.title}</span></div>
      </div>
    </div>
  );
}
