import { lazy, Suspense, useState } from 'react';
import type { ReactNode } from 'react';
import { BookOpen, Bookmark, CalendarDays, Image as ImageIcon, Layers, Pencil, Plus, X, Eraser, Map } from 'lucide-react';
import type { DeskBook, ProjectPlan, ProjectNotebookData, MapMemory } from '../types';
import type { CalendarSticker } from '../utils/stickerStorage';
import { PEN_KINDS, PEN_NAMES, type PenKind } from '../utils/penKind';
import { ModelLibrary } from './ModelLibrary';
import { OPEN_DESK_BOOK_EVENT } from '../utils/deskBookPages';
const Book3DPreview = lazy(() => import('./Book3DPreview'));
const MapMemories = lazy(() => import('./MapMemories'));

type Tab = 'images' | 'ribbons' | 'pens' | 'calendar' | 'books' | 'models' | 'maps';
type Entry = { id: string; label: string; preview?: ReactNode };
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
 onClose: () => void;
 onBookChange: (id: string, patch: Partial<DeskBook>) => void;
 onBookOptions: (id: string) => void;
 onAddBook: () => string;
 onProjectName: (id: string, name: string) => void;
 onProjectOpen: (id: string) => void;
 onAddProject: () => void;
 onOpenLegacyCalendar?:()=>void;
 onOpenLegacyBinder?:()=>void;
 onNotebookPatch: (patch: Partial<ProjectNotebookData>) => void;
 onRibbons: () => void;
 onPickBrush: (kind: PenKind) => void;
 onEraser: () => void;
 onAddPhoto: () => void;
 onAddSticker: () => void;
 onEditSticker: (sticker: CalendarSticker) => void;
}
const tabs = [
 {id:'images',label:'الصور والملصقات',Icon:ImageIcon},
 {id:'ribbons',label:'الأشرطة والعلامات',Icon:Bookmark},
 {id:'pens',label:'الأقلام',Icon:Pencil},
 {id:'calendar',label:'التقويم والخطط',Icon:CalendarDays},
 {id:'books',label:'الدفاتر',Icon:BookOpen},
 {id:'models',label:'المجسمات',Icon:Layers},
 {id:'maps',label:'خريطة ذكرياتي',Icon:Map},
] as const;
const shapes: Record<DeskBook['shape'], string> = { square:'مربع', portrait:'رأسي', landscape:'أفقي' };
const field = 'min-w-0 w-full rounded border border-neutral-300 bg-white px-2 py-1 text-xs text-black disabled:opacity-50';
const action = 'rounded border border-neutral-300 px-2 py-1.5 text-xs hover:bg-neutral-100 disabled:opacity-40';
const row = 'grid grid-cols-[minmax(90px,1fr)_minmax(0,1.4fr)] gap-2 border-b border-neutral-300 py-1.5 items-center';
const picture = (url: string, alt: string) => <img src={url} alt={alt} className="h-full w-full object-contain" draggable={false}/>;

export function AdditionsPanel(p: AdditionsPanelProps) {
 const [tab,setTab]=useState<Tab>('books');
 const [selection,setSelection]=useState<Partial<Record<Tab,string>>>({});
 const photos=p.notebook.spreads.flatMap(sp=>[
  ...(sp.rightPhotos??[]).map(photo=>({photo,spreadId:sp.id,side:'rightPhotos' as const})),
  ...(sp.leftPhotos??[]).map(photo=>({photo,spreadId:sp.id,side:'leftPhotos' as const}))
 ]);
 const bookmarks=p.notebook.bookmarks??[];
 const entries: Record<Exclude<Tab,'models'|'maps'>,Entry[]> = {
  books:[{id:'legacy-binder',label:'دفتر المكتب القديم',preview:<BookOpen size={28}/>},...p.books.map(b=>({id:b.id,label:b.title||'دفتر '+shapes[b.shape],preview:<div className="grid h-full w-full place-items-center"><div className="rounded-sm shadow-sm border-r-4 border-black/20" style={{background:b.color,width:b.shape==='portrait'?'44%':'67%',height:b.shape==='landscape'?'44%':'72%',backgroundImage:b.coverImageUrl?'url('+JSON.stringify(b.coverImageUrl)+')':undefined,backgroundSize:'cover'}}/></div>}))],
  calendar:[{id:'legacy-calendar',label:'التقويم القديم',preview:<CalendarDays size={30}/>},...p.projects.map(project=>({id:project.id,label:project.name,preview:<CalendarDays size={26}/>}))],
  pens:PEN_KINDS.map(k=>({id:String(k),label:PEN_NAMES[k],preview:<Pencil size={25}/>})),
  ribbons:bookmarks.map(b=>({id:b.id,label:b.label||'علامة صفحة',preview:b.imageUrl?picture(b.imageUrl,b.label||'شريط'):<Bookmark fill={b.colorHex||b.color} color={b.colorHex||b.color} size={30}/>})),
  images:[...photos.map(x=>({id:'photo:'+x.spreadId+':'+x.side+':'+x.photo.id,label:x.photo.caption||'صورة',preview:picture(x.photo.dataUrl,x.photo.caption||'صورة')})),...p.stickers.map(x=>({id:'sticker:'+x.id,label:'ملصق',preview:picture(x.cutoutDataUrl||x.imageDataUrl,'ملصق')}))]
 };
 const items=tab==='models'||tab==='maps'?[]:entries[tab];
 const selected=items.find(x=>x.id===selection[tab])??items[0];
 const choose=(id:string)=>setSelection(old=>({...old,[tab]:id}));
 const book=p.books.find(b=>b.id===selected?.id);
 const project=p.projects.find(x=>x.id===selected?.id);
 const linkedProject=p.projects.find(x=>x.id===p.projectId);
 const ribbon=bookmarks.find(x=>x.id===selected?.id);
 const photo=photos.find(x=>'photo:'+x.spreadId+':'+x.side+':'+x.photo.id===selected?.id);
 const sticker=p.stickers.find(x=>'sticker:'+x.id===selected?.id);
 const pen=PEN_KINDS.find(k=>String(k)===selected?.id);
 const finish=(fn:()=>void)=>{p.onClose();fn()};
 const add=()=>{
  if(tab==='books')choose(p.onAddBook());
  else if(tab==='calendar')finish(p.onAddProject);
  else if(tab==='ribbons')finish(p.onRibbons);
  else if(tab==='images')finish(p.onAddPhoto);
  else if(tab==='pens'&&pen!==undefined)finish(()=>p.onPickBrush(pen));
 };
 const detail=()=>{
  if(selected?.id==='legacy-calendar'||selected?.id==='legacy-binder')return <><p className="p-2 text-neutral-500">محفوظ في مكتبة الإضافات فقط، ولا يوضع تلقائياً على السطح.</p><button type="button" className={action+' w-full'} onClick={()=>finish(()=>selected.id==='legacy-calendar'?p.onOpenLegacyCalendar?.():p.onOpenLegacyBinder?.())}>فتح {selected.label} في نافذة مستقلة</button></>;
  if(tab==='books'&&book)return <><div className={row}><span>اسم الدفتر</span><input aria-label="اسم الدفتر" className={field} disabled={!p.editable} value={book.title} placeholder={selected?.label} onChange={e=>p.onBookChange(book.id,{title:e.target.value})}/></div><div className={row}><span>لون الغلاف</span><input aria-label="لون الغلاف" type="color" disabled={!p.editable} value={book.color} onChange={e=>p.onBookChange(book.id,{color:e.target.value})}/></div><div className={row}><span>الشكل</span><span>{shapes[book.shape]}</span></div><div className={row}><span>عدد الأوراق</span><span>{Math.ceil(Math.max(120,book.pages.length)/2)}</span></div><div className={row}><span>عدد الصفحات</span><span>{Math.max(120,book.pages.length)}</span></div><button type="button" className={action+' mt-2 w-full'} disabled={!p.editable} onClick={()=>finish(()=>p.onBookOptions(book.id))}>إعدادات الدفتر وربط الخطط</button></>;
  if(tab==='calendar'&&project)return <><div className={row}><span>اسم الخطة</span><input aria-label="اسم الخطة" className={field} disabled={!p.editable} value={project.name} onChange={e=>p.onProjectName(project.id,e.target.value)}/></div><div className={row}><span>المدة</span><span>{project.durationDays} يوم</span></div><div className={row}><span>المهام</span><span>{project.tasks.length}</span></div><div className={row}><span>الحالة</span><span>{project.isComplete?'مكتملة':'جارية'}</span></div><button type="button" className={action+' mt-2 w-full'} onClick={()=>finish(()=>p.onProjectOpen(project.id))}>فتح الخطة</button></>;
  if(tab==='ribbons'&&ribbon)return <><div className={row}><span>الاسم</span><input aria-label="اسم الشريط" className={field} disabled={!p.editable} value={ribbon.label??''} onChange={e=>p.onNotebookPatch({bookmarks:bookmarks.map(b=>b.id===ribbon.id?{...b,label:e.target.value}:b)})}/></div><div className={row}><span>النوع</span><span>{ribbon.kind==='section'?'قسم':'صفحة'}</span></div><button type="button" className={action+' mt-2 w-full'} onClick={()=>finish(p.onRibbons)}>تعديل الأشرطة وإضافة علامة</button></>;
  if(tab==='images'&&photo)return <div className={row}><span>وصف الصورة</span><input aria-label="وصف الصورة" className={field} disabled={!p.editable} value={photo.photo.caption??''} onChange={e=>p.onNotebookPatch({spreads:p.notebook.spreads.map(sp=>sp.id!==photo.spreadId?sp:{...sp,[photo.side]:(sp[photo.side]??[]).map(x=>x.id===photo.photo.id?{...x,caption:e.target.value}:x)})})}/></div>;
  if(tab==='images'&&sticker)return <button type="button" className={action+' w-full'} onClick={()=>finish(()=>p.onEditSticker(sticker))}>تعديل الملصق والإطار</button>;
  if(tab==='pens'&&pen!==undefined)return <><div className={row}><span>القلم</span><span>{PEN_NAMES[pen]}</span></div><button type="button" className={action+' mt-2 w-full'} onClick={()=>finish(()=>p.onPickBrush(pen))}>{p.activeBrush===pen?'إيقاف القلم':'استخدام القلم'}</button><button type="button" className={action+' mt-1 w-full flex justify-center gap-1'} onClick={()=>finish(p.onEraser)}><Eraser size={14}/> ممحاة</button></>;
  return <p className="py-3 text-center text-xs text-neutral-500">لا توجد عناصر في هذا القسم بعد.</p>;
 };
 return <section dir="rtl" className="bg-white text-black p-2 sm:p-3 min-h-[min(470px,70dvh)]">
  <header className="flex items-center justify-between mb-5"><h2 className="text-sm font-medium">الإضافات</h2><button type="button" aria-label="إغلاق الإضافات" className="rounded p-1 hover:bg-neutral-100" onClick={p.onClose}><X size={17}/></button></header>
  <div className={tab==='maps'?"grid grid-cols-1 gap-3":"grid grid-cols-1 gap-3 sm:grid-cols-[minmax(280px,44%)_minmax(0,1fr)]"}>
   <div className="min-w-0">
    <div role="tablist" aria-label="تصنيفات الإضافات" className="flex flex-wrap justify-center gap-1 mb-1">{tabs.map(({id,label,Icon})=><button key={id} type="button" role="tab" aria-selected={tab===id} aria-label={label} title={label} onClick={()=>setTab(id)} className={'rounded-t-lg p-1.5 sm:p-2 '+(tab===id?'bg-neutral-100':'hover:bg-neutral-50')}><Icon size={24}/></button>)}</div>
    {tab==='maps'?<Suspense fallback={<p className="text-xs">تحميل الخريطة…</p>}><MapMemories memories={p.mapMemories} onChange={p.onMapMemoriesChange} editable={p.editable}/></Suspense>:tab==='models'?<ModelLibrary compact/>:<>
     <div className="rounded-md bg-[#e8e8e8] p-2">
      <div className="grid grid-cols-4 gap-1.5 max-h-[260px] overflow-y-auto" role="tabpanel" aria-label={tabs.find(t=>t.id===tab)?.label}>
       {Array.from({length:Math.max(12,items.length)},(_,i)=>{const item=items[i];return item?<button type="button" key={item.id} title={item.label} aria-label={item.label} aria-pressed={selected?.id===item.id} onClick={()=>choose(item.id)} className={'relative aspect-square min-w-0 overflow-hidden rounded-lg bg-[#f3f3f3] grid place-items-center border '+(selected?.id===item.id?'border-emerald-500':'border-transparent hover:border-neutral-400')}><div className="absolute inset-1 bottom-4 grid place-items-center">{item.preview}</div><span className="absolute inset-x-1 bottom-0.5 truncate text-[9px]">{item.label}</span></button>:<div key={'empty:'+i} aria-hidden="true" className="aspect-square rounded-lg bg-[#f1f1f1]"/>})}
      </div>
      <div className="flex items-center justify-between mt-2"><button type="button" aria-label={tab==='pens'?'استخدام القلم المحدد':'إضافة عنصر'} title={tab==='pens'?'استخدام القلم المحدد':'إضافة عنصر'} disabled={!p.editable&&tab!=='pens'} onClick={add} className="p-1 rounded hover:bg-white disabled:opacity-40"><Plus size={22}/></button>{tab==='images'&&<button type="button" className={action} disabled={!p.editable} onClick={()=>finish(p.onAddSticker)}>إضافة ملصق</button>}</div>
     </div>
     <div className="mt-2 text-[11px]"><div className="bg-neutral-400 text-white px-2 py-1 flex justify-between gap-2"><span>{selected?.label||'تفاصيل العنصر'}</span><span>{linkedProject?.name||''}</span></div>{detail()}</div>
    </>}
   </div>
   {tab!=='maps'&&<div className="min-w-0 min-h-[110px] flex flex-col items-center justify-center text-center gap-3 p-3">
    {tab==='books'&&book?<><p className="text-sm font-medium">{selected?.label}</p><Suspense fallback={<p className="text-xs text-neutral-500">تحميل معاينة الكتاب…</p>}><Book3DPreview key={book.id} book={book} onOpenDesk={()=>finish(()=>window.dispatchEvent(new CustomEvent(OPEN_DESK_BOOK_EVENT,{detail:book.id})))}/></Suspense></>:tab!=='models'&&selected&&<><div className="w-full max-w-[260px] h-[160px] sm:h-[220px] grid place-items-center">{selected.preview}</div><p className="text-sm font-medium">{selected.label}</p></>}
   </div>}
  </div>
 </section>;
}
