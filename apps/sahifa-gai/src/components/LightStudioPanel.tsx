import React, { useEffect, useReducer, useRef, useState } from 'react';
import { X, Plus, Trash2, Save, RotateCcw, Sun, Lightbulb, Square, AppWindow, Flashlight, Eye, EyeOff, Map, Download } from 'lucide-react';
import type { LightStudio, StudioLightKind, StudioLightState, LightSetup } from '../scene/lightStudio';

interface Props { studio: LightStudio | undefined; onClose: () => void }
type Kind = Exclude<StudioLightKind, 'hemi'>;
type V3 = [number, number, number];
const kinds: Kind[] = ['spot', 'softbox', 'bulb', 'sun', 'window'];
const labels: Record<StudioLightKind, string> = { spot: 'كشّاف', softbox: 'صندوق ناعم', bulb: 'لمبة', sun: 'شمس', window: 'نافذة', hemi: 'سماء وأرض' };
const icons = { spot: Flashlight, softbox: Square, bulb: Lightbulb, sun: Sun, window: AppWindow, hemi: Sun };
const references = [
  { name: 'مصباح منزلي', kelvin: 2700, value: 800, unit: 'lm' },
  { name: 'فلورسنت', kelvin: 2700, value: 3000, unit: 'lm' },
  { name: 'شمعة', kelvin: 1850, value: 13, unit: 'lm' },
  { name: 'Aputure P60c', kelvin: 5600, value: 3000, unit: 'lm' },
  { name: 'Aputure 300c', kelvin: 5600, value: 26155, unit: 'lm' },
  { name: 'الشمس', kelvin: 5778, value: 128000, unit: 'lx' },
  { name: 'السماء', kelvin: 10000, value: 6000, unit: 'lx' },
  { name: 'القمر', kelvin: 4100, value: 0.32, unit: 'lx' },
] as const;
const presets: { name: string; description: string; lights: {kind: Kind; position: V3; target: V3; intensity: number; kelvin: number; width?: number; height?: number; angle?: number }[] }[] = [
  {name:'01 · Cove', description:'شريط واسع غير مباشر تمثيلي', lights:[{kind:'softbox',position:[0,3.7,-2.5],target:[0,0,0.1],intensity:3,kelvin:3000,width:7,height:.35}]},
  {name:'02 · Spot', description:'ثلاثة كشّافات موجهة', lights:[{kind:'spot',position:[-3,4,1],target:[-2,0,.1],intensity:35,kelvin:3500,angle:28},{kind:'spot',position:[0,4,1],target:[0,0,.1],intensity:35,kelvin:3500,angle:28},{kind:'spot',position:[3,4,1],target:[2,0,.1],intensity:35,kelvin:3500,angle:28}]},
  {name:'03 · Daylight', description:'نافذة جانبية وشمس',lights:[{kind:'window',position:[-5,3,0],target:[0,0,.1],intensity:4,kelvin:6500,width:3,height:3},{kind:'sun',position:[-6,9,4],target:[0,0,.1],intensity:1.2,kelvin:5778}]},
  {name:'04 · Softbox', description:'مصدر رئيسي وتعبئة ناعمة', lights:[{kind:'softbox',position:[-3,4,3],target:[0,0,.1],intensity:5,kelvin:5600,width:2,height:2},{kind:'softbox',position:[4,3,1],target:[0,0,.1],intensity:1.5,kelvin:5600,width:2,height:2}]},
  {name:'05 · Hybrid', description:'ضوء نافذة ومصباح دافئ', lights:[{kind:'window',position:[-5,3,-1],target:[0,0,.1],intensity:3,kelvin:6500,width:3,height:2},{kind:'spot',position:[2,3,1],target:[1,0,.1],intensity:25,kelvin:2700,angle:32}]}
];
const btn = 'rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 px-2.5 py-2 text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-40';
const input = 'rounded-md border border-white/15 bg-black/30 px-2 py-1 text-xs min-w-0';
const panel = 'pointer-events-auto border border-[#504438] bg-[#1E1915]/95 text-[#F3E7D3] rounded-2xl shadow-xl p-3 flex flex-col gap-3 overflow-y-auto overscroll-contain';
const heading = 'text-xs font-bold text-[#DDB879]';
function NumberField({ label,value,onChange,min,max,step=0.1,unit }: { label:string; value:number; onChange:(v:number)=>void; min:number; max:number; step?:number; unit?:string }) {
  const change = (raw:string) => { if(raw.trim()==='') return; const v=Number(raw); if(Number.isFinite(v)) onChange(Math.min(max,Math.max(min,v))); };
  return <label className="flex flex-col gap-1 text-xs text-[#D8CBB8]"><span>{label} {unit && <span className="opacity-60">({unit})</span>}</span><div className="flex gap-2 items-center"><input aria-label={label} type="range" min={min} max={max} step={step} value={Math.max(min,Math.min(max,value))} onChange={e=>change(e.target.value)} className="min-w-0 flex-1 accent-[#C9A356]"/><input aria-label={label+' رقم'} dir="ltr" type="number" min={min} max={max} step={step} value={+value.toFixed(3)} onChange={e=>change(e.target.value)} className={input+' w-[82px]'}/></div></label>;
}
const VIEW={x0:-12,z0:-10,w:24,h:20};
const project=(p:V3)=>[p[0],p[2]] as const;

export function LightStudioPanel({studio,onClose}:Props) {
  const [,refresh]=useReducer((n:number)=>n+1,0);
  const [selected,setSelected]=useState('key');
  const [showMap,setShowMap]=useState(true);
  const [mobile,setMobile]=useState<'sources'|'properties'>('sources');
  const [setupName,setSetupName]=useState('');
  const [reference,setReference]=useState(0);
  const [zoom,setZoom]=useState(1);
  const svg=useRef<SVGSVGElement|null>(null);
  const drag=useRef<{id:string;what:'light'|'target';pointer:number;offsetX:number;offsetZ:number}|null>(null);
  useEffect(()=>studio?.subscribe(refresh),[studio]);
  if(!studio) return <div className="fixed top-20 left-3 z-40 bg-[#1E1915] text-white rounded-xl p-4">المشهد يتجهّز… <button className={btn} onClick={onClose}>إغلاق</button></div>;
  const lights=studio.list(), sel=lights.find(l=>l.id===selected)??lights[0], meter=studio.meter(), ref=references[reference];
  const set=(patch:Partial<StudioLightState>)=>{if(sel)studio.update(sel.id,patch)};
  function point(e:React.PointerEvent) {
    const el=svg.current, matrix=el?.getScreenCTM();
    if(!el||!matrix)return null;
    const p=el.createSVGPoint();p.x=e.clientX;p.y=e.clientY;
    return p.matrixTransform(matrix.inverse());
  }
  function begin(e:React.PointerEvent,id:string,what:'light'|'target') {
    if(e.button!==0)return; e.preventDefault(); e.stopPropagation();
    const p=point(e),l=studio?.get(id);if(!p||!l||!svg.current)return;
    const v=what==='light'?l.position:l.target;
    setSelected(id);drag.current={id,what,pointer:e.pointerId,offsetX:v[0]-p.x,offsetZ:v[2]-p.y};svg.current.setPointerCapture(e.pointerId);
  }
  function move(e:React.PointerEvent) {
    const d=drag.current,p=point(e);if(!d||d.pointer!==e.pointerId||!p||!studio)return;
    const l=studio.get(d.id);if(!l)return;
    const x=p.x+d.offsetX,z=p.y+d.offsetZ;
    if(d.what==='target')studio.update(l.id,{target:[x,l.target[1],z]});
    else {const dx=x-l.position[0],dz=z-l.position[2];studio.update(l.id,{position:[x,l.position[1],z],target:e.shiftKey?l.target:[l.target[0]+dx,l.target[1],l.target[2]+dz]});}
  }
  function finish(e:React.PointerEvent) {if(drag.current?.pointer===e.pointerId)drag.current=null;}
  function applyPreset(p:typeof presets[number]) {
    if(!studio)return;
    const baseline=studio.snapshot('before '+p.name);
    if(!window.confirm('سيتم استبدال توزيع الإضاءة الحالي فقط، مع إبقاء التعريض والخامات والكاميرا. متابعة؟'))return;
    studio.saveSetup('قبل '+p.name);
    const created:StudioLightState[]=p.lights.map((l,i)=>({id:'preset-'+i+'-'+l.kind,label:labels[l.kind]+' '+(i+1),kind:l.kind,builtIn:false,on:true,kelvin:l.kelvin,color:temperature(l.kelvin),position:l.position,target:l.target,intensity:l.intensity,angle:l.angle??32,softness:.55,width:l.width??1.4,height:l.height??1,shadow:l.kind==='spot'||l.kind==='sun',shadowSoftness:4}));
    const setup:LightSetup={...baseline,name:p.name,lights:[...baseline.lights.filter(l=>l.builtIn).map(l=>({...l,on:false})),...created]};
    studio.load(setup);setSelected(created[0].id);
  }
  function exportSetup() {if(!studio)return;const blob=new Blob([JSON.stringify(studio.snapshot(setupName||'light-studio'),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='sahifa-light-studio.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  function axis(which:'position'|'target',i:number,v:number) {if(!sel)return;const next=[...sel[which]] as V3;next[i]=v;set({[which]:next});}
  const w=VIEW.w/zoom,h=VIEW.h/zoom;
  return <div dir="rtl" className="fixed inset-0 z-40 pointer-events-none text-[#F3E7D3]">
    <div className="pointer-events-auto absolute top-3 left-1/2 -translate-x-1/2 flex gap-1 rounded-xl bg-[#1E1915] border border-[#504438] p-1 shadow-lg max-w-[calc(100vw-24px)]">
      <button className={btn} onClick={onClose}><X size={14}/>إغلاق</button><button className={btn} onClick={()=>setShowMap(v=>!v)}><Map size={14}/>{showMap?'إخفاء المخطط':'المخطط'}</button>
      <button className={btn+' xl:hidden'} onClick={()=>setMobile(v=>v==='sources'?'properties':'sources')}>{mobile==='sources'?'الخصائص':'المصادر'}</button>
    </div>
    <aside className={panel+' absolute right-3 top-20 bottom-3 w-[min(280px,calc(100vw-24px))] '+(mobile==='sources'?'flex':'hidden xl:flex')}>
      <div className="flex justify-between items-center"><strong>LIGHT LAB</strong><button className={btn} onClick={()=>{if(window.confirm('إرجاع جميع مصادر الضوء إلى الأصل؟'))studio.resetAll();}}><RotateCcw size={13}/>الأصل</button></div>
      <h3 className={heading}>استوديوهات الضوء · 05</h3>
      <div className="grid gap-1">{presets.map(p=><button key={p.name} className={btn+' flex-col !items-start text-right'} onClick={()=>applyPreset(p)}><strong dir="ltr">{p.name}</strong><span className="opacity-70">{p.description}</span></button>)}</div>
      <span className="text-[10px] opacity-70">قيم الاستوديوهات تجريبية وليست قياسات فعلية.</span>
      <h3 className={heading}>مصادر المشهد · {lights.length}</h3>
      <div className="grid gap-1">{lights.map(l=>{const Icon=icons[l.kind];return <div key={l.id} className={'flex gap-1 rounded-lg border '+(sel?.id===l.id?'border-[#C9A356] bg-[#C9A356]/15':'border-white/10')}><button className="flex-1 min-w-0 p-2 flex gap-2 items-center text-xs text-right" onClick={()=>{setSelected(l.id);setMobile('properties');}}><span className="w-3 h-3 rounded-full shrink-0" style={{background:l.color}}/><Icon size={14}/><span className="truncate">{l.label}</span></button><button aria-label={l.on?'إطفاء':'تشغيل'} className="px-2" onClick={()=>studio.update(l.id,{on:!l.on})}>{l.on?<Eye size={14}/>:<EyeOff size={14}/>}</button></div>})}</div>
      <h3 className={heading}>إضافة مصدر</h3><div className="grid grid-cols-2 gap-1">{kinds.map(k=>{const Icon=icons[k];return <button key={k} className={btn} onClick={()=>{setSelected(studio.add(k));setMobile('properties');}}><Plus size={12}/><Icon size={13}/>{labels[k]}</button>})}</div>
      <h3 className={heading}>حفظ واسترجاع</h3><div className="flex gap-1"><input className={input+' flex-1'} placeholder="اسم الإعداد" value={setupName} onChange={e=>setSetupName(e.target.value)}/><button className={btn} disabled={!setupName.trim()} onClick={()=>{studio.saveSetup(setupName.trim());setSetupName('')}}><Save size={14}/></button></div>
      {studio.setups().map(s=><div key={s.name} className="flex gap-1"><button className={btn+' flex-1'} onClick={()=>studio.load(s)}>{s.name}</button><button className={btn} aria-label="حذف الإعداد" onClick={()=>studio.deleteSetup(s.name)}><X size={12}/></button></div>)}
      <button className={btn} onClick={exportSetup}><Download size={14}/>تصدير JSON</button>
    </aside>
    {showMap&&<section className="pointer-events-auto absolute top-20 left-1/2 -translate-x-1/2 w-[min(420px,calc(100vw-610px))] min-w-[220px] max-xl:top-auto max-xl:bottom-4 max-xl:left-3 max-xl:translate-x-0 max-xl:w-[min(350px,calc(100vw-310px))] max-sm:w-[calc(100vw-24px)] max-sm:z-10 rounded-2xl border border-[#504438] bg-[#14110E]/95 p-2 shadow-xl">
      <div className="flex justify-between items-center text-xs mb-1"><strong>مخطط الضوء · XZ</strong><div className="flex gap-1"><button className={btn} onClick={()=>setZoom(z=>Math.max(.5,z-.25))}>−</button><button className={btn} onClick={()=>setZoom(z=>Math.min(2,z+.25))}>+</button><button className={btn} onClick={()=>setShowMap(false)}><X size={12}/></button></div></div>
      <svg ref={svg} dir="ltr" viewBox={[-w/2,-h/2,w,h].join(' ')} className="block w-full max-h-[28vh] bg-[#171411] rounded-xl touch-none select-none" onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}>
        <defs><pattern id="studio-grid" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M 1 0 L 0 0 0 1" fill="none" stroke="#ffffff" strokeOpacity=".09" strokeWidth=".035"/></pattern></defs>
        <rect x={-w/2} y={-h/2} width={w} height={h} fill="url(#studio-grid)"/>
        <rect x={-4.2} y={.12-1.675} width={8.4} height={3.35} rx={.15} fill="#3A2A1C" stroke="#8A6746" strokeWidth=".08"/><line x1={-4.2} y1={-1.52} x2={4.2} y2={-1.52} stroke="#C0A78A" strokeWidth=".15"/><text x="0" y=".3" textAnchor="middle" fill="#B99B79" fontSize=".48">المكتب</text>
        {lights.filter(l=>l.kind!=='hemi').map(l=>{const [x,z]=project(l.position),[tx,tz]=project(l.target),active=sel?.id===l.id,a=Math.atan2(tz-z,tx-x),d=Math.hypot(tx-x,tz-z)+.5,b=l.angle*Math.PI/180;return <g key={l.id} opacity={l.on?1:.35}>
          {l.kind==='spot'&&<path pointerEvents="none" d={`M${x} ${z} L${x+Math.cos(a-b)*d} ${z+Math.sin(a-b)*d} L${x+Math.cos(a+b)*d} ${z+Math.sin(a+b)*d} Z`} fill={l.color} fillOpacity=".13" stroke={l.color} strokeWidth=".035"/>}
          {l.kind!=='bulb'&&<><line pointerEvents="none" x1={x} y1={z} x2={tx} y2={tz} stroke={l.color} strokeWidth=".08" strokeDasharray=".2 .2"/><circle cx={tx} cy={tz} r=".29" stroke={active?'#E8C480':l.color} strokeWidth=".10" fill="#171411" style={{cursor:'crosshair'}} onPointerDown={e=>begin(e,l.id,'target')}/></>}
          <circle cx={x} cy={z} r={active ? .39 : .31} fill={l.color} stroke={active?'#E8C480':'#111'} strokeWidth=".13" style={{cursor:'grab'}} onPointerDown={e=>begin(e,l.id,'light')}/><text pointerEvents="none" x={x} y={z-.48} fontSize=".43" fill="#F3E7D3" textAnchor="middle">{l.label}</text></g>})}
      </svg><p className="text-[10px] opacity-75 mt-1">اسحب المصدر أو حلقة الهدف. Shift يثبّت الهدف أثناء التحريك. المخروط تمثيلي.</p>
    </section>}
    <aside className={panel+' absolute left-3 top-20 bottom-3 w-[min(280px,calc(100vw-24px))] '+(mobile==='properties'?'flex':'hidden xl:flex')}>
      <h3 className={heading}>خصائص المصدر المحدد</h3>
      {sel&&<><div className="flex items-center justify-between"><strong className="text-sm">{sel.label}</strong>{!sel.builtIn&&<button className={btn} onClick={()=>{studio.remove(sel.id);setSelected('key')}} aria-label="حذف المصدر"><Trash2 size={14}/></button>}</div>
      <label className="text-xs flex items-center gap-2">اللون <input type="color" value={sel.color} onChange={e=>set({color:e.target.value})}/></label>
      <NumberField label="حرارة اللون" value={sel.kelvin??5600} min={1000} max={15000} step={50} unit="K" onChange={v=>set({kelvin:v})}/>
      <NumberField label="الشدة · وحدات المشهد" value={sel.intensity} min={0} max={Math.max(200,sel.intensity*2)} step={.05} onChange={v=>set({intensity:v})}/>
      {sel.kind!=='hemi'&&<><h3 className={heading}>الموقع</h3>{(['X','Y','Z'] as const).map((a,i)=><NumberField key={'p'+a} label={a} value={sel.position[i]} min={-30} max={30} step={.05} onChange={v=>axis('position',i,v)}/>)}{sel.kind!=='bulb'&&<><h3 className={heading}>الهدف</h3>{(['X','Y','Z'] as const).map((a,i)=><NumberField key={'t'+a} label={a} value={sel.target[i]} min={-30} max={30} step={.05} onChange={v=>axis('target',i,v)}/>)}</>}</>}
      {sel.kind==='spot'&&<><NumberField label="نصف زاوية المخروط" value={sel.angle} min={1} max={89} unit="°" onChange={v=>set({angle:v})}/><NumberField label="نعومة الحافة" value={sel.softness} min={0} max={1} step={.01} onChange={v=>set({softness:v})}/></>}
      {(sel.kind==='softbox'||sel.kind==='window')&&<><NumberField label="العرض" value={sel.width} min={.05} max={10} onChange={v=>set({width:v})}/><NumberField label="الارتفاع" value={sel.height} min={.05} max={10} onChange={v=>set({height:v})}/><span className="text-[10px] opacity-70">RectAreaLight لا يرمي ظلالاً مباشرة في WebGL.</span></>}
      {['spot','bulb','sun'].includes(sel.kind)&&<><label className="text-xs flex gap-2"><input type="checkbox" checked={sel.shadow} onChange={e=>set({shadow:e.target.checked})}/>الظلال</label>{sel.shadow&&<NumberField label="نعومة الظل" value={sel.shadowSoftness} min={0} max={16} step={.5} onChange={v=>set({shadowSoftness:v})}/>}</>}
      <h3 className={heading}>مرجع Physically Based</h3>
      <select className={input} value={reference} onChange={e=>setReference(+e.target.value)}>{references.map((r,i)=><option value={i} key={r.name}>{r.name}</option>)}</select><div dir="ltr" className="text-sm tabular-nums">{ref.kelvin} K · {ref.value} {ref.unit}</div>
      <button className={btn} onClick={()=>set({kelvin:ref.kelvin})}>تطبيق حرارة اللون فقط</button><p className="text-[10px] opacity-75">لا تُنقل اللومن أو اللوكس تلقائياً دون معايرة مقياس المشهد والتعريض. <a href="https://physicallybased.info/" target="_blank" rel="noreferrer" className="underline">المصدر</a></p>
      </>}
      <h3 className={heading}>مقياس الضوء</h3><strong dir="ltr" className="text-2xl tabular-nums">{meter.total.toFixed(2)}</strong><span className="text-[10px] opacity-70">تقدير مباشر بوحدات المشهد، ليس قياس lux معتمداً؛ لا يشمل الظلال أو الارتداد.</span>
      {meter.parts.map(p=><div key={p.id} className="flex justify-between text-xs"><span>{p.label}</span><span dir="ltr">{p.value.toFixed(2)}</span></div>)}
      <details className="border-t border-white/10 pt-2"><summary className={heading+' cursor-pointer'}>إعدادات التصيير (يدوية فقط)</summary><div className="mt-2 grid gap-2"><NumberField label="التعريض" value={studio.globals.exposure} min={.1} max={3} step={.01} onChange={v=>studio.setGlobals({exposure:v})}/><NumberField label="البيئة" value={studio.globals.environment} min={0} max={3} step={.01} onChange={v=>studio.setGlobals({environment:v})}/><select className={input} value={studio.globals.toneMapping} onChange={e=>studio.setGlobals({toneMapping:e.target.value as 'agx'|'aces'|'neutral'})}><option value="agx">AgX</option><option value="aces">ACES</option><option value="neutral">Neutral</option></select></div></details>
    </aside>
  </div>;
}
import { kelvinToHex as temperature } from '../scene/lightStudio';
