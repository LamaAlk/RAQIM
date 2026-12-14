// The room: plaster walls all round with a window in each side wall, a ceiling with a light at its far right,
// a dark floor, and the framed cork board on the wall behind the desk.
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

  // the room closes round the desk: side walls with windows (daylight comes in through the right one and casts
  // the window's shape), a ceiling and a wall behind the viewer
  const wallMat = wall.material;
  const H = 2.7, X = 2.3, Z1 = 3.0, T = .12;
  const sideWall = (side, win) => {   // side +1 right, −1 left; win = [zCentre, yCentre, width, height]
    const s = new THREE.Shape();
    s.moveTo(WALL_Z, 0); s.lineTo(Z1, 0); s.lineTo(Z1, H); s.lineTo(WALL_Z, H); s.closePath();
    const [wz, wy, ww, wh] = win, hole = new THREE.Path();
    hole.moveTo(wz - ww / 2, wy - wh / 2); hole.lineTo(wz + ww / 2, wy - wh / 2); hole.lineTo(wz + ww / 2, wy + wh / 2); hole.lineTo(wz - ww / 2, wy + wh / 2); hole.closePath();
    s.holes.push(hole);
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: false }), wallMat);
    m.rotation.y = -Math.PI / 2;
    m.position.x = side > 0 ? X + T : -X;
    m.castShadow = m.receiveShadow = true;
    group.add(m);
    // a wooden window: frame in the reveal, a cross bar, faint glass, and bright daylight beyond
    const wood = new THREE.MeshStandardMaterial({ color: 0xe9e2d6, roughness: .6 });
    const xIn = side > 0 ? X : -X, xMid = xIn + side * T / 2;
    const bar = (sy, sz, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(T * .5, sy, sz), wood); b.position.set(xMid, y, z); b.castShadow = true; group.add(b); };
    const f = .05;
    bar(f, ww, wy - wh / 2 + f / 2, wz); bar(f, ww, wy + wh / 2 - f / 2, wz);
    bar(wh, f, wy, wz - ww / 2 + f / 2); bar(wh, f, wy, wz + ww / 2 - f / 2);
    bar(.03, ww, wy + wh * .1, wz); bar(wh, .03, wy, wz);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(T + .06, .03, ww + .1), wood);
    sill.position.set(xIn - side * .03 + side * T / 2, wy - wh / 2 - .015, wz); sill.castShadow = sill.receiveShadow = true; group.add(sill);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .05, transparent: true, opacity: .1, metalness: 0 }));
    glass.rotation.y = -side * Math.PI / 2; glass.position.set(xMid, wy, wz); group.add(glass);
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(ww * 3, wh * 3), new THREE.MeshBasicMaterial({ color: side > 0 ? 0xfffaf0 : 0xeef3f8, toneMapped: false }));
    sky.rotation.y = -side * Math.PI / 2; sky.position.set(xIn + side * 1.4, wy, wz); group.add(sky);
  };
  sideWall(1, [.2, 1.6, 1.2, 1.2]);
  sideWall(-1, [.5, 1.55, 1.0, 1.1]);
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(X * 2 + .4, Z1 - WALL_Z + .4), new THREE.MeshStandardMaterial({ color: 0xeee8de, roughness: .95, bumpMap: plaster, bumpScale: .6 }));
  ceiling.rotation.x = Math.PI / 2; ceiling.position.set(0, H, (Z1 + WALL_Z) / 2); ceiling.receiveShadow = true;
  const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(X * 2 + .4, H), wallMat);
  frontWall.rotation.y = Math.PI; frontWall.position.set(0, H / 2, Z1); frontWall.receiveShadow = true;
  // a flush ceiling light far to the right
  const fixture = new THREE.Mesh(new THREE.CylinderGeometry(.16, .18, .04, 40), new THREE.MeshStandardMaterial({ color: 0xfff6e8, emissive: 0xfff1dc, emissiveIntensity: 1.4 }));
  fixture.position.set(1.75, H - .02, .45);
  const ceilingLight = new THREE.PointLight(0xfff0dc, 1.1, 0, 2);
  ceilingLight.position.set(1.75, H - .12, .45);
  group.add(ceiling, frontWall, fixture, ceilingLight);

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
