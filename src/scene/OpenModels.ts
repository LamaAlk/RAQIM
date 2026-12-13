import * as THREE from 'three';
/** Frees everything under `root` that lives on the GPU: geometry, materials, their textures (maps and shader
 *  uniforms), instance buffers and light shadow maps. Shared resources are freed once. */
export function disposeModel(root:THREE.Object3D){
 const gs=new Set<THREE.BufferGeometry>(),ms=new Set<THREE.Material>(),ts=new Set<THREE.Texture>();
 const texture=(v:unknown)=>{if(v instanceof THREE.Texture)ts.add(v);else if(v&&typeof v==='object'&&'value' in v&&(v as {value:unknown}).value instanceof THREE.Texture)ts.add((v as {value:THREE.Texture}).value)};
 root.traverse(o=>{
  if(o instanceof THREE.Mesh||o instanceof THREE.Line||o instanceof THREE.Points||o instanceof THREE.Sprite){
   gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])ms.add(m);
   if(o instanceof THREE.InstancedMesh)o.dispose();
  }
  if(o instanceof THREE.Light)(o as THREE.Light&{shadow?:THREE.LightShadow}).shadow?.dispose();
 });
 for(const m of ms){Object.values(m).forEach(texture);const u=(m as THREE.ShaderMaterial).uniforms;if(u)Object.values(u).forEach(texture);m.dispose()}
 gs.forEach(g=>g.dispose());ts.forEach(t=>t.dispose());
}
