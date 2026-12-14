/**
 * مولد الكتب — النسخة اللايت للزوار. Takes one of our book models and lets a visitor restyle it:
 *  · الخامة: the cover laid out flat (back · spine · front) — pick one of our hides or upload a picture, add a relief
 *  · الورق: layer 1 the paper, layer 2 its vector layout
 *  · الخط والحجم: the notebook's typeface, type size and book size
 *  · الأقسام: section tabs, each from a given sheet; the notebook has 60 sheets unless changed
 * The result is saved as a new book.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ImageUp, Mountain, Plus, Save, Trash2, X } from 'lucide-react';
import type { BookSection, JournalLeatherSkin, JournalSizeCode, LiteBookDesign, PaperBase, PaperPattern, SahifaBook } from '../types/sahifa';
import { liteSkinSource } from '../scene/sahifaTextures';
import { drawLiteJournalPage } from '../scene/softLeatherJournal';

export interface LiteSkinOption { id: JournalLeatherSkin; label: string; swatch: string }

interface Props {
  books: SahifaBook[];
  skins: LiteSkinOption[];
  onSave: (book: Omit<SahifaBook, 'id' | 'pages'>) => void;
  onClose: () => void;
}

const PAPER_BASES: { id: PaperBase; label: string; swatch: string }[] = [
  { id: 'cream', label: 'كريمي', swatch: '#F4EFE4' },
  { id: 'white', label: 'أبيض', swatch: '#FBFAF7' },
  { id: 'cotton', label: 'قطني', swatch: '#F1EDE4' },
  { id: 'kraft', label: 'كرافت', swatch: '#C9AE86' },
  { id: 'parchment', label: 'رَق قديم', swatch: '#EFE2C6' },
];
const PATTERNS: { id: PaperPattern; label: string }[] = [
  { id: 'ruled', label: 'مسطّر' }, { id: 'dotted', label: 'منقّط' }, { id: 'grid', label: 'مربعات' },
  { id: 'blank', label: 'سادة' }, { id: 'parchment', label: 'إطار' },
];
const FONTS = ['Alexandria', 'Tajawal', 'Amiri'];
const SIZES: JournalSizeCode[] = ['A5', 'A6', 'A7', 'M5'];
const SECTION_COLORS = ['#9A3B3B', '#2F5D50', '#B8862F', '#35507A', '#6B4E8A', '#3A3A3A'];
type Tab = 'cover' | 'paper' | 'type' | 'sections';

const tile = 'rounded-[22px] bg-[#D9D9D9] aspect-[130/128] relative cursor-pointer hover:brightness-95 transition';
const chip = (on: boolean) => `h-8 px-3 rounded-xl border text-xs flex items-center gap-1.5 cursor-pointer transition ${on ? 'bg-[#1D160B] text-white border-[#1D160B]' : 'bg-white border-[#D6D2CA] text-[#2A2622] hover:border-[#1D160B]'}`;

/** an uploaded picture, made no larger than 1024 px, as a data URL */
function readImage(file: File, max = 1024): Promise<string> {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('image')); };
    img.src = url;
  });
}

const imgCache = new Map<string, Promise<HTMLImageElement>>();
function loadImg(src: string) {
  if (!imgCache.has(src)) imgCache.set(src, new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = src; }));
  return imgCache.get(src)!;
}
function coverFit(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const sa = img.naturalWidth / img.naturalHeight, da = w / h;
  let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
  if (sa > da) { sw = sh * da; sx = (img.naturalWidth - sw) / 2; } else { sh = sw / da; sy = (img.naturalHeight - sh) / 2; }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}
const skinOf = (b: SahifaBook): JournalLeatherSkin => b.leatherSkin || 'hornback_cognac';

export const LiteBookGenerator: React.FC<Props> = ({ books, skins, onSave, onClose }) => {
  const [template, setTemplate] = useState<SahifaBook | null>(null);
  const [tab, setTab] = useState<Tab>('cover');
  const [name, setName] = useState('');
  const [skin, setSkin] = useState<JournalLeatherSkin>('hornback_cognac');
  const [size, setSize] = useState<JournalSizeCode>('A6');
  const [sheets, setSheets] = useState(60);
  const [design, setDesign] = useState<LiteBookDesign>({ paperBase: 'cream', paperPattern: 'ruled', font: 'Alexandria', fontScale: 1, sections: [], reliefTile: 2 });
  const [newSection, setNewSection] = useState('');
  const [previewSheet, setPreviewSheet] = useState(1);
  const coverRef = useRef<HTMLCanvasElement | null>(null);
  const pageRef = useRef<HTMLCanvasElement | null>(null);
  const patch = (p: Partial<LiteBookDesign>) => setDesign((d) => ({ ...d, ...p }));

  const start = (b: SahifaBook) => {
    setTemplate(b);
    setName(`${b.name} — نسختي`);
    setSkin(skinOf(b));
    setSize(b.journalSize || 'A6');
    setSheets(60);
    setDesign((d) => ({ ...d, paperPattern: b.paperPattern || 'ruled', ...(b.liteDesign || {}) }));
    setTab('cover');
  };

  // the cover laid out flat: back · spine · front (the same proportions the 3D cover wraps with)
  useEffect(() => {
    const c = coverRef.current; if (!c || !template) return;
    const ctx = c.getContext('2d')!, W = c.width, H = c.height;
    let cancelled = false;
    (async () => {
      const src = liteSkinSource(skin);
      ctx.clearRect(0, 0, W, H);
      if (design.coverImage) {
        coverFit(ctx, await loadImg(design.coverImage), 0, 0, W, H);
      } else if (src.photo) {
        coverFit(ctx, await loadImg(src.url).catch(() => null as unknown as HTMLImageElement), 0, 0, W, H);
        if (design.coverColor) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = design.coverColor; ctx.fillRect(0, 0, W, H); ctx.restore(); }
      } else {
        ctx.fillStyle = design.coverColor || src.baseHex; ctx.fillRect(0, 0, W, H);
      }
      const reliefSrc = design.coverRelief || (!src.photo && !design.coverImage ? src.url : null);
      if (reliefSrc) {
        const r = await loadImg(reliefSrc).catch(() => null);
        if (r && !cancelled) {
          const n = design.coverRelief ? design.reliefTile || 2 : src.tile, tw = W / (n * 2.7), th = H / n;
          ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = 0.75;
          for (let y = 0; y < H; y += th) for (let x = 0; x < W; x += tw) ctx.drawImage(r, x, y, tw, th);
          ctx.restore();
        }
      }
      if (cancelled) return;
      // the folds and the names of the parts
      const a = W * 0.365, b = W * 0.635;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.setLineDash([6, 5]); ctx.lineWidth = 1.5;
      for (const x of [a, b]) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      ctx.setLineDash([]);
      ctx.font = '600 13px Alexandria, sans-serif'; ctx.textAlign = 'center'; ctx.direction = 'rtl';
      for (const [x, t] of [[a / 2, 'الغلاف الخلفي'], [(a + b) / 2, 'الكعب'], [(b + W) / 2, 'الغلاف الأمامي']] as const) {
        const m = ctx.measureText(t).width + 18;
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.roundRect(x - m / 2, H - 34, m, 24, 12); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillText(t, x, H - 17);
      }
      ctx.restore();
    })();
    return () => { cancelled = true; };
  }, [template, skin, design.coverImage, design.coverColor, design.coverRelief, design.reliefTile]);

  // a page as it will print in the notebook
  useEffect(() => {
    const c = pageRef.current; if (!c || !template) return;
    const ctx = c.getContext('2d')!;
    ctx.setTransform(c.width / 512, 0, 0, c.height / 700, 0, 0);
    drawLiteJournalPage(ctx, design, name || template.name, Math.min(previewSheet, sheets), sheets, 'right');
  }, [template, design, name, previewSheet, sheets]);

  const upload = async (e: React.ChangeEvent<HTMLInputElement>, key: 'coverImage' | 'coverRelief') => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (f) patch({ [key]: await readImage(f) } as Partial<LiteBookDesign>);
  };
  const sortedSections = useMemo(() => [...design.sections].sort((a, b) => a.fromSheet - b.fromSheet), [design.sections]);

  const save = () => {
    if (!template) return;
    const today = new Date().toISOString().slice(0, 10);
    onSave({
      name: name.trim() || template.name, subtitle: `${size} · ${sheets} ورقة`, startDate: today, durationDays: sheets, dailyHours: 1,
      recurrence: 'daily', coverMaterial: template.coverMaterial, paperPattern: design.paperPattern, accentColor: template.accentColor,
      journalLayout: template.journalLayout, journalSize: size, leatherSkin: skin, sheetCount: sheets, liteDesign: design,
      hashtags: [], activeOnCalendar: true, tasks: [],
    });
  };

  return (
    <div dir="rtl" className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onClick={onClose}>
      <div className="w-full max-w-[1080px] h-[min(660px,94vh)] rounded-[28px] bg-white text-[#1D1B18] shadow-2xl flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="h-14 px-5 flex items-center gap-3 border-b border-[#EEEAE3] shrink-0">
          {template && <button className="w-8 h-8 rounded-xl hover:bg-[#F2EFEA] flex items-center justify-center" onClick={() => setTemplate(null)} title="رجوع للنماذج"><ArrowRight className="w-4 h-4" /></button>}
          <h2 className="font-display text-base font-bold">مولد الكتب</h2>
          <span className="text-xs text-[#8A847A]">{template ? `على نموذج «${template.name}»` : 'اختاري نموذجاً من كتبنا وأعيدي تنسيقه'}</span>
          <button className="mr-auto w-8 h-8 rounded-xl hover:bg-[#F2EFEA] flex items-center justify-center" onClick={onClose}><X className="w-4 h-4" /></button>
        </div>

        {!template ? (
          /* the models, as tiles; the last tile starts the generator on the first model */
          <div className="flex-1 flex items-center justify-center p-6">
            <div className="grid grid-cols-3 gap-3.5 w-[min(430px,100%)]">
              {books.slice(0, 8).map((b) => {
                const sk = skins.find((s) => s.id === skinOf(b));
                return (
                  <button key={b.id} className={tile} onClick={() => start(b)} title={b.name}>
                    <span className="absolute top-2.5 right-2.5 w-[64%] h-[78%] rounded-[12px] border-2 border-[#22262B]" style={{ background: sk?.swatch || '#8A5A3A' }} />
                    <span className="absolute bottom-2 left-2 right-2 text-[11px] text-[#55504A] truncate text-left">{b.name}</span>
                  </button>
                );
              })}
              <button className={tile} onClick={() => books[0] && start(books[0])}>
                <span className="absolute inset-0 flex flex-col items-center justify-center text-[#6E6E6E]">
                  <Plus className="w-7 h-7" />
                  <span className="text-[15px] mt-1">مولد الكتب</span>
                </span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex-1 grid grid-cols-[1fr_330px] min-h-0">
            {/* previews */}
            <div className="p-5 flex flex-col gap-3 min-h-0 bg-[#F7F5F1]">
              <div className="text-xs font-bold text-[#6E675C]">الغلاف مفرود — من ورا ومن قدّام</div>
              <canvas ref={coverRef} width={620} height={250} className="w-full rounded-2xl shadow-sm bg-[#ddd]" />
              <div className="flex gap-4 items-start min-h-0">
                <div className="flex flex-col gap-1">
                  <div className="text-xs font-bold text-[#6E675C]">الورقة</div>
                  <canvas ref={pageRef} width={205} height={280} className="rounded-xl shadow-sm" />
                </div>
                <div className="flex-1 text-[12.5px] leading-relaxed text-[#4A453E] pt-5">
                  {tab === 'cover' && <>حطّي <b>خامة</b>: اختاري جلداً من خاماتنا، أو ارفعي صورة تغطي الغلاف كله من الخلف إلى الأمام. ثم حطّي <b>ملمساً</b>: صورة بروز (رمادية: الفاتح بارز والغامق غائر) تتكرر على الجلد.</>}
                  {tab === 'paper' && <>الورقة طبقتان: <b>الطبقة الأولى</b> لون الورق وملمسه، و<b>الطبقة الثانية</b> الفيكتور المرسوم فوقه: سطور أو نقاط أو مربعات أو إطار.</>}
                  {tab === 'type' && <>اختاري <b>خط الدفتر</b> وحجمه، و<b>مقاس الدفتر</b> نفسه.</>}
                  {tab === 'sections' && <>كل <b>قسم</b> شريط ملوّن على طرف الورق يبدأ من ورقة تختارينها. الدفتر غالباً <b>٦٠ ورقة</b>.</>}
                  <label className="flex items-center gap-2 mt-3 text-xs text-[#6E675C]">
                    معاينة الورقة
                    <input type="range" min={1} max={sheets} value={Math.min(previewSheet, sheets)} onChange={(e) => setPreviewSheet(+e.target.value)} className="flex-1 accent-[#1D160B]" />
                    <span className="w-14 text-left" dir="ltr">{Math.min(previewSheet, sheets)} / {sheets}</span>
                  </label>
                </div>
              </div>
            </div>

            {/* controls */}
            <div className="p-4 flex flex-col gap-3 min-h-0 border-r border-[#EEEAE3]">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="اسم الدفتر"
                className="h-9 rounded-xl border border-[#D6D2CA] px-3 text-sm" />
              <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#F2EFEA]">
                {([['cover', 'الخامة'], ['paper', 'الورق'], ['type', 'الخط والحجم'], ['sections', 'الأقسام']] as const).map(([id, l]) => (
                  <button key={id} onClick={() => setTab(id)} className={`h-8 rounded-lg text-[11.5px] font-semibold ${tab === id ? 'bg-white shadow-sm' : 'text-[#6E675C]'}`}>{l}</button>
                ))}
              </div>

              <div className="flex-1 min-h-0 flex flex-col gap-3">
                {tab === 'cover' && <>
                  <div className="text-xs font-bold">خاماتنا</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {skins.map((s) => (
                      <button key={s.id} onClick={() => { setSkin(s.id); patch({ coverImage: undefined }); }}
                        className={`h-9 rounded-xl border text-[11px] flex items-center gap-1.5 px-2 ${skin === s.id && !design.coverImage ? 'border-[#1D160B] bg-[#F2EFEA]' : 'border-[#E2DED6]'}`}>
                        <span className="w-4 h-4 rounded-md border border-black/20 shrink-0" style={{ background: s.swatch }} /><span className="truncate">{s.label}</span>
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <label className={chip(!!design.coverImage)}><ImageUp className="w-3.5 h-3.5" /> حطّي خامة (صورة)<input type="file" accept="image/*" hidden onChange={(e) => upload(e, 'coverImage')} /></label>
                    <label className={chip(!!design.coverRelief)}><Mountain className="w-3.5 h-3.5" /> حطّي ملمس<input type="file" accept="image/*" hidden onChange={(e) => upload(e, 'coverRelief')} /></label>
                    {(design.coverImage || design.coverRelief) && <button className={chip(false)} onClick={() => patch({ coverImage: undefined, coverRelief: undefined })}><Trash2 className="w-3.5 h-3.5" /> إزالة المرفوع</button>}
                  </div>
                  <label className="flex items-center gap-2 text-xs">
                    <span className="w-20">لون الصبغة</span>
                    <input type="color" value={design.coverColor || '#7a4223'} onChange={(e) => patch({ coverColor: e.target.value })} className="w-9 h-7" />
                    {design.coverColor && <button className="text-[11px] underline text-[#8A847A]" onClick={() => patch({ coverColor: undefined })}>بلا صبغة</button>}
                  </label>
                  {design.coverRelief && (
                    <label className="flex items-center gap-2 text-xs">
                      <span className="w-20">تكرار الملمس</span>
                      <input type="range" min={1} max={6} step={0.25} value={design.reliefTile || 2} onChange={(e) => patch({ reliefTile: +e.target.value })} className="flex-1 accent-[#1D160B]" />
                    </label>
                  )}
                </>}

                {tab === 'paper' && <>
                  <div className="text-xs font-bold">الطبقة الأولى — الورق</div>
                  <div className="flex flex-wrap gap-1.5">
                    {PAPER_BASES.map((p) => (
                      <button key={p.id} className={chip(design.paperBase === p.id)} onClick={() => patch({ paperBase: p.id })}>
                        <span className="w-3.5 h-3.5 rounded border border-black/15" style={{ background: p.swatch }} />{p.label}
                      </button>
                    ))}
                  </div>
                  <div className="text-xs font-bold mt-1">الطبقة الثانية — فيكتور الورقة</div>
                  <div className="flex flex-wrap gap-1.5">
                    {PATTERNS.map((p) => <button key={p.id} className={chip(design.paperPattern === p.id)} onClick={() => patch({ paperPattern: p.id })}>{p.label}</button>)}
                  </div>
                </>}

                {tab === 'type' && <>
                  <div className="text-xs font-bold">خط الدفتر</div>
                  <div className="flex flex-wrap gap-1.5">
                    {FONTS.map((f) => <button key={f} className={chip(design.font === f)} style={{ fontFamily: f }} onClick={() => patch({ font: f })}>دفتري · {f}</button>)}
                  </div>
                  <label className="flex items-center gap-2 text-xs">
                    <span className="w-20">حجم الخط</span>
                    <input type="range" min={0.8} max={1.4} step={0.05} value={design.fontScale} onChange={(e) => patch({ fontScale: +e.target.value })} className="flex-1 accent-[#1D160B]" />
                    <span dir="ltr" className="w-10 text-left">{Math.round(design.fontScale * 100)}%</span>
                  </label>
                  <div className="text-xs font-bold mt-1">مقاس الدفتر</div>
                  <div className="flex flex-wrap gap-1.5">
                    {SIZES.map((sz) => <button key={sz} className={chip(size === sz)} onClick={() => setSize(sz)}>{sz}</button>)}
                  </div>
                </>}

                {tab === 'sections' && <>
                  <label className="flex items-center gap-2 text-xs">
                    <span className="w-20">عدد الأوراق</span>
                    <input type="number" min={10} max={200} value={sheets} onChange={(e) => setSheets(Math.max(10, Math.min(200, +e.target.value || 60)))} className="w-20 h-8 rounded-lg border border-[#D6D2CA] px-2" />
                  </label>
                  <div className="flex gap-1.5">
                    <input value={newSection} onChange={(e) => setNewSection(e.target.value)} placeholder="اسم القسم" className="flex-1 h-8 rounded-lg border border-[#D6D2CA] px-2 text-xs" />
                    <button className={chip(false)} disabled={!newSection.trim()} onClick={() => {
                      const last = sortedSections[sortedSections.length - 1];
                      const from = last ? Math.min(sheets, last.fromSheet + Math.max(1, Math.round(sheets / 6))) : 1;
                      const sec: BookSection = { id: `sec-${Date.now()}`, name: newSection.trim(), color: SECTION_COLORS[design.sections.length % SECTION_COLORS.length], fromSheet: from };
                      patch({ sections: [...design.sections, sec] }); setNewSection(''); setPreviewSheet(from);
                    }}><Plus className="w-3.5 h-3.5" /> إضافة شريط</button>
                  </div>
                  <div className="flex flex-col gap-1.5 overflow-hidden">
                    {sortedSections.map((sec) => (
                      <div key={sec.id} className="flex items-center gap-2 text-xs">
                        <input type="color" value={sec.color} onChange={(e) => patch({ sections: design.sections.map((x) => x.id === sec.id ? { ...x, color: e.target.value } : x) })} className="w-7 h-7" />
                        <span className="flex-1 truncate">{sec.name}</span>
                        <span className="text-[#8A847A]">من ورقة</span>
                        <input type="number" min={1} max={sheets} value={sec.fromSheet} onChange={(e) => patch({ sections: design.sections.map((x) => x.id === sec.id ? { ...x, fromSheet: Math.max(1, Math.min(sheets, +e.target.value || 1)) } : x) })} className="w-14 h-7 rounded-lg border border-[#D6D2CA] px-1" />
                        <button onClick={() => patch({ sections: design.sections.filter((x) => x.id !== sec.id) })}><Trash2 className="w-3.5 h-3.5 text-[#8A847A]" /></button>
                      </div>
                    ))}
                  </div>
                </>}
              </div>

              <button onClick={save} className="h-10 rounded-xl bg-[#1D160B] text-white text-sm font-bold flex items-center justify-center gap-2 hover:opacity-90">
                <Save className="w-4 h-4" /> حفظ ككتاب جديد
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
