import React,{useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {SceneManager} from '../scene/SceneManager';
import {CameraManager} from '../scene/CameraManager';
import {createRoomGraph} from '../scene/SceneGraph';
import {solid,framedBoard,bookPage} from '../scene/GeometryFactory';
import {RaqimMaterialBridge} from '../scene/RaqimMaterialBridge';
import {LightManager} from '../scene/LightManager';
import {InteractionManager} from '../scene/InteractionManager';
import {BookEngine} from '../scene/BookEngine';
import {loadOpenModel,openModels,disposeModel} from '../scene/OpenModels';
import {useLamps} from './LightingStudio';
export function UnifiedScene({pitch,offset}:{pitch:number;offset:number}){
 const host=useRef<HTMLDivElement>(null);
 const runtime=useRef<{scene:SceneManager;camera:CameraManager;lights:LightManager;book:BookEngine}|null>(null);
 const lamps=useLamps();const [error,setError]=useState('');const [selected,setSelected]=useState('');const [page,setPage]=useState(1);
 useEffect(()=>{
 if(!host.current)return;
 let scene:SceneManager;
 try{scene=new SceneManager(host.current)}catch(e){setError(String(e));return}
 const onSceneError=(event:Event)=>setError(String((event as CustomEvent).detail));
 scene.host.addEventListener('raqim:scene-error',onSceneError);
 const materials=new RaqimMaterialBridge(e=>setError(String(e)),scene.renderer.capabilities.getMaxAnisotropy(),scene.renderer.capabilities.maxTextureSize);
 const graph=createRoomGraph(scene),camera=new CameraManager(scene),lights=new LightManager(scene);
 const add=(id:string,mesh:THREE.Object3D)=>graph.get(id).add(mesh);
 const plainFloor=new THREE.MeshPhysicalMaterial({color:'#77736e',roughness:.9});
 const plainWall=new THREE.MeshPhysicalMaterial({color:'#dedbd5',roughness:.95});
 add('floor',solid({width:14,height:.12,depth:10},plainFloor));
 graph.get('floor').position.set(0,-.06,0);
 add('table',solid({width:10,height:.22,depth:5},materials.get('table'),.045));
 graph.get('table').position.y=.8;
 const legs=new THREE.Group();
 for(const x of [-4.5,4.5])for(const z of [-2,2]){
 const leg=solid({width:.18,height:.69,depth:.18},materials.get('table'),.015);
 leg.position.set(x,-.455,z);legs.add(leg);
 }
 add('table',legs);
 add('wall',solid({width:10,height:4,depth:.15},plainWall));
 graph.get('wall').position.set(0,2,-2.65);
 add('board',framedBoard(8,2.6,.12,.16,materials.get('board-frame'),materials.get('whiteboard')));
 graph.get('board').position.set(0,.42,.16);
 const notebookCover=materials.get('notebook-cover'),notebookPaper=materials.get('notebook-paper');
 const notebookBase=solid({width:2,height:.035,depth:1.5},notebookCover,.016,3);notebookBase.position.y=-.065;add('notebook',notebookBase);
 for(const x of [-.48,.48]){const block=solid({width:.94,height:.09,depth:1.44},notebookPaper,.025,3);block.position.set(x,0,0);add('notebook',block)}
 const spine=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,1.48,16),materials.get('notebook-binding'));spine.rotation.x=Math.PI/2;spine.position.y=-.025;spine.castShadow=true;spine.receiveShadow=true;add('notebook',spine);
 graph.get('notebook').position.set(2,.18,0);
 add('calendar',solid({width:2,height:.06,depth:1.7},materials.get('calendar-paper'),.012));
 graph.get('calendar').position.set(-1,.15,0);
 const coverMat=materials.get('notebook-cover'),paperMat=materials.get('notebook-paper');
 const rear=solid({width:1.5,height:.04,depth:1.8},coverMat,.015);rear.position.set(.75,-.08,0);add('books',rear);
 const stack=solid({width:1.44,height:.12,depth:1.74},paperMat,.012);stack.position.set(.75,0,0);add('books',stack);
 const binding=new THREE.Mesh(new THREE.CylinderGeometry(.075,.075,1.8,16),materials.get('notebook-binding'));binding.rotation.x=Math.PI/2;binding.position.set(.025,0,0);binding.castShadow=true;binding.receiveShadow=true;add('books',binding);
 const hinge=new THREE.Group();hinge.position.y=.09;const front=solid({width:1.5,height:.04,depth:1.8},coverMat);front.position.x=.75;hinge.add(front);add('books',hinge);
 const pageMat=paperMat.clone();pageMat.side=THREE.DoubleSide;
 const turning=bookPage(1.44,1.74,pageMat);turning.position.y=.065;turning.visible=false;add('books',turning);
 const book=new BookEngine(hinge,turning,1.44,d=>setPage(p=>Math.max(1,p+d)));
 graph.get('books').position.set(-3.5,.22,0);
 add('timeline',solid({width:2.2,height:.04,depth:.65},materials.get('calendar-paper')));
 graph.get('timeline').position.set(0,.14,1.65);
 const movable=['notebook','calendar','books','timeline'];
 const storageKey='raqim.webgl.positions.v1';
 try{const saved=JSON.parse(localStorage.getItem(storageKey)||'{}');for(const id of movable){const p=saved[id];if(Array.isArray(p)&&p.length===3&&p.every(Number.isFinite))graph.get(id).position.fromArray(p)}}catch{}
 const interaction=new InteractionManager(scene,id=>{setSelected(id||'');window.dispatchEvent(new CustomEvent('raqim:scene-selection',{detail:id}))},id=>movable.includes(id),()=>{
 try{localStorage.setItem(storageKey,JSON.stringify(Object.fromEntries(movable.map(id=>[id,graph.get(id).position.toArray()]))))}catch(e){setError('تعذر حفظ مواضع العناصر: '+String(e))}
 });
 runtime.current={scene,camera,lights,book};void materials.sync().catch(e=>setError(String(e)));
 scene.lockFrame('table');
 let alive=true;const imported:THREE.Object3D[]=[];
 void loadOpenModel(openModels.table,new THREE.Vector3(10,.91,5),scene.renderer.capabilities.getMaxAnisotropy()).then(model=>{if(!alive){disposeModel(model);return}model.position.y=-.345;const table=graph.get('table');const surface=table.children[0];surface.visible=false;legs.visible=false;table.add(model);imported.push(model)}).catch(e=>console.warn('Table asset fallback',e));
 void loadOpenModel(openModels.books,new THREE.Vector3(2,.45,.75),scene.renderer.capabilities.getMaxAnisotropy()).then(model=>{if(!alive){disposeModel(model);return}model.position.set(3,.335,-1.8);add('table',model);imported.push(model)}).catch(e=>console.warn('Books asset fallback',e));
 return()=>{alive=false;for(const model of imported){model.removeFromParent();disposeModel(model)}runtime.current=null;scene.host.removeEventListener('raqim:scene-error',onSceneError);interaction.dispose();book.dispose();lights.dispose();materials.dispose();scene.dispose()};
 },[]);
 useEffect(()=>{const r=runtime.current;if(!r)return;r.scene.lockFrame(pitch>.5?'wall':'table',offset)},[pitch,offset]);
 useEffect(()=>{const r=runtime.current;if(!r)return;r.lights.clear();r.lights.setDarkness(0);
 for(const l of lamps.filter(l=>l.on&&l.engine==='physical')){
 const x=(l.x-50)/10,y=l.z??3,z=(l.y-50)/20;
 r.lights.set(l.id,{kind:l.beam??'spot',on:true,color:l.color,power:l.power,position:[x,y,z],target:[x+(l.beamX??0)/10,.8,z+(l.beamY??0)/10],angle:(l.spread??60)/2,distance:(l.beamHeight??100)/10,width:(l.spread??60)/50,height:.3});
 }
 r.scene.effects.setBloom(lamps.some(l=>l.on&&l.engine==='physical'&&(l.glow??0)>0),Math.max(0,...lamps.filter(l=>l.on&&l.engine==='physical').map(l=>(l.glow??0)/100)));
 },[lamps]);
 return <div style={{position:'absolute',inset:0,background:'#24211e'}}><div ref={host} style={{width:'100%',height:'100%',touchAction:'none'}}/><div style={{position:'absolute',top:12,left:12,display:'flex',gap:6,background:'#fff',padding:6}}><button onClick={()=>runtime.current?.book.setOpen(true)}>فتح</button><button onClick={()=>runtime.current?.book.setOpen(false)}>إغلاق</button><button onClick={()=>runtime.current?.book.turn(1)}>التالي</button><button disabled={page<=1} onClick={()=>runtime.current?.book.turn(-1)}>السابق</button><span>صفحة {page}</span></div>{error&&<div role="alert" style={{position:'absolute',top:40,color:'white'}}>{error}</div>}<div style={{position:'absolute',bottom:12,left:12,color:'white',pointerEvents:'none'}}>معاينة المحرك الموحد {selected}</div></div>;
}
