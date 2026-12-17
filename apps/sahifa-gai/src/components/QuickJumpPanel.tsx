import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, FolderOpen, Heart, Home, Layers, Search, Sparkles, X } from 'lucide-react';
import type { SahifaBook, StudioEphemeraItem } from '../types/sahifa';
import { getEphemeraAsset } from '../data/ephemeraCatalog';

/**
 * «العناصر»: every element in the scene in one glass window, to jump to it quickly.
 * Each card's picture is taken from the scene itself (same materials and light); a piece stuck on a page,
 * the desk or the board shows its own picture. A click takes the camera to it.
 */

export type JumpTarget =
  | { kind: 'book'; key: string }
  | { kind: 'binder' }
  | { kind: 'calendar' }
  | { kind: 'board' }
  | { kind: 'shelves' }
  | { kind: 'piece'; item: StudioEphemeraItem };

interface Entry {
  id: string;
  cat: 'books' | 'files' | 'wall' | 'pieces';
  title: string;
  sub: string;
  pill?: string;
  target: JumpTarget;
  snapKey?: string;          // a scene element: its picture is taken from the scene
  image?: string;            // a piece: its own picture
}

const CATS: { id: 'all' | Entry['cat'] | 'fav'; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'all', label: 'الكل', icon: Home },
  { id: 'books', label: 'الدفاتر', icon: BookOpen },
  { id: 'files', label: 'الملفات والتقويم', icon: FolderOpen },
  { id: 'wall', label: 'السبورة والرفوف', icon: Layers },
  { id: 'pieces', label: 'الإضافات', icon: Sparkles },
  { id: 'fav', label: 'المفضلة', icon: Heart },
];
const FAV_KEY = 'sahifa-quickjump-fav-v1';
const HOST_LABEL: Record<string, string> = { book_page: 'صفحة دفتر', book_cover: 'غلاف دفتر', desk: 'الطاولة', board: 'السبورة' };

export function QuickJumpPanel({ books, deskBookIds, items, snapshot, onJump, onClose }: {
  books: SahifaBook[];
  deskBookIds: string[];
  items: StudioEphemeraItem[];
  snapshot: (key: string) => string | null;
  onJump: (t: JumpTarget) => void;
  onClose: () => void;
}) {
  const [cat, setCat] = useState<(typeof CATS)[number]['id']>('all');
  const [q, setQ] = useState('');
  const [fav, setFav] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(FAV_KEY) || '[]'); } catch { return []; } });
  const [shots, setShots] = useState<Record<string, string>>({});
  const [snapDone, setSnapDone] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const entries = useMemo<Entry[]>(() => {
    const bookName = (id?: string) => books.find((b) => b.id === id)?.name;
    return [
      ...books.map<Entry>((b) => ({
        id: `book:${b.id}`, cat: 'books', title: b.name, sub: b.subtitle || 'دفتر',
        pill: deskBookIds.includes(b.id) ? `${b.sheetCount ?? 100} ورقة` : 'في المكتبة',
        target: { kind: 'book', key: b.id }, snapKey: deskBookIds.includes(b.id) ? b.id : undefined,
      })),
      { id: 'binder', cat: 'files', title: 'الدفتر البني', sub: 'ملف الأوراق', pill: 'ملف', target: { kind: 'binder' }, snapKey: 'binder' },
      { id: 'calendar', cat: 'files', title: 'التقويم', sub: 'ملف التقويم', pill: 'تقويم', target: { kind: 'calendar' }, snapKey: 'calendar' },
      { id: 'board', cat: 'wall', title: 'السبورة', sub: 'اللوح الفليني', pill: 'جدار', target: { kind: 'board' }, snapKey: 'board' },
      { id: 'shelves', cat: 'wall', title: 'الرفوف', sub: 'رفوف الجدار', pill: 'جدار', target: { kind: 'shelves' }, snapKey: 'shelves' },
      ...items.map<Entry>((it) => {
        const asset = getEphemeraAsset(it.assetId);
        const where = it.hostBookId ? `${HOST_LABEL[it.hostType] ?? ''} · ${bookName(it.hostBookId) ?? ''}` : HOST_LABEL[it.hostType] ?? it.hostType;
        return {
          id: `piece:${it.id}`, cat: 'pieces', title: it.label || asset?.label || 'إضافة', sub: where,
          pill: it.sheetNumber ? `ورقة ${it.sheetNumber}` : undefined, target: { kind: 'piece', item: it }, image: asset?.src,
        };
      }),
    ];
  }, [books, items, deskBookIds]);

  // the scene pictures are taken one at a time, so the window opens at once and fills in
  useEffect(() => {
    let i = 0, alive = true;
    const keys = entries.filter((e) => e.snapKey).map((e) => e.snapKey!);
    const next = () => {
      if (!alive) return;
      if (i >= keys.length) { setSnapDone(true); return; }
      const k = keys[i++];
      const url = snapshot(k);
      if (url) setShots((s) => ({ ...s, [k]: url }));
      window.setTimeout(next, 30);
    };
    const t = window.setTimeout(next, 60);
    return () => { alive = false; window.clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const count = (c: (typeof CATS)[number]['id']) => (c === 'all' ? entries.length : c === 'fav' ? entries.filter((e) => fav.includes(e.id)).length : entries.filter((e) => e.cat === c).length);
  const shown = entries.filter((e) =>
    (cat === 'all' || (cat === 'fav' ? fav.includes(e.id) : e.cat === cat)) &&
    (!q.trim() || `${e.title} ${e.sub}`.includes(q.trim()))
  );
  const toggleFav = (id: string) => setFav((f) => {
    const n = f.includes(id) ? f.filter((x) => x !== id) : [...f, id];
    try { localStorage.setItem(FAV_KEY, JSON.stringify(n)); } catch { /* storage unavailable */ }
    return n;
  });
  const catLabel = CATS.find((c) => c.id === cat)!.label;

  const glass = 'bg-[rgba(122,98,84,0.5)] backdrop-blur-xl';
  return (
    <div className="fixed inset-0 z-[58] flex items-center justify-center bg-black/25" dir="rtl"
      onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="flex items-center gap-3 text-[#FBF6EF]">
        {/* the rail */}
        <nav className={`${glass} rounded-full py-3 px-2 flex flex-col items-center gap-2 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.6)]`}>
          {[
            { icon: Home, act: () => setCat('all'), on: cat === 'all', label: 'الكل' },
            { icon: BookOpen, act: () => setCat('books'), on: cat === 'books', label: 'الدفاتر' },
            { icon: Search, act: () => searchRef.current?.focus(), on: false, label: 'بحث' },
            { icon: Heart, act: () => setCat('fav'), on: cat === 'fav', label: 'المفضلة' },
          ].map(({ icon: Icon, act, on, label }) => (
            <button key={label} type="button" onClick={act} title={label}
              className={`w-11 h-11 rounded-full flex items-center justify-center cursor-pointer transition-colors ${on ? 'bg-white/30' : 'hover:bg-white/15'}`}>
              <Icon className="w-5 h-5" />
            </button>
          ))}
        </nav>

        {/* the window */}
        <div className={`${glass} rounded-[30px] flex overflow-hidden shadow-[0_40px_90px_-30px_rgba(0,0,0,0.75)]`}
          style={{ width: 'min(1060px, 92vw)', height: 'min(640px, 86vh)' }}>
          <aside className="w-[230px] shrink-0 bg-[rgba(110,86,72,0.35)] p-5 flex flex-col gap-1">
            <div className="flex items-start justify-between mb-5">
              <div>
                <h2 className="font-display text-xl font-bold">العناصر</h2>
                <p className="text-[11px] text-white/70">كل ما في المشهد</p>
              </div>
              <button type="button" onClick={onClose} title="إغلاق" className="w-9 h-9 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            {CATS.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" onClick={() => setCat(id)}
                className={`h-10 px-3 rounded-xl flex items-center gap-3 text-sm cursor-pointer transition-colors ${cat === id ? 'bg-white/25' : 'hover:bg-white/12'}`}>
                <Icon className="w-4 h-4 shrink-0" />
                <span className="flex-1 text-right">{label}</span>
                <span className="text-xs text-white/75">{count(id)}</span>
              </button>
            ))}
          </aside>

          <section className="flex-1 min-w-0 p-5 flex flex-col gap-3">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-xl font-bold">{catLabel}</h3>
                <p className="text-[11px] text-white/70">{shown.length} عنصر</p>
              </div>
            </div>
            <label className="h-10 rounded-xl bg-[rgba(70,52,42,0.45)] flex items-center gap-2 px-3">
              <Search className="w-4 h-4 text-white/70" />
              <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحثي عن عنصر"
                className="flex-1 bg-transparent outline-none text-sm placeholder:text-white/55" />
            </label>
            <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] auto-rows-min gap-3 pt-1">
              {shown.map((e) => {
                const pic = e.snapKey ? shots[e.snapKey] : e.image;
                return (
                  <div key={e.id} role="button" tabIndex={0} onClick={() => onJump(e.target)}
                    onKeyDown={(ev) => { if (ev.key === 'Enter') onJump(e.target); }}
                    className="group relative rounded-2xl bg-[rgba(150,122,104,0.38)] hover:bg-[rgba(170,140,120,0.5)] p-3 flex flex-col items-center gap-2 cursor-pointer transition-colors">
                    <button type="button" onClick={(ev) => { ev.stopPropagation(); toggleFav(e.id); }} title="المفضلة"
                      className={`absolute top-2 left-2 w-6 h-6 rounded-full flex items-center justify-center cursor-pointer ${fav.includes(e.id) ? 'text-[#F2A0A8]' : 'text-white/0 group-hover:text-white/70'}`}>
                      <Heart className="w-3.5 h-3.5" fill={fav.includes(e.id) ? 'currentColor' : 'none'} />
                    </button>
                    <div className="w-full aspect-[4/5] rounded-xl overflow-hidden flex items-center justify-center bg-black/10">
                      {pic ? (
                        <img src={pic} alt="" draggable={false}
                          className={e.snapKey ? 'w-full h-full object-cover' : 'max-w-[82%] max-h-[82%] object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.45)]'} />
                      ) : snapDone || !e.snapKey ? (
                        <BookOpen className="w-8 h-8 text-white/45" />
                      ) : (
                        <span className="w-6 h-6 rounded-full bg-white/20 animate-pulse" />
                      )}
                    </div>
                    <div className="w-full text-center">
                      <div className="text-sm font-semibold leading-tight truncate">{e.title}</div>
                      <div className="text-[10px] text-white/70 truncate">{e.sub}</div>
                    </div>
                    {e.pill && <span className="px-2.5 py-0.5 rounded-full bg-white/80 text-[#5A463A] text-[10px] font-semibold">{e.pill}</span>}
                  </div>
                );
              })}
              {shown.length === 0 && <p className="col-span-full text-center text-sm text-white/70 py-10">لا توجد عناصر</p>}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
