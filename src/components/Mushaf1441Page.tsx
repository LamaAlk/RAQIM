/**
 * Aan_lama — one page of «مصحف المدينة ١٤٤١» (مجمع الملك فهد): the Complex's own drawing (grey instead of
 * green), and over it an invisible line-by-line text layer placed where each printed line is, so the
 * words can be selected, copied and found with the browser's search.
 *
 * Finger tracking (Lama's rule): the verses start 70% transparent. Where the finger is:
 *   the word under it and the two before it — black;
 *   the two after it — soft black;
 *   everything after those — stays light grey;
 *   the words read before those, in the verse still being read — dark green;
 *   a verse already finished — pale green.
 * The drawing is an image, so each word is coloured by a box laid exactly on it (the 1441 print's own
 * glyph widths place it): a veil of the page colour fades it, a «lighten» tint turns its ink green.
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SURAHS_META } from '../utils/quranData';
import { itemKey, loadLayout, loadPageSvg, loadText, verseIndex, verseTokens, type LineItem, type Mushaf1441Layout, type PageLine } from '../utils/mushaf1441';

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

/** how a word looks in finger tracking */
export type FingerTone = 'ahead' | 'next' | 'now' | 'read' | 'done';

export interface Mushaf1441PageProps {
  page: number;
  isDark?: boolean;
  /** verse keys «surah:ayah» to mark (the verse opened from a card, or the chosen ones) */
  markedKeys?: Set<string>;
  selecting?: boolean;
  onVerseClick?: (verseKey: string) => void;
  onSurahClick?: (surah: number, e: React.MouseEvent) => void;
  /** finger tracking: the tone of each word (by itemKey) and what to do when the finger reaches one */
  finger?: { tone: (key: string) => FingerTone; onTouch: (key: string) => void };
}

export const Mushaf1441Page: React.FC<Mushaf1441PageProps> = ({ page, isDark, markedKeys, selecting, onVerseClick, onSurahClick, finger }) => {
  const [src, setSrc] = useState<string | null>(null);
  const [layout, setLayout] = useState<Mushaf1441Layout | null>(null);
  const [text, setText] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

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
  /** Lama: no grey frame, and the view comes close to the text's margins — only this box of the page shows */
  const [cx0, cy0, cx1, cy1] = page <= 2 ? [138, 175, 372, 470] : page % 2 ? [49, 86, 398, 643] : [111, 86, 460, 643];
  const cw = cx1 - cx0, ch = cy1 - cy0;
  const tokenCache = new Map<number, string[]>();
  const tokensOf = (s: number, a: number) => {
    const k = verseIndex(s, a);
    let t = tokenCache.get(k);
    if (!t) { t = verseTokens(text?.[k] || ''); tokenCache.set(k, t); }
    return t;
  };

  /** the word under the finger: the finger rests just under the line it reads, so look a little above it first */
  const touchAt = (clientX: number, clientY: number) => {
    const box = boxRef.current?.getBoundingClientRect();
    if (!box || !finger) return;
    const x = ((clientX - box.left) / box.width) * W;
    const y = ((clientY - box.top) / box.height) * H;
    for (const dy of [0.5, 0, 0.95]) {
      for (const line of lines) {
        const [y0, y1, x0, x1, c] = line;
        const yy = y - dy * (y1 - y0);
        if (!Array.isArray(c) || yy < y0 || yy > y1) continue;
        const w = x1 - x0;
        for (const it of c) {
          if (x >= x1 - it[4] * w && x <= x1 - it[3] * w) { finger.onTouch(itemKey(page, it)); return; }
        }
      }
    }
  };

  /** consecutive words of one verse share one span (so copying keeps natural spaces) */
  const groups = (c: LineItem[]) => {
    const out: Array<{ s: number; a: number; end: boolean; items: LineItem[] }> = [];
    for (const it of c) {
      const last = out[out.length - 1];
      if (it[2] >= 0 && last && !last.end && last.s === it[0] && last.a === it[1]) last.items.push(it);
      else out.push({ s: it[0], a: it[1], end: it[2] < 0, items: [it] });
    }
    return out;
  };

  return (
    <div className="raqim-m1441-fit">
    <div
      className={'raqim-m1441-page' + (isDark ? ' is-dark' : '') + (finger ? ' is-finger' : '')}
      style={{ aspectRatio: cw + ' / ' + ch, ['--r' as string]: String(cw / ch) } as React.CSSProperties}
      aria-label={'صفحة ' + page}
      onPointerDown={finger ? (e) => touchAt(e.clientX, e.clientY) : undefined}
      onPointerMove={finger ? (e) => { if (e.pointerType === 'mouse' || e.buttons) touchAt(e.clientX, e.clientY); } : undefined}
    >
    <div ref={boxRef} className="raqim-m1441-stage" style={{ left: (-cx0 / cw) * 100 + '%', top: (-cy0 / ch) * 100 + '%', width: (W / cw) * 100 + '%', height: (H / ch) * 100 + '%' }}>
      {src ? <img src={src} alt="" draggable={false} className="raqim-m1441-img" /> : !failed && <div className="raqim-m1441-wait" />}
      {failed && <p className="raqim-m1441-failed">تعذّر تحميل الصفحة</p>}

      {src && finger && (
        <div className="raqim-m1441-tones" aria-hidden="true">
          {lines.map((line, i) => {
            const [y0, y1, x0, x1, c] = line;
            if (!Array.isArray(c)) return null;
            const w = x1 - x0;
            return c.map((it, j) => {
              const tone = finger.tone(itemKey(page, it));
              if (tone === 'now') return null;
              const left = x1 - it[4] * w, right = x1 - it[3] * w;
              return (
                <i
                  key={i + '-' + j}
                  className={'raqim-m1441-tone is-' + tone}
                  style={{ left: (left / W) * 100 + '%', width: ((right - left) / W) * 100 + '%', top: (y0 / H) * 100 + '%', height: ((y1 - y0) / H) * 100 + '%' }}
                />
              );
            });
          })}
        </div>
      )}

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
                {groups(c).map((g, j) => {
                  const key = g.s + ':' + g.a;
                  const mark = markedKeys?.has(key) ? ' is-marked' : '';
                  const click = selecting && onVerseClick ? () => onVerseClick(key) : undefined;
                  if (g.end) return <span key={j} data-verse-key={key} className={'raqim-m1441-end' + mark} onClick={click}>{' ' + toAr(g.a) + ' '}</span>;
                  const toks = tokensOf(g.s, g.a);
                  const words = g.items.map((it) => toks[it[2]] || '').join(' ');
                  return <span key={j} data-verse-key={key} className={'raqim-m1441-w' + mark + (click ? ' is-pick' : '')} onClick={click}>{(j ? ' ' : '') + words}</span>;
                })}
              </TextLine>
            );
          })}
        </div>
      )}
    </div>
    </div>
    </div>
  );
};
