// The desk: Lama's wood on a rounded top (each copy of the picture mirrored so the grain flows on), and four legs.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { texture } from '../materials.js';

export const TOP_Y = 0.75;            // height of the desk surface
export const TABLE = { w: 1.6, d: 0.8, t: 0.04 };

export function table() {
  const group = new THREE.Group();
  group.name = 'table';
  const { w, d, t } = TABLE;

  // one picture spans the depth; along the width it repeats, mirrored at every join
  const across = w / (d * 1086 / 1448);
  const map = texture('wood.webp', { repeat: [across, 1], mirror: true });
  const bump = texture('wood-height.webp', { color: false, repeat: [across, 1], mirror: true });
  const wood = new THREE.MeshPhysicalMaterial({ map, color: 0xe6d8c4, bumpMap: bump, bumpScale: .6, roughness: .55, clearcoat: .25, clearcoatRoughness: .35 });

  const geo = new RoundedBoxGeometry(w, t, d, 4, .012);
  planarUV(geo, w, d);
  const top = new THREE.Mesh(geo, wood);
  top.position.y = TOP_Y - t / 2;
  top.castShadow = top.receiveShadow = true;
  top.name = 'table-top';
  group.add(top);

  const legMat = new THREE.MeshStandardMaterial({ color: 0x5a3e2a, roughness: .6 });
  const legH = TOP_Y - t;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = new THREE.Mesh(new RoundedBoxGeometry(.045, legH, .045, 2, .006), legMat);
    leg.position.set(sx * (w / 2 - .06), legH / 2, sz * (d / 2 - .06));
    leg.castShadow = leg.receiveShadow = true;
    group.add(leg);
  }
  const apron = new THREE.Mesh(new RoundedBoxGeometry(w - .1, .08, d - .1, 2, .006), legMat);
  apron.position.y = TOP_Y - t - .04;
  apron.castShadow = true;
  group.add(apron);
  return group;
}

/** UVs from the top view (x across, z down), so the wood lies flat on the top and wraps the edges. */
function planarUV(geo, w, d) {
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, .5 - p.getZ(i) / d);
  uv.needsUpdate = true;
}
