/**
 * Aan_lama — one page of «مصحف المدينة ١٤٤١» (مجمع الملك فهد): the Complex's own drawing (grey instead of
 * green), and over it an invisible line-by-line text layer placed where each printed line is, so the
 * words can be selected, copied and found with the browser's search.
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SURAHS_META } from '../utils/quranData';
import { loadLayout, loadPageSvg, loadText, verseIndex, verseTokens, type Mushaf1441Layout, type PageLine } from '../utils/mushaf1441';

const AR = '٠١٢٣٤٥٦٧٨٩';
const toAr = (n: number) => String(n).replace(/\d/g, (d) => AR[Number(d)]);
const BASMALA = 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ';

/** A line of invisible text, stretched to the printed line's width so a selection covers the same words. */
function TextLine({ line, W, H, children, className = '' }: { line: PageLine; W: number; H: number; children: React.ReactNode; className?: string; key?: React.Key }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLSpanElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const a = outer.current, b = inner.current;
    if (!a || !b) return;
    const fit = () => { const w = b.offsetWidth; if (w > 0) setScale(a.clientWidth / w); };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(a);
    let alive = true;
    void document.fonts.ready.then(() => { if (alive) fit(); });
    return () => { alive = false; ro.disconnect(); };
  }, []);
  const [y0, y1, x0, x1] = line;
  return (
    <div
      ref={outer}
      className={'raqim-m1441-line ' + className}
      style={{ top: (y0 / H) * 100 + '%', height: ((y1 - y0) / H) * 100 + '%', left: (x0 / W) * 100 + '%', width: ((x1 - x0) / W) * 100 + '%' }}
    >
      <span ref={inner} className="raqim-m1441-text" style={{ transform: 'scaleX(' + scale + ')', fontSize: ((y1 - y0) / H) * 100 * 0.5 + 'cqh' }}>
        {children}
      </span>
    </div>
  );
}

export interface Mushaf1441PageProps {
  page: number;
  isDark?: boolean;
  /** verse keys «surah:ayah» to mark (the verse opened from a card, or the chosen ones) */
  markedKeys?: Set<string>;
  selecting?: boolean;
  onVerseClick?: (verseKey: string) => void;
  onSurahClick?: (surah: number, e: React.MouseEvent) => void;
}

export const Mushaf1441Page: React.FC<Mushaf1441PageProps> = ({ page, isDark, markedKeys, selecting, onVerseClick, onSurahClick }) => {
  const [src, setSrc] = useState<string | null>(null);
  const [layout, setLayout] = useState<Mushaf1441Layout | null>(null);
  const [text, setText] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setSrc(null);
    setFailed(false);
    Promise.all([loadPageSvg(page), loadLayout(), loadText()])
      .then(([s, l, t]) => { if (alive) { setSrc(s); setLayout(l); setText(t); } })
      .catch(() => { if (alive) setFailed(true); });
    // the neighbours, so turning the page is instant
    for (const n of [page + 2, page + 3]) if (n <= 604) void loadPageSvg(n).catch(() => undefined);
    return () => { alive = false; };
  }, [page]);

  const W = layout?.w || 510.236;
  const H = layout?.h || 729.448;
  const lines = layout?.pages[page - 1] || [];
  const tokenCache = new Map<number, string[]>();
  const tokensOf = (s: number, a: number) => {
    const k = verseIndex(s, a);
    let t = tokenCache.get(k);
    if (!t) { t = verseTokens(text?.[k] || ''); tokenCache.set(k, t); }
    return t;
  };

  return (
    <div className={'raqim-m1441-page' + (isDark ? ' is-dark' : '')} style={{ aspectRatio: W + ' / ' + H }} aria-label={'صفحة ' + page}>
      {src ? <img src={src} alt="" draggable={false} className="raqim-m1441-img" /> : !failed && <div className="raqim-m1441-wait" />}
      {failed && <p className="raqim-m1441-failed">تعذّر تحميل الصفحة</p>}
      {src && text && (
        <div className="raqim-m1441-layer" dir="rtl">
          {lines.map((line, i) => {
            const c = line[4];
            if (!Array.isArray(c)) {
              if ('h' in c) {
                const name = SURAHS_META.find((m) => m.number === c.h)?.name || '';
                return (
                  <TextLine key={i} line={line} W={W} H={H} className="is-head">
                    <span role="button" tabIndex={0} onClick={(e) => onSurahClick?.(c.h, e)}>سُورَةُ {name}</span>
                  </TextLine>
                );
              }
              return <TextLine key={i} line={line} W={W} H={H}>{BASMALA}</TextLine>;
            }
            return (
              <TextLine key={i} line={line} W={W} H={H}>
                {c.map((seg, j) => {
                  const key = seg[0] + ':' + seg[1];
                  const mark = markedKeys?.has(key) ? ' is-marked' : '';
                  const click = selecting && onVerseClick ? () => onVerseClick(key) : undefined;
                  if (seg[2] === -1) {
                    return <span key={j} data-verse-key={key} className={'raqim-m1441-end' + mark} onClick={click}>{' ' + toAr(seg[1]) + ' '}</span>;
                  }
                  const words = tokensOf(seg[0], seg[1]).slice(seg[2], (seg as number[])[3] + 1).join(' ');
                  return <span key={j} data-verse-key={key} className={'raqim-m1441-w' + mark + (click ? ' is-pick' : '')} onClick={click}>{(j ? ' ' : '') + words}</span>;
                })}
              </TextLine>
            );
          })}
        </div>
      )}
    </div>
  );
};
