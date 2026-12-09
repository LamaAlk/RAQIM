/* «مولّد الكتب» — the whole book: covers, page block, binding, elastic and corners (millimetres, Z up).
 * Two ways a book is made here:
 *  · boards — a single-cover layout becomes two boards (her relief on the outside of each), a page block between
 *    them and one of the binding types from her chart;
 *  · wrap   — one of her unfolded (dissected) layouts folds at its fold lines around the page block: back, spine,
 *    front, and the closure over the fore edge onto the front, with its rivets, snaps and holes where they land.
 * Rules (her sheets): sheets = pages/2 · caliper = gsm×bulk/1000 · block = sheets×caliper · total = block + 2×board ·
 * with a target thickness T: caliper = (T−2b)/sheets · spiral: hole margin m, R ≥ T/2 + clearance, ring centre
 * x = hole − √(R²−(T/2)²), z = T/2, pitch 3:1 = 8.47 / 2:1 = 12.7 (coil 4:1 = 6.35, comb 14.3), count =
 * ⌊(span − 2·max(6, p/2))/p⌋ + 1 centred · cased spine: half annulus Ro = T/2, Ri = Ro − board · page block
 * W − square, H − 2·square, radius − square · rounding & backing: convex spine ↔ concave fore edge, same sagitta ·
 * elastic: x = fore − (inset + w/2), a loop around the section · corners: legs s along the outline, thickness t. */
import * as THREE from 'three';

export const BINDINGS = [
  ['spiral', 'سلك حلزوني (Wire spiral)'], ['wireo', 'سلك مزدوج (Wire-O)'], ['coil', 'حلزون بلاستيك (Coil)'], ['comb', 'مشط بلاستيك (Comb)'],
  ['cased', 'كعب مستدير مقوّى (Cased)'], ['perfect', 'لصق حراري بكعب مسطّح (Perfect)'], ['saddle', 'دبوس على الطيّة (Saddle stitch)'],
  ['square', 'كعب مربّع بدبابيس (Square fold)'], ['velo', 'شريط Velo مثبّت'], ['tape', 'شريط ملفوف على الكعب (Tape)'],
  ['thermal', 'شريط حراري بعنوان على الكعب'], ['side', 'دبوس جانبي (Side staple)'], ['binder', 'ملف بثلاث حلقات (3-hole binder)'],
];
export const PRESETS = {
  wl: { name: 'Weekly Large', w: 220, h: 254, T: 28, pages: 200, gsm: 120, binding: 'spiral', radius: 8 },
  wm: { name: 'Weekly Medium', w: 165, h: 200, T: 35, pages: 200, gsm: 120, binding: 'cased', radius: 8 },
  dpp: { name: 'Day per page', w: 150, h: 200, T: 35, pages: 384, gsm: 90, binding: 'spiral', radius: 8 },
};
export const bookDefaults = () => ({ preset: 'wl', binding: 'spiral', pages: 200, gsm: 120, bulk: 1.15, board: 2.5, target: 28, pitch: '3:1', square: 3,
  title: 'مسطور', elastic: true, elasticW: 8, elasticInset: 18, elasticColor: '#2b2623', corners: true, cornerS: 22, cornerT: 0.6,
  paperColor: '#f4efe3', metalColor: '#c9c6c0', rings: true });

/** her paper rules → sheets, caliper, block and total thickness */
export function paperOf(B, board) {
  const sheets = Math.max(1, Math.ceil(B.pages / 2));
  let caliper = B.gsm * B.bulk / 1000;
  if (B.target > 2 * board + 1) caliper = (B.target - 2 * board) / sheets;
  const block = sheets * caliper;
  return { sheets, caliper, block, total: block + 2 * board, fromTarget: B.target > 2 * board + 1 };
}

// ── small builders ───────────────────────────────────────────────────────────
const box = (x0, x1, y0, y1, z0, z1, m) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); const o = new THREE.Mesh(g, m); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return o; };
/** a flat band (width w across `side`, thickness t) swept along a path of points with in-plane normals */
function ribbon(pts, side, w, t, m, closed = true) {
  const n = pts.length, pos = [], idx = [], s = side.clone().normalize();
  for (let i = 0; i < n; i++) {
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
    const tan = (closed || (i > 0 && i < n - 1)) ? b.clone().sub(a) : (i === 0 ? pts[1].clone().sub(pts[0]) : pts[n - 1].clone().sub(pts[n - 2]));
    const nr = new THREE.Vector3().crossVectors(s, tan).normalize();
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = pts[i].clone().addScaledVector(s, u * w / 2).addScaledVector(nr, v * t / 2); pos.push(q.x, q.y, q.z); }
  }
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) { const a = i * 4, b = ((i + 1) % n) * 4; for (let k = 0; k < 4; k++) { const k2 = (k + 1) % 4; idx.push(a + k, b + k, b + k2, a + k, b + k2, a + k2); } }
  if (!closed) { idx.push(0, 2, 1, 0, 3, 2); const e = (n - 1) * 4; idx.push(e, e + 1, e + 2, e, e + 2, e + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, m);
}
/** a rounded rectangle path in the (y, z) plane at x */
function loopYZ(x, y0, y1, z0, z1, r, n = 10) {
  const P = [], c = [[y1 - r, z1 - r, 0], [y0 + r, z1 - r, Math.PI / 2], [y0 + r, z0 + r, Math.PI], [y1 - r, z0 + r, Math.PI * 1.5]];
  for (const [cy, cz, a0] of c) for (let i = 0; i <= n; i++) { const a = a0 + Math.PI / 2 * i / n; P.push(new THREE.Vector3(x, cy + r * Math.cos(a), cz + r * Math.sin(a))); }
  return P;
}
/** hardware on a surface point p with outward normal nr: rivet (dome), snap (cap with a ring), hole (eyelet) */
function hardware(type, r, p, nr, metal, dark) {
  const g = new THREE.Group();
  if (type === 'rivet') { const d = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), metal); d.scale.y = 0.45; g.add(d); }
  else if (type === 'snap') {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1.1, 32), metal); cap.position.y = 0.55; g.add(cap);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(r * 0.92, 32, 10, 0, Math.PI * 2, 0, Math.PI / 2), metal); dome.scale.y = 0.28; dome.position.y = 1.1; g.add(dome);
  } else {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r + 0.7, 0.75, 10, 32), metal); ring.rotation.x = Math.PI / 2; ring.position.y = 0.3; g.add(ring);
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.4, 24), dark); hole.position.y = 0.05; g.add(hole);
  }
  g.position.copy(p); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nr.clone().normalize());
  return g;
}
/** paper edges: fine lines a caliper apart */
function edgeTexture(color, caliper) {
  const c = document.createElement('canvas'); c.width = 8; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = color; x.fillRect(0, 0, 8, 256);
  for (let y = 0; y < 256; y += 2) { x.fillStyle = `rgba(80,60,40,${0.06 + 0.08 * Math.random()})`; x.fillRect(0, y, 8, 1); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.userData.mmPerRepeat = 128 * Math.max(0.05, caliper); return t;
}
/** the page block: a rounded rectangle extruded through the block; rounding & backing bends it (sag mm) */
function pageBlock(pts, z0, z1, sag, mats) {
  const shape = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.2, z1 - z0), steps: sag ? 14 : 1, bevelEnabled: false, curveSegments: 6 });
  const P = g.attributes.position, uv = g.attributes.uv, mm = mats.edge.map.userData.mmPerRepeat;
  for (let i = 0; i < P.count; i++) {
    const z = P.getZ(i); P.setZ(i, z + z0);
    if (sag) { const t = (z / (z1 - z0)) * 2 - 1; P.setX(i, P.getX(i) - sag * (1 - t * t)); }
  }
  // the sides' v runs through the block (a line per sheet)
  for (let i = 0; i < P.count; i++) uv.setY(i, (P.getZ(i) - z0) / mm);
  g.computeVertexNormals();
  return new THREE.Mesh(g, [mats.paper, mats.edge]);
}
function inset(pts, d) {   // a rough inward offset of a convex-ish outline
  let cx = 0, cy = 0; for (const p of pts) { cx += p[0]; cy += p[1]; } cx /= pts.length; cy /= pts.length;
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n]; let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    let nx = ty, ny = -tx; if ((pts[i][0] - cx) * nx + (pts[i][1] - cy) * ny < 0) { nx = -nx; ny = -ny; }
    out.push([pts[i][0] - nx * d, pts[i][1] - ny * d]);
  }
  return out;
}
function bbox(pts) { const b = [1e9, 1e9, -1e9, -1e9]; for (const p of pts) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); } return b; }
function spineText(text, w, h) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.max(32, Math.round(1024 * w / h)); const x = c.getContext('2d');
  x.fillStyle = '#1d1a18'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#e7d3ae'; x.font = `600 ${Math.round(c.height * 0.55)}px "IBM Plex Sans Arabic",sans-serif`;
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'rtl'; x.fillText(text || '', c.width / 2, c.height / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ── boards: two covers, the block and a binding ─────────────────────────────
function boardsBook(o) {
  const { B, cover, outline, mats } = o, root = new THREE.Group(), b = cover.T;
  const P = paperOf(B, b), Tb = P.block, bx = bbox(outline), W = bx[2] - bx[0], H = bx[3] - bx[1], xs = bx[0], xf = bx[2];
  const binding = B.binding, sq = Math.max(0, B.square);
  const plate = binding === 'binder' ? 4 : 0;
  const total = Tb + 2 * b + plate;
  // covers: the bottom one mirrored so its relief faces down; the top one lifted onto the block
  const bottom = new THREE.Group(), top = new THREE.Group();
  for (const g of cover.geos) { bottom.add(new THREE.Mesh(g, mats.cover)); top.add(new THREE.Mesh(g, mats.cover)); }
  bottom.scale.z = -1; bottom.position.z = b; top.position.z = b + Tb + plate;
  bottom.name = 'back_cover'; top.name = 'front_cover'; root.add(bottom, top);
  // page block
  const blockPts = inset(outline, sq);
  const sag = binding === 'cased' ? Math.min(6, Tb * 0.12) : 0;
  const block = pageBlock(blockPts, b + plate + 0.15, b + plate + Tb - 0.15, sag, mats); block.name = 'pages'; root.add(block);
  const info = { ...P, total, W, H, holes: 0 };
  const zc = total / 2;
  const add = o2 => { root.add(o2); return o2; };
  // bindings
  if (binding === 'spiral' || binding === 'coil' || binding === 'wireo') {
    const p = binding === 'coil' ? 6.35 : (B.pitch === '2:1' ? 12.7 : 8.47), m = binding === 'coil' ? 4.5 : 6;
    const holeX = xs + m, R = total / 2 + (binding === 'coil' ? 2.2 : 2), cx = holeX - Math.sqrt(Math.max(0, R * R - (total / 2) ** 2));
    const n = Math.max(1, Math.floor((H - 2 * Math.max(6, p / 2)) / p) + 1), y0 = -(n - 1) * p / 2 + (bx[1] + bx[3]) / 2;
    info.holes = n; info.pitch = p; info.R = R;
    const wire = binding === 'coil' ? mats.coil : mats.metal, rw = binding === 'coil' ? 1.0 : 0.55;
    if (binding === 'wireo') {
      for (let i = 0; i < n; i++) for (const dy of [-1.6, 1.6]) { const t = new THREE.Mesh(new THREE.TorusGeometry(R, rw, 8, 48), wire); t.rotation.x = Math.PI / 2; t.position.set(cx, y0 + i * p + dy, zc); add(t); }
      for (let i = 0; i + 1 < n; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(rw, rw, p - 3.2, 8), wire); c.position.set(cx - R, y0 + i * p + p / 2, zc); add(c); }
    } else {
      const pts = [], steps = 28, a0 = -Math.PI;
      for (let k = 0; k <= n * steps; k++) { const th = a0 + 2 * Math.PI * k / steps; pts.push(new THREE.Vector3(cx + R * Math.cos(th), y0 - p / 2 + p * k / steps, zc + R * Math.sin(th))); }
      add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, rw, 8, false), wire));
    }
    for (let i = 0; i < n; i++) for (const z of [total + 0.02, -0.02]) { const h = new THREE.Mesh(new THREE.CylinderGeometry(binding === 'coil' ? 1.6 : 1.3, binding === 'coil' ? 1.6 : 1.3, 0.2, 16), mats.dark); h.rotation.x = Math.PI / 2; h.position.set(holeX, y0 + i * p, z); add(h); }
  } else if (binding === 'comb') {
    const p = 14.3, holeX = xs + 6, R = total / 2 + 3, cx = holeX - Math.sqrt(Math.max(0, R * R - (total / 2) ** 2));
    const n = Math.max(1, Math.floor((H - 2 * Math.max(6, p / 2)) / p) + 1), y0 = -(n - 1) * p / 2 + (bx[1] + bx[3]) / 2; info.holes = n; info.pitch = p;
    const back = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H - 6, 32, 1, true, Math.PI * 1.15, Math.PI * 0.7), mats.coil); back.position.set(cx, (bx[1] + bx[3]) / 2, zc); add(back);
    for (let i = 0; i < n; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(R, 0.7, 6, 40, Math.PI * 1.7), mats.coil); t.rotation.x = Math.PI / 2; t.rotateZ(-Math.PI * 0.85 + Math.PI); t.scale.set(1, 1, 3.4); t.position.set(cx, y0 + i * p, zc); add(t); }
  } else if (binding === 'cased') {
    const Ro = total / 2, Ri = Math.max(0.3, Ro - b), sh = new THREE.Shape();
    sh.absarc(0, 0, Ro, Math.PI / 2, Math.PI * 1.5, false); sh.lineTo(0, -Ri); sh.absarc(0, 0, Ri, Math.PI * 1.5, Math.PI / 2, true); sh.lineTo(0, Ro);
    const g = new THREE.ExtrudeGeometry(sh, { depth: H, bevelEnabled: false, curveSegments: 32 }); g.rotateX(Math.PI / 2); g.translate(xs + 1.5, bx[3], zc);
    add(new THREE.Mesh(g, mats.cover)).name = 'spine';
  } else if (binding === 'saddle') {
    const Ro = total / 2, sh = new THREE.Shape(); sh.absarc(0, 0, Ro, Math.PI / 2, Math.PI * 1.5, false); sh.lineTo(0, Ro - b); sh.absarc(0, 0, Ro - b, Math.PI * 1.5, Math.PI / 2, true);
    const g = new THREE.ExtrudeGeometry(sh, { depth: H, bevelEnabled: false, curveSegments: 32 }); g.rotateX(Math.PI / 2); g.translate(xs + 0.5, bx[3], zc); add(new THREE.Mesh(g, mats.cover)).name = 'fold';
    for (const y of [-H / 4, H / 4]) add(box(xs + 0.5 - Ro - 0.35, xs + 0.5 - Ro + 0.15, y - 6, y + 6, zc - 0.5, zc + 0.5, mats.metal));
  } else if (binding === 'perfect' || binding === 'square' || binding === 'side' || binding === 'tape' || binding === 'thermal') {
    const sp = add(box(xs - b, xs, bx[1] + 0.5, bx[3] - 0.5, 0, total, mats.cover)); sp.name = 'spine';
    if (binding === 'square') for (const y of [-H / 4, H / 4]) add(box(xs - b - 0.35, xs - b + 0.05, y - 6, y + 6, zc - 0.5, zc + 0.5, mats.metal));
    if (binding === 'side') for (const y of (H > 250 ? [-H / 3, 0, H / 3] : [-H / 4, H / 4])) { const zt = cover.topZ + b + Tb, zb = b - cover.topZ; add(box(xs + 7.5, xs + 8.5, y - 6, y + 6, zt, zt + 0.5, mats.metal)); add(box(xs + 7.5, xs + 8.5, y - 6, y + 6, zb - 0.5, zb, mats.metal)); }
    if (binding === 'tape' || binding === 'thermal') {
      const tw = 18, tt = 0.35, zt = b + Tb + cover.topZ, zb = b - cover.topZ, tm = binding === 'thermal' ? mats.tapeDark : mats.tape;
      let sm = tm; if (binding === 'thermal') { const map = spineText(B.title, zt - zb, H); map.center.set(0.5, 0.5); map.rotation = Math.PI / 2; sm = new THREE.MeshStandardMaterial({ map, roughness: 0.6 }); }
      add(box(xs - b - tt, xs - b, bx[1], bx[3], zb - tt, zt + tt, sm)).name = 'spine_tape';
      add(box(xs - b - tt, xs + tw, bx[1], bx[3], zt, zt + tt, tm)); add(box(xs - b - tt, xs + tw, bx[1], bx[3], zb - tt, zb, tm));
    }
  } else if (binding === 'velo') {
    for (const [z0, z1] of [[cover.topZ + b + Tb, cover.topZ + b + Tb + 3], [b - cover.topZ - 3, b - cover.topZ]]) add(box(xs + 2, xs + 26, bx[1] + 3, bx[3] - 3, z0, z1, mats.coil));
    const n = Math.max(2, Math.floor((H - 20) / 25.4) + 1); for (let i = 0; i < n; i++) { const y = -(n - 1) * 25.4 / 2 + i * 25.4; const pin = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.8, 16), mats.coil); pin.rotation.x = Math.PI / 2; pin.position.set(xs + 14, y, cover.topZ + b + Tb + 3.3); add(pin); }
  } else if (binding === 'binder') {
    add(box(xs - b, xs, bx[1], bx[3], 0, total, mats.cover)).name = 'spine';
    const rr = Tb / 2 + 4, holeX = xs + sq + 9.5, cx = holeX - Math.sqrt(Math.max(0, rr * rr - (Tb / 2) ** 2)), zr = b + plate + Tb / 2;
    for (const y of [-108, 0, 108]) if (Math.abs(y) < H / 2 - 12) { const t = new THREE.Mesh(new THREE.TorusGeometry(rr, 1.4, 10, 48), mats.metal); t.rotation.x = Math.PI / 2; t.position.set(cx, y, zr); add(t); }
    add(box(cx - rr - 4, cx - rr + 20, bx[1] + 18, bx[3] - 18, b, b + plate, mats.metal)).name = 'mechanism';
    info.holes = 3;
  }
  // elastic: vertical near the fore edge, a loop around the book's section
  if (B.elastic) { const x = xf - (B.elasticInset + B.elasticW / 2), t = 1.1, zt = cover.topZ + b + Tb + plate, zb = b - cover.topZ;
    add(ribbon(loopYZ(x, bx[1] - t / 2, bx[3] + t / 2, zb - t / 2, zt + t / 2, 1.5), new THREE.Vector3(1, 0, 0), B.elasticW, t, mats.elastic)).name = 'elastic'; }
  // corner protectors on both boards at the fore-edge corners
  if (B.corners) for (const sy of [-1, 1]) {
    const cx2 = xf, cy2 = sy > 0 ? bx[3] : bx[1], s = B.cornerS, t = B.cornerT;
    const chain = outline.filter(p => p[0] > cx2 - s && (sy > 0 ? p[1] > cy2 - s : p[1] < cy2 + s));
    if (chain.length < 3) continue;
    chain.sort((a, c) => Math.atan2(a[1] - (cy2 - sy * s), a[0] - (cx2 - s)) - Math.atan2(c[1] - (cy2 - sy * s), c[0] - (cx2 - s)));
    const out = chain.map(p => { const dx = p[0] - (cx2 - s), dy = p[1] - (cy2 - sy * s), l = Math.hypot(dx, dy) || 1; return [p[0] + dx / l * t, p[1] + dy / l * t]; });
    const shp = new THREE.Shape(out.map(p => new THREE.Vector2(p[0], p[1])));
    for (const [z0, z1] of [[b + Tb + plate - t * 0.1, b + Tb + plate + b + t], [-t, b + t * 0.1]]) {
      const g = new THREE.ExtrudeGeometry(shp, { depth: z1 - z0, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.2, bevelSegments: 2 }); g.translate(0, 0, z0);
      add(new THREE.Mesh(g, mats.metal)).name = 'corner';
    }
  }
  info.total = total;
  return { root, info };
}

// ── wrap: her unfolded cover folded around the block ────────────────────────
function wrapBook(o) {
  const { B, cover, DL, mats } = o, root = new THREE.Group(), t = cover.T;
  const W = DL.W, H = DL.H, Ws = DL.Ws, Ti = Ws, rb = Math.max(1.2, t * 0.8);
  // the inner surface's path in (x, z) from the front's fore edge: front ← spine ↓ back → fore edge ↑ over the front ←
  const V = [[W, Ti], [0, Ti], [0, 0], [W + t, 0], [W + t, Ti + t], [W + t - Math.max(2, DL.CL), Ti + t]];
  const path = []; // filleted polyline, dense
  const pushArc = (c, r, a0, a1) => { const n = 10; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; path.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); } };
  path.push(V[0]);
  for (let i = 1; i < V.length - 1; i++) {
    const a = V[i - 1], p = V[i], c = V[i + 1];
    const u1 = [a[0] - p[0], a[1] - p[1]], u2 = [c[0] - p[0], c[1] - p[1]], l1 = Math.hypot(...u1), l2 = Math.hypot(...u2);
    u1[0] /= l1; u1[1] /= l1; u2[0] /= l2; u2[1] /= l2;
    const th = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1]))), r = Math.min(rb, 0.45 * Math.min(l1, l2) * Math.tan(th / 2));
    const tt = r / Math.tan(th / 2), bxv = u1[0] + u2[0], byv = u1[1] + u2[1], bl = Math.hypot(bxv, byv), dc = r / Math.sin(th / 2);
    const cc = [p[0] + bxv / bl * dc, p[1] + byv / bl * dc], p1 = [p[0] + u1[0] * tt, p[1] + u1[1] * tt], p2 = [p[0] + u2[0] * tt, p[1] + u2[1] * tt];
    let a0 = Math.atan2(p1[1] - cc[1], p1[0] - cc[0]), a1 = Math.atan2(p2[1] - cc[1], p2[0] - cc[0]), da = a1 - a0;
    while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    pushArc(cc, r, a0, a0 + da);
  }
  path.push(V[V.length - 1]);
  const cum = [0]; for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const L = cum[cum.length - 1];
  const at = s => {   // point and outward normal on the path at arc length s (straight beyond both ends)
    let i = 1; if (s <= 0) i = 1; else if (s >= L) i = path.length - 1; else while (cum[i] < s) i++;
    const a = path[i - 1], b = path[i], seg = cum[i] - cum[i - 1] || 1, f = (s - cum[i - 1]) / seg;
    const dx = (b[0] - a[0]) / seg, dz = (b[1] - a[1]) / seg;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, dz, -dx];
  };
  const sOf = x => DL.Xend - (x + DL.cx);   // sheet x (centred) → arc length from the front's fore edge
  const map = (x, y, z) => { const q = at(sOf(x)); return [q[0] + q[2] * z, y, q[1] + q[3] * z]; };
  const coverGroup = new THREE.Group(); coverGroup.name = 'cover';
  for (const g0 of cover.geos) {
    const g = g0.clone(), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const q = map(P.getX(i), P.getY(i), P.getZ(i)); P.setXYZ(i, q[0], q[1], q[2]); }
    g.computeVertexNormals(); coverGroup.add(new THREE.Mesh(g, mats.cover));
  }
  root.add(coverGroup);
  // page block inside
  const sq = Math.max(0, B.square), xs0 = DL.rings && B.rings ? Math.min(W * 0.35, Ti * 0.9 + 4) : 1;
  const r0 = Math.max(0, Math.min(6, (cover.radius || 0) - sq));
  const rect = []; { const x0 = xs0, x1 = W - sq, y0 = -H / 2 + sq, y1 = H / 2 - sq; const c = [[x1 - r0, y0 + r0, -Math.PI / 2], [x1 - r0, y1 - r0, 0], [x0 + r0, y1 - r0, Math.PI / 2], [x0 + r0, y0 + r0, Math.PI]];
    for (const [cx, cy, a0] of c) for (let i = 0; i <= 6; i++) { const a = a0 + Math.PI / 2 * i / 6; rect.push([cx + r0 * Math.cos(a), cy + r0 * Math.sin(a)]); } }
  const gap = 0.4, block = pageBlock(rect, gap, Ti - gap, 0, mats); block.name = 'pages'; root.add(block);
  // rings for her loose-leaf layouts: a plate on the spine and six rings through the pages
  if (DL.rings && B.rings) {
    const rr = Ti / 2 - 1.2, holeX = xs0 + 5, cx = holeX - Math.sqrt(Math.max(0, rr * rr - (Ti / 2 - gap - 0.5) ** 2));
    root.add(box(0.4, 2.2, -H / 2 + 14, H / 2 - 14, Ti / 2 - 7, Ti / 2 + 7, mats.metal));
    const lim = H / 2 - 10; for (const y of [-63.5, -44.5, -25.5, 25.5, 44.5, 63.5].map(v => v * Math.min(1, lim / 70))) { const tor = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.9, 8, 48), mats.metal); tor.rotation.x = Math.PI / 2; tor.position.set(cx, y, Ti / 2); root.add(tor); }
  }
  // her rivets, snaps and holes where they land once folded (on the outer face, or the inner for the front's snap)
  for (const h of DL.hw) {
    const s = sOf(h.x), q = at(s), nr = new THREE.Vector3(q[2], 0, q[3]);
    const lift = t + 0.1;   // on the outer face
    root.add(hardware(h.type, h.r, new THREE.Vector3(q[0] + q[2] * lift, h.y, q[1] + q[3] * lift), nr, mats.metal, mats.dark));
  }
  if (B.elastic) { const x = W - (B.elasticInset + B.elasticW / 2), tt = 1.1;
    root.add(ribbon(loopYZ(x, -H / 2 - tt / 2, H / 2 + tt / 2, -t - tt / 2 - 0.3, Ti + t + tt / 2 + 0.3 + (DL.CL > 0 && x > W - DL.CL + Ws ? t : 0), 1.5), new THREE.Vector3(1, 0, 0), B.elasticW, tt, mats.elastic)); }
  return { root, info: { wrap: true, W, H, Ws, total: Ti + 2 * t, block: Ti - 2 * gap, sheets: Math.floor((Ti - 2 * gap) / (B.gsm * B.bulk / 1000)), caliper: B.gsm * B.bulk / 1000, fromTarget: false } };
}

/** o: { B (book settings), cover: { geos (BufferGeometry, slab z-up), T, topZ, radius }, outline, DL, mats } */
export function buildBook(o) {
  const mats = o.mats;
  mats.edge.map = mats.edge.map || edgeTexture(o.B.paperColor, o.B.gsm * o.B.bulk / 1000);
  return o.DL ? wrapBook(o) : boardsBook(o);
}
export function bookMaterials(B, coverMat) {
  const edge = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, map: edgeTexture(B.paperColor, B.gsm * B.bulk / 1000) });
  return {
    cover: coverMat, edge,
    paper: new THREE.MeshStandardMaterial({ color: B.paperColor, roughness: 0.9 }),
    metal: new THREE.MeshStandardMaterial({ color: B.metalColor, metalness: 1, roughness: 0.28 }),
    coil: new THREE.MeshStandardMaterial({ color: '#1e1e20', roughness: 0.45 }),
    dark: new THREE.MeshStandardMaterial({ color: '#0b0b0b', roughness: 1 }),
    elastic: new THREE.MeshStandardMaterial({ color: B.elasticColor, roughness: 0.75 }),
    tape: new THREE.MeshStandardMaterial({ color: '#2a2a2c', roughness: 0.55 }),
    tapeDark: new THREE.MeshStandardMaterial({ color: '#1d1a18', roughness: 0.5 }),
  };
}
