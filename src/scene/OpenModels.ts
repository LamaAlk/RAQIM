import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {modelPolygonStats} from './GeometryFactory';
export const openModels={books:'book_encyclopedia_set_01'} as const;
export function disposeModel(root:THREE.Object3D){
 const gs=new Set<THREE.BufferGeometry>(),ms=new Set<THREE.Material>(),ts=new Set<THREE.Texture>();
 root.traverse(o=>{if(o instanceof THREE.Mesh){gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])ms.add(m)}});
 for(const m of ms){for(const v of Object.values(m))if(v instanceof THREE.Texture)ts.add(v);m.dispose()}gs.forEach(g=>g.dispose());ts.forEach(t=>t.dispose());
}
export async function loadOpenModel(id:string,size:THREE.Vector3,anisotropy:number){
 const response=await fetch('https://api.polyhaven.com/files/'+encodeURIComponent(id));
 if(!response.ok)throw Error('Asset manifest unavailable: '+id);
 const manifest=await response.json();
 const file=manifest.gltf?.['2k']?.gltf;
 if(!file?.url)throw Error('glTF unavailable: '+id);
 const gltf=await new GLTFLoader().loadAsync(file.url);
 const root=gltf.scene;
 try{
 if(modelPolygonStats(root).triangles>4_500)throw Error('Model exceeds polygon budget');
 const bounds=new THREE.Box3().setFromObject(root),original=bounds.getSize(new THREE.Vector3());
 if(Math.min(original.x,original.y,original.z)<=0)throw Error('Invalid model bounds');
 root.scale.multiply(size.clone().divide(original));root.updateMatrixWorld(true);
 const fitted=new THREE.Box3().setFromObject(root);const center=fitted.getCenter(new THREE.Vector3());
 root.position.sub(center);
 root.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=true;o.receiveShadow=true;for(const m of Array.isArray(o.material)?o.material:[o.material])for(const v of Object.values(m))if(v instanceof THREE.Texture){v.anisotropy=Math.min(16,anisotropy);v.needsUpdate=true}}});
 return root;
 }catch(e){disposeModel(root);throw e}
}

type PbrAsset = { model: string; color: string; normal: string; surface: string };

export async function loadModelWithSurfaceMaps(urls: PbrAsset, anisotropy: number, errorMessage: string) {
 const loader = new THREE.TextureLoader();
 const [asset, ...maps] = await Promise.allSettled([
  new GLTFLoader().loadAsync(urls.model),
  loader.loadAsync(urls.color),
  loader.loadAsync(urls.normal),
  loader.loadAsync(urls.surface),
 ] as const);
 const loaded = maps.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
 if (asset.status !== 'fulfilled' || loaded.length !== 3) {
  if (asset.status === 'fulfilled') disposeModel(asset.value.scene);
  loaded.forEach(texture => texture.dispose());
  throw Error(errorMessage);
 }
 const [map, normalMap, surface] = loaded;
 map.colorSpace = THREE.SRGBColorSpace;
 for (const texture of loaded) {
  texture.flipY = false;
  texture.anisotropy = Math.min(8, anisotropy);
  texture.needsUpdate = true;
 }
 return { root: asset.value.scene, maps: { map, normalMap, roughnessMap: surface, metalnessMap: surface } };
}
