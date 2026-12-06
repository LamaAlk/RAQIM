import * as THREE from 'three';
import { disposeModel } from './OpenModels';
export const MODEL_CHANGE='raqim:user-model-change';
export type ModelSlot='calendar'|'extra';
export type ModelRecord={id:string;name:string;file:Blob;format:string};
const db=()=>new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('raqim-model-library',1);r.onupgradeneeded=()=>r.result.createObjectStore('models',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
async function request<T>(mode:IDBTransactionMode,run:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T>{const d=await db();return new Promise((resolve,reject)=>{const tx=d.transaction('models',mode);const r=run(tx.objectStore('models'));tx.oncomplete=()=>{d.close();resolve(r.result)};tx.onerror=()=>{d.close();reject(tx.error)};tx.onabort=()=>{d.close();reject(tx.error)}})}
export const listModels=()=>request('readonly',s=>s.getAll()) as Promise<ModelRecord[]>;
export const getModel=(id:string)=>request('readonly',s=>s.get(id)) as Promise<ModelRecord | undefined>;
export async function importModel(file:File){const format=file.name.split('.').pop()?.toLowerCase()||'';if(!['fbx','obj','glb'].includes(format))throw Error('صيغة غير مدعومة');const record={id:crypto.randomUUID(),name:file.name,file,format};const model=await loadModel(record);disposeModel(model);await request('readwrite',s=>s.put(record));return record}
export function modelSelection(slot:ModelSlot){return localStorage.getItem('raqim.model.'+slot)||''}
export function selectModel(slot:ModelSlot,id:string){localStorage.setItem('raqim.model.'+slot,id);window.dispatchEvent(new Event(MODEL_CHANGE))}
export async function loadModel(record:ModelRecord){const bytes=await record.file.arrayBuffer();let root:THREE.Object3D;if(record.format==='fbx'){const {FBXLoader}=await import('three/addons/loaders/FBXLoader.js');root=new FBXLoader().parse(bytes,'')}else if(record.format==='obj'){const {OBJLoader}=await import('three/addons/loaders/OBJLoader.js');root=new OBJLoader().parse(new TextDecoder().decode(bytes))}else{const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');root=(await new GLTFLoader().parseAsync(bytes,'')).scene;}root.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(root);if(bounds.isEmpty()){disposeModel(root);throw Error('المجسم لا يحتوي على هندسة')}root.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=true;o.receiveShadow=true}});return root}
