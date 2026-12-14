// The notebooks' cubby: a little wooden box at the back left of the desk with a window cut in its front. The books
// wait in it standing, spines out; at most two lie on the desk at a time (a third sends the oldest back), so the
// scene stays light. Only the books on the desk are built in full; the ones in the cubby are plain spines.
//   click a spine in the cubby  → the book comes out to the desk
//   click the middle of a book  → the camera comes close to it
//   click its right edge        → it opens (click the open cover, or the right edge again, to close it)
//   click its spine (left edge) → it goes back to the cubby
import * as THREE from 'three';
import { texture } from './materials.js';
import { TOP_Y } from './models/table.js';
import { BOOKS, travelerNotebook } from './models/travelers.js';

const CUBBY = { x: -.66, z: -.29, ry: .25, w: .2, d: .2, h: .25, wall: .012 };
const SPOTS = [{ x: -.58, z: -.03, ry: -.3 }, { x: -.36, z: -.27, ry: .12 }];
const MAX_ON_DESK = 2;

export function bookShelf({ scene, camera, canvas, glideTo, wake }) {
  const root = new THREE.Group();
  root.name = 'book-shelf';
  scene.add(root);

  // ── the cubby
  const cubby = new THREE.Group();
  cubby.position.set(CUBBY.x, TOP_Y, CUBBY.z); cubby.rotation.y = CUBBY.ry;
  const woodMat = new THREE.MeshStandardMaterial({ map: texture('wood.webp', { repeat: [3, 3], mirror: true }), color: 0xb89b7c, roughness: .55 });
  const { w, d, h, wall } = CUBBY;
  const board = (sx, sy, sz, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), woodMat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; cubby.add(m); };
  board(w, wall, d, 0, wall / 2, 0);                         // floor
  board(w, wall, d, 0, h - wall / 2, 0);                     // roof
  board(wall, h, d, -w / 2 + wall / 2, h / 2, 0);            // sides
  board(wall, h, d, w / 2 - wall / 2, h / 2, 0);
  board(w, h, wall, 0, h / 2, -d / 2 + wall / 2);            // back
  // the front: a board with a window cut through it
  const face = new THREE.Shape(); face.moveTo(-w / 2, 0); face.lineTo(w / 2, 0); face.lineTo(w / 2, h); face.lineTo(-w / 2, h); face.closePath();
  const win = new THREE.Path(), m = .022, rr = .012, x0 = -w / 2 + m, x1 = w / 2 - m, y0 = .03, y1 = h - .028;
  win.moveTo(x0 + rr, y0); win.lineTo(x1 - rr, y0); win.quadraticCurveTo(x1, y0, x1, y0 + rr); win.lineTo(x1, y1 - rr); win.quadraticCurveTo(x1, y1, x1 - rr, y1);
  win.lineTo(x0 + rr, y1); win.quadraticCurveTo(x0, y1, x0, y1 - rr); win.lineTo(x0, y0 + rr); win.quadraticCurveTo(x0, y0, x0 + rr, y0);
  face.holes.push(win);
  const front = new THREE.Mesh(new THREE.ExtrudeGeometry(face, { depth: wall, bevelEnabled: true, bevelThickness: .0015, bevelSize: .0015, bevelSegments: 2 }), woodMat);
  front.position.z = d / 2 - wall; front.castShadow = front.receiveShadow = true;
  cubby.add(front);
  root.add(cubby);
  cubby.updateMatrixWorld(true);

  // ── standing places in the cubby, and a plain spine for each book while it waits there
  const slots = BOOKS.map((o, i) => {
    const T = o.wrap === 'under' ? o.t + .003 : o.t, H = o.h + .008;
    const x = -w / 2 + wall + .016 + i * .058;
    const zc = d / 2 - wall - .006 - o.w / 2;
    // book frame → cubby: its height up, its spine to the window, its back cover to the left
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
      new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0)));
    const local = new THREE.Object3D(); local.position.set(x + T / 2, wall + H / 2 + .001, zc); local.quaternion.copy(q);
    cubby.add(local); local.updateMatrixWorld(true);
    const pose = { p: local.getWorldPosition(new THREE.Vector3()), q: local.getWorldQuaternion(new THREE.Quaternion()) };
    cubby.remove(local);
    const spine = new THREE.Mesh(new THREE.BoxGeometry(T, H, o.w + o.t / 2),
      new THREE.MeshStandardMaterial({ color: o.color, roughness: .45, bumpMap: texture(o.relief, { color: false, repeat: [3, 3] }), bumpScale: 1.2,
        ...(o.map ? { map: texture(o.map), bumpScale: .3, roughness: .9 } : {}) }));
    spine.position.set(x + T / 2 - T / 2, wall + H / 2 + .001, zc);
    spine.castShadow = spine.receiveShadow = true;
    spine.userData.slot = i;
    cubby.add(spine);
    return { pose, spine };
  });

  // ── books on the desk
  const onDesk = [];   // { i, book, spot, open, openTo, anim }
  const deskPose = (spot) => ({ p: new THREE.Vector3(spot.x, TOP_Y, spot.z), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, spot.ry, 0)) });

  function dispose(obj) {
    obj.traverse((o) => {
      o.geometry?.dispose();
      for (const mat of [].concat(o.material || [])) {
        if (mat.userData.shared) continue;
        for (const v of Object.values(mat)) if (v?.isTexture) v.dispose();
        mat.dispose();
      }
    });
  }

  function pull(i, animate = true) {
    if (onDesk.some((e) => e.i === i)) return;
    if (onDesk.filter((e) => !e.leaving).length >= MAX_ON_DESK) sendBack(onDesk.find((e) => !e.leaving));
    const taken = new Set(onDesk.filter((e) => !e.leaving).map((e) => e.spot));
    const spot = SPOTS.find((s) => !taken.has(s));
    const book = travelerNotebook(BOOKS[i]);
    const entry = { i, book, spot, open: 0, openTo: 0, anim: null, leaving: false };
    book.userData.entry = entry;
    slots[i].spine.visible = false;
    const to = deskPose(spot);
    if (animate) { book.position.copy(slots[i].pose.p); book.quaternion.copy(slots[i].pose.q); entry.anim = { from: slots[i].pose, to, t: 0 }; }
    else { book.position.copy(to.p); book.quaternion.copy(to.q); }
    root.add(book);
    onDesk.push(entry);
    wake();
  }

  function sendBack(entry) {
    entry.leaving = true; entry.openTo = 0;
    entry.anim = { from: { p: entry.book.position.clone(), q: entry.book.quaternion.clone() }, to: slots[entry.i].pose, t: 0, wait: entry.open > .01 ? .9 : 0,
      done: () => { root.remove(entry.book); dispose(entry.book); slots[entry.i].spine.visible = true; onDesk.splice(onDesk.indexOf(entry), 1); } };
    wake();
  }

  function zoomOn(entry) {
    const { book } = entry, ud = book.userData;
    const c = book.localToWorld(new THREE.Vector3(entry.openTo ? ud.x0 : 0, ud.T, 0));
    const dir = new THREE.Vector3(0, .32, .2);
    glideTo(c.clone().add(dir), c);
  }

  // a click is a press and release without dragging the view
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let down = null;
  canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const r = canvas.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const targets = [...slots.map((s) => s.spine).filter((s) => s.visible), ...onDesk.filter((e) => !e.leaving && !e.anim).map((e) => e.book)];
    const hit = ray.intersectObjects(targets, true)[0];
    if (!hit) return;
    let o = hit.object;
    if (o.userData.slot !== undefined) { pull(o.userData.slot); return; }
    while (o && !o.userData.entry) o = o.parent;
    if (!o) return;
    const entry = o.userData.entry, ud = o.userData, x = o.worldToLocal(hit.point.clone()).x;
    if (entry.openTo) {
      if (x < ud.x0 - .01 || x > ud.xRight - .022) entry.openTo = 0; else zoomOn(entry);
    } else if (x > ud.xRight - .022) entry.openTo = 1;
    else if (x < ud.x0 + .006) sendBack(entry);
    else zoomOn(entry);
    wake();
  });

  // start with two books out
  pull(0, false); pull(1, false);

  /** Moves things on; true while anything is still moving. */
  function update(dt) {
    let moving = false;
    for (const e of [...onDesk]) {
      if (e.open !== e.openTo) {
        e.open = e.openTo > e.open ? Math.min(e.openTo, e.open + dt / 1.1) : Math.max(e.openTo, e.open - dt / 1.1);
        e.book.userData.setOpen(e.open); moving = true;
      }
      const a = e.anim;
      if (!a) continue;
      moving = true;
      if (a.wait > 0) { a.wait -= dt; continue; }
      a.t = Math.min(1, a.t + dt / .9);
      const k = a.t * a.t * (3 - 2 * a.t);
      e.book.position.lerpVectors(a.from.p, a.to.p, k);
      e.book.position.y += Math.sin(Math.PI * k) * .12;      // lifted on the way
      e.book.quaternion.slerpQuaternions(a.from.q, a.to.q, k);
      if (a.t >= 1) { e.anim = null; a.done?.(); }
    }
    return moving;
  }
  return { update, pull };
}
