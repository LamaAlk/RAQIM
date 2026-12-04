import { dominantSkyLight, makeSkyLightTexture } from '../scene/SkyLightTexture';
import { WindowDaylight, windowLightDefaults, windowSkyOf } from '../scene/WindowDaylight';
import { SkyLightControls } from './SkyLightControls';
import { DeskCameraFields } from './DeskCameraFields';
import { CameraStations } from './CameraStations';
import { DeskBookLoading } from './DeskBookLoading';
import { applyStudioBeam } from '../scene/StudioBeam';
import { loadStudioSky } from '../scene/CustomStudioSky';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { STUDIO_LIGHTING, skyLightDefaults } from '../scene/StudioLighting';
import { bindCommodeDrawers, loadCommodeTable } from '../scene/CommodeTable';
import { BINDER_REGION_SELECT, loadBinderAtlas } from '../scene/BinderAtlas';
import { readParts, writeParts } from '../utils/partsStore';
import React,{useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {SceneManager} from '../scene/SceneManager';
import {CameraManager,type DeskCameraView} from '../scene/CameraManager';
import {createRoomGraph} from '../scene/SceneGraph';
import {solid,framedBoard,bookPage} from '../scene/GeometryFactory';
import {RaqimMaterialBridge,type PreviewCover} from '../scene/RaqimMaterialBridge';
import {makeNotebookAgenda,type NotebookAgenda} from '../scene/NotebookAgenda';
import {InteractionManager} from '../scene/InteractionManager';
import {BookEngine} from '../scene/BookEngine';
import {loadOpenModel,openModels,disposeModel} from '../scene/OpenModels';
import {notebookModel} from '../scene/NotebookModel';
import {calendarModel} from '../scene/DeskModels';
import {makeCalendarSheet,type CalendarSheet} from '../scene/CalendarSheet';
import {makeSpreadPage,type NotebookPages} from '../scene/NotebookSpreadTexture';
import {lampModel} from '../scene/LampModels';
import {useLamps} from './LightingStudio';
const deskBookIds: Record<string,string> = {
 books:'desk-square', 'binder-sample':'desk-portrait', notebook:'desk-landscape',
};

const cameraTapSurfaces=new Set(['table','floor','wall','board','board-frame','board-surface','calendar','timeline']);

export function UnifiedScene({pitch,offset,cover,agenda,calendar,notebookPages,onBookOptions}:{pitch:number;offset:number;cover?:PreviewCover;agenda?:NotebookAgenda;calendar?:CalendarSheet;notebookPages?:NotebookPages;onBookOptions?:(id:string)=>void}){
 const bookOptions=useRef(onBookOptions);
 bookOptions.current=onBookOptions;
 const host=useRef<HTMLDivElement>(null);
 const [loading,setLoading]=useState(true);
 const freeCamera=useRef(false);
 const runtime=useRef<{scene:SceneManager;camera:CameraManager;lamps:Record<string,THREE.SpotLight>;syncSupplemental:()=>void;book:BookEngine;materials:RaqimMaterialBridge;ink:{left:THREE.MeshStandardMaterial;right:THREE.MeshStandardMaterial};bookInk:{left:THREE.MeshStandardMaterial;right:THREE.MeshStandardMaterial};calendarInk:THREE.MeshStandardMaterial}|null>(null);
 const lamps=useLamps();const [error,setError]=useState('');const [selected,setSelected]=useState('');const [page,setPage]=useState(1);const [renderSize,setRenderSize]=useState({width:0,height:0});const [view,setView]=useState<DeskCameraView|'free'|'notebook'>('desk');
 useEffect(()=>{
 if(!host.current)return;
 let scene:SceneManager;
 try{scene=new SceneManager(host.current)}catch(e){setError(String(e));return}
 const onSceneError=(event:Event)=>setError(String((event as CustomEvent).detail));
 scene.host.addEventListener('raqim:scene-error',onSceneError);
 const onRenderSize=(event:Event)=>setRenderSize((event as CustomEvent<{width:number;height:number}>).detail);
 const initialSize=scene.renderer.getDrawingBufferSize(new THREE.Vector2());
 setRenderSize({width:initialSize.x,height:initialSize.y});
 scene.host.addEventListener('raqim:render-size',onRenderSize);
 const tableWidth=10,originalTableDepth=3.4,wallWidth=14;
 const tableDepth=originalTableDepth*.8;
 const tableFront=originalTableDepth/2;
 const tableBack=tableFront-tableDepth;
 const tableCenterZ=(tableFront+tableBack)/2;
 const fitRearEdge=(object:THREE.Object3D)=>{
  const bounds=new THREE.Box3().setFromObject(object);
  if(bounds.min.z<tableBack&&bounds.min.z>=-originalTableDepth/2-.02){
   object.position.z+=Math.min(tableBack-bounds.min.z,Math.max(0,tableFront-bounds.max.z));
  }
 };
 const materials=new RaqimMaterialBridge(e=>setError(String(e)),scene.renderer.capabilities.getMaxAnisotropy(),scene.renderer.capabilities.maxTextureSize);
 const graph=createRoomGraph(scene),camera=new CameraManager(scene);
 const windowLight=new THREE.SpotLight(0xffe7c7,115,13,Math.PI/5,.82,2);
 windowLight.position.set(-2.4,4.5,-1.9);windowLight.target.position.set(1.8,.86,.25);
 windowLight.castShadow=true;windowLight.shadow.mapSize.set(1024,1024);
 windowLight.shadow.normalBias=.02;scene.scene.add(windowLight,windowLight.target);
 const add=(id:string,mesh:THREE.Object3D)=>graph.get(id).add(mesh);
 const plainFloor=new THREE.MeshPhysicalMaterial({color:'#77736e',roughness:.9});
 add('floor',solid({width:14,height:.12,depth:10},plainFloor));
 // The existing tabletop coordinates stay fixed. Five scene units represent one metre.
 graph.get('floor').position.set(0,-2.95,0);
 const tableHeight=.8,tabletopY=.11,floorY=-2.89;
 const tabletopBounds=new THREE.Mesh(new THREE.BoxGeometry(tableWidth,.22,tableDepth));
 tabletopBounds.position.z=tableCenterZ;
 tabletopBounds.visible=false;
 add('table',tabletopBounds);
 graph.get('table').position.y=tableHeight;
 const wallFrame=new THREE.Mesh(new THREE.BoxGeometry(wallWidth,4,.15));
 wallFrame.visible=false;add('wall',wallFrame);
 const wall=solid({width:wallWidth,height:6.89,depth:.15},materials.get('wall'));
 wall.castShadow=false;
 wall.position.y=-1.445;add('wall',wall);
 graph.get('wall').position.set(0,2,-2.65);
 const frameMaterial=materials.get('board-frame');
 const board=framedBoard(tableWidth*.5,2.6,.14,.16,frameMaterial,materials.get('whiteboard'),[64,32]);
 const [panel]=board.children;
 add('board-surface',panel);
 add('board-frame',board);
 const tray=solid({width:4.72,height:.07,depth:.23},frameMaterial,.014,2);
 tray.position.set(0,-1.29,.12);add('board-frame',tray);
 graph.get('board').position.set(0,.42,.19);
 const boardLamp=lampModel('board');boardLamp.position.set(0,1.85,.45);add('wall',boardLamp);
 const cornerLamp=lampModel('corner');
 const cornerLampScale=3;
 cornerLamp.position.set(5.36,-3.69,-1.43);
 cornerLamp.scale.setScalar(cornerLampScale);
 add('table',cornerLamp);
 const notebookLamp=lampModel('notebook');notebookLamp.position.set(3.55,.11,.2);notebookLamp.scale.setScalar(3);add('table',notebookLamp);
 boardLamp.userData.sceneId='lamp-board';
 cornerLamp.userData.sceneId='lamp-floor';
 notebookLamp.userData.sceneId='lamp-desk';
 const notebookCover=materials.get('notebook-cover'),notebookPaper=materials.get('notebook-paper');
 const ink={left:new THREE.MeshStandardMaterial({transparent:true,depthWrite:false,roughness:1,opacity:0}),right:new THREE.MeshStandardMaterial({transparent:true,depthWrite:false,roughness:1,opacity:0})};
 add('notebook',notebookModel(notebookCover,notebookPaper,materials.get('notebook-binding'),ink));
 graph.get('notebook').position.set(2,.18,0);
 const printMaterial=()=>new THREE.MeshStandardMaterial({transparent:true,depthWrite:false,roughness:1,opacity:0,polygonOffset:true,polygonOffsetFactor:-2});
 const calendarInk=printMaterial();
 add('calendar',calendarModel(materials.get('calendar-paper'),materials.get('calendar-leather'),calendarInk));
 graph.get('calendar').position.set(-.85,.15,-.13);
 const coverMat=materials.get('notebook-cover'),paperMat=materials.get('notebook-paper');
 const rear=solid({width:1.5,height:.04,depth:1.8},coverMat,.015);rear.position.set(.75,-.08,0);add('books',rear);
 const stack=new THREE.Group();const leaf=solid({width:1.44,height:.003,depth:1.74},paperMat,.001,1);for(let i=0;i<36;i++){const sheet=leaf.clone();sheet.position.set(.75,-.055+i*.0032,0);stack.add(sheet)}add('books',stack);
 const binding=new THREE.Mesh(new THREE.CylinderGeometry(.075,.075,1.8,16),materials.get('notebook-binding'));binding.rotation.x=Math.PI/2;binding.position.set(.025,0,0);binding.castShadow=true;binding.receiveShadow=true;add('books',binding);
 const hinge=new THREE.Group();hinge.position.y=.09;const front=solid({width:1.5,height:.04,depth:1.8},coverMat,.018,4);front.position.x=.75;hinge.add(front);add('books',hinge);
 // the basic notebook's open spread: the right page on the paper stack, the left page inside the front cover
 const bookInk={left:printMaterial(),right:printMaterial()};
 const rightPage=new THREE.Mesh(new THREE.PlaneGeometry(1.44,1.74).rotateX(-Math.PI/2),bookInk.right);
 rightPage.position.set(.75,-.055+35*.0032+.0015+.0007,0);rightPage.raycast=()=>{};rightPage.receiveShadow=true;add('books',rightPage);
 const leftPage=new THREE.Mesh(new THREE.PlaneGeometry(1.44,1.74).rotateX(Math.PI/2).rotateY(Math.PI),bookInk.left);
 leftPage.position.set(.75,-.0207,0);leftPage.raycast=()=>{};leftPage.receiveShadow=true;hinge.add(leftPage);
 paperMat.side=THREE.DoubleSide;
 const turning=bookPage(1.44,1.74,paperMat,48,8);turning.position.y=.065;turning.visible=false;add('books',turning);
 const book=new BookEngine(hinge,turning,1.44,d=>setPage(p=>Math.max(1,p+d)));
 graph.get('books').position.set(-3.5,.22,.52);
 add('timeline',solid({width:2.2,height:.04,depth:.65},materials.get('calendar-paper')));
 graph.get('timeline').position.set(0,.14,1.18);
 const movable=['notebook','calendar','books','timeline'];
 const storageKey='raqim.webgl.positions.v2';
 try{
 const current=localStorage.getItem(storageKey);
 const saved=JSON.parse(current||localStorage.getItem('raqim.webgl.positions.v1')||'{}');
 for(const id of movable){
 const p=saved[id];
 if(Array.isArray(p)&&p.length===3&&p.every(Number.isFinite))graph.get(id).position.set(p[0],p[1],current?p[2]:p[2]*originalTableDepth/5);
 }
 }catch{}
 movable.forEach(id=>fitRearEdge(graph.get(id)));
 let drawers:ReturnType<typeof bindCommodeDrawers>|undefined;
 const liftTracks=new Map<string,{base:number;frame:number}>();
 let raisedBook:string|null=null;
 const animateBook=(id:string,raise:boolean)=>{
  const model=scene.objects.get(id);
  if(!model)return;
  const old=liftTracks.get(id);
  if(old)cancelAnimationFrame(old.frame);
  const track={base:old?.base??model.position.y,frame:0};
  liftTracks.set(id,track);
  const from=model.position.y;
  const to=track.base+(raise ? .38 : 0);
  const start=performance.now();
  const step=(now:number)=>{
   const t=Math.min(1,(now-start)/320);
   model.position.y=THREE.MathUtils.lerp(from,to,1-(1-t)**3);
   if(t<1)track.frame=requestAnimationFrame(step);
   else if(!raise)liftTracks.delete(id);
  };
  track.frame=requestAnimationFrame(step);
 };
 const showBookOptions=(id:string)=>{
  const key=deskBookIds[id];
  if(!key||!bookOptions.current)return false;
  bookOptions.current(key);
  return true;
 };
 const interaction=new InteractionManager(scene,(id,materialIndex)=>{
 setSelected(id || '');
 window.dispatchEvent(new CustomEvent('raqim:scene-selection',{detail:id}));
 if(id==='binder-sample'&&materialIndex!==undefined){
  requestAnimationFrame(()=>{if(alive)window.dispatchEvent(new CustomEvent(BINDER_REGION_SELECT,{detail:materialIndex}))});
 }
 },id=>!liftTracks.has(id)&&(movable.includes(id)||id==='binder-sample'),()=>{
 try{localStorage.setItem(storageKey,JSON.stringify(Object.fromEntries(movable.map(id=>{const p=graph.get(id).position;return [id,[p.x,liftTracks.get(id)?.base??p.y,p.z]]}))))}catch(e){setError('تعذر حفظ مواضع العناصر: '+String(e))}
 },(id,event)=>{
 if(deskBookIds[id]&&bookOptions.current){
  const hit=scene.pick(event.clientX,event.clientY);
  if(hit?.id===id){
   const bounds=new THREE.Box3().setFromObject(hit.object);
   if(hit.point.z<=bounds.min.z+(bounds.max.z-bounds.min.z)*.18)showBookOptions(id);
  }
  return;
 }
 if(id==='notebook')setView('notebook');
 else if(id==='books')book.setOpen(true);
 else if(id==='lamp-board'||id==='lamp-floor'||id==='lamp-desk'){
  const lampId=id==='lamp-board'?'board':id==='lamp-floor'?'floor':'desk';
  const source=lampSources[lampId];
  const settings=readParts();
  writeParts({lampOverrides:{...settings.lampOverrides,[lampId]:!(source.visible&&source.intensity>0)}});
 }
 else drawers?.toggle(id);
 },pointerType=>freeCamera.current||pointerType==='touch'||pointerType==='mouse',{
  context:showBookOptions,
  lift:id=>{
   if(!deskBookIds[id])return;
   const previous=raisedBook;
   if(previous)animateBook(previous,false);
   raisedBook=previous===id?null:id;
   if(raisedBook)animateBook(raisedBook,true);
  },
 },()=>{freeCamera.current=true;setView('free')},(id,event)=>{
  if(id&&!cameraTapSurfaces.has(id))return;
  const bounds=scene.renderer.domElement.getBoundingClientRect();
  if(bounds.width<=0||bounds.height<=0)return;
  const x=(event.clientX-bounds.left)/bounds.width;
  const y=(event.clientY-bounds.top)/bounds.height;
  if(x<0||x>1||y<0||y>1)return;
  const next=y<=.24?'front':x>=.23&&x<=.77&&y<=.76?'top-close':null;
  if(!next)return;
  setView(next);
 },(dx,dy,start)=>camera.dragDeskView(dx,dy,start));
 const lampSources=Object.fromEntries([['window',windowLight],['board',boardLamp.children.find(o=>o instanceof THREE.SpotLight)],['floor',cornerLamp.children.find(o=>o instanceof THREE.SpotLight)],['desk',notebookLamp.children.find(o=>o instanceof THREE.SpotLight)]]) as Record<string,THREE.SpotLight>;
 // Scale the fixture above its base while retaining the old light target in world space.
 lampSources.floor.target.position.divideScalar(cornerLampScale);
 lampSources.floor.distance+=lampSources.floor.position.y*(cornerLampScale-1);
 const defaultPowers=new Map(Object.values(lampSources).map(source=>[source,source.intensity]));
 for(const source of Object.values(lampSources))source.userData.configuredPower=source.intensity;
 const diffusers=new Map<THREE.MeshStandardMaterial,{level:number;source:THREE.SpotLight}>();
 for(const source of [lampSources.board,lampSources.floor,lampSources.desk]){
  source.parent?.traverse(object=>{
   if(!(object instanceof THREE.Mesh)||!(object.material instanceof THREE.MeshStandardMaterial))return;
   if(object.material.emissive.getHex()!==0)diffusers.set(object.material,{level:object.material.emissiveIntensity,source});
  });
 }
 const originalBeams=new Map<THREE.SpotLight,{distance:number;angle:number;penumbra:number;target:THREE.Vector3}>();
 const syncSupplemental=()=>{
  const {supplementalLighting,lampOverrides,studioBeams}=readParts();
  lampSources.window.visible=supplementalLighting===true;
  for(const id of ['board','floor','desk'] as const){
   const source=lampSources[id],on=lampOverrides?.[id];
   source.visible=on??supplementalLighting===true;
   const power=Number(source.userData.configuredPower);
   source.intensity=on===true&&power===0?defaultPowers.get(source)??0:power;
   const settings=studioBeams?.[id];
   const original=originalBeams.get(source);
   if(settings){
    const base=original??{distance:source.distance,angle:source.angle,penumbra:source.penumbra,target:source.target.position.clone()};
    if(!original)originalBeams.set(source,base);
    applyStudioBeam(source,settings,base.target);
   }else if(original){
    source.distance=original.distance;
    source.angle=original.angle;
    source.penumbra=original.penumbra;
    source.target.position.copy(original.target);
    originalBeams.delete(source);
   }
  }
  for(const [material,{level,source}] of diffusers)material.emissiveIntensity=source.visible&&source.intensity>0?level:0;
 };
 window.addEventListener('raqim-parts-change',syncSupplemental);syncSupplemental();
 runtime.current={scene,camera,lamps:lampSources,syncSupplemental,book,materials,ink,bookInk,calendarInk};
 camera.focusDesk('desk',true);
 let alive=true;
 let sourceSky:THREE.DataTexture|undefined;
 let skyLobe:ReturnType<typeof dominantSkyLight>|undefined;
 const skyShadow=new THREE.DirectionalLight(0xffffff,0);
 skyShadow.name='sky-directional-shadow';
 skyShadow.castShadow=true;
 skyShadow.target.position.set(0,.65,0);
 const shadowCamera=skyShadow.shadow.camera;
 shadowCamera.left=-6.8;shadowCamera.right=6.8;shadowCamera.top=5.1;shadowCamera.bottom=-5.1;
 shadowCamera.near=.5;shadowCamera.far=21;shadowCamera.updateProjectionMatrix();
 skyShadow.shadow.mapSize.set(2048,2048);
 skyShadow.shadow.normalBias=.022;
 skyShadow.shadow.bias=-.0001;
 skyShadow.shadow.radius=1.65;
 scene.scene.add(skyShadow,skyShadow.target);
 const daylight=new WindowDaylight(scene.renderer,new THREE.Vector3(0,tableHeight+tabletopY,tableCenterZ));
 scene.scene.add(daylight.group);
 let windowMode=false;
 let environment:THREE.Texture|undefined;
 let background:THREE.Texture|undefined;
 let activeStudio=STUDIO_LIGHTING[0] as typeof STUDIO_LIGHTING[number];
 let requestedStudio:string|undefined;
 let studioRequest=0;
 let lastTint='',lastOpacity=-1;
 const backdrop=new THREE.Color('#211913');
 const updateSky=()=>{
  const settings=readParts();
  const exposure=THREE.MathUtils.clamp((settings.studioExposure??skyLightDefaults.brightness)/100,0,2.5);
  const tint=settings.studioLightColor??skyLightDefaults.color;
  // highlights, lamp diffusers and sunlit glints get a soft glow
  const glow=THREE.MathUtils.clamp(settings.windowLight?.glow??windowLightDefaults.glow,0,300)/100;
  scene.effects.setBloom(glow>0,.3*glow,.55,.9);
  const windowSky=windowSkyOf(settings.studioLighting);
  if(windowSky){
   daylight.apply(windowSky,exposure,new THREE.Color(tint),settings.windowLight);
   scene.scene.environment=daylight.environment;
   scene.scene.environmentIntensity=windowSky.env*exposure;
   scene.scene.background=daylight.background;
   scene.scene.backgroundIntensity=1;
   scene.scene.backgroundBlurriness=0;
   skyShadow.visible=false;
   windowMode=true;
   return;
  }
  daylight.hide();
  if(windowMode){windowMode=false;lastTint='';lastOpacity=-1;scene.scene.environment=environment??null}
  scene.scene.environmentIntensity=activeStudio.intensity*exposure*.82;
  if(!sourceSky){scene.scene.background=backdrop;return}
  if(skyLobe){
   skyShadow.color.copy(skyLobe.color).multiply(new THREE.Color(tint));
   skyShadow.intensity=.54*exposure;
   skyShadow.visible=exposure>0;
  }
  const opacity=settings.studioBackground===false?0:THREE.MathUtils.clamp((settings.studioSkyOpacity??skyLightDefaults.opacity)/100,0,1);
  const changedTint=lastTint!==tint;
  if(changedTint||!environment){
   const previous=environment;
   scene.scene.environment=environment=makeSkyLightTexture(sourceSky,new THREE.Color(tint),1,backdrop);
   previous?.dispose();
  }
  if(changedTint||lastOpacity!==opacity){
   const previous=background;
   const brightness=.36;
   background=opacity>0?makeSkyLightTexture(sourceSky,new THREE.Color(tint),opacity,backdrop.clone().multiplyScalar(1/brightness)):undefined;
   scene.scene.background=background??backdrop;
   scene.scene.backgroundIntensity=brightness;
   scene.scene.backgroundBlurriness=.20;
   previous?.dispose();
  }
  lastTint=tint;lastOpacity=opacity;
 };
 const syncEnvironment=()=>{
  updateSky();
  const settings=readParts();
  const windowSky=windowSkyOf(settings.studioLighting);
  if(windowSky){requestedStudio=windowSky.id;studioRequest++;return Promise.resolve()}
  const preset=STUDIO_LIGHTING.find(item=>item.id===settings.studioLighting)??STUDIO_LIGHTING[0];
  const custom=settings.studioLighting==='custom'?settings.customStudioSky:undefined;
  const key=custom?.id??String(preset.id);
  if(requestedStudio===key)return;
  requestedStudio=key;
  const request=++studioRequest;
  const loadPreset=()=>new HDRLoader().setDataType(THREE.FloatType).loadAsync(preset.url);
  const load=custom?loadStudioSky(custom.id).catch(loadPreset):loadPreset();
  return load.then(texture=>{
   if(!alive||request!==studioRequest){texture.dispose();return}
   sourceSky?.dispose();
   sourceSky=texture;activeStudio=preset;lastTint='';lastOpacity=-1;
   skyLobe=dominantSkyLight(texture);
   skyShadow.position.copy(skyShadow.target.position).addScaledVector(skyLobe.direction,10);
   updateSky();
  }).catch(error=>{
   if(alive&&request===studioRequest){requestedStudio=undefined;setError(String(error))}
  });
 };
 window.addEventListener('raqim-parts-change',syncEnvironment);
 const initialSky=syncEnvironment();
 let binder:Awaited<ReturnType<typeof loadBinderAtlas>>|undefined;
 const syncBinder=()=>binder?.apply(readParts().binderLooks);
 window.addEventListener('raqim-parts-change',syncBinder);
 const initialBinder=loadBinderAtlas(scene.renderer.capabilities.getMaxAnisotropy()).then(model=>{
  if(!alive){model.dispose();return}
  binder=model;model.root.position.set(-3.83,.111,-1.02);
  scene.register('binder-sample',model.root,'table');fitRearEdge(model.root);syncBinder();
 }).catch(error=>{if(alive)setError(String(error))});
 const imported:THREE.Object3D[]=[];
 const initialTable=loadCommodeTable(
 new THREE.Vector3(tableWidth,tableHeight+tabletopY-floorY,tableDepth),
 tabletopY,scene.renderer.capabilities.getMaxAnisotropy(),materials.get('table'),
 ).then(model=>{
 if(!alive){disposeModel(model);return}
 model.position.z+=tableCenterZ;add('table',model);drawers=bindCommodeDrawers(model);imported.push(model);
 }).catch(error=>{if(alive)setError(String(error))});
 void loadOpenModel(openModels.books,new THREE.Vector3(2,.45,.75),scene.renderer.capabilities.getMaxAnisotropy()).then(model=>{if(!alive){disposeModel(model);return}model.position.set(3.25,.335,-1.17);add('table',model);fitRearEdge(model);imported.push(model)}).catch(e=>console.warn('Books asset fallback',e));
 const initialMaterials=materials.setNotebookCover(cover??{});
 let readyFrame=0;
 void Promise.allSettled([initialSky,initialBinder,initialTable,initialMaterials]).then(results=>{
  if(!alive)return;
  const materialLoad=results[3];
  if(materialLoad.status==='rejected')setError(String(materialLoad.reason));
  readyFrame=requestAnimationFrame(()=>{if(alive)setLoading(false)});
 });
 return()=>{alive=false;cancelAnimationFrame(readyFrame);for(const track of liftTracks.values())cancelAnimationFrame(track.frame);drawers?.dispose();window.removeEventListener('raqim-parts-change',syncSupplemental);window.removeEventListener('raqim-parts-change',syncEnvironment);scene.scene.environment=null;scene.scene.background=null;environment?.dispose();background?.dispose();sourceSky?.dispose();skyShadow.shadow.dispose();skyShadow.dispose();daylight.dispose();window.removeEventListener('raqim-parts-change',syncBinder);binder?.dispose();for(const model of imported){model.removeFromParent();disposeModel(model)}runtime.current=null;scene.host.removeEventListener('raqim:scene-error',onSceneError);scene.host.removeEventListener('raqim:render-size',onRenderSize);interaction.dispose();book.dispose();for(const source of Object.values(lampSources)){source.shadow.dispose();source.dispose()}ink.left.map?.dispose();ink.right.map?.dispose();bookInk.left.map?.dispose();bookInk.right.map?.dispose();calendarInk.map?.dispose();materials.dispose();scene.dispose()};
 },[]);
 const coverColorUrl=cover?.colorUrl,coverNormalUrl=cover?.normalUrl;
 useEffect(()=>{void runtime.current?.materials.setNotebookCover({colorUrl:coverColorUrl,normalUrl:coverNormalUrl}).catch(e=>setError(String(e)))},[coverColorUrl,coverNormalUrl]);
 useEffect(()=>{
 const r=runtime.current;if(!r)return;
 freeCamera.current=view==='free';
 if(view==='free')return;
 if(view==='notebook'){r.camera.focus('notebook','angled');return}
 if(view==='desk'&&pitch>.5){r.scene.lockFrame('wall',offset);return}
 r.camera.focusDesk(view);
 },[pitch,offset,view,renderSize.width,renderSize.height]);
 const entries=agenda?.entries,paper=agenda?.paper,font=agenda?.font;
 useEffect(()=>{
 const r=runtime.current;if(!r||!entries||!paper||!font)return;
 let current=true;
 for(const [side,hour] of [['left',12],['right',0]] as const){
 void makeNotebookAgenda({entries,paper,font},hour).then(texture=>{
 if(!current){texture.dispose();return}
 const ink=r.ink[side];ink.map?.dispose();ink.map=texture;ink.opacity=1;ink.needsUpdate=true;
 }).catch(e=>{if(current)setError(String(e))});
 }
 return()=>{current=false};
 },[entries,paper,font]);
 const calendarKey=calendar?JSON.stringify(calendar):'';
 useEffect(()=>{
 const r=runtime.current;if(!r)return;
 const ink=r.calendarInk;
 if(!calendar){ink.map?.dispose();ink.map=null;ink.opacity=0;ink.needsUpdate=true;return}
 let current=true;
 void makeCalendarSheet(calendar).then(texture=>{
  if(!current){texture.dispose();return}
  ink.map?.dispose();ink.map=texture;ink.opacity=1;ink.needsUpdate=true;
 }).catch(e=>{if(current)setError(String(e))});
 return()=>{current=false};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[calendarKey,loading]);
 const pagesKey=notebookPages?JSON.stringify([notebookPages.startIndex,notebookPages.paper,notebookPages.font,notebookPages.ink,notebookPages.spreads.map(s=>s.id+':'+(s.leftHtml?.length??0)+':'+(s.rightHtml?.length??0)+':'+(s.stickies?.length??0)+':'+(s.leftStickers?.length??0)+':'+(s.rightStickers?.length??0)+':'+(s.leftPhotos?.length??0)+':'+(s.rightPhotos?.length??0)+':'+(s.title??'')+':'+(s.leftDrawing?.length??0)+':'+(s.rightDrawing?.length??0))]):'';
 const pagesRef=useRef(notebookPages);pagesRef.current=notebookPages;
 useEffect(()=>{
 const r=runtime.current,pages=pagesRef.current;if(!r)return;
 if(!pages||!pages.spreads.length){for(const m of [r.bookInk.left,r.bookInk.right]){m.map?.dispose();m.map=null;m.opacity=0;m.needsUpdate=true}return}
 const index=THREE.MathUtils.clamp(pages.startIndex+page-1,0,pages.spreads.length-1);
 let current=true;
 for(const side of ['left','right'] as const){
  void makeSpreadPage(pages,index,side).then(texture=>{
   if(!current){texture.dispose();return}
   const m=r.bookInk[side];m.map?.dispose();m.map=texture;m.opacity=1;m.needsUpdate=true;
  }).catch(e=>{if(current)setError(String(e))});
 }
 return()=>{current=false};
 },[pagesKey,page,loading]);
 useEffect(()=>{
 const r=runtime.current;if(!r)return;
 for(const lamp of lamps){
 const source=r.lamps[lamp.id];
 if(!source||lamp.engine!=='physical')continue;
 source.userData.configuredPower=lamp.on?Math.max(0,lamp.power):0;
 source.color.set(lamp.color);
 source.angle=THREE.MathUtils.degToRad(THREE.MathUtils.clamp((lamp.spread??60)/2,1,89));
 }
 r.syncSupplemental();
 },[lamps]);
 return <div className="absolute inset-0 bg-[#211913]">
  <div ref={host} className="h-full w-full touch-none" />
  {loading && !error && <DeskBookLoading />}
  {!loading && runtime.current && <DeskCameraFields unit="وحدة" read={()=>runtime.current!.scene.readTransform()}
    onChange={(field,axis,value)=>{
     const scene=runtime.current?.scene;
     if(!scene)return;
     scene.setTransform(field,axis,value);
     freeCamera.current=true;
     setView('free');
    }} />}
  <div dir="rtl" className="absolute inset-x-3 top-12 flex w-fit max-w-[calc(100%-24px)] flex-wrap items-center gap-2 rounded-lg bg-[#211913]/90 p-2 text-xs text-white">
   <details className="relative">
    <summary className="cursor-pointer rounded bg-[#3b3028] px-2 py-1">الضوء</summary>
    <div className="absolute right-0 z-10 mt-2 max-h-[max(88px,calc(100dvh-145px))] w-60 max-w-[calc(100vw-24px)] overflow-y-auto rounded-lg bg-[#211913] p-3 shadow-lg">
     <SkyLightControls />
    </div>
   </details>
   <details className="relative">
    <summary className="cursor-pointer rounded bg-[#3b3028] px-2 py-1">محطات الكاميرا</summary>
    <div className="absolute right-0 z-10 mt-2 w-64 max-w-[calc(100vw-24px)] rounded-lg bg-[#211913] p-3 shadow-lg">
     <CameraStations
      go={station=>{const scene=runtime.current?.scene;if(!scene)return;freeCamera.current=true;setView('free');scene.goToStation(station.position,station.rotation)}}
      current={()=>{const t=runtime.current?.scene.readTransform();return t?{position:[t.position.x,t.position.y,t.position.z],rotation:[t.rotation.x,t.rotation.y,t.rotation.z]}:null}} />
    </div>
   </details>
   <button type="button" aria-pressed={view==='desk'} onClick={()=>setView('desk')}>عرض المكتب</button>
   <button type="button" aria-pressed={view==='top'||view==='top-close'} title="عرض رأسي كامل" onClick={()=>setView('top')}>رأسي</button>
   <button type="button" aria-pressed={view==='front'} onClick={()=>setView('front')}>أمامي مائل</button>
   <button type="button" aria-pressed={view==='free'} onClick={()=>{runtime.current?.scene.releaseCamera();setView('free')}}>كاميرا حرة</button>
   <button type="button" aria-pressed={view==='notebook'} onClick={()=>setView('notebook')}>تقريب الدفتر</button>
   {onBookOptions && deskBookIds[selected] && <button onClick={()=>onBookOptions(deskBookIds[selected])}>خيارات الكتاب</button>}
   <button onClick={()=>runtime.current?.book.setOpen(true)}>فتح</button>
   <button onClick={()=>runtime.current?.book.setOpen(false)}>إغلاق</button>
   <button onClick={()=>runtime.current?.book.turn(1)}>التالي</button>
   <button disabled={page<=1} onClick={()=>runtime.current?.book.turn(-1)}>السابق</button>
   <span>صفحة {page}</span>
   {renderSize.width>0&&<span className="whitespace-nowrap text-white/75">دقة الرسم <bdi>{renderSize.width} × {renderSize.height}</bdi></span>}
  </div>
  {error&&<div role="alert" className="absolute left-3 top-28 text-white">{error}</div>}
  {selected&&<div className="pointer-events-none absolute bottom-3 left-1/2 max-w-[calc(100%-280px)] -translate-x-1/2 truncate text-white">{selected==='binder-sample'?'دفتر Binder':selected.startsWith('desk-drawer-')?`درج ${selected.slice(-1)}`:selected}</div>}
 </div>;
}
