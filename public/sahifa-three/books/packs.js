// Lama's notebook packs: each one is a spec, its textures, and one of two rigs (the soft wrap journal and the
// six-ring binder) that build the 3D book and animate it (open, close, turn a page).
import * as THREE from 'three';
import { createBookRig as journalRig } from './journalRig.js';
import { createBookRig as binderRig } from './binderRig.js';

export const PACKS = [
  { dir: 'tahsin', rig: journalRig },
  { dir: 'dalmatian', rig: journalRig },
  { dir: 'cowhide', rig: journalRig },
  { dir: 'zebra', rig: journalRig },
  { dir: 'binder', rig: binderRig },
];

// her rigs are built in their own units; a journal's depth (1.06) becomes 19 cm on the desk, and every pack is
// scaled by the same factor so the binder keeps its size relative to the journals
export const SCALE = .19 / 1.06;

const loader = new THREE.TextureLoader();
const specs = new Map();

export async function spec(pack) {
  if (!specs.has(pack.dir)) specs.set(pack.dir, fetch(new URL(`./${pack.dir}/spec.json`, import.meta.url)).then((r) => r.json()));
  return specs.get(pack.dir);
}

export const texUrl = (pack, name) => new URL(`./${pack.dir}/${name}.webp`, import.meta.url).href;

/** Builds a pack's book: { rig, group } with the group scaled to the desk. */
export async function buildPack(pack, anisotropy = 8) {
  const s = await spec(pack);
  const load = (name, color) => {
    const t = loader.load(texUrl(pack, name));
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = anisotropy;
    return t;
  };
  const textures = {
    coverAlbedo: load('cover-albedo', true), coverNormal: load('cover-normal'), coverRoughness: load('cover-roughness'),
    pageFront: load('page-front', true), pageBack: load('page-back', true), pageEdges: load('page-edges', true),
  };
  const rig = pack.rig(THREE, textures, s);
  const holder = new THREE.Group();
  rig.group.scale.setScalar(SCALE);
  holder.add(rig.group);
  holder.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  holder.userData.textures = textures;
  return { rig, group: holder, spec: s };
}
