import { lazy, Suspense, useEffect, useState } from 'react';
import type React from 'react';
import { BookOpen, Bookmark, CalendarDays, Eye, EyeOff, Lamp, Layers, Map, Pencil, Plus, Presentation, Rows3, Trash2, X, Eraser } from 'lucide-react';
import type { DeskBook, ProjectPlan, ProjectNotebookData, MapMemory } from '../types';
import type { CalendarSticker } from '../utils/stickerStorage';
import { PEN_KINDS, PEN_NAMES, type PenKind } from '../utils/penKind';
import { ModelLibrary } from './ModelLibrary';
import { OPEN_DESK_BOOK_EVENT, BOOK_PAGE_COUNT } from '../utils/deskBookPages';
import { DESK_BODIES, DESK_BODIES_EVENT, hiddenBodies, setBodyOnDesk, type DeskBodyId } from '../utils/deskBodies';
import { useParts, writeParts, type PartKey } from '../utils/partsStore';
import { deskPartColor } from '../scene/RaqimMaterialBridge';
import { BOOK_INTERACTIONS, BOOK_STAGES, COVER_DECORATIONS, InteractiveBook, type CoverItem, type Ruling } from './InteractiveBook';
const Book3DPreview = lazy(() => import('./Book3DPreview'));
const MapMemories = lazy(() => import('./MapMemories'));

export interface AdditionsPanelProps {
 books: DeskBook[];
 mapMemories: MapMemory[];
 onMapMemoriesChange: (next: MapMemory[]) => void;
 projects: ProjectPlan[];
 projectId: string;
 notebook: ProjectNotebookData;
 stickers: CalendarSticker[];
 activeBrush: PenKind | null;
 editable: boolean;
 /** The content font from the app's own settings: book titles use it, never a font of the book designs. */
 font?: string;
 onClose: () => void;
 onBookChange: (id: string, patch: Partial<DeskBook>) => void;
 onBookOptions: (id: string) => void;
 onAddBook: () => string;
 onProjectName: (id: string, name: string) => void;
 onProjectOpen: (id: string) => void;
 onAddProject: () => void;
 onNotebookPatch: (patch: Partial<ProjectNotebookData>) => void;
 onRibbons: () => void;
 onPickBrush: (kind: PenKind) => void;
 onEraser: () => void;
 onAddPhoto: () => void;
 onAddSticker: () => void;
 onEditSticker: (sticker: CalendarSticker) => void;
 /** The earlier 2D calendar and binder: kept in the library and opened only on request, never placed on the desk. */
 onOpenLegacyCalendar?: () => void;
 onOpenLegacyBinder?: () => void;
}

/** A body is a built-in desk object, a side notebook, or the imported models. */
type Selection = { kind: 'body'; id: DeskBodyId } | { kind: 'book'; id: string } | { kind: 'models' } | { kind: 'legacy'; id: 'calendar' | 'binder' };
const LEGACY = { calendar: 'التقويم القديم', binder: 'دفتر المكتب القديم' } as const;
const shapes: Record<DeskBook['shape'], string> = { square: 'مربع', portrait: 'رأسي', landscape: 'أفقي' };
const RULINGS: { id: Ruling; label: string }[] = [{ id: 'plain', label: 'بلا تسطير' }, { id: 'lines', label: 'أسطر' }, { id: 'grid', label: 'مربعات' }, { id: 'dots', label: 'نقاط' }];
const field = 'min-w-0 w-full rounded border border-neutral-300 bg-white px-2 py-1 text-xs text-black disabled:opacity-50';
const action = 'rounded border border-neutral-300 px-2 py-1.5 text-xs hover:bg-neutral-100 disabled:opacity-40';
const row = 'grid grid-cols-[minmax(96px,1fr)_minmax(0,1.5fr)] gap-2 border-b border-neutral-200 py-1.5 items-center text-xs';
const COVER_ITEM = 'application/x-raqim-cover-item';
/** Index of the last page with writing, so shrinking the page count never drops written pages. */
const lastWritten = (pages: string[]) => { for (let i = pages.length - 1; i >= 0; i--) if (pages[i]?.trim()) return i; return -1; };
const toAr = (n: number) => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
const bodyIcon: Record<DeskBodyId, React.ReactNode> = {
 notebook: <BookOpen size={20} />, calendar: <CalendarDays size={20} />, board: <Presentation size={20} />, timeline: <Rows3 size={20} />,
 'lamp-notebook': <Lamp size={20} />, 'lamp-corner': <Lamp size={20} />, 'lamp-board': <Lamp size={20} />,
};
/** The parts that dress each built-in body, coloured through the studio's parts. */
const bodyParts: Partial<Record<DeskBodyId, { key: PartKey; label: string }[]>> = {
 notebook: [{ key: 'notebook-cover', label: 'غلاف الدفتر' }, { key: 'notebook-binding', label: 'الجلدة الجانبية' }, { key: 'notebook-paper', label: 'الورق' }],
 calendar: [{ key: 'calendar-paper', label: 'ورق التقويم' }, { key: 'calendar-leather', label: 'جلد التقويم' }],
 board: [{ key: 'whiteboard', label: 'لوح الدبابيس' }, { key: 'board-frame', label: 'إطار السبورة' }],
};

/** «إضافات»: a browser of the desk's bodies. What is on the desk is edited; what is not can be summoned.
 *  Pictures, stickers, ribbons, pens, plans and map memories are sub-additions inside the body they belong to. */
export function AdditionsPanel(p: AdditionsPanelProps) {
 const parts = useParts();
 const [hidden, setHidden] = useState(hiddenBodies);
 const [selection, setSelection] = useState<Selection>({ kind: 'body', id: 'notebook' });
 const [deskPreview, setDeskPreview] = useState(false);
 useEffect(() => {
  const sync = () => setHidden(hiddenBodies());
  window.addEventListener(DESK_BODIES_EVENT, sync);
  return () => window.removeEventListener(DESK_BODIES_EVENT, sync);
 }, []);
 const finish = (fn: () => void) => { p.onClose(); fn(); };
 const onDesk = DESK_BODIES.filter(b => !hidden.has(b.id));
 const away = DESK_BODIES.filter(b => hidden.has(b.id));
 const book = selection.kind === 'book' ? p.books.find(b => b.id === selection.id) : undefined;
 const body = selection.kind === 'body' ? DESK_BODIES.find(b => b.id === selection.id) : undefined;
 const photos = p.notebook.spreads.flatMap(sp => [...(sp.rightPhotos ?? []), ...(sp.leftPhotos ?? [])]);
 const bookmarks = p.notebook.bookmarks ?? [];
 const pictures: { id: string; src: string; label: string; sticker?: CalendarSticker }[] = [
  ...photos.map(ph => ({ id: 'photo:' + ph.id, src: ph.dataUrl, label: ph.caption || 'صورة' })),
  ...p.stickers.map(st => ({ id: 'sticker:' + st.id, src: st.cutoutDataUrl, label: 'ملصق', sticker: st })),
 ].filter(x => !!x.src);

 const card = (key: string, label: string, icon: React.ReactNode, active: boolean, present: boolean, onClick: () => void, extra?: React.ReactNode) => (
  <button key={key} type="button" onClick={onClick} aria-pressed={active}
   className={'relative flex flex-col items-center justify-center gap-1 rounded-lg border p-2 min-h-[74px] text-[11px] transition-colors ' +
    (active ? 'border-black bg-white shadow-sm' : present ? 'border-neutral-300 bg-white hover:bg-neutral-50' : 'border-neutral-400 border-dashed bg-neutral-50 text-neutral-500 hover:bg-white')}>
   {icon}<span className="leading-tight text-center">{label}</span>{extra}
   <span className={'absolute top-1 left-1 rounded-full px-1.5 text-[9px] ' + (present ? 'bg-[#e9f3ea] text-[#2f6b3a]' : 'bg-neutral-200 text-neutral-600')}>{present ? 'على المكتب' : 'للاستدعاء'}</span>
  </button>
 );
 const bookSwatch = (b: DeskBook) => <span className="block rounded-sm shadow-sm" style={{ background: b.color, width: b.shape === 'portrait' ? 18 : b.shape === 'square' ? 22 : 28, height: b.shape === 'portrait' ? 26 : b.shape === 'square' ? 22 : 18, borderRight: '3px solid rgba(0,0,0,.25)' }} />;

 // ---------- sub-additions inside a body ----------
 const subPictures = (dropHint: boolean) => <div className="space-y-1.5">
  <div className="flex items-center justify-between"><span className="font-medium text-xs">الصور والملصقات</span>
   <span className="flex gap-1"><button type="button" className={action} disabled={!p.editable} onClick={() => finish(p.onAddPhoto)}>صورة</button><button type="button" className={action} disabled={!p.editable} onClick={() => finish(p.onAddSticker)}>ملصق</button></span></div>
  {dropHint && <p className="text-[11px] text-neutral-500">اسحبي صورة أو ملصقًا وأفلتيه على غلاف الكتاب.</p>}
  <div className="grid grid-cols-5 gap-1.5 max-h-28 overflow-y-auto">
   {pictures.length ? pictures.map(x => <button key={x.id} type="button" draggable title={x.label} aria-label={x.label}
    onDragStart={e => { e.dataTransfer.setData(COVER_ITEM, x.src); e.dataTransfer.effectAllowed = 'copy'; }}
    onClick={() => { const st = x.sticker; if (st) finish(() => p.onEditSticker(st)); }}
    className="aspect-square rounded bg-white border border-neutral-200 p-0.5 cursor-grab"><img src={x.src} alt="" className="h-full w-full object-contain" draggable={false} /></button>)
    : <p className="col-span-5 text-[11px] text-neutral-500">لا صور ولا ملصقات بعد.</p>}
  </div>
 </div>;
 const subRibbons = <div className="space-y-1.5"><div className="flex items-center justify-between"><span className="font-medium text-xs">الأشرطة والعلامات ({toAr(bookmarks.length)})</span><button type="button" className={action} disabled={!p.editable} onClick={() => finish(p.onRibbons)}>إدارة الأشرطة</button></div>
  <div className="flex flex-wrap gap-1.5">{bookmarks.map(b => <span key={b.id} className="flex items-center gap-1 rounded border border-neutral-200 bg-white px-1.5 py-0.5 text-[11px]"><Bookmark size={12} fill={b.colorHex || b.color} color={b.colorHex || b.color} />{b.label || 'علامة'}</span>)}</div></div>;
 const subPens = <div className="space-y-1.5"><span className="font-medium text-xs">الأقلام</span>
  <div className="flex flex-wrap gap-1.5">{PEN_KINDS.map(k => <button key={k} type="button" aria-pressed={p.activeBrush === k} className={action + (p.activeBrush === k ? ' bg-black text-white' : '')} onClick={() => finish(() => p.onPickBrush(k))}><Pencil size={12} className="inline" /> {PEN_NAMES[k]}</button>)}
   <button type="button" className={action} onClick={() => finish(p.onEraser)}><Eraser size={12} className="inline" /> ممحاة</button></div></div>;
 const subPlans = <div className="space-y-1.5"><div className="flex items-center justify-between"><span className="font-medium text-xs">الخطط ({toAr(p.projects.length)})</span><button type="button" className={action} disabled={!p.editable} onClick={() => finish(p.onAddProject)}><Plus size={12} className="inline" /> خطة</button></div>
  <ul className="max-h-36 overflow-y-auto space-y-1">{p.projects.map(pr => <li key={pr.id} className="flex items-center gap-1.5">
   <input aria-label={'اسم الخطة ' + pr.name} className={field} disabled={!p.editable} value={pr.name} onChange={e => p.onProjectName(pr.id, e.target.value)} />
   <button type="button" className={action} onClick={() => finish(() => p.onProjectOpen(pr.id))}>فتح</button></li>)}</ul></div>;
 const subMap = <div className="space-y-1.5"><span className="font-medium text-xs flex items-center gap-1"><Map size={13} /> خريطة ذكرياتي</span>
  <Suspense fallback={<p className="text-xs">تحميل الخريطة…</p>}><MapMemories memories={p.mapMemories} onChange={p.onMapMemoriesChange} editable={p.editable} /></Suspense></div>;
 const subSection = (title: string, ...children: React.ReactNode[]) => <details open className="rounded-lg border border-neutral-200 bg-neutral-50 p-2 space-y-2">
  <summary className="cursor-pointer text-xs font-semibold">{title}</summary><div className="space-y-3 pt-1">{children}</div></details>;

 // ---------- editors ----------
 const partRows = (id: DeskBodyId) => (bodyParts[id] ?? []).map(pt => <div key={pt.key} className={row}><span>{pt.label}</span>
  <input type="color" aria-label={'لون ' + pt.label} disabled={!p.editable} value={deskPartColor(pt.key, parts)} onChange={e => writeParts({ colors: { ...parts.colors, [pt.key]: e.target.value } })} /></div>);
 const presence = (id: DeskBodyId) => <button type="button" className={action + ' w-full flex items-center justify-center gap-1.5'} onClick={() => setBodyOnDesk(id, hidden.has(id))}>
  {hidden.has(id) ? <><Eye size={14} /> استدعاء إلى المكتب</> : <><EyeOff size={14} /> إبعاد عن المكتب</>}</button>;

 const bodyEditor = (id: DeskBodyId) => {
  const pages = p.notebook.spreads.length * 2;
  return <div className="space-y-3">
   {id === 'notebook' && <InteractiveBook title={p.projects.find(x => x.id === p.projectId)?.name || 'الدفتر'} cover={deskPartColor('notebook-cover', parts)}
    strap={deskPartColor('notebook-binding', parts)} paper={deskPartColor('notebook-paper', parts)} ruling={(p.notebook.paperStyle as Ruling) || 'lines'} pages={Math.max(pages, 2)} font={p.font} interaction="hardcover" stage="wood" />}
   <div>{partRows(id)}{id === 'notebook' && <div className={row}><span>عدد الصفحات</span><span>{toAr(pages)} صفحة في {toAr(p.notebook.spreads.length)} صفحة مزدوجة</span></div>}</div>
   {presence(id)}
   {id === 'notebook' && subSection('إضافات فرعية داخل الدفتر', subPictures(false), subRibbons, subPens)}
   {id === 'calendar' && subSection('إضافات فرعية داخل التقويم', subPlans)}
   {id === 'board' && subSection('إضافات فرعية على السبورة', subMap, subPictures(false))}
  </div>;
 };

 const bookEditor = (b: DeskBook) => {
  const set = (patch: Partial<DeskBook>) => p.onBookChange(b.id, patch);
  const count = Math.max(BOOK_PAGE_COUNT, b.pages.length);
  const setCount = (n: number) => {
   const next = Math.max(BOOK_PAGE_COUNT, Math.min(600, Math.round(n / 2) * 2));
   set({ pages: next >= b.pages.length ? [...b.pages, ...Array(next - b.pages.length).fill('')] : b.pages.slice(0, Math.max(next, lastWritten(b.pages) + 1)) });
  };
  const items = b.coverItems ?? [];
  const interaction = b.interaction ?? 'hardcover';
  return <div className="space-y-3">
   <InteractiveBook title={b.title || 'دفتر ' + shapes[b.shape]} cover={b.color} paper={b.paperColor} ruling={b.paperPattern ?? 'lines'} ink={b.paperInk} spacing={b.paperSpacing}
    interaction={interaction} stage={b.stage} decoration={b.decoration} decorationColor={b.decorationColor} strap={b.strap === undefined ? '#3b2a1e' : b.strap}
    pages={count} font={p.font} items={items} shape={b.shape}
    onDropItem={p.editable ? (src, x, y) => set({ coverItems: [...items, { id: crypto.randomUUID(), src, x, y, w: .34 }] }) : undefined} />
   <p className="text-[11px] text-neutral-500 text-center">{BOOK_INTERACTIONS.find(i => i.id === interaction)?.hint}</p>
   <div>
    <div className={row}><span>اسم الدفتر</span><input aria-label="اسم الدفتر" className={field} disabled={!p.editable} value={b.title} onChange={e => set({ title: e.target.value })} /></div>
    <div className={row}><span>الأسلوب التفاعلي</span><select aria-label="الأسلوب التفاعلي" className={field} disabled={!p.editable} value={interaction} onChange={e => set({ interaction: e.target.value as DeskBook['interaction'] })}>
     {BOOK_INTERACTIONS.map(i => <option key={i.id} value={i.id}>{i.label}</option>)}</select></div>
    <div className={row}><span>الخلفية</span><select aria-label="الخلفية" className={field} disabled={!p.editable} value={b.stage ?? 'wood'} onChange={e => set({ stage: e.target.value as DeskBook['stage'] })}>
     {BOOK_STAGES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}</select></div>
    <div className={row}><span>الشكل</span><select aria-label="الشكل" className={field} disabled={!p.editable} value={b.shape} onChange={e => set({ shape: e.target.value as DeskBook['shape'] })}>
     {(Object.keys(shapes) as DeskBook['shape'][]).map(s => <option key={s} value={s}>{shapes[s]}</option>)}</select></div>
    <div className={row}><span>عدد الصفحات</span><input aria-label="عدد الصفحات" type="number" min={BOOK_PAGE_COUNT} max={600} step={2} className={field} disabled={!p.editable} value={count} onChange={e => setCount(Number(e.target.value))} /></div>
   </div>
   <details open className="rounded-lg border border-neutral-200 p-2"><summary className="cursor-pointer text-xs font-semibold">غلاف الدفتر</summary>
    <div className={row}><span>لون الغلاف</span><input type="color" aria-label="لون الغلاف" disabled={!p.editable} value={b.color} onChange={e => set({ color: e.target.value })} /></div>
    <div className={row}><span>الزينة</span><select aria-label="زينة الغلاف" className={field} disabled={!p.editable} value={b.decoration ?? 'frame'} onChange={e => set({ decoration: e.target.value as DeskBook['decoration'] })}>
     {COVER_DECORATIONS.map(d => <option key={d.id} value={d.id}>{d.label}</option>)}</select></div>
    <div className={row}><span>لون الزينة والعنوان</span><input type="color" aria-label="لون الزينة" disabled={!p.editable} value={b.decorationColor ?? '#d8b56a'} onChange={e => set({ decorationColor: e.target.value })} /></div>
    {items.length > 0 && <div className={row}><span>على الغلاف</span><div className="flex flex-wrap gap-1">{items.map((it: CoverItem) => <button key={it.id} type="button" aria-label="إزالة من الغلاف" title="إزالة من الغلاف" className="relative h-9 w-9 rounded border border-neutral-200 bg-white p-0.5" onClick={() => set({ coverItems: items.filter(x => x.id !== it.id) })}>
     <img src={it.src} alt="" className="h-full w-full object-contain" /><Trash2 size={10} className="absolute -top-1 -left-1 bg-white rounded-full" /></button>)}</div></div>}
   </details>
   <details open className="rounded-lg border border-neutral-200 p-2"><summary className="cursor-pointer text-xs font-semibold">الجلدة الجانبية</summary>
    <div className={row}><span>في الدفتر جلدة</span><input type="checkbox" aria-label="في الدفتر جلدة جانبية" disabled={!p.editable} checked={b.strap !== null} onChange={e => set({ strap: e.target.checked ? '#3b2a1e' : null })} /></div>
    {b.strap !== null && <div className={row}><span>لونها</span><input type="color" aria-label="لون الجلدة" disabled={!p.editable} value={b.strap ?? '#3b2a1e'} onChange={e => set({ strap: e.target.value })} /></div>}
   </details>
   <details open className="rounded-lg border border-neutral-200 p-2"><summary className="cursor-pointer text-xs font-semibold">طبقة التسطير والورق</summary>
    <div className={row}><span>التسطير</span><select aria-label="التسطير" className={field} disabled={!p.editable} value={b.paperPattern ?? 'lines'} onChange={e => set({ paperPattern: e.target.value as Ruling })}>
     {RULINGS.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}</select></div>
    <div className={row}><span>لون التسطير</span><input type="color" aria-label="لون التسطير" disabled={!p.editable} value={b.paperInk ?? '#b5a99a'} onChange={e => set({ paperInk: e.target.value })} /></div>
    <div className={row}><span>المسافة</span><input type="range" aria-label="مسافة التسطير" min={8} max={24} disabled={!p.editable} value={b.paperSpacing ?? 12} onChange={e => set({ paperSpacing: Number(e.target.value) })} /></div>
    <div className={row}><span>لون الورق</span><input type="color" aria-label="لون الورق" disabled={!p.editable} value={b.paperColor ?? '#fbf6ea'} onChange={e => set({ paperColor: e.target.value })} /></div>
   </details>
   {subSection('إضافات فرعية', subPictures(true))}
   <div className="grid grid-cols-2 gap-2">
    <button type="button" className={action} onClick={() => finish(() => window.dispatchEvent(new CustomEvent(OPEN_DESK_BOOK_EVENT, { detail: b.id })))}>فتحه على المكتب</button>
    <button type="button" className={action} disabled={!p.editable} onClick={() => finish(() => p.onBookOptions(b.id))}>ربط الخطط والإعدادات</button>
   </div>
   <button type="button" className={action + ' w-full'} onClick={() => setDeskPreview(v => !v)}>{deskPreview ? 'إخفاء' : 'عرض'} معاينته كما في المكتب ثلاثي الأبعاد</button>
   {deskPreview && <Suspense fallback={<p className="text-xs text-neutral-500">تحميل المعاينة…</p>}><Book3DPreview key={b.id} book={b} onOpenDesk={() => finish(() => window.dispatchEvent(new CustomEvent(OPEN_DESK_BOOK_EVENT, { detail: b.id })))} /></Suspense>}
  </div>;
 };

 return <section dir="rtl" className="bg-white text-black p-2 sm:p-3 min-h-[min(520px,75dvh)]">
  <header className="flex items-center justify-between mb-3">
   <div><h2 className="text-sm font-medium">الإضافات · أجساد المكتب</h2><p className="text-[11px] text-neutral-500">الموجود على المكتب يُحرّر، وغير الموجود يُستدعى.</p></div>
   <button type="button" aria-label="إغلاق الإضافات" className="rounded p-1 hover:bg-neutral-100" onClick={p.onClose}><X size={17} /></button>
  </header>
  <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(250px,40%)_minmax(0,1fr)]">
   <nav aria-label="أجساد المكتب" className="min-w-0 space-y-3">
    <section><h3 className="text-xs font-semibold mb-1.5">على المكتب</h3>
     <div className="grid grid-cols-3 gap-1.5">
      {onDesk.map(b => card(b.id, b.label, bodyIcon[b.id], selection.kind === 'body' && selection.id === b.id, true, () => setSelection({ kind: 'body', id: b.id })))}
      {p.books.map(b => card(b.id, b.title || 'دفتر ' + shapes[b.shape], bookSwatch(b), selection.kind === 'book' && selection.id === b.id, true, () => setSelection({ kind: 'book', id: b.id }), <span className="text-[9px] text-neutral-500">دفتر جانبي</span>))}
      {card('models', 'مجسّماتي', <Layers size={20} />, selection.kind === 'models', true, () => setSelection({ kind: 'models' }))}
     </div></section>
    <section><h3 className="text-xs font-semibold mb-1.5">للاستدعاء</h3>
     <div className="grid grid-cols-3 gap-1.5">
      {away.map(b => card(b.id, b.label, bodyIcon[b.id], selection.kind === 'body' && selection.id === b.id, false, () => setSelection({ kind: 'body', id: b.id })))}
      {(['calendar', 'binder'] as const).map(id => card('legacy-' + id, LEGACY[id], id === 'calendar' ? <CalendarDays size={20} /> : <BookOpen size={20} />, selection.kind === 'legacy' && selection.id === id, false, () => setSelection({ kind: 'legacy', id })))}
      <button type="button" disabled={!p.editable} onClick={() => setSelection({ kind: 'book', id: p.onAddBook() })}
       className="flex flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-neutral-400 p-2 min-h-[74px] text-[11px] hover:bg-white disabled:opacity-40"><Plus size={20} />دفتر جانبي جديد</button>
     </div></section>
   </nav>
   <div className="min-w-0 space-y-2">
    <div className="bg-neutral-800 text-white px-2 py-1 text-xs flex justify-between"><span>{book ? (book.title || 'دفتر جانبي') : body ? body.label : selection.kind === 'legacy' ? LEGACY[selection.id] : 'مجسّماتي'}</span><span>{book ? 'دفتر جانبي' : body?.hint ?? (selection.kind === 'legacy' ? 'النسخة ثنائية الأبعاد' : 'نماذج مستوردة')}</span></div>
    {book ? bookEditor(book) : body ? bodyEditor(body.id) : selection.kind === 'legacy' ? <div className="space-y-2 text-xs">
     <p className="p-2 text-neutral-500">محفوظ في مكتبة الإضافات فقط، ولا يوضع تلقائيًا على المكتب.</p>
     <button type="button" className={action + ' w-full'} onClick={() => { const id = selection.id; finish(() => id === 'calendar' ? p.onOpenLegacyCalendar?.() : p.onOpenLegacyBinder?.()); }}>فتح {LEGACY[selection.id]} في نافذة مستقلة</button>
    </div> : <ModelLibrary compact />}
   </div>
  </div>
 </section>;
}

