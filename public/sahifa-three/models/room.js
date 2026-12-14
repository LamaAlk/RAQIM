// The room: a warm plaster wall behind the desk, a dark floor, and the framed cork board on the wall.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { texture, noiseTexture, canvasTexture, FONT } from '../materials.js';

export const WALL_Z = -0.5;

export function room() {
  const group = new THREE.Group();
  group.name = 'room';

  const plaster = noiseTexture(256, 6, 3);
  plaster.wrapS = plaster.wrapT = THREE.RepeatWrapping; plaster.repeat.set(6, 4);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.2),
    new THREE.MeshStandardMaterial({ color: 0xcdbfa9, roughness: .95, bumpMap: plaster, bumpScale: 1.2 }));
  wall.position.set(0, 1.6, WALL_Z);
  wall.receiveShadow = true;
  wall.name = 'wall';

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(6, 4),
    new THREE.MeshStandardMaterial({ color: 0x3a2a1f, roughness: .8 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 1.5);
  floor.receiveShadow = true;
  floor.name = 'floor';

  group.add(wall, floor, board());
  return group;
}

/** The board: a carved wood frame around cork, two notes pinned to it. */
function board() {
  const W = 1.1, H = .7, rail = .045, depth = .03;
  const group = new THREE.Group();
  group.name = 'board';
  group.position.set(0, 1.32, WALL_Z + depth / 2 + .002);

  const frameMap = texture('frame.webp', { repeat: [1, .15] });
  const frameNormal = texture('frame-normal.webp', { color: false, repeat: [1, .15] });
  const frameMat = new THREE.MeshStandardMaterial({ map: frameMap, normalMap: frameNormal, roughness: .6 });
  // four rails, each with the grain running along it
  for (const [w, h, x, y, turn] of [[W, rail, 0, (H - rail) / 2, 0], [W, rail, 0, -(H - rail) / 2, 0],
    [H - rail * 2, rail, (W - rail) / 2, 0, Math.PI / 2], [H - rail * 2, rail, -(W - rail) / 2, 0, Math.PI / 2]]) {
    const bar = new THREE.Mesh(new RoundedBoxGeometry(w, h, depth, 3, .008), frameMat);
    bar.position.set(x, y, 0); bar.rotation.z = turn;
    bar.castShadow = bar.receiveShadow = true;
    group.add(bar);
  }
  const cork = new THREE.Mesh(new THREE.PlaneGeometry(W - rail * 2, H - rail * 2),
    new THREE.MeshStandardMaterial({ map: texture('cork.webp', { repeat: [2, 1.3] }), roughness: 1 }));
  cork.position.z = -depth / 2 + .006;
  cork.receiveShadow = true;
  group.add(cork);

  const notes = [['ركّزي على ما يهم', '#f6e27a', -.28, .08, .06], ['الأسبوع القادم', '#f4b7c1', .22, -.05, -.08]];
  for (const [text, color, x, y, turn] of notes) {
    const map = canvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = color; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(0,0,0,.06)'; ctx.fillRect(0, 0, w, 26);
      ctx.fillStyle = '#4a3a2a'; ctx.font = `600 30px ${FONT}`; ctx.textAlign = 'center'; ctx.direction = 'rtl';
      ctx.fillText(text, w / 2, h / 2 + 10);
    });
    const note = new THREE.Mesh(new THREE.PlaneGeometry(.14, .14), new THREE.MeshStandardMaterial({ map, roughness: .85 }));
    note.position.set(x, y, -depth / 2 + .009); note.rotation.z = turn;
    note.castShadow = true;
    const pin = new THREE.Mesh(new THREE.SphereGeometry(.007, 16, 12), new THREE.MeshStandardMaterial({ color: 0xb23a2e, roughness: .3 }));
    pin.position.set(0, .055, .006); pin.castShadow = true;
    note.add(pin);
    group.add(note);
  }
  return group;
}
