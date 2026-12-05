import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export const MODEL_CHANGE='raqim:user-model-change';
export type ModelSlot='calendar'|'extra';
export type ModelRecord={id:string;name:string;file:Blob;format:string};
const db=()=>new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('raqim-model-library',1);r.onupgradeneeded=()=>r.result.createObjectStore('models',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
async function request<T>(mode:IDBTransactionMode,run:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T>{const d=await db();return new Promise((resolve,reject)=>{const tx=d.transaction('models',mode);const r=run(tx.objectStore('models'));tx.oncomplete=()=>{d.close();resolve(r.result)};tx.onerror=()=>{d.close();reject(tx.error)};tx.onabort=()=>{d.close();reject(tx.error)}})}
export const listModels=()=>request('readonly',s=>s.getAll()) as Promise<ModelRecord[]>;
export async function importModel(file:File){const format=file.name.split('.').pop()?.toLowerCase()||'';if(!['fbx','obj','glb'].includes(format))throw Error('صيغة غير مدعومة');const record={id:crypto.randomUUID(),name:file.name,file,format};const model=await loadModel(record);model.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose()}});await request('readwrite',s=>s.put(record));return record}
export function modelSelection(slot:ModelSlot){return localStorage.getItem('raqim.model.'+slot)||''}
export function selectModel(slot:ModelSlot,id:string){localStorage.setItem('raqim.model.'+slot,id);window.dispatchEvent(new Event(MODEL_CHANGE))}
export async function loadModel(record:ModelRecord){const bytes=await record.file.arrayBuffer();let root:THREE.Object3D;if(record.format==='fbx')root=new FBXLoader().parse(bytes,'');else if(record.format==='obj')root=new OBJLoader().parse(new TextDecoder().decode(bytes));else root=(await new GLTFLoader().parseAsync(bytes,'')).scene;root.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(root);if(bounds.isEmpty())throw Error('المجسم لا يحتوي على هندسة');root.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=true;o.receiveShadow=true}});return root}
