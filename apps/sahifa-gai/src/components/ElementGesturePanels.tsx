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

/** نوع طبقة القلم: how a stroke mixes with what is already drawn on the ink layer */
const BLENDS: { id: GlobalCompositeOperation; label: string }[] = [
  { id: 'source-over', label: 'عادي' },
  { id: 'multiply', label: 'مضاعفة' },
  { id: 'screen', label: 'شاشة' },
  { id: 'overlay', label: 'تراكب' },
  { id: 'darken', label: 'تغميق' },
  { id: 'lighten', label: 'تفتيح' },
  { id: 'soft-light', label: 'ضوء ناعم' },
  { id: 'hard-light', label: 'ضوء حاد' },
  { id: 'color-burn', label: 'حرق اللون' },
  { id: 'destination-out', label: 'ممحاة' },
];

/** The brush: one set per tool (القلم / الفراشي), kept in this browser */
interface BrushSettings {
  size: number;        // px, 1 … 160
  hardness: number;    // 0 soft edge … 100 sharp edge
  opacity: number;     // 0 … 100
  smoothing: number;   // −100 precise (leads the hand) … 0 raw … 100 smooth (irons out the shake)
  blend: GlobalCompositeOperation;
  angle: number;       // nib angle, degrees
  roundness: number;   // 5 … 100 % (100 = round tip, low = flat calligraphy nib)
  pressureSize: boolean;
  pressureOpacity: boolean;
}
const BRUSH_DEFAULTS: Record<'pen' | 'brush', BrushSettings> = {
  pen: { size: 3, hardness: 92, opacity: 100, smoothing: 35, blend: 'source-over', angle: 0, roundness: 100, pressureSize: true, pressureOpacity: false },
  brush: { size: 22, hardness: 25, opacity: 70, smoothing: 55, blend: 'multiply', angle: 35, roundness: 60, pressureSize: true, pressureOpacity: true },
};
const BRUSH_KEY = 'sahifa-brush-settings-v1';
const loadBrushes = (): Record<'pen' | 'brush', BrushSettings> => {
  try {
    const s = JSON.parse(localStorage.getItem(BRUSH_KEY) || '{}');
    return { pen: { ...BRUSH_DEFAULTS.pen, ...s.pen }, brush: { ...BRUSH_DEFAULTS.brush, ...s.brush } };
  } catch {
    return BRUSH_DEFAULTS;
  }
};

/** the tip stamped along the stroke: an ellipse turned by the nib angle, its edge as hard or soft as asked */
function makeTip(sizePx: number, hardness: number, angleDeg: number, roundness: number, color: string): HTMLCanvasElement {
  const d = Math.max(2, Math.ceil(sizePx + 4));
  const c = document.createElement('canvas');
  c.width = c.height = d;
  const g = c.getContext('2d')!;
  g.translate(d / 2, d / 2);
  g.rotate((angleDeg * Math.PI) / 180);
  g.scale(1, Math.max(0.05, roundness / 100));
  const r = sizePx / 2;
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, r);
  const solid = Math.min(0.999, Math.max(0, hardness / 100));
  grad.addColorStop(0, color);
  grad.addColorStop(solid, color);
  grad.addColorStop(1, color + '00');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.fill();
  return c;
}

function Slider({ label, value, min, max, step = 1, unit = '', onChange }: {
  label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void;
}) {
  return (
    <label className="flex flex-col gap-0.5">
      <span className="flex items-center justify-between text-[10px] text-[#AFA290]"><span>{label}</span><b className="text-[#F5EFE6] font-normal">{value}{unit}</b></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} className="w-full h-1 accent-[#C9A356]" />
    </label>
  );
}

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
  const [brushes, setBrushes] = useState(loadBrushes);
  const [font, setFont] = useState('Tajawal');
  const [fontSize, setFontSize] = useState(28);
  const [textAt, setTextAt] = useState<{ x: number; y: number } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pressure, setPressure] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);     // the ink layer
  const strokeRef = useRef<HTMLCanvasElement>(null);     // the stroke being drawn, shown above at the stroke's opacity
  const textRef = useRef<HTMLInputElement>(null);
  const stroke = useRef<{ last: { x: number; y: number }; raw: { x: number; y: number }; carry: number; tip: HTMLCanvasElement; set: BrushSettings } | null>(null);

  const brushTool: 'pen' | 'brush' = tool === 'brush' ? 'brush' : 'pen';
  const set = brushes[brushTool];
  const patchBrush = (p: Partial<BrushSettings>) =>
    setBrushes((b) => {
      const next = { ...b, [brushTool]: { ...b[brushTool], ...p } };
      try { localStorage.setItem(BRUSH_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
      return next;
    });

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
    if (!rect || dirty) return;
    for (const c of [canvasRef.current, strokeRef.current]) {
      if (!c) continue;
      c.width = Math.round(rect.width * dpr);
      c.height = Math.round(rect.height * dpr);
    }
  }, [rect, dpr, dirty]);

  const ctxOf = (c: HTMLCanvasElement) => {
    const g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return g;
  };
  const local = (e: React.PointerEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  // a mouse reports 0.5 while pressed: it is taken as full pressure, a pen gives its own
  const pressureOf = (e: React.PointerEvent) => (e.pointerType === 'pen' ? Math.max(0.02, e.pressure) : 1);

  // dabs of the tip along a segment, spaced by a fraction of the tip, sized and faded by the pressure
  const stamp = (from: { x: number; y: number }, to: { x: number; y: number }, pr: number) => {
    const s = stroke.current!;
    const g = ctxOf(strokeRef.current!);
    const size = Math.max(1, s.set.size * (s.set.pressureSize ? 0.15 + 0.85 * pr : 1));
    const spacing = Math.max(0.5, size * 0.12);
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    g.globalAlpha = s.set.pressureOpacity ? Math.max(0.05, pr) : 1;
    let t = s.carry;
    while (t <= dist) {
      const k = dist === 0 ? 0 : t / dist;
      const x = from.x + (to.x - from.x) * k, y = from.y + (to.y - from.y) * k;
      const w = (s.tip.width * size) / s.set.size;
      g.drawImage(s.tip, x - w / 2, y - w / 2, w, w);
      t += spacing;
    }
    s.carry = t - dist;
  };

  const onDown = (e: React.PointerEvent) => {
    if (tool === 'text') { commitText(); setTextAt(local(e)); return; }
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const p = local(e);
    const tipSize = Math.max(1, set.size);
    stroke.current = { last: p, raw: p, carry: 0, tip: makeTip(tipSize, set.hardness, set.angle, set.roundness, color), set };
    const sc = strokeRef.current!;
    sc.getContext('2d')!.clearRect(0, 0, sc.width, sc.height);
    sc.style.opacity = String(set.opacity / 100);
    sc.style.setProperty('mix-blend-mode', set.blend === 'destination-out' || set.blend === 'source-over' ? 'normal' : set.blend);
    const pr = pressureOf(e);
    setPressure(pr);
    stamp(p, p, pr);
    setDirty(true);
  };
  const onMove = (e: React.PointerEvent) => {
    const s = stroke.current;
    if (!s) return;
    const events = (e.nativeEvent as PointerEvent).getCoalescedEvents?.() ?? [e.nativeEvent as PointerEvent];
    const r = canvasRef.current!.getBoundingClientRect();
    for (const ev of events) {
      const raw = { x: ev.clientX - r.left, y: ev.clientY - r.top };
      const pr = ev.pointerType === 'pen' ? Math.max(0.02, ev.pressure) : 1;
      let target = raw;
      if (s.set.smoothing > 0) {
        // smooth: the line follows the hand with a lag, so the shake is ironed out
        const follow = 1 - (s.set.smoothing / 100) * 0.92;
        target = { x: s.last.x + (raw.x - s.last.x) * follow, y: s.last.y + (raw.y - s.last.y) * follow };
      } else if (s.set.smoothing < 0) {
        // precise: the line leads a little ahead of the hand along its movement, so it never trails behind
        const lead = (-s.set.smoothing / 100) * 0.6;
        target = { x: raw.x + (raw.x - s.raw.x) * lead, y: raw.y + (raw.y - s.raw.y) * lead };
      }
      stamp(s.last, target, pr);
      s.last = target;
      s.raw = raw;
      setPressure(pr);
    }
  };
  const onUp = () => {
    const s = stroke.current;
    if (!s) return;
    // a smoothed line trails the hand: when the pen lifts it catches up to where the hand stopped
    if (s.set.smoothing > 0 && Math.hypot(s.raw.x - s.last.x, s.raw.y - s.last.y) > 0.5) stamp(s.last, s.raw, 1);
    stroke.current = null;
    // the finished stroke joins the layer at its opacity, mixed by the layer type
    const g = canvasRef.current!.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = s.set.opacity / 100;
    g.globalCompositeOperation = s.set.blend;
    g.drawImage(strokeRef.current!, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    const sc = strokeRef.current!;
    sc.getContext('2d')!.clearRect(0, 0, sc.width, sc.height);
    setPressure(0);
  };
  const commitText = () => {
    const t = textRef.current?.value.trim();
    if (t && textAt && canvasRef.current) {
      const c = ctxOf(canvasRef.current);
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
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
      if (data[(y * W + x) * 4 + 3] > 4) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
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
      className={`flex-1 min-w-0 h-8 px-1 rounded-lg flex items-center justify-center gap-1 text-[11px] cursor-pointer ${tool === id ? 'bg-[#C9A356] text-[#18120A]' : 'bg-white/[0.06] hover:bg-white/[0.12]'}`}>
      <Icon className="w-3.5 h-3.5" />{text}
    </button>
  );
  const toggle = (on: boolean, text: string, onClick: () => void) => (
    <button type="button" onClick={onClick}
      className={`flex-1 h-6 rounded-md text-[10px] cursor-pointer ${on ? 'bg-[#C9A356]/80 text-[#18120A]' : 'bg-white/[0.06] text-[#D9CBB8] hover:bg-white/[0.12]'}`}>{text}</button>
  );

  const fontsUsed = useMemo(() => FONTS, []);
  // a preview of the tip as set now
  const tipPreview = useMemo(() => {
    const t = makeTip(Math.min(40, Math.max(2, set.size)), set.hardness, set.angle, set.roundness, color.length === 7 ? color : '#1B1917');
    return t.toDataURL();
  }, [set.size, set.hardness, set.angle, set.roundness, color]);

  return (
    <>
      {rect && (
        <div className="fixed z-[55]" style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }}>
          <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
          <canvas ref={strokeRef} className={`absolute inset-0 w-full h-full touch-none ${tool === 'text' ? 'cursor-text' : 'cursor-crosshair'}`}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
          {textAt && (
            <input ref={textRef} autoFocus dir="rtl" placeholder="اكتبي…"
              onKeyDown={(e) => { if (e.key === 'Enter') commitText(); if (e.key === 'Escape') setTextAt(null); }}
              className="absolute bg-transparent outline-none text-right placeholder:opacity-40"
              style={{ right: (rect.width - textAt.x), top: textAt.y, fontFamily: font, fontSize, color, minWidth: 120, lineHeight: 1 }} />
          )}
        </div>
      )}
      <aside dir="rtl" className="fixed z-[56] right-3 top-1/2 -translate-y-1/2 w-[210px] max-h-[calc(100vh-24px)] rounded-2xl bg-[#1E1915]/95 text-[#F5EFE6] p-2.5 flex flex-col gap-1.5 shadow-[0_24px_60px_-18px_rgba(0,0,0,0.9)]">
        <span className="font-display text-xs font-bold">أدوات التحرير</span>
        <div className="flex gap-1">{toolBtn('pen', PenLine, 'القلم')}{toolBtn('brush', Brush, 'الفراشي')}{toolBtn('text', Type, 'النص')}</div>

        <div className="flex items-center gap-1.5">
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} title="عجلة الألوان"
            className="w-6 h-6 shrink-0 rounded-full cursor-pointer bg-transparent [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-0" />
          {SWATCHES.map((s) => (
            <button key={s} type="button" onClick={() => setColor(s)} className={`w-3.5 h-3.5 rounded-full cursor-pointer ${color === s ? 'ring-2 ring-white/80' : ''}`} style={{ background: s }} />
          ))}
        </div>

        {tool === 'text' ? (
          <div className="flex flex-col gap-1.5">
            <select value={font} onChange={(e) => setFont(e.target.value)} className="h-7 text-xs bg-white/[0.06] rounded-lg outline-none cursor-pointer">
              {fontsUsed.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </select>
            <Slider label="حجم الخط" value={fontSize} min={10} max={96} unit="px" onChange={setFontSize} />
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <span className="w-10 h-10 shrink-0 rounded-lg bg-[#F3EDE2] flex items-center justify-center"><img src={tipPreview} alt="" className="max-w-[36px] max-h-[36px]" /></span>
              <div className="flex-1 flex flex-col gap-0.5">
                <Slider label="الحجم" value={set.size} min={1} max={160} unit="px" onChange={(v) => patchBrush({ size: v })} />
              </div>
            </div>
            <Slider label="الحواف: ناعمة ← واضحة" value={set.hardness} min={0} max={100} onChange={(v) => patchBrush({ hardness: v })} />
            <Slider label="الشفافية" value={set.opacity} min={1} max={100} unit="%" onChange={(v) => patchBrush({ opacity: v })} />
            <Slider label={`الاستقبال: دقيق ← سموث`} value={set.smoothing} min={-100} max={100} onChange={(v) => patchBrush({ smoothing: v })} />
            <label className="flex flex-col gap-0.5">
              <span className="text-[10px] text-[#AFA290]">نوع طبقة القلم</span>
              <select value={set.blend} onChange={(e) => patchBrush({ blend: e.target.value as GlobalCompositeOperation })} className="h-6 text-[11px] bg-white/[0.06] rounded-md outline-none cursor-pointer">
                {BLENDS.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-x-2">
              <Slider label="زاوية القلم" value={set.angle} min={0} max={180} unit="°" onChange={(v) => patchBrush({ angle: v })} />
              <Slider label="استدارة الرأس" value={set.roundness} min={5} max={100} unit="%" onChange={(v) => patchBrush({ roundness: v })} />
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="flex items-center justify-between text-[10px] text-[#AFA290]"><span>الضغط يتحكم في</span><span>{Math.round(pressure * 100)}%</span></span>
              <div className="h-1 rounded-full bg-white/[0.08] overflow-hidden"><div className="h-full bg-[#C9A356]" style={{ width: `${pressure * 100}%` }} /></div>
              <div className="flex gap-1 pt-0.5">
                {toggle(set.pressureSize, 'الحجم', () => patchBrush({ pressureSize: !set.pressureSize }))}
                {toggle(set.pressureOpacity, 'الشفافية', () => patchBrush({ pressureOpacity: !set.pressureOpacity }))}
              </div>
            </div>
          </>
        )}

        <div className="flex gap-1">
          <button type="button" onClick={onOpenPhotos} className="flex-1 h-8 rounded-lg flex items-center justify-center gap-1.5 text-xs bg-white/[0.06] hover:bg-white/[0.12] cursor-pointer"><ImageIcon className="w-3.5 h-3.5" />الصور</button>
          <button type="button" onClick={onOpenStickers} className="flex-1 h-8 rounded-lg flex items-center justify-center gap-1.5 text-xs bg-white/[0.06] hover:bg-white/[0.12] cursor-pointer"><Sparkles className="w-3.5 h-3.5" />الستيكر</button>
        </div>
        <div className="flex gap-1.5">
          <button type="button" onClick={save} className="flex-1 h-8 rounded-lg bg-[#C9A356] hover:bg-[#D8B467] text-[#18120A] text-xs font-semibold cursor-pointer">حفظ</button>
          <button type="button" onClick={onClose} className="h-8 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs cursor-pointer">إلغاء</button>
        </div>
      </aside>
    </>
  );
}
