import * as THREE from 'three';
import modelUrl from '../assets/commode/model.glb?url';
import colorUrl from '../assets/commode/color.webp';
import normalUrl from '../assets/commode/normal.webp';
import surfaceUrl from '../assets/commode/surface.webp';
import { disposeModel, loadModelWithSurfaceMaps } from './OpenModels';

export async function loadCommodeTable(size: THREE.Vector3, tabletopY: number, anisotropy: number) {
  const { root, maps } = await loadModelWithSurfaceMaps(
    { model: modelUrl, color: colorUrl, normal: normalUrl, surface: surfaceUrl },
    anisotropy, 'تعذّر تحميل طاولة الخزانة أو خرائطها',
  );
  const bounds = new THREE.Box3().setFromObject(root);
  const originalSize = bounds.getSize(new THREE.Vector3());
  if (Math.min(originalSize.x, originalSize.y, originalSize.z) <= 0) {
    disposeModel(root);
    for (const texture of new Set(Object.values(maps))) texture.dispose();
    throw Error('أبعاد مجسم الطاولة غير صالحة');
  }

  const material = new THREE.MeshStandardMaterial({ ...maps, roughness: 1, metalness: 1 });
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
