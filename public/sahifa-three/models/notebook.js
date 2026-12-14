// The ring binder, open on the desk: a 3D leather cover (two boards, a spine, saddle stitches, a strap) with
// six rings; the pages are drawn as a vector picture with a soft fake depth (curl light near the rings).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, noiseTexture, FONT, toArabic } from '../materials.js';
import { TOP_Y } from './table.js';

const PANEL = { w: 0.2, d: 0.27, t: 0.006 };
const SPINE = 0.026;

export function notebook({ title = 'الأحداث اليومية', date = new Date() } = {}) {
  const group = new THREE.Group();
  group.name = 'notebook';
  group.position.set(-0.26, TOP_Y, 0.1);
  group.rotation.y = 0.05;

  const grain = noiseTexture(256, 24, 7);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(3, 3);
  const leather = new THREE.MeshPhysicalMaterial({ color: 0x5b3626, roughness: .72, bumpMap: grain, bumpScale: 1.5, sheen: .4, sheenColor: 0x8a5a40 });
  const thread = new THREE.MeshStandardMaterial({ color: 0xd8c3a0, roughness: .9 });

  // the two boards and the spine between them
  for (const side of [-1, 1]) {
    const panel = new THREE.Mesh(new RoundedBoxGeometry(PANEL.w, PANEL.t, PANEL.d, 3, .003), leather);
    panel.position.set(side * (SPINE / 2 + PANEL.w / 2), PANEL.t / 2, 0);
    panel.castShadow = panel.receiveShadow = true;
    group.add(panel);
    group.add(stitches(side * (SPINE / 2 + PANEL.w / 2), PANEL.t + .0004, PANEL.w - .016, PANEL.d - .016, thread));
  }
  const spine = new THREE.Mesh(new RoundedBoxGeometry(SPINE + .004, PANEL.t * .8, PANEL.d, 2, .002), leather);
  spine.position.y = PANEL.t * .4;
  spine.receiveShadow = true;
  group.add(spine);

  // pocket on the left board
  const pocket = new THREE.Mesh(new RoundedBoxGeometry(PANEL.w - .03, .004, PANEL.d * .45, 2, .0018), leather);
  pocket.position.set(-(SPINE / 2 + PANEL.w / 2), PANEL.t + .002, PANEL.d * .2);
  pocket.castShadow = pocket.receiveShadow = true;
  group.add(pocket);
  group.add(stitches(pocket.position.x, PANEL.t + .0042, PANEL.w - .04, PANEL.d * .45 - .01, thread, 40));

  // strap with a brass snap, off the right board
  const strap = new THREE.Mesh(new RoundedBoxGeometry(.06, .005, .035, 2, .002), leather);
  strap.position.set(SPINE / 2 + PANEL.w + .02, PANEL.t + .003, 0);
  strap.castShadow = true;
  const snap = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .003, 24), new THREE.MeshStandardMaterial({ color: 0xb08d57, metalness: 1, roughness: .3 }));
  snap.position.set(.012, .004, 0);
  strap.add(snap);
  group.add(strap);

  // the pages: a stack on the right board, its top sheet drawn as a page
  const stackH = .012;
  const paperSide = new THREE.MeshStandardMaterial({ map: paperEdgeTexture(), roughness: .95 });
  const paperTop = new THREE.MeshStandardMaterial({ map: pageTexture(title, date), roughness: .9 });
  const stack = new THREE.Mesh(new THREE.BoxGeometry(PANEL.w - .022, stackH, PANEL.d - .02),
    [paperSide, paperSide, paperTop, paperSide, paperSide, paperSide]);
  stack.position.set(SPINE / 2 + PANEL.w / 2 + .004, PANEL.t + stackH / 2, 0);
  stack.castShadow = stack.receiveShadow = true;
  group.add(stack);

  // six rings over the spine
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xc9c2b6, metalness: 1, roughness: .25 });
  const ring = new THREE.TorusGeometry(.016, .0022, 10, 32, Math.PI);
  for (let i = 0; i < 6; i++) {
    const r = new THREE.Mesh(ring, ringMat);
    const z = (i < 3 ? -1 : 1) * (.03 + (i % 3) * .022);
    r.position.set(0, PANEL.t + .002, z);
    r.castShadow = true;
    group.add(r);
  }

  // a pen in the pocket's gutter
  group.add(pen());
  return group;
}

function stitches(cx, y, w, d, material, perSide = 0) {
  const geo = new THREE.CapsuleGeometry(.0007, .004, 2, 6);
  geo.rotateZ(Math.PI / 2);
  const per = perSide || 26, count = per * 4, mesh = new THREE.InstancedMesh(geo, material, count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  let k = 0;
  for (const [x0, z0, x1, z1] of [[-w / 2, -d / 2, w / 2, -d / 2], [w / 2, -d / 2, w / 2, d / 2], [w / 2, d / 2, -w / 2, d / 2], [-w / 2, d / 2, -w / 2, -d / 2]]) {
    q.setFromAxisAngle(up, -Math.atan2(z1 - z0, x1 - x0));
    for (let i = 0; i < per; i++) {
      const t = (i + .5) / per;
      m.compose(new THREE.Vector3(cx + x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t), q, one);
      mesh.setMatrixAt(k++, m);
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

function pen() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(.0045, .0045, .14, 20), new THREE.MeshStandardMaterial({ color: 0x1f2a36, roughness: .35, metalness: .2 }));
  const tip = new THREE.Mesh(new THREE.ConeGeometry(.0045, .014, 20), new THREE.MeshStandardMaterial({ color: 0xc9a86a, metalness: 1, roughness: .3 }));
  tip.position.y = -.077; tip.rotation.x = Math.PI;
  const clip = new THREE.Mesh(new THREE.BoxGeometry(.0015, .05, .002), tip.material);
  clip.position.set(0, .04, .005);
  g.add(body, tip, clip);
  g.rotation.set(Math.PI / 2, 0, 0);
  g.position.set(-(SPINE / 2 + 0.03), PANEL.t + .006, .02);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

/** The top page as a vector picture: margin, title, date, ruled lines, a few entries; light falls off toward the rings. */
function pageTexture(title, date) {
  return canvasTexture(1024, 1408, (ctx, w, h) => {
    ctx.fillStyle = '#f8f3e8'; ctx.fillRect(0, 0, w, h);
    const curl = ctx.createLinearGradient(0, 0, w * .16, 0);   // the page dips into the rings on its left
    curl.addColorStop(0, 'rgba(90,70,50,.22)'); curl.addColorStop(1, 'rgba(90,70,50,0)');
    ctx.fillStyle = curl; ctx.fillRect(0, 0, w * .16, h);
    for (let i = 0; i < 6; i++) {   // punched holes
      const y = h / 2 + (i < 3 ? -1 : 1) * (h * (.11 + (i % 3) * .081));
      ctx.fillStyle = '#d9cfbd'; ctx.beginPath(); ctx.arc(46, y, 15, 0, Math.PI * 2); ctx.fill();
    }
    ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.fillStyle = '#3d3226';
    ctx.font = `700 64px ${FONT}`; ctx.fillText(title, w - 80, 150);
    const days = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    const months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    ctx.font = `400 36px ${FONT}`; ctx.fillStyle = '#7a6a55';
    ctx.fillText(`${days[date.getDay()]}، ${toArabic(date.getDate())} ${months[date.getMonth()]}`, w - 80, 215);
    ctx.strokeStyle = 'rgba(110,140,170,.35)'; ctx.lineWidth = 2;
    for (let y = 290; y < h - 70; y += 62) { ctx.beginPath(); ctx.moveTo(120, y); ctx.lineTo(w - 60, y); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(190,80,70,.35)'; ctx.beginPath(); ctx.moveTo(w - 110, 250); ctx.lineTo(w - 110, h - 60); ctx.stroke();
    ctx.font = `600 38px ${FONT}`; ctx.fillStyle = '#4a3c2c';
    ['أذكار الصباح', 'أذكار المساء', 'ختمة القرآن'].forEach((t, i) => {
      const y = 342 + i * 124;
      ctx.fillText(t, w - 140, y);
      ctx.strokeStyle = '#8b6f47'; ctx.lineWidth = 3; ctx.strokeRect(w - 128 + 18, y - 30, 30, 30);
    });
  });
}

function paperEdgeTexture() {
  return canvasTexture(64, 256, (ctx, w, h) => {
    ctx.fillStyle = '#efe7d6'; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) { ctx.fillStyle = y % 6 ? 'rgba(120,100,80,.10)' : 'rgba(255,255,255,.25)'; ctx.fillRect(0, y, w, 1); }
  });
}
