import {useEffect,useState,type ChangeEvent} from 'react';
import {importModel,listModels,modelSelection,selectModel,MODEL_CHANGE,type ModelRecord} from '../scene/UserModelLibrary';
export function ModelLibrary(){
 const [models,setModels]=useState<ModelRecord[]>([]);const [notice,setNotice]=useState('');const [busy,setBusy]=useState(false);const [calendar,setCalendar]=useState('');const [extra,setExtra]=useState('');
 const refresh=()=>{void listModels().then(setModels).catch(e=>setNotice(String(e)));setCalendar(modelSelection('calendar'));setExtra(modelSelection('extra'))};
 useEffect(()=>{refresh();window.addEventListener(MODEL_CHANGE,refresh);return()=>window.removeEventListener(MODEL_CHANGE,refresh)},[]);
 return <section className="grid gap-1.5 border-b border-white/15 p-2 text-xs text-[#fff1da]"><strong>النماذج ثلاثية الأبعاد</strong><label className="cursor-pointer rounded border border-white/25 p-1.5 text-center">{busy?'جارٍ الاستيراد…':'استيراد FBX / OBJ / GLB'}<input className="hidden" type="file" multiple accept=".fbx,.obj,.glb" disabled={busy} onChange={async (e:ChangeEvent<HTMLInputElement>)=>{const files=Array.from<File>(e.currentTarget.files||[]);e.currentTarget.value='';setBusy(true);try{for(const file of files)await importModel(file);refresh();setNotice('تم حفظ النماذج في مكتبة هذا الجهاز')}catch(err){setNotice(String(err))}finally{setBusy(false)}}}/></label>
 <label>مجسم التقويم<select className="block w-full rounded border border-white/20 p-1" value={calendar} onChange={e=>selectModel('calendar',e.target.value)}><option value="">التقويم الأصلي</option>{models.map(m=><option value={m.id} key={m.id}>{m.name}</option>)}</select></label>
 <label>إضافة مجسم للمكتب<select className="block w-full rounded border border-white/20 p-1" value={extra} onChange={e=>selectModel('extra',e.target.value)}><option value="">بدون مجسم إضافي</option>{models.map(m=><option value={m.id} key={m.id}>{m.name}</option>)}</select></label>
 <small>Booklet · Blueprints · Typewriter</small><p role="status">{notice}</p></section>
}
