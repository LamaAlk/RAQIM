// The room: a warm plaster wall behind the desk, a dark floor, and the framed cork board on the wall.
import * as THREE from 'three';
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

/** The board: a slim wood frame with mitred (45°) corners and softly chamfered edges around cork, two notes pinned to it. */
const BOARD = { w: 1.4, h: 0.86, rail: 0.028, depth: 0.022, y: 1.4 };
function board() {
  const { w: W, h: H, rail, depth } = BOARD;
  const group = new THREE.Group();
  group.name = 'board';
  group.position.set(0, BOARD.y, WALL_Z + depth / 2 + .002);

  // the grain runs along each rail: every rail is drawn lying along x, then turned into place
  const frameMat = new THREE.MeshStandardMaterial({
    map: texture('frame.webp', { repeat: [1.6, 1.6] }), normalMap: texture('frame-normal.webp', { color: false, repeat: [1.6, 1.6] }), roughness: .55 });
  const chamfer = .003;
  for (const [len, turn, x, y] of [[W, 0, 0, H / 2], [W, Math.PI, 0, -H / 2], [H, -Math.PI / 2, W / 2, 0], [H, Math.PI / 2, -W / 2, 0]]) {
    const r = rail - chamfer, l = len / 2 - chamfer;
    const shape = new THREE.Shape([new THREE.Vector2(-l, 0), new THREE.Vector2(l, 0), new THREE.Vector2(l - r, -r), new THREE.Vector2(-l + r, -r)]);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: depth - chamfer * 2, bevelEnabled: true, bevelThickness: chamfer, bevelSize: chamfer, bevelSegments: 2 });
    geo.translate(0, -chamfer, -depth / 2 + chamfer);
    const bar = new THREE.Mesh(geo, frameMat);
    bar.rotation.z = turn; bar.position.set(x, y, 0);
    bar.castShadow = bar.receiveShadow = true;
    group.add(bar);
  }
  const cork = new THREE.Mesh(new THREE.PlaneGeometry(W - rail * 2 + .004, H - rail * 2 + .004),
    new THREE.MeshStandardMaterial({ map: texture('cork.webp', { repeat: [2.5, 1.55] }), roughness: 1 }));
  cork.position.z = -depth / 2 + .005;
  cork.receiveShadow = true;
  group.add(cork);

  const notes = [['ركّزي على ما يهم', '#f6e27a', -.36, .12, .06], ['الأسبوع القادم', '#f4b7c1', .3, -.06, -.08]];
  for (const [text, color, x, y, turn] of notes) {
    const map = canvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = color; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(0,0,0,.06)'; ctx.fillRect(0, 0, w, 26);
      ctx.fillStyle = '#4a3a2a'; ctx.font = `600 30px ${FONT}`; ctx.textAlign = 'center'; ctx.direction = 'rtl';
      ctx.fillText(text, w / 2, h / 2 + 10);
    });
    const note = new THREE.Mesh(new THREE.PlaneGeometry(.15, .15), new THREE.MeshStandardMaterial({ map, roughness: .85 }));
    note.position.set(x, y, -depth / 2 + .008); note.rotation.z = turn;
    note.castShadow = true;
    const pin = new THREE.Mesh(new THREE.SphereGeometry(.007, 16, 12), new THREE.MeshStandardMaterial({ color: 0xb23a2e, roughness: .3 }));
    pin.position.set(0, .058, .006); pin.castShadow = true;
    note.add(pin);
    group.add(note);
  }
  return group;
}
