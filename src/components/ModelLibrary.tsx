import {useEffect,useState,useRef} from 'react';
import {Box,Eye,EyeOff,Upload} from 'lucide-react';
import {importModel,listModels,modelSelection,selectModel,MODEL_CHANGE,type ModelRecord} from '../scene/UserModelLibrary';

export function ModelLibrary(){
 const [models,setModels]=useState<ModelRecord[]>([]);
 const [notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false);
 const [calendar,setCalendar]=useState('');
 const [extra,setExtra]=useState('');
 const input=useRef<HTMLInputElement>(null);
 const refresh=()=>{void listModels().then(setModels).catch(e=>setNotice(String(e)));setCalendar(modelSelection('calendar'));setExtra(modelSelection('extra'))};
 useEffect(()=>{refresh();window.addEventListener(MODEL_CHANGE,refresh);return()=>window.removeEventListener(MODEL_CHANGE,refresh)},[]);
 const addFiles=async(files:File[])=>{
  if(busy||!files.length)return;
  setBusy(true);
  const errors:string[]=[];
  let count=0;
  try{
   for(const file of files){try{await importModel(file);count++}catch(error){errors.push(file.name+': '+String(error))}}
   refresh();
   setNotice([count?'تم حفظ '+count+' نموذج في مكتبة الجهاز':'',...errors].filter(Boolean).join(' · '));
  }finally{setBusy(false)}
 };
 return <section dir="rtl" className="grid gap-2 border-b border-white/20 p-2 text-xs text-white">
  <strong>مكتبة النماذج ثلاثية الأبعاد</strong>
  <button type="button" disabled={busy} className="flex items-center justify-center gap-2 rounded border border-dashed border-white/40 p-3"
   onClick={()=>input.current?.click()} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void addFiles(Array.from<File>(e.dataTransfer.files))}}>
   <Upload size={16}/>{busy?'جارٍ الاستيراد…':'اسحبي ملفات FBX / OBJ / GLB هنا أو اختاريها'}
  </button>
  <input ref={input} hidden type="file" multiple accept=".fbx,.obj,.glb" disabled={busy} onChange={e=>{const files=Array.from<File>(e.currentTarget.files??[]);e.currentTarget.value='';void addFiles(files)}}/>
  {!models.length&&!busy&&<p>لا توجد نماذج مستوردة على هذا الجهاز بعد.</p>}
  <div className="grid gap-1">
   {models.map(model=><div key={model.id} className="grid grid-cols-[32px_1fr_auto] items-center gap-2 rounded border border-white/20 p-1.5">
    <Box size={24} aria-hidden="true"/>
    <div className="min-w-0"><div className="truncate" title={model.name}>{model.name}</div><small>{model.format.toUpperCase()}</small></div>
    <button type="button" aria-label={extra===model.id?'إخفاء '+model.name:'إظهار '+model.name} aria-pressed={extra===model.id} onClick={()=>selectModel('extra',extra===model.id?'':model.id)}>{extra===model.id?<Eye size={18}/>:<EyeOff size={18}/>}</button>
   </div>)}
  </div>
  <label>مجسم التقويم<select className="block w-full rounded border border-white/20 p-1" value={calendar} onChange={e=>selectModel('calendar',e.target.value)}><option value="">التقويم الأصلي</option>{models.map(m=><option value={m.id} key={m.id}>{m.name}</option>)}</select></label>
  <label>إضافة مجسم للمكتب<select className="block w-full rounded border border-white/20 p-1" value={extra} onChange={e=>selectModel('extra',e.target.value)}><option value="">بدون مجسم إضافي</option>{models.map(m=><option value={m.id} key={m.id}>{m.name}</option>)}</select></label>
  <p role="status">{notice}</p>
 </section>;
}
