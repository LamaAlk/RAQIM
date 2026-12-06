import { useState } from 'react';
import { CalendarDays, ExternalLink, Image as ImageIcon, MapPin, Plus, Save, Trash2, X } from 'lucide-react';
import type { MapMemory } from '../types';
import { compressPicture } from '../utils/compressPicture';

const MAX_MEMORIES=60;
const MAX_PHOTOS_BYTES=650000;
const day=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const fresh=():MapMemory=>({id:crypto.randomUUID(),place:'',date:day(),note:''});
const mapSearch=(q:string)=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q);
function safeMapLink(value:string){
 try{
  const u=new URL(value.trim());
  if(u.protocol!=='https:'||u.username||u.password)return '';
  if(u.hostname==='maps.app.goo.gl'||u.hostname==='goo.gl'&&u.pathname.startsWith('/maps/'))return u.href;
  if(['www.google.com','maps.google.com','google.com'].includes(u.hostname)&&(u.pathname.startsWith('/maps')||u.hostname==='maps.google.com'))return u.href;
 }catch{}
 return '';
}
function safeEmbed(value:string){
 const raw=value.trim().match(/src\s*=\s*["']([^"']+)["']/i)?.[1]??value.trim();
 try{
  const u=new URL(raw.replace(/&amp;/g,'&'));
  if(u.protocol==='https:'&&u.hostname==='www.google.com'&&u.pathname==='/maps/embed'&&u.searchParams.has('pb')&&!u.username&&!u.password)return u.href;
 }catch{}
 return '';
}
const field='w-full min-w-0 rounded-lg border border-[#ded8c8] bg-white px-2.5 py-2 text-sm text-[#38332c]';
const button='rounded-lg border border-[#c9c1af] px-3 py-2 text-xs flex items-center justify-center gap-1.5 hover:bg-[#efebe1] disabled:opacity-40';
const formatDate=(value:string)=>{try{return new Intl.DateTimeFormat('ar-SA-u-ca-gregory',{day:'numeric',month:'long',year:'numeric'}).format(new Date(value+'T12:00:00'))}catch{return value}};

function FoldedMap({memory}:{memory:MapMemory}){
 return <div className="relative w-full max-w-[420px] mx-auto aspect-[1.6]">
  <svg viewBox="0 0 420 260" className="absolute inset-0 w-full h-full drop-shadow-lg" aria-hidden="true">
   <defs><clipPath id="raqim-fold-map-clip"><path d="M14 205 L63 48 147 25 228 55 309 27 398 198 310 175 225 221 137 181Z"/></clipPath></defs>
   <g clipPath="url(#raqim-fold-map-clip)">
    <path d="M0 0H420V260H0Z" fill="#e9e5d5"/>
    <path d="M8 176L90 119 150 148 224 95 321 118 409 51M-6 70L100 85 190 155 287 134 424 177" fill="none" stroke="#b7d6dd" strokeWidth="17"/>
    {Array.from({length:18},(_,i)=><path key={'v'+i} d={'M'+(i*26-35)+' -20 L'+(i*26+64)+' 270'} stroke="#faf9f1" strokeWidth={i%4===0?5:2} fill="none"/>)}
    {Array.from({length:15},(_,i)=><path key={'h'+i} d={'M-10 '+(i*20+10)+' L430 '+(i*20-37)} stroke="#fffdf6" strokeWidth={i%3===0?4:1.8} fill="none"/>)}
    <path d="M15 150L113 58 200 112 303 59 410 172M5 204L130 150 251 183 392 92" stroke="#d6ba76" strokeWidth="3.2" fill="none"/>
    <path d="M63 48L147 25 137 181 14 205Z" fill="#746f58" opacity=".12"/><path d="M228 55L309 27 310 175 225 221Z" fill="#746f58" opacity=".14"/>
   </g>
   <path d="M14 205 L63 48 147 25 228 55 309 27 398 198 310 175 225 221 137 181Z" fill="none" stroke="#b7b1a0" strokeWidth="1.4"/>
   <path d="M147 25L137 181M228 55L225 221M309 27L310 175" stroke="#a8a18d" strokeWidth="1" opacity=".65"/>
  </svg>
  <div className="absolute left-[45%] top-[37%] -translate-x-1/2 -translate-y-1/2 rotate-[-7deg] bg-[#fffdf5] shadow-md p-1.5 pb-3 rounded-sm w-[32%]">
   {memory.photo?<img src={memory.photo} alt={memory.place||'صورة الذكرى'} className="aspect-[4/3] w-full object-cover"/>:<div className="aspect-[4/3] bg-[#ede8d8] grid place-items-center text-[#a69c85]"><ImageIcon size={22}/></div>}
   <div className="text-[9px] truncate text-center mt-1 text-[#61594b]">{memory.place||'مكان جميل'}</div>
   <div className="text-[8px] text-center text-[#887e6b]">{formatDate(memory.date)}</div>
  </div>
  <MapPin className="absolute left-[67%] top-[39%] text-[#b65c56] drop-shadow-sm" size={24} fill="#f4d2bd"/>
  <span className="absolute bottom-1 left-0 right-0 text-center text-[10px] text-[#8a8170]">غلاف ورقي توضيحي · الخريطة الفعلية عبر Google Maps</span>
 </div>
}

export default function MapMemories({memories,onChange,editable}:{memories:MapMemory[];onChange:(next:MapMemory[])=>void;editable:boolean}){
 const [selected,setSelected]=useState<string|null>(null);
 const [draft,setDraft]=useState<MapMemory>(()=>memories[0]?{...memories[0]}:fresh());
 const [linkText,setLinkText]=useState(draft.mapsUrl??'');
 const [embedText,setEmbedText]=useState(draft.embedUrl??'');
 const [notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false);
 const [mapOpen,setMapOpen]=useState(false);
 const choose=(m:MapMemory)=>{setSelected(m.id);setDraft({...m});setLinkText(m.mapsUrl??'');setEmbedText(m.embedUrl??'');setNotice('');setMapOpen(false)};
 const add=()=>{setSelected(null);const m=fresh();setDraft(m);setLinkText('');setEmbedText('');setNotice('');setMapOpen(false)};
 const patch=(p:Partial<MapMemory>)=>setDraft(d=>({...d,...p}));
 const photo=async(file:File)=>{
  if(!file.type.startsWith('image/')){setNotice('اختاري ملف صورة.');return;}
  const id=draft.id;setBusy(true);setNotice('');
  try{
   let url=await compressPicture(file,480);
   if(url.length>115000)url=await compressPicture(file,300);
   if(url.length>115000){setNotice('الصورة كبيرة؛ اختاري صورة أصغر.');return;}
   setDraft(d=>d.id===id?{...d,photo:url}:d);
  }catch{setNotice('تعذرت قراءة الصورة.');}finally{setBusy(false);}
 };
 const save=()=>{
  if(!editable||busy)return;
  if(!draft.place.trim()||!draft.date){setNotice('اكتبي المكان وحددي التاريخ.');return;}
  const link=linkText.trim()?safeMapLink(linkText):'';
  const embed=embedText.trim()?safeEmbed(embedText):'';
  if(linkText.trim()&&!link){setNotice('رابط المكان يجب أن يكون رابط Google Maps صالحاً.');return;}
  if(embedText.trim()&&!embed){setNotice('انسخي رابط تضمين الخريطة أو كود iframe من Google Maps.');return;}
  const m={...draft,place:draft.place.trim(),note:draft.note.trim(),mapsUrl:link||undefined,embedUrl:embed||undefined};
  const next=memories.some(x=>x.id===m.id)?memories.map(x=>x.id===m.id?m:x):[m,...memories];
  if(next.length>MAX_MEMORIES){setNotice('وصلتِ إلى الحد الحالي للذكريات.');return;}
  if(next.reduce((n,x)=>n+(x.photo?.length??0),0)>MAX_PHOTOS_BYTES){setNotice('مساحة الصور المخصصة ممتلئة؛ احذفي صورة أو استخدمي صورة أصغر.');return;}
  onChange(next);setSelected(m.id);setDraft(m);setNotice('تم حفظ الذكرى في رقيم.');
 };
 const remove=()=>{
  if(!editable||!memories.some(m=>m.id===draft.id))return;
  if(!window.confirm('حذف هذه الذكرى فقط؟'))return;
  onChange(memories.filter(m=>m.id!==draft.id));add();
 };
 const currentLink=safeMapLink(linkText)||mapSearch(draft.place||'');
 const embedded=safeEmbed(embedText);
 return <section dir="rtl" className="grid gap-3 text-[#38332c] sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
  <div className="min-w-0 rounded-xl bg-[#f5f1e7] p-3 space-y-2">
   <header className="flex items-center justify-between"><strong className="text-sm">خريطة ذكرياتي</strong><button type="button" className={button} disabled={!editable} onClick={add}><Plus size={14}/> ذكرى جديدة</button></header>
   <div className="grid grid-cols-3 gap-1.5 max-h-[160px] overflow-auto">
    {memories.map(m=><button key={m.id} type="button" aria-pressed={draft.id===m.id} onClick={()=>choose(m)} className={'min-w-0 rounded-lg bg-white p-1 text-xs border '+(draft.id===m.id?'border-emerald-500':'border-transparent')}><div className="aspect-[4/3] bg-[#ede8d8] grid place-items-center overflow-hidden rounded">{m.photo?<img src={m.photo} alt="" className="w-full h-full object-cover"/>:<MapPin size={20}/>}</div><div className="truncate">{m.place}</div><div className="text-[9px] text-neutral-500">{m.date}</div></button>)}
    {!memories.length&&<p className="col-span-3 text-xs text-center text-neutral-500 py-2">ابدئي بأول مكان تحبينه.</p>}
   </div>
   <FoldedMap memory={draft}/>
   <a href={currentLink} target="_blank" rel="noopener noreferrer" className={button+' bg-white'}><ExternalLink size={15}/> فتح المكان في Google Maps</a>
   {embedded&&<button type="button" className={button+' w-full'} onClick={()=>setMapOpen(v=>!v)}>{mapOpen?'طي الخريطة':'فتح الخريطة الحقيقية'}</button>}
   {embedded&&mapOpen&&<iframe title="خريطة المكان من Google Maps" src={embedded} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="w-full h-[250px] border-0 rounded-lg" allowFullScreen/>}
  </div>
  <div className="min-w-0 space-y-2.5">
   <label className="block text-xs">المكان<input className={field} value={draft.place} maxLength={180} disabled={!editable} placeholder="مثلاً: الدرعية" onChange={e=>{patch({place:e.target.value});setMapOpen(false)}}/></label>
   <label className="block text-xs">التاريخ<span className="flex items-center gap-1"><CalendarDays size={15}/><input type="date" className={field} value={draft.date} disabled={!editable} onChange={e=>patch({date:e.target.value})}/></span></label>
   <label className="block text-xs">صورة الذكرى<input type="file" accept="image/*" disabled={!editable||busy} className="block mt-1 w-full text-xs" onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value='';if(f)void photo(f)}}/></label>
   {draft.photo&&<button type="button" className={button} disabled={!editable||busy} onClick={()=>patch({photo:undefined})}><X size={13}/> إزالة الصورة</button>}
   <label className="block text-xs">رابط المكان من Google Maps (اختياري)<input className={field} dir="ltr" type="url" value={linkText} disabled={!editable} placeholder="https://maps.app.goo.gl/..." onChange={e=>setLinkText(e.target.value)}/></label>
   <details className="text-xs"><summary className="cursor-pointer">إظهار الخريطة التفاعلية داخل رقيم (اختياري)</summary><p className="my-1 text-neutral-500">من Google Maps على الكمبيوتر: مشاركة ← تضمين خريطة ← نسخ HTML. الصقيه هنا.</p><textarea className={field} dir="ltr" rows={2} value={embedText} disabled={!editable} placeholder="https://www.google.com/maps/embed?pb=..." onChange={e=>{setEmbedText(e.target.value);setMapOpen(false)}}/></details>
   <label className="block text-xs">ذكرى أو ملاحظة<textarea className={field} rows={2} maxLength={600} value={draft.note} disabled={!editable} onChange={e=>patch({note:e.target.value})}/></label>
   <div className="flex gap-2"><button type="button" disabled={!editable||busy} onClick={save} className="flex-1 rounded-lg bg-[#57715d] text-white p-2 text-xs flex items-center justify-center gap-1 disabled:opacity-40"><Save size={15}/> {busy?'جارٍ تجهيز الصورة':'حفظ الذكرى'}</button>{memories.some(m=>m.id===draft.id)&&<button type="button" disabled={!editable} className={button} onClick={remove} aria-label="حذف الذكرى"><Trash2 size={15}/></button>}</div>
   <p role="status" className="text-xs text-[#776a55]">{notice}</p>
  </div>
 </section>;
}
