// The desk calendar: a felt-covered board with the month sheet on it, a wire spiral along the top.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { texture, canvasTexture, FONT, toArabic } from '../materials.js';
import { TOP_Y } from './table.js';

const BOARD = { w: 0.42, d: 0.3, t: 0.008 };
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

export function calendar(today = new Date()) {
  const group = new THREE.Group();
  group.name = 'calendar';
  group.position.set(0.36, TOP_Y, 0.08);
  group.rotation.y = -0.04;

  const felt = new THREE.MeshStandardMaterial({ map: texture('felt.webp', { repeat: [2, 1.5] }), color: 0x3c4a40, roughness: 1 });
  const board = new THREE.Mesh(new RoundedBoxGeometry(BOARD.w, BOARD.t, BOARD.d, 3, .003), felt);
  board.position.y = BOARD.t / 2;
  board.castShadow = board.receiveShadow = true;
  group.add(board);

  // the month sheet and a few sheets under it
  const sheetW = BOARD.w - .03, sheetD = BOARD.d - .035;
  const under = new THREE.Mesh(new THREE.BoxGeometry(sheetW, .003, sheetD), new THREE.MeshStandardMaterial({ color: 0xeee6d4, roughness: .95 }));
  under.position.set(0, BOARD.t + .0015, .006);
  under.castShadow = under.receiveShadow = true;
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(sheetW, sheetD), new THREE.MeshStandardMaterial({ map: monthTexture(today), roughness: .9 }));
  sheet.rotation.x = -Math.PI / 2;
  sheet.position.set(0, BOARD.t + .0031, .006);
  sheet.receiveShadow = true;
  group.add(under, sheet);

  // wire spiral along the top edge
  const wire = new THREE.MeshStandardMaterial({ color: 0xb49a6a, metalness: 1, roughness: .3 });
  const loop = new THREE.TorusGeometry(.007, .0011, 8, 24);
  const n = 22, loops = new THREE.InstancedMesh(loop, wire, n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
  for (let i = 0; i < n; i++) {
    m.compose(new THREE.Vector3(-sheetW / 2 + .012 + i * (sheetW - .024) / (n - 1), BOARD.t + .005, -sheetD / 2 + .006), q, new THREE.Vector3(1, 1, 1));
    loops.setMatrixAt(i, m);
  }
  loops.castShadow = true;
  group.add(loops);
  return group;
}

/** The month as a vector sheet: Arabic month and year, weekday heads, the day grid, today ringed. */
function monthTexture(today) {
  return canvasTexture(1400, 1000, (ctx, w, h) => {
    ctx.fillStyle = '#f7f1e4'; ctx.fillRect(0, 0, w, h);
    const y0 = today.getFullYear(), m0 = today.getMonth();
    ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.fillStyle = '#5c4a36';
    ctx.font = `700 64px ${FONT}`; ctx.fillText(MONTHS[m0], w - 70, 110);
    const monthWidth = ctx.measureText(MONTHS[m0]).width;
    ctx.font = `400 40px ${FONT}`; ctx.fillStyle = '#8b7760'; ctx.fillText(toArabic(y0), w - 70 - monthWidth - 28, 110);
    const heads = ['السبت', 'الجمعة', 'الخميس', 'الأربعاء', 'الثلاثاء', 'الاثنين', 'الأحد'];   // right to left
    const gx = 60, gy = 170, cw = (w - 120) / 7, ch = (h - gy - 50) / 6;
    ctx.textAlign = 'center'; ctx.font = `600 30px ${FONT}`; ctx.fillStyle = '#8b7760';
    heads.forEach((d, i) => ctx.fillText(d, gx + cw * i + cw / 2, gy - 20));
    const first = new Date(y0, m0, 1).getDay(), days = new Date(y0, m0 + 1, 0).getDate();
    ctx.strokeStyle = 'rgba(120,95,70,.25)'; ctx.lineWidth = 2;
    for (let d = 1; d <= days; d++) {
      const slot = first + d - 1, col = 6 - (slot % 7), row = Math.floor(slot / 7);
      const x = gx + col * cw, y = gy + row * ch;
      ctx.strokeRect(x + 6, y + 6, cw - 12, ch - 12);
      ctx.fillStyle = '#4a3c2c'; ctx.font = `700 40px ${FONT}`; ctx.textAlign = 'right';
      ctx.fillText(toArabic(d), x + cw - 22, y + 54);
      if (d === today.getDate()) { ctx.strokeStyle = '#8b2f25'; ctx.lineWidth = 5; ctx.strokeRect(x + 10, y + 10, cw - 20, ch - 20); ctx.strokeStyle = 'rgba(120,95,70,.25)'; ctx.lineWidth = 2; }
    }
  });
}
