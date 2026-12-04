import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import modelUrl from '../assets/commode/model.glb?url';
import colorUrl from '../assets/commode/color.webp';
import normalUrl from '../assets/commode/normal.webp';
import surfaceUrl from '../assets/commode/surface.webp';
import { disposeModel } from './OpenModels';

export async function loadCommodeTable(size: THREE.Vector3, tabletopY: number, anisotropy: number) {
  const loader = new THREE.TextureLoader();
  const [asset, ...maps] = await Promise.allSettled([
    new GLTFLoader().loadAsync(modelUrl),
    ...[colorUrl, normalUrl, surfaceUrl].map(url => loader.loadAsync(url)),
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
  const originals = new Set<THREE.Material>();
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    for (const entry of Array.isArray(object.material) ? object.material : [object.material]) originals.add(entry);
    object.material = material;
    object.castShadow = object.receiveShadow = true;
  });
  originals.forEach(entry => entry.dispose());

  root.name = 'chinese_commode_table';
  root.scale.copy(size).divide(originalSize);
  root.position.copy(bounds.getCenter(new THREE.Vector3()).multiply(root.scale)).negate();
  root.position.y += tabletopY - size.y * .5;
  return root;
}
