// A small stack of books at the back left of the desk, and a sticky note and two pencils by the notebook.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, FONT } from '../materials.js';
import { TOP_Y } from './table.js';

const BOOKS = [
  { w: .17, d: .24, h: .028, color: 0x6e2f2a, title: 'الخطط' },
  { w: .16, d: .23, h: .022, color: 0x3f4a3a, title: 'المذكرات' },
  { w: .15, d: .21, h: .018, color: 0x7a5b3a, title: 'الأفكار' },
];

export function books() {
  const group = new THREE.Group();
  group.name = 'books';
  group.position.set(-0.6, TOP_Y, -0.18);
  let y = 0;
  BOOKS.forEach((b, i) => {
    const book = new THREE.Group();
    const cover = new THREE.MeshPhysicalMaterial({ color: b.color, roughness: .75, sheen: .3 });
    const board = new RoundedBoxGeometry(b.w, .004, b.d, 2, .0015);
    const bottom = new THREE.Mesh(board, cover); bottom.position.y = .002;
    const top = new THREE.Mesh(board, cover); top.position.y = b.h - .002;
    const spine = new THREE.Mesh(new RoundedBoxGeometry(.006, b.h, b.d, 2, .0025), cover);
    spine.position.set(-b.w / 2 + .003, b.h / 2, 0);
    const pages = new THREE.Mesh(new THREE.BoxGeometry(b.w - .01, b.h - .008, b.d - .008), new THREE.MeshStandardMaterial({ color: 0xefe6d2, roughness: .95 }));
    pages.position.set(.002, b.h / 2, 0);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(.07, .03), new THREE.MeshStandardMaterial({ map: labelTexture(b.title), roughness: .8 }));
    label.rotation.x = -Math.PI / 2; label.position.set(.02, b.h + .0001, -.05);
    for (const m of [bottom, top, spine, pages]) { m.castShadow = m.receiveShadow = true; book.add(m); }
    book.add(label);
    book.position.y = y; book.rotation.y = (i - 1) * .12;
    y += b.h;
    group.add(book);
  });
  return group;
}

export function stationery() {
  const group = new THREE.Group();
  group.name = 'stationery';
  const note = new THREE.Mesh(new THREE.BoxGeometry(.076, .0012, .076), new THREE.MeshStandardMaterial({ color: 0xf2dc6a, roughness: .85 }));
  note.position.set(.08, TOP_Y + .0006, .3); note.rotation.y = .25;
  note.castShadow = note.receiveShadow = true;
  group.add(note);
  [[-.52, .26, .35], [-.5, .29, .1]].forEach(([x, z, turn]) => {
    const pencil = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(.0038, .0038, .16, 6), new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: .5 }));
    const tip = new THREE.Mesh(new THREE.ConeGeometry(.0038, .016, 6), new THREE.MeshStandardMaterial({ color: 0xe8cfa6, roughness: .7 }));
    tip.position.y = .088;
    pencil.add(body, tip);
    pencil.rotation.set(Math.PI / 2, 0, turn); pencil.position.set(x, TOP_Y + .0038, z);
    pencil.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    group.add(pencil);
  });
  return group;
}

function labelTexture(text) {
  return canvasTexture(256, 112, (ctx, w, h) => {
    ctx.fillStyle = '#efe3c8'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#8b6f47'; ctx.lineWidth = 4; ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#4a3c2c'; ctx.font = `700 44px ${FONT}`; ctx.textAlign = 'center'; ctx.direction = 'rtl';
    ctx.fillText(text, w / 2, h / 2 + 15);
  });
}
