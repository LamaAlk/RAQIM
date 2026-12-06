import * as THREE from 'three';
import {bootTask} from '../utils/bootProfiler';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import modelUrl from '../assets/commode/model.glb?url';
import colorUrl from '../assets/commode/color.webp';
import normalUrl from '../assets/commode/normal.webp';
import surfaceUrl from '../assets/commode/surface.webp';
import { disposeModel } from './OpenModels';
import { bindCommodeWood, projectCommodeWood } from './CommodeWood';

export async function loadCommodeTable(size: THREE.Vector3, tabletopY: number, anisotropy: number, wood: THREE.MeshPhysicalMaterial) {
  const loader = new THREE.TextureLoader();
  const [asset, ...maps] = await Promise.allSettled([
    bootTask('table: GLB decode',()=>new GLTFLoader().loadAsync(modelUrl)),
    ...[colorUrl, normalUrl, surfaceUrl].map((url,i) => bootTask('table: '+['color map','normal map','surface map'][i],()=>loader.loadAsync(url))),
  ] as const);
  const textures = maps.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
  const root = asset.status === 'fulfilled' ? asset.value.scene : undefined;
  if (!root || textures.length !== 3) {
    if (root) disposeModel(root);
    textures.forEach(texture => texture.dispose());
    throw Error('تعذّر تحميل طاولة الخزانة أو خرائطها');
  }

  const bounds = new THREE.Box3().setFromObject(root);
  const originalSize = bounds.getSize(new THREE.Vector3());
  if (Math.min(originalSize.x, originalSize.y, originalSize.z) <= 0) {
    disposeModel(root);
    textures.forEach(texture => texture.dispose());
    throw Error('أبعاد مجسم الطاولة غير صالحة');
  }

  const [color, normal, surface] = textures;
  color.colorSpace = THREE.SRGBColorSpace;
  for (const map of textures) {
    map.flipY = false;
    map.anisotropy = Math.min(8, anisotropy);
    map.needsUpdate = true;
  }

  const material = new THREE.MeshStandardMaterial({
    map: color, normalMap: normal, roughnessMap: surface, metalnessMap: surface,
    roughness: 1, metalness: 1,
  });
  root.name = 'chinese_commode_table';
  root.scale.copy(size).divide(originalSize);
  root.position.copy(bounds.getCenter(new THREE.Vector3()).multiply(root.scale)).negate();
  root.position.y += tabletopY - size.y * .5;
  root.updateMatrixWorld(true);
  bindCommodeWood(material, wood, color);

  const originals = new Set<THREE.Material>();
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    for (const entry of Array.isArray(object.material) ? object.material : [object.material]) originals.add(entry);
    projectCommodeWood(object);
    object.material = material;
    object.castShadow = object.receiveShadow = true;
  });
  originals.forEach(entry => entry.dispose());

  return root;
}

export function bindCommodeDrawers(model: THREE.Object3D) {
  const drawers = new Map<string, { node: THREE.Object3D; closed: number; open: boolean; frame: number }>();
  for (const number of [1, 2, 3]) {
    const node = model.getObjectByName(`chinese_commode_drawer_0${number}`);
    if (!node) continue;
    const id = `desk-drawer-${number}`;
    node.userData.sceneId = id;
    drawers.set(id, { node, closed: node.position.z, open: false, frame: 0 });
  }
  return {
    toggle(id: string) {
      const drawer = drawers.get(id);
      if (!drawer) return;
      cancelAnimationFrame(drawer.frame);
      drawer.open = !drawer.open;
      const start = performance.now();
      const from = drawer.node.position.z;
      const to = drawer.closed + (drawer.open ? .24 : 0);
      const step = (now: number) => {
        const progress = Math.min(1, (now - start) / 290);
        drawer.node.position.z = THREE.MathUtils.lerp(from, to, progress * (2 - progress));
        if (progress < 1) drawer.frame = requestAnimationFrame(step);
      };
      drawer.frame = requestAnimationFrame(step);
    },
    dispose() {
      for (const drawer of drawers.values()) cancelAnimationFrame(drawer.frame);
    },
  };
}
