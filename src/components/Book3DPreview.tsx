import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { BookOpen, Book, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import * as THREE from 'three';
import { deskBookModel } from '../scene/DeskBooks3D';
import { BOOK_PAGE_COUNT } from '../utils/deskBookPages';
import type { DeskBook } from '../types';

type PreviewRuntime = { model: ReturnType<typeof deskBookModel>; paper: THREE.MeshPhysicalMaterial; scene: THREE.Scene };
const clamp = (n:number,min:number,max:number) => Math.max(min,Math.min(max,n));

/** Uses the very same physical leaf mesh and cover geometry as the desk.
 * Only the selected book has a WebGL canvas; the gallery does not allocate one per card.
 * Preview navigation never overwrites saved reading progress. */
export default function Book3DPreview({book,onOpenDesk}:{book:DeskBook;onOpenDesk:()=>void}) {
 const count=Math.min(600,Math.max(BOOK_PAGE_COUNT,book.pages.length));
 const maxSpread=Math.floor((count-1)/2);
 const [spread,setSpread]=useState(()=>clamp(book.spread??0,0,maxSpread));
 const [opened,setOpened]=useState(true);
 const [error,setError]=useState('');
 const [turning,setTurning]=useState(false);
 const host=useRef<HTMLDivElement>(null);
 const runtime=useRef<PreviewRuntime|null>(null);
 const drag=useRef<{id:number; x:number; direction:1|-1; progress:number}|null>(null);
 const live=useRef({book,opened,spread,count});
 live.current={book,opened,spread,count};
 const pageNumber=(index:number)=>Math.min(count,index*2+2);
 useEffect(()=>{
  const el=host.current;if(!el)return;
  let renderer:THREE.WebGLRenderer;
  try {renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});}
  catch {setError('المعاينة الثلاثية تحتاج WebGL. يمكنك فتح الكتاب على المكتب.');return;}
  setError('');
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.25;
  renderer.setClearColor(0xffffff,0);
  renderer.domElement.style.width='100%';renderer.domElement.style.height='100%';
  el.appendChild(renderer.domElement);
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(38,1,.1,30);
  const paper=new THREE.MeshPhysicalMaterial({color:live.current.book.paperColor||'#fbf5e7',roughness:.9});
  const binding=new THREE.MeshPhysicalMaterial({color:'#8c765d',roughness:.84});
  const model=deskBookModel(live.current.book,0,paper,binding);
  model.root.position.set(0,0,0);model.root.rotation.set(0,0,0);
  scene.add(model.root,new THREE.HemisphereLight(0xffffff,0x9c8062,2.1));
  const key=new THREE.DirectionalLight(0xfff5df,2.7);key.position.set(2,4,3);scene.add(key);
  const fill=new THREE.DirectionalLight(0xe0edff,1.1);fill.position.set(-3,2,-2);scene.add(fill);
  model.setOpen(live.current.opened);
  model.paperRig.setPage(pageNumber(live.current.spread),live.current.count,false);
  runtime.current={model,paper,scene};
  let width=1,height=1;
  const fit=()=>{
   width=Math.max(1,el.clientWidth);height=Math.max(1,el.clientHeight);
   renderer.setSize(width,height,false);camera.aspect=width/height;
   const radius=1.2/Math.min(1,camera.aspect);
   camera.position.set(radius*.30,radius*2.55,radius*1.35);
   camera.lookAt(0,.04,0);camera.updateProjectionMatrix();
  };
  const observer=new ResizeObserver(fit);observer.observe(el);fit();
  let frame=0,wasTurning=false;
  const draw=()=>{
   model.paperRig.update();
   const nowTurning=model.paperRig.turning;
   if(nowTurning!==wasTurning){wasTurning=nowTurning;setTurning(nowTurning);}
   renderer.render(scene,camera);frame=requestAnimationFrame(draw);
  };
  frame=requestAnimationFrame(draw);
  return ()=>{
   cancelAnimationFrame(frame);observer.disconnect();runtime.current=null;drag.current=null;
   model.dispose();
   const geometries=new Set<THREE.BufferGeometry>();const materials=new Set<THREE.Material>();
   scene.traverse(o=>{if(o instanceof THREE.Mesh){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);if(o instanceof THREE.InstancedMesh)o.dispose();}});
   geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
   paper.dispose();binding.dispose();renderer.dispose();renderer.domElement.remove();
  };
 },[book.id,book.shape]);
 useEffect(()=>{
  const r=runtime.current;if(!r)return;
  r.model.applyLook(book);r.paper.color.set(book.paperColor||'#fbf5e7');
 },[book]);
 useEffect(()=>{
  const r=runtime.current;if(!r)return;
  r.model.setOpen(opened);
  r.model.paperRig.setPage(pageNumber(spread),count,opened&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  setTurning(r.model.paperRig.turning);
 },[spread,count,opened]);
 const turn=(direction:1|-1)=>{
  if(!opened||runtime.current?.model.paperRig.turning)return;
  const next=clamp(spread+direction,0,maxSpread);
  if(next===spread){runtime.current?.model.paperRig.cancelPreview();return;}
  setSpread(next);
 };
 const cancel=()=>{drag.current=null;runtime.current?.model.paperRig.cancelPreview();};
 const down=(e:ReactPointerEvent<HTMLDivElement>)=>{
  if(e.button!==0||!opened||turning||!runtime.current||drag.current)return;
  const bounds=e.currentTarget.getBoundingClientRect();
  const direction:1|-1=e.clientX>=bounds.left+bounds.width/2?1:-1;
  if(direction===1?spread>=maxSpread:spread<=0)return;
  drag.current={id:e.pointerId,x:e.clientX,direction,progress:0};
  e.currentTarget.setPointerCapture(e.pointerId);
 };
 const move=(e:ReactPointerEvent<HTMLDivElement>)=>{
  const d=drag.current;if(!d||d.id!==e.pointerId)return;
  d.progress=clamp((d.x-e.clientX)*d.direction/Math.max(42,e.currentTarget.clientWidth*.34),0,1);
  runtime.current?.model.paperRig.previewLeaf(d.direction,d.progress);
 };
 const up=(e:ReactPointerEvent<HTMLDivElement>)=>{
  const d=drag.current;if(!d||d.id!==e.pointerId)return;
  move(e);drag.current=null;
  if(d.progress>=.20||Math.abs(e.clientX-d.x)<4)turn(d.direction);
  else runtime.current?.model.paperRig.cancelPreview();
 };
 const button='rounded border border-neutral-300 bg-white px-2 py-1.5 hover:bg-neutral-100 disabled:opacity-35 flex items-center justify-center gap-1';
 return <div className="w-full min-w-0 flex flex-col gap-2 text-black" dir="rtl">
  <div ref={host} role="img" aria-label="معاينة كتاب ثلاثي الأبعاد، اسحب الورق لتقليبه" className="relative h-[230px] sm:h-[275px] w-full rounded-lg bg-[#f6f5f2] overflow-hidden touch-none select-none cursor-grab"
   onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onLostPointerCapture={()=>{if(drag.current)cancel()}}/>
  {error&&<p role="status" className="text-xs text-neutral-600">{error}</p>}
  <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs">
   <button type="button" className={button} disabled={turning} onClick={()=>{cancel();setOpened(v=>!v)}}>{opened?<Book size={15}/>:<BookOpen size={15}/>} {opened?'إغلاق':'فتح'}</button>
   <button type="button" className={button} disabled={!opened||turning||spread===0||!!error} onClick={()=>turn(-1)}><ChevronRight size={16}/> السابق</button>
   <span className="tabular-nums" aria-live="polite">{spread*2+1}–{Math.min(count,spread*2+2)} / {count}</span>
   <button type="button" className={button} disabled={!opened||turning||spread>=maxSpread||!!error} onClick={()=>turn(1)}>التالي <ChevronLeft size={16}/></button>
   <button type="button" aria-label="الرجوع إلى أول صفحة" title="الرجوع إلى أول صفحة" className={button} disabled={turning||spread===0} onClick={()=>{cancel();setSpread(0)}}><RotateCcw size={14}/></button>
  </div>
  <p className="text-[10px] text-neutral-600 text-center">اسحبي الورقة من اليمين إلى اليسار أو بالعكس. المعاينة لا تغيّر موضع القراءة المحفوظ.</p>
  <button type="button" className={button+' w-full text-xs'} onClick={onOpenDesk}>فتح الكتاب على المكتب للكتابة وتقليب الصفحات</button>
 </div>;
}
