import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, Brush, Check, Image as ImageIcon, PenLine, Plus, Sparkles, Type, Workflow, X } from 'lucide-react';
import type { SahifaBook, WaraqFlowProject, WaraqFlowState } from '../types/sahifa';

/**
 * The four corners of an element (a journal, the brown binder, the calendar folio):
 *   أعلى يسار  — بيانات العنصر          أعلى يمين — التحرير وأدواته (في الوضع الرأسي)
 *   الوسط      — نقرة تقريب · نقرتان رأسي   أسفل يمين — نقرة تقليب · نقرتان الصفحات والأقسام
 * This file holds the three windows those corners open.
 */

export type ElementKeyName = 'binder' | 'calendar' | string;

/** What an element carries besides its own book fields: kept in this browser */
export interface ElementMeta {
  name?: string;
  members?: string[];
  startDate?: string;
  durationDays?: number;
  sheetCount?: number;
  goal?: string;
}
const META_KEY = 'sahifa-element-meta-v1';
export function loadElementMeta(): Record<string, ElementMeta> {
  try { return JSON.parse(localStorage.getItem(META_KEY) || '{}'); } catch { return {}; }
}
export function saveElementMeta(all: Record<string, ElementMeta>) {
  try { localStorage.setItem(META_KEY, JSON.stringify(all)); } catch { /* storage unavailable */ }
}

export const elementDefaultName = (key: ElementKeyName, book?: SahifaBook) =>
  book ? book.name : key === 'binder' ? 'الدفتر البني' : key === 'calendar' ? 'التقويم' : 'عنصر';

/** the ورق فلو project an element is divided by: the one bound to it */
export const projectOfElement = (flow: WaraqFlowState | undefined, key: ElementKeyName) =>
  flow?.projects.find((p) => p.bookId === key) ?? null;

const field = 'w-full h-8 px-2.5 text-xs bg-white/[0.06] rounded-lg outline-none focus:bg-white/[0.1] placeholder:text-white/30';
const label = 'text-[11px] text-[#AFA290]';

function Shell({ title, onClose, children, width = 380 }: { title: string; onClose: () => void; children: React.ReactNode; width?: number }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40" dir="rtl" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="rounded-2xl bg-[#1E1915] text-[#F5EFE6] shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)] p-4 flex flex-col gap-3" style={{ width }}>
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold">{title}</h3>
          <button type="button" onClick={onClose} className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-white/10 cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ أعلى يسار: بيانات العنصر
export function ElementDataPanel({ elementKey, book, meta, project, onSave, onClose }: {
  elementKey: ElementKeyName;
  book?: SahifaBook;
  meta: ElementMeta;
  project: WaraqFlowProject | null;
  onSave: (bookPatch: Partial<SahifaBook> | null, meta: ElementMeta) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(book?.name ?? meta.name ?? elementDefaultName(elementKey));
  const [members, setMembers] = useState((meta.members ?? []).join('، '));
  const [startDate, setStartDate] = useState(book?.startDate ?? meta.startDate ?? '');
  const [days, setDays] = useState(String(book?.durationDays ?? meta.durationDays ?? ''));
  const [sheets, setSheets] = useState(String(book?.sheetCount ?? meta.sheetCount ?? ''));
  const [goal, setGoal] = useState(meta.goal ?? '');
  const sections = project?.groups.length ?? 0;
  const papers = project?.groups.reduce((n, g) => n + g.tasks.length, 0) ?? 0;

  const save = () => {
    const memberList = members.split(/[،,\n]/).map((m) => m.trim()).filter(Boolean);
    const d = parseInt(days, 10), sc = parseInt(sheets, 10);
    const next: ElementMeta = { ...meta, members: memberList, goal: goal.trim() };
    if (book) {
      onSave({
        name: name.trim() || book.name,
        ...(startDate ? { startDate } : {}),
        ...(d > 0 ? { durationDays: d } : {}),
        ...(sc > 0 ? { sheetCount: sc } : {}),
      }, next);
    } else {
      onSave(null, { ...next, name: name.trim() || undefined, startDate: startDate || undefined, durationDays: d > 0 ? d : undefined, sheetCount: sc > 0 ? sc : undefined });
    }
    onClose();
  };

  return (
    <Shell title="بيانات العنصر" onClose={onClose}>
      <label className="flex flex-col gap-1"><span className={label}>الاسم</span><input className={field} value={name} onChange={(e) => setName(e.target.value)} /></label>
      <label className="flex flex-col gap-1"><span className={label}>التابعين (افصلي بينهم بفاصلة)</span><input className={field} value={members} onChange={(e) => setMembers(e.target.value)} placeholder="مثال: سارة، نورة" /></label>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1"><span className={label}>بداية المدة</span><input type="date" className={field} value={startDate} onChange={(e) => setStartDate(e.target.value)} /></label>
        <label className="flex flex-col gap-1"><span className={label}>المدة المحددة (أيام)</span><input type="number" min={1} className={field} value={days} onChange={(e) => setDays(e.target.value)} /></label>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <label className="flex flex-col gap-1"><span className={label}>عدد الأوراق</span><input type="number" min={1} className={field} value={sheets} onChange={(e) => setSheets(e.target.value)} /></label>
        <div className="flex flex-col gap-1"><span className={label}>عدد الأقسام</span><div className="h-8 px-2.5 flex items-center text-xs bg-white/[0.03] rounded-lg">{sections}</div></div>
        <div className="flex flex-col gap-1"><span className={label}>أوراق المهام</span><div className="h-8 px-2.5 flex items-center text-xs bg-white/[0.03] rounded-lg">{papers}</div></div>
      </div>
      <label className="flex flex-col gap-1"><span className={label}>تفاصيل عن الهدف</span>
        <textarea rows={3} className={`${field} h-auto py-2 resize-none`} value={goal} onChange={(e) => setGoal(e.target.value)} />
      </label>
      <button type="button" onClick={save} className="h-9 rounded-lg bg-[#C9A356] hover:bg-[#D8B467] text-[#18120A] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer">
        <Check className="w-3.5 h-3.5" />حفظ
      </button>
    </Shell>
  );
}

// ------------------------------------------------------------------ أسفل يمين، نقرتان: الصفحات والأقسام
const SECTION_COLORS = ['#B68942', '#A63C33', '#1F5E39', '#3D5A80', '#7A4E7E', '#262522'];
export function SectionsPopup({ elementKey, name, sheetCount, project, onSetSheets, onAddSection, onStartDividing, onClose }: {
  elementKey: ElementKeyName;
  name: string;
  sheetCount: number;
  project: WaraqFlowProject | null;
  onSetSheets: (n: number) => void;
  onAddSection: (title: string, color: string, fromSheet: number, toSheet: number) => void;
  onStartDividing: () => void;
  onClose: () => void;
}) {
  const groups = project?.groups ?? [];
  const nextStart = groups.reduce((m, g) => Math.max(m, (g.endSheet ?? 0) + 1), 1);
  const [sheets, setSheets] = useState(String(sheetCount || ''));
  const [title, setTitle] = useState('');
  const [color, setColor] = useState(SECTION_COLORS[groups.length % SECTION_COLORS.length]);
  const [from, setFrom] = useState(String(nextStart));
  const [to, setTo] = useState(String(Math.min(sheetCount || nextStart + 19, nextStart + 19)));
  useEffect(() => { setFrom(String(nextStart)); setTo(String(Math.min(sheetCount || nextStart + 19, nextStart + 19))); }, [nextStart, sheetCount]);
  void elementKey;

  return (
    <Shell title={`صفحات ${name} وأقسامه`} onClose={onClose} width={340}>
      <div className="flex items-end gap-2">
        <label className="flex-1 flex flex-col gap-1"><span className={label}>عدد صفحات الدفتر (أوراق)</span>
          <input type="number" min={1} className={field} value={sheets} onChange={(e) => setSheets(e.target.value)} />
        </label>
        <button type="button" onClick={() => { const n = parseInt(sheets, 10); if (n > 0) onSetSheets(n); }}
          className="h-8 px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-xs cursor-pointer">تطبيق</button>
      </div>

      {groups.length > 0 && (
        <div className="flex flex-col gap-1">
          <span className={label}>الأقسام ({groups.length})</span>
          <div className="flex flex-col gap-1 max-h-[140px] overflow-y-auto">
            {groups.map((g) => (
              <div key={g.id} className="flex items-center gap-2 text-xs">
                <Bookmark className="w-3.5 h-3.5 shrink-0" style={{ color: g.bookmarkColor || '#B68942' }} />
                <span className="flex-1 truncate">{g.title}</span>
                {g.startSheet && <span className="text-[10px] text-[#AFA290]">ورقة {g.startSheet}–{g.endSheet}</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <span className={label}>إضافة قسم</span>
        <input className={field} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="اسم القسم" />
        <div className="flex items-center gap-2">
          <span className={label}>من ورقة</span><input type="number" min={1} className={`${field} w-16`} value={from} onChange={(e) => setFrom(e.target.value)} />
          <span className={label}>إلى</span><input type="number" min={1} className={`${field} w-16`} value={to} onChange={(e) => setTo(e.target.value)} />
          <span className="flex-1" />
          {SECTION_COLORS.map((c) => (
            <button key={c} type="button" onClick={() => setColor(c)} className={`w-4 h-4 rounded-full cursor-pointer ${color === c ? 'ring-2 ring-white/80' : ''}`} style={{ background: c }} />
          ))}
        </div>
        <button type="button" disabled={!title.trim()}
          onClick={() => { onAddSection(title.trim(), color, Math.max(1, parseInt(from, 10) || 1), Math.max(1, parseInt(to, 10) || 1)); setTitle(''); }}
          className="h-8 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] disabled:opacity-40 text-xs flex items-center justify-center gap-1.5 cursor-pointer">
          <Plus className="w-3.5 h-3.5" />إضافة القسم
        </button>
      </div>

      <button type="button" onClick={onStartDividing}
        className="h-9 rounded-lg bg-[#C9A356] hover:bg-[#D8B467] text-[#18120A] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer">
        <Workflow className="w-3.5 h-3.5" />ابدئي بتقسيم الدفتر في ورق فلو
      </button>
    </Shell>
  );
}

// ------------------------------------------------------------------ أعلى يمين: التحرير وأدواته
type InkTool = 'pen' | 'brush' | 'text';
const FONTS = [
  { id: 'Tajawal', label: 'تجوال' },
  { id: 'Amiri', label: 'أميري' },
  { id: 'Alexandria', label: 'الإسكندرية' },
  { id: 'Courier Prime', label: 'Courier' },
];
const SWATCHES = ['#1B1917', '#3D5A80', '#A63C33', '#1F5E39', '#B68942', '#7A4E7E', '#E8E0D2'];

export function EditToolsLayer({ getRect, onSave, onOpenPhotos, onOpenStickers, onClose }: {
  /** where the element stands on the screen now */
  getRect: () => { left: number; top: number; width: number; height: number } | null;
  /** the drawn picture (cropped to what was drawn) and its place on the screen */
  onSave: (png: string, screen: { left: number; top: number; width: number; height: number }) => void;
  onOpenPhotos: () => void;
  onOpenStickers: () => void;
  onClose: () => void;
}) {
  const getRectRef = useRef(getRect);
  getRectRef.current = getRect;
  const [rect, setRect] = useState(getRect);
  const [tool, setTool] = useState<InkTool>('pen');
  const [color, setColor] = useState('#1B1917');
  const [size, setSize] = useState(3);
  const [font, setFont] = useState('Tajawal');
  const [fontSize, setFontSize] = useState(28);
  const [textAt, setTextAt] = useState<{ x: number; y: number } | null>(null);
  const [dirty, setDirty] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef<{ x: number; y: number } | null>(null);
  const textRef = useRef<HTMLInputElement>(null);

  // the camera is still moving into the vertical view: follow the element until it stands still
  useEffect(() => {
    let raf = 0, still = 0, last = '';
    const step = () => {
      const r = getRectRef.current();
      const sig = r ? `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${Math.round(r.height)}` : '';
      if (sig === last) still++; else { still = 0; last = sig; setRect(r); }
      if (still < 20) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    const onResize = () => setRect(getRectRef.current());
    window.addEventListener('resize', onResize);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); };
  }, []);

  const dpr = Math.min(2, window.devicePixelRatio || 1);
  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !rect || dirty) return;
    c.width = Math.round(rect.width * dpr);
    c.height = Math.round(rect.height * dpr);
  }, [rect, dpr, dirty]);

  const ctx = () => {
    const c = canvasRef.current!.getContext('2d')!;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    return c;
  };
  const local = (e: React.PointerEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const onDown = (e: React.PointerEvent) => {
    if (tool === 'text') { commitText(); setTextAt(local(e)); return; }
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drawing.current = local(e);
    const c = ctx(), p = drawing.current;
    c.fillStyle = color;
    c.globalAlpha = tool === 'brush' ? 0.55 : 1;
    c.beginPath(); c.arc(p.x, p.y, (tool === 'brush' ? size * 3 : size) / 2, 0, Math.PI * 2); c.fill();
    setDirty(true);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drawing.current) return;
    const p = local(e), c = ctx(), from = drawing.current;
    c.strokeStyle = color;
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.lineWidth = tool === 'brush' ? size * 3 : size;
    c.globalAlpha = tool === 'brush' ? 0.55 : 1;
    c.beginPath(); c.moveTo(from.x, from.y); c.lineTo(p.x, p.y); c.stroke();
    drawing.current = p;
  };
  const onUp = () => { drawing.current = null; };
  const commitText = () => {
    const t = textRef.current?.value.trim();
    if (t && textAt) {
      const c = ctx();
      c.globalAlpha = 1;
      c.fillStyle = color;
      c.font = `${fontSize}px "${font}"`;
      c.textBaseline = 'top';
      c.direction = 'rtl';
      c.textAlign = 'right';
      c.fillText(t, textAt.x, textAt.y);
      setDirty(true);
    }
    setTextAt(null);
  };

  const save = () => {
    commitText();
    const c = canvasRef.current;
    if (!c || !rect) return onClose();
    const g = c.getContext('2d')!;
    const { width: W, height: H } = c;
    const data = g.getImageData(0, 0, W, H).data;
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (data[(y * W + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 < 0) return onClose();
    const pad = 6 * dpr;
    x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W - 1, x1 + pad); y1 = Math.min(H - 1, y1 + pad);
    // a picture between 1:3 and 3:1, as the paper pieces are
    let w = x1 - x0 + 1, h = y1 - y0 + 1;
    if (w / h < 0.36) { const nw = Math.ceil(h * 0.36); x0 = Math.max(0, x0 - Math.floor((nw - w) / 2)); w = nw; }
    if (w / h > 2.9) { const nh = Math.ceil(w / 2.9); y0 = Math.max(0, y0 - Math.floor((nh - h) / 2)); h = nh; }
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    out.getContext('2d')!.drawImage(c, x0, y0, w, h, 0, 0, w, h);
    onSave(out.toDataURL('image/png'), { left: rect.left + x0 / dpr, top: rect.top + y0 / dpr, width: w / dpr, height: h / dpr });
  };

  const toolBtn = (id: InkTool, Icon: React.ComponentType<{ className?: string }>, text: string) => (
    <button type="button" onClick={() => { commitText(); setTool(id); }} title={text}
      className={`h-9 px-2.5 rounded-lg flex items-center gap-2 text-xs cursor-pointer ${tool === id ? 'bg-[#C9A356] text-[#18120A]' : 'bg-white/[0.06] hover:bg-white/[0.12]'}`}>
      <Icon className="w-4 h-4" />{text}
    </button>
  );

  const fontsUsed = useMemo(() => FONTS, []);
  return (
    <>
      {rect && (
        <div className="fixed z-[55]" style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }}>
          <canvas ref={canvasRef} className={`w-full h-full touch-none ${tool === 'text' ? 'cursor-text' : 'cursor-crosshair'}`}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
          {textAt && (
            <input ref={textRef} autoFocus dir="rtl" placeholder="اكتبي…"
              onKeyDown={(e) => { if (e.key === 'Enter') commitText(); if (e.key === 'Escape') setTextAt(null); }}
              className="absolute bg-transparent outline-none text-right placeholder:opacity-40"
              style={{ right: (rect.width - textAt.x), top: textAt.y, fontFamily: font, fontSize, color, minWidth: 120, lineHeight: 1 }} />
          )}
        </div>
      )}
      <aside dir="rtl" className="fixed z-[56] right-3 top-1/2 -translate-y-1/2 w-[170px] rounded-2xl bg-[#1E1915]/95 text-[#F5EFE6] p-3 flex flex-col gap-2 shadow-[0_24px_60px_-18px_rgba(0,0,0,0.9)]">
        <span className="font-display text-xs font-bold">أدوات التحرير</span>
        {toolBtn('pen', PenLine, 'القلم')}
        {toolBtn('brush', Brush, 'الفراشي')}
        <div className="flex flex-col gap-1.5">
          <span className="text-[10px] text-[#AFA290]">عجلة الألوان</span>
          <div className="flex flex-wrap items-center gap-1.5">
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} title="عجلة الألوان"
              className="w-7 h-7 rounded-full cursor-pointer bg-transparent [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-0" />
            {SWATCHES.map((s) => (
              <button key={s} type="button" onClick={() => setColor(s)} className={`w-4 h-4 rounded-full cursor-pointer ${color === s ? 'ring-2 ring-white/80' : ''}`} style={{ background: s }} />
            ))}
          </div>
          <input type="range" min={1} max={14} value={size} onChange={(e) => setSize(+e.target.value)} className="w-full accent-[#C9A356]" title="السماكة" />
        </div>
        {toolBtn('text', Type, 'النص')}
        {tool === 'text' && (
          <div className="flex flex-col gap-1.5">
            <select value={font} onChange={(e) => setFont(e.target.value)} className="h-7 text-xs bg-white/[0.06] rounded-lg outline-none cursor-pointer">
              {fontsUsed.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </select>
            <input type="range" min={14} max={64} value={fontSize} onChange={(e) => setFontSize(+e.target.value)} className="w-full accent-[#C9A356]" title="حجم الخط" />
          </div>
        )}
        <button type="button" onClick={onOpenPhotos} className="h-9 px-2.5 rounded-lg flex items-center gap-2 text-xs bg-white/[0.06] hover:bg-white/[0.12] cursor-pointer"><ImageIcon className="w-4 h-4" />الصور</button>
        <button type="button" onClick={onOpenStickers} className="h-9 px-2.5 rounded-lg flex items-center gap-2 text-xs bg-white/[0.06] hover:bg-white/[0.12] cursor-pointer"><Sparkles className="w-4 h-4" />الستيكر</button>
        <div className="flex gap-1.5 pt-1">
          <button type="button" onClick={save} className="flex-1 h-8 rounded-lg bg-[#C9A356] hover:bg-[#D8B467] text-[#18120A] text-xs font-semibold cursor-pointer">حفظ</button>
          <button type="button" onClick={onClose} className="h-8 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs cursor-pointer">إلغاء</button>
        </div>
      </aside>
    </>
  );
}
