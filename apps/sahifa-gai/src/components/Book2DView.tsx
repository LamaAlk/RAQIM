import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, PenLine, X } from 'lucide-react';
import type { RenderQualityPreset, StudioEphemeraItem } from '../types/sahifa';
import type { BookSpread2D } from '../scene/sahifaSceneBuilder';
import { getEphemeraAsset } from '../data/ephemeraCatalog';
import { analyzeEphemeraAsset, composeEphemeraCanvas } from '../scene/ephemeraEngine';

/**
 * The open journal as a flat 2D scene, for the vertical / front view: the same page canvases the 3D pages are painted
 * with, drawn pixel for pixel, and every piece stuck on the pages as its own cut-out picture with its shadow.
 * How fine it is drawn follows the scene's own «سريع / متوازن / سينمائي» setting.
 * Where a piece sits: the same u / v the 3D scene uses — across the page from the gutter, (u + 1) / 2 of its width;
 * down the page, 0.5 + 0.46·v of its height; its width defaultWorldWidth · scale · 0.66 world units.
 */

const QUALITY: Record<RenderQualityPreset, { dpr: number; shadow: (lift: number) => string }> = {
  fast: { dpr: 1, shadow: () => 'drop-shadow(0 2px 3px rgba(40,28,16,0.35))' },
  balanced: { dpr: 1.5, shadow: (l) => `drop-shadow(0 ${2 + l}px ${4 + l * 2}px rgba(40,28,16,0.34))` },
  cinematic: {
    dpr: 2,
    shadow: (l) => `drop-shadow(0 1px 1px rgba(30,20,10,0.32)) drop-shadow(0 ${3 + l}px ${7 + l * 3}px rgba(40,28,16,0.26))`,
  },
};

export interface Book2DRect { left: number; top: number; width: number; height: number }

export function Book2DView({ bookId, bookName, quality, getSpread, sheetKey, items, editing, onFlip, onEdit, onClose, onSpreadRect }: {
  bookId: string;
  bookName: string;
  quality: RenderQualityPreset;
  getSpread: () => BookSpread2D | null;
  /** changes whenever the 3D book turns a page, so the pages are read again */
  sheetKey: string;
  items: StudioEphemeraItem[];
  editing: boolean;
  onFlip: (dir: 1 | -1) => void;
  onEdit: () => void;
  onClose: () => void;
  onSpreadRect: (rect: Book2DRect | null, spread: BookSpread2D | null) => void;
}) {
  const q = QUALITY[quality] ?? QUALITY.cinematic;
  const [spread, setSpread] = useState<BookSpread2D | null>(getSpread);
  const wrapRef = useRef<HTMLDivElement>(null);
  const leftRef = useRef<HTMLCanvasElement>(null);
  const rightRef = useRef<HTMLCanvasElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [pics, setPics] = useState<Record<string, string>>({});

  // a closed journal is opened first: its pages are only there when it is open
  useEffect(() => {
    const sp = getSpread();
    if (sp && sp.open < 0.5) onFlip(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId]);

  // read the pages again after every turn (the 3D book repaints its canvases a moment after the turn starts)
  useEffect(() => {
    setSpread(getSpread());
    const t1 = window.setTimeout(() => setSpread(getSpread()), 350);
    const t2 = window.setTimeout(() => setSpread(getSpread()), 900);
    return () => { window.clearTimeout(t1); window.clearTimeout(t2); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheetKey, bookId]);

  // the spread as large as the window allows, at the pages' own proportions
  const aspect = spread ? (spread.left.width * 2) / spread.left.height : 1.46;
  useEffect(() => {
    const fit = () => {
      const maxW = window.innerWidth * 0.9, maxH = window.innerHeight * 0.8;
      const w = Math.min(maxW, maxH * aspect);
      setBox({ w, h: w / aspect });
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [aspect]);

  // the pages, pixel for pixel from the 3D book's own canvases
  useEffect(() => {
    if (!spread || box.w === 0) return;
    const draw = (c: HTMLCanvasElement | null, src: BookSpread2D['left']) => {
      if (!c) return;
      const pw = Math.round((box.w / 2) * q.dpr), ph = Math.round(box.h * q.dpr);
      c.width = Math.min(pw, src.width * 2);
      c.height = Math.min(ph, src.height * 2);
      const g = c.getContext('2d')!;
      g.imageSmoothingQuality = 'high';
      g.drawImage(src, 0, 0, c.width, c.height);
    };
    draw(leftRef.current, spread.left);
    draw(rightRef.current, spread.right);
  }, [spread, box, q.dpr]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || box.w === 0) { onSpreadRect(null, spread); return; }
    const r = el.getBoundingClientRect();
    onSpreadRect({ left: r.left, top: r.top, width: r.width, height: r.height }, spread);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [box, spread]);

  // the pieces on this spread, each composed exactly as the 3D scene composes it
  const onSpread = useMemo(
    () =>
      items.filter(
        (it) => it.hostType === 'book_page' && it.hostBookId === bookId && (!it.sheetNumber || it.sheetNumber === spread?.currentSheet)
      ),
    [items, bookId, spread?.currentSheet]
  );
  useEffect(() => {
    let alive = true;
    onSpread.forEach(async (it) => {
      const sig = `${it.id}|${it.assetId}|${JSON.stringify(it.slotPhotos ?? {}).length}|${it.noteText ?? ''}`;
      if (pics[sig]) return;
      const analyzed = await analyzeEphemeraAsset(it.assetId);
      if (!analyzed || !alive) return;
      const canvas = await composeEphemeraCanvas(analyzed, it.slotPhotos, it.noteText);
      if (!alive) return;
      const url = canvas.toDataURL('image/png');
      setPics((p) => ({ ...p, [sig]: url }));
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onSpread]);

  const piece = (it: StudioEphemeraItem) => {
    if (!spread) return null;
    const asset = getEphemeraAsset(it.assetId);
    const sig = `${it.id}|${it.assetId}|${JSON.stringify(it.slotPhotos ?? {}).length}|${it.noteText ?? ''}`;
    const src = pics[sig];
    if (!asset || !src) return null;
    const pageW = box.w / 2;
    const w = ((asset.defaultWorldWidth * it.scale * 0.66) / spread.pageWidth) * pageW;
    const x = ((it.u + 1) / 2) * pageW + (it.pageSide === 'left' ? 0 : pageW);
    const y = (0.5 + 0.46 * Math.max(-0.84, Math.min(0.84, it.v))) * box.h;
    const ink = it.assetId.startsWith('ink_');
    return (
      <img key={it.id} src={src} alt="" draggable={false}
        className="absolute pointer-events-none select-none"
        style={{
          left: x, top: y, width: w, transform: `translate(-50%, -50%) rotate(${-it.rotation}rad)`,
          filter: ink ? undefined : q.shadow(asset.stiffness === 'rigid' ? 3 : 1),
        }} />
    );
  };

  const sheet = spread?.currentSheet ?? 1;
  return (
    <div className="fixed inset-0 z-[50] flex flex-col items-center justify-center gap-3 bg-[#120E0B]/92" dir="rtl"
      onPointerDown={(e) => { if (e.target === e.currentTarget && !editing) onClose(); }}>
      <div className="flex items-center gap-3 text-[#F5EFE6]">
        <span className="font-display text-sm font-bold">{bookName}</span>
        {spread && <span className="text-xs text-[#AFA290]">ورقة {sheet} / {spread.totalSheets}</span>}
      </div>

      {spread ? (
        <div ref={wrapRef} className="relative flex" dir="ltr"
          style={{ width: box.w, height: box.h, boxShadow: '0 30px 60px -20px rgba(0,0,0,0.85), 0 8px 18px -6px rgba(0,0,0,0.6)' }}>
          <canvas ref={leftRef} style={{ width: box.w / 2, height: box.h }} />
          <canvas ref={rightRef} style={{ width: box.w / 2, height: box.h }} />
          {onSpread.map(piece)}
        </div>
      ) : (
        <p className="text-sm text-[#AFA290]">الدفتر مقفل — اقلبي الصفحة لفتحه</p>
      )}

      {/* kept in the layout while editing, so the spread does not move under the pen */}
      {(
        <div className={`flex items-center gap-2 ${editing ? 'invisible' : ''}`}>
          <button type="button" onClick={() => onFlip(1)} title="الورقة التالية"
            className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-[#F5EFE6] flex items-center justify-center cursor-pointer"><ChevronRight className="w-4 h-4" /></button>
          <button type="button" onClick={onEdit}
            className="h-9 px-4 rounded-full bg-[#C9A356] hover:bg-[#D8B467] text-[#18120A] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"><PenLine className="w-3.5 h-3.5" />تحرير</button>
          <button type="button" onClick={() => onFlip(-1)} title="الورقة السابقة"
            className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-[#F5EFE6] flex items-center justify-center cursor-pointer"><ChevronLeft className="w-4 h-4" /></button>
          <button type="button" onClick={onClose} title="رجوع للمشهد ثلاثي الأبعاد"
            className="h-9 px-3 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-[#F5EFE6] text-xs flex items-center gap-1.5 cursor-pointer"><X className="w-3.5 h-3.5" />المشهد ثلاثي الأبعاد</button>
        </div>
      )}
    </div>
  );
}
