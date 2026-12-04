import * as THREE from 'three';
import { disposeModel, loadModelWithSurfaceMaps } from './OpenModels';
import modelUrl from '../assets/binder/binder.glb?url';
import colorUrl from '../assets/binder/color.webp';
import normalUrl from '../assets/binder/normal.webp';
import surfaceUrl from '../assets/binder/surface.webp';
import maskUrl from '../assets/binder/regions.png';
import regions from '../assets/binder/regions.json';

export { colorUrl as binderColorUrl, maskUrl as binderMaskUrl, regions as binderRegions };
export const BINDER_REGION_SELECT = 'raqim:binder-region-select';

export interface BinderRegionLook {
  tint?: string;
  roughness?: number;
  metalness?: number;
  relief?: number;
}

export const binderRegionDefaults = { tint: '#ffffff', roughness: 1, metalness: 1, relief: 1 };

export async function loadBinderAtlas(anisotropy: number) {
  const { root: source, maps } = await loadModelWithSurfaceMaps(
    { model: modelUrl, color: colorUrl, normal: normalUrl, surface: surfaceUrl },
    anisotropy, 'تعذّر تحميل مجسّم الدفتر أو خرائطه',
  );
  const model = source.children[0];
  if (!(model instanceof THREE.Mesh)) {
    disposeModel(source);
    for (const texture of new Set(Object.values(maps))) texture.dispose();
    throw Error('مجسّم الدفتر لا يحتوي على شبكة صالحة للأطلس');
  }

  const geometry = model.geometry;
  geometry.clearGroups();
  const original = Array.isArray(model.material) ? model.material : [model.material];
  const materials = regions.map(({ start, count }, index) => {
    geometry.addGroup(start, count, index);
    return new THREE.MeshStandardMaterial({
      ...maps,
      roughness: 1, metalness: 1, side: THREE.DoubleSide,
    });
  });
  model.material = materials;
  original.forEach(material => material.dispose());
  model.castShadow = model.receiveShadow = true;
  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox!;
  const center = bounds.getCenter(new THREE.Vector3());
  const scale = 2 / (bounds.max.x - bounds.min.x);
  model.scale.setScalar(scale);
  model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);

  const root = new THREE.Group();
  root.add(model);
  return {
    root,
    apply(looks: Readonly<Record<number, BinderRegionLook>> = {}) {
      materials.forEach((material, index) => {
        const look = { ...binderRegionDefaults, ...looks[index] };
        material.color.set(look.tint);
        material.roughness = look.roughness;
        material.metalness = look.metalness;
        material.normalScale.setScalar(look.relief);
      });
    },
    dispose() {
      root.removeFromParent();
      disposeModel(root);
    },
  };
}
