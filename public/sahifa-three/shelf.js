// The notebooks' cubby: a little wooden box at the back left of the desk with a window cut in its front. The books
// wait in it standing, spines out; at most two lie on the desk at a time (a third sends the oldest back), so the
// scene stays light. Only the books on the desk are built in full; the ones in the cubby are plain spines.
//   click a spine in the cubby  → the book comes out to the desk
//   click the middle of a book  → the camera comes close to it
//   click its right edge        → it opens; open, the right edge turns a page on and the left edge turns one back
//                                 (back past the first page closes it)
//   click its spine (left edge) → it goes back to the cubby
// The books are Lama's own packs (books/): each one's rig builds and animates it.
import * as THREE from 'three';
import { texture } from './materials.js';
import { TOP_Y } from './models/table.js';
import { heartCharm, GOLD } from './models/travelers.js';
import { PACKS, SCALE, spec, buildPack, texUrl } from './books/packs.js';

const CUBBY = { x: -.6, z: -.27, ry: .25, w: .3, d: .23, h: .3, wall: .012 };
const SPOTS = [{ x: -.6, z: .02, ry: -.3 }, { x: -.3, z: -.24, ry: .12 }];
const MAX_ON_DESK = 2;

export async function bookShelf({ scene, camera, canvas, glideTo, wake, anisotropy = 8 }) {
  const root = new THREE.Group();
  root.name = 'book-shelf';
  scene.add(root);

  // ── the cubby
  const cubby = new THREE.Group();
  cubby.position.set(CUBBY.x, TOP_Y, CUBBY.z); cubby.rotation.y = CUBBY.ry;
  const woodMat = new THREE.MeshStandardMaterial({ map: texture('wood.webp', { repeat: [3, 3], mirror: true }), color: 0xb89b7c, roughness: .55 });
  const { w, d, h, wall } = CUBBY;
  const board = (sx, sy, sz, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), woodMat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; cubby.add(m); };
  board(w, wall, d, 0, wall / 2, 0);
  board(w, wall, d, 0, h - wall / 2, 0);
  board(wall, h, d, -w / 2 + wall / 2, h / 2, 0);
  board(wall, h, d, w / 2 - wall / 2, h / 2, 0);
  board(w, h, wall, 0, h / 2, -d / 2 + wall / 2);
  const face = new THREE.Shape(); face.moveTo(-w / 2, 0); face.lineTo(w / 2, 0); face.lineTo(w / 2, h); face.lineTo(-w / 2, h); face.closePath();
  const win = new THREE.Path(), m = .022, rr = .012, x0 = -w / 2 + m, x1 = w / 2 - m, y0 = .03, y1 = h - .028;
  win.moveTo(x0 + rr, y0); win.lineTo(x1 - rr, y0); win.quadraticCurveTo(x1, y0, x1, y0 + rr); win.lineTo(x1, y1 - rr); win.quadraticCurveTo(x1, y1, x1 - rr, y1);
  win.lineTo(x0 + rr, y1); win.quadraticCurveTo(x0, y1, x0, y1 - rr); win.lineTo(x0, y0 + rr); win.quadraticCurveTo(x0, y0, x0 + rr, y0);
  face.holes.push(win);
  const front = new THREE.Mesh(new THREE.ExtrudeGeometry(face, { depth: wall, bevelEnabled: true, bevelThickness: .0015, bevelSize: .0015, bevelSegments: 2 }), woodMat);
  front.position.z = d / 2 - wall; front.castShadow = front.receiveShadow = true;
  cubby.add(front);
  root.add(cubby);

  // ── a plain spine in the cubby for each pack while it waits there (its own cover picture)
  const specs = await Promise.all(PACKS.map(spec));
  const dims = specs.map((sp) => {
    const dm = sp.dimensions;
    return dm.wingWidth ? { t: dm.spineWidth * SCALE * 1.4, H: dm.depth * SCALE, W: dm.wingWidth * SCALE } : { t: dm.height * SCALE, H: dm.depth * SCALE, W: dm.width * SCALE };
  });
  let cursor = -w / 2 + wall + .014;
  const slots = PACKS.map((pack, i) => {
    const { t, H, W } = dims[i];
    const x = cursor + t / 2; cursor += t + .012;
    const zc = d / 2 - wall - .008 - W / 2;
    const map = new THREE.TextureLoader().load(texUrl(pack, 'cover-albedo'));
    map.colorSpace = THREE.SRGBColorSpace;
    const spine = new THREE.Mesh(new THREE.BoxGeometry(t, H, W), new THREE.MeshStandardMaterial({ map, roughness: .7 }));
    spine.position.set(x, wall + H / 2 + .001, zc);
    spine.castShadow = spine.receiveShadow = true;
    spine.userData.slot = i;
    cubby.add(spine);
    return { spine, x, zc };
  });
  cubby.updateMatrixWorld(true);

  // a book's own frame, measured closed: x across (spine at −x), y up from the desk, z its height
  const boundsOf = (group) => {
    const keep = [group.position.clone(), group.quaternion.clone()];
    group.position.set(0, 0, 0); group.quaternion.identity(); group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(group);
    group.position.copy(keep[0]); group.quaternion.copy(keep[1]); group.updateMatrixWorld(true);
    return box;
  };
  // standing in the cubby: height up, spine to the window, back cover to the left
  const STAND = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0)));
  const standPose = (i, box) => {
    const sl = slots[i], o = new THREE.Object3D();
    // the box's spine side (min.x) faces the window, its base (min.y) the left wall, its bottom (min.z) the floor
    const c = new THREE.Vector3(-(box.min.x + box.max.x) / 2, 0, -(box.min.z + box.max.z) / 2);   // book frame offset to centre
    o.quaternion.copy(STAND);
    const off = c.clone().applyQuaternion(STAND);
    o.position.set(sl.x - (box.max.y - box.min.y) / 2, wall + .001 + (box.max.z - box.min.z) / 2, sl.zc).add(off);
    cubby.add(o); o.updateMatrixWorld(true);
    const pose = { p: o.getWorldPosition(new THREE.Vector3()), q: o.getWorldQuaternion(new THREE.Quaternion()) };
    cubby.remove(o);
    return pose;
  };

  // ── books on the desk
  const onDesk = [];   // { i, book, rig, spot, open, anim, leaving, busy }
  const deskPose = (spot, box) => ({
    p: new THREE.Vector3(-(box.min.x + box.max.x) / 2, 0, -(box.min.z + box.max.z) / 2).applyAxisAngle(new THREE.Vector3(0, 1, 0), spot.ry).add(new THREE.Vector3(spot.x, TOP_Y, spot.z)),
    q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, spot.ry, 0)),
  });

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

  async function pull(i, animate = true) {
    if (onDesk.some((e) => e.i === i)) return;
    if (onDesk.filter((e) => !e.leaving).length >= MAX_ON_DESK) sendBack(onDesk.find((e) => !e.leaving));
    const taken = new Set(onDesk.filter((e) => !e.leaving).map((e) => e.spot));
    const spot = SPOTS.find((s2) => !taken.has(s2));
    const entry = { i, spot, leaving: false, anim: null, busy: 0 };
    onDesk.push(entry);
    const { rig, group } = await buildPack(PACKS[i], anisotropy);
    rig.close(); for (let k = 0; k < 120; k++) rig.update(.05);   // every book comes out closed
    const box = boundsOf(group);
    // a pink stitched-leather heart beside the spine, on every book
    group.add(heartCharm(new THREE.Vector3(box.min.x + .026, .005, box.min.z + .012), GOLD));
    Object.assign(entry, { rig, book: group, box, stand: standPose(i, box) });
    group.userData.entry = entry;
    slots[i].spine.visible = false;
    const to = deskPose(spot, box);
    if (animate) { group.position.copy(entry.stand.p); group.quaternion.copy(entry.stand.q); entry.anim = { from: entry.stand, to, t: 0 }; }
    else { group.position.copy(to.p); group.quaternion.copy(to.q); }
    root.add(group);
    wake();
  }

  function sendBack(entry) {
    if (!entry.book) return;
    entry.leaving = true;
    const open = entry.rig.getState().open;
    entry.rig.close(); entry.busy = 1.2;
    entry.anim = { from: { p: entry.book.position.clone(), q: entry.book.quaternion.clone() }, to: entry.stand, t: 0, wait: open ? 1 : 0,
      done: () => { root.remove(entry.book); entry.rig.dispose?.(); dispose(entry.book); slots[entry.i].spine.visible = true; onDesk.splice(onDesk.indexOf(entry), 1); } };
    wake();
  }

  function zoomOn(entry) {
    const b = boundsOf(entry.book), c = entry.book.localToWorld(b.getCenter(new THREE.Vector3()));
    glideTo(c.clone().add(new THREE.Vector3(0, .34, .22)), c);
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
    const targets = [...slots.map((s2) => s2.spine).filter((s2) => s2.visible), ...onDesk.filter((e2) => e2.book && !e2.leaving && !e2.anim).map((e2) => e2.book)];
    const hit = ray.intersectObjects(targets, true)[0];
    if (!hit) return;
    let o = hit.object;
    if (o.userData.slot !== undefined) { pull(o.userData.slot); return; }
    while (o && !o.userData.entry) o = o.parent;
    if (!o) return;
    const entry = o.userData.entry, b = boundsOf(o), x = o.worldToLocal(hit.point.clone()).x;
    const f = (x - b.min.x) / (b.max.x - b.min.x);   // 0 at the left edge … 1 at the right edge
    const open = entry.rig.getState().open;
    if (!open) { if (f > .8) entry.rig.open(); else if (f < .14) sendBack(entry); else zoomOn(entry); }
    else if (f > .75) entry.rig.flipNext();
    else if (f < .25) entry.rig.flipPrev();
    else zoomOn(entry);
    entry.busy = 1.4;
    wake();
  });

  // start with two books out
  await Promise.all([pull(0, false), pull(1, false)]);

  /** Moves things on; true while anything is still moving. */
  function update(dt) {
    let moving = false;
    for (const e of [...onDesk]) {
      if (!e.book) { moving = true; continue; }
      if (e.busy > 0) { e.rig.update(dt); e.busy -= dt; moving = true; }
      const a = e.anim;
      if (!a) continue;
      moving = true;
      if (a.wait > 0) { a.wait -= dt; continue; }
      a.t = Math.min(1, a.t + dt / .9);
      const k = a.t * a.t * (3 - 2 * a.t);
      e.book.position.lerpVectors(a.from.p, a.to.p, k);
      e.book.position.y += Math.sin(Math.PI * k) * .12;
      e.book.quaternion.slerpQuaternions(a.from.q, a.to.q, k);
      if (a.t >= 1) { e.anim = null; a.done?.(); }
    }
    return moving;
  }
  return { update, pull };
}
