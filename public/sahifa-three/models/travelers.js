// Traveler's notebooks after Lama's references. They lie on the desk, open from the right edge, and each one
// carries a pink stitched-leather heart on a clasp from its spine ring.
//  · croc: glossy burgundy crocodile, the back cover wraps round the fore-edge and tucks under the front as a flap
//  · brown: soft crinkled hide, a gold snake chain with a fish and a shell, playing cards and a photo in a binder clip
//  · cowhide: dark brown square-scaled crocodile whose wrap flap is spotted cowhide and closes over the front
// Covers are fine grids: domed, with rounded edges, suede inside, and sunk where the band pulls on them.
import * as THREE from 'three';
import { texture, canvasTexture, FONT } from '../materials.js';

export const GOLD = new THREE.MeshStandardMaterial({ color: 0xd8b26a, metalness: 1, roughness: .26 });
const SILVER = new THREE.MeshStandardMaterial({ color: 0xd9d9dc, metalness: 1, roughness: .2 });
GOLD.userData.shared = SILVER.userData.shared = true;

// one model for every notebook (the burgundy croc is the prototype): only the hide changes
const PROTO = { w: .144, h: .19, t: .036, band: 'elastic', charms: ['star'], padlock: true, wrap: 'under', groove: .0026, edge: 0xddd0b9 };
export const BOOKS = [
  { ...PROTO, id: 'croc', color: 0x4f0f17, inner: 0xffffff, relief: 'croc-height.jpg', tile: .3, bump: 2.4, roughness: .26, gloss: .6, bandColor: 0x5a1019, edgeTint: 0xd9a9a6 },
  { ...PROTO, id: 'brown', color: 0x2e1a14, inner: 0xc9a88e, relief: 'leather-height.jpg', tile: .18, bump: 1.1, roughness: .48, gloss: .15, bandColor: 0x3b2117 },
  { ...PROTO, id: 'cowhide', color: 0xffffff, inner: 0xe2c6ae, relief: 'leather-height.jpg', tile: .12, bump: .4, roughness: .9, gloss: 0, bandColor: 0x3b2117, map: 'cowhide.webp' },
];

/** One notebook lying on its back: x across the cover (spine at −x, fore-edge at +x), y up, z along its height (head at −z).
 *  userData.setOpen(p) opens it (0 closed … 1 open); userData has x0 (spine side), xRight, T (top of the front cover). */
export function travelerNotebook(o) {
  const { w, h, t } = o;
  const book = new THREE.Group();
  book.name = o.id;
  const metal = o.metal === 'silver' ? SILVER : GOLD;
  const lt = .0024, over = .004, H = h + over * 2, rc = .009;   // leather thickness, overhang, height of the leather, corner radius

  // the leather after her recipe: pores as a normal map, creases darkened by an ambient-occlusion map, and a
  // roughness map worn glossy on the high points — all three made from her height pictures
  const rep = [1 / o.tile, 1 / o.tile], base = o.relief.replace('-height.jpg', '');
  const orm = texture(`${base}-orm.webp`, { color: false, repeat: rep });
  const leather = new THREE.MeshPhysicalMaterial({
    color: o.color, roughness: Math.max(.45, o.roughness + .2),
    normalMap: texture(`${base}-normal.webp`, { color: false, repeat: rep }), normalScale: new THREE.Vector2(o.bump * .38, o.bump * .38),
    aoMap: orm, aoMapIntensity: 1, roughnessMap: orm,
    clearcoat: o.gloss * .6, clearcoatRoughness: .4,
    sheen: .4, sheenRoughness: .7, sheenColor: new THREE.Color(o.color).offsetHSL(0, -.1, .22) });
  if (o.map) {   // a hair-on hide: its picture, a soft sheen, no gloss
    leather.map = texture(o.map, { repeat: [1 / .2, 1 / .356] });
    leather.sheen = 1; leather.sheenRoughness = .45; leather.sheenColor.set(0xfff4e6);
  }
  // the inside of the hide is a different, suede-like colour; the cut edges are painted darker
  const suede = new THREE.MeshStandardMaterial({ map: texture('suede.webp', { repeat: [1 / .12, 1 / .12] }), color: o.inner, roughness: .95 });   // her inner-hide picture, tinted per book
  const edgeMat = new THREE.MeshStandardMaterial({ color: o.map ? 0x3a2418 : new THREE.Color(o.color).multiplyScalar(.55), roughness: .55 });
  const hide = o.flapHide && new THREE.MeshPhysicalMaterial({
    map: texture(o.flapHide, { repeat: [1 / .2, 1 / .356] }), roughness: .92, sheen: 1, sheenRoughness: .45, sheenColor: new THREE.Color(0xfff4e6) });

  const bandZ = -.012, A = o.groove || 0;
  // the leather gives where the band pulls on it: a soft groove, deepest at the fore-edge
  const groove = (x, z) => A * Math.exp(-(((z - bandZ) / .008) ** 2)) * (.45 + .55 * THREE.MathUtils.smoothstep(x, -w / 2, w / 2 + over));
  const x0 = -w / 2 + t / 2, x1 = w / 2 + over;

  // a cover panel as a fine grid (so it can bend), rounded at its free corners, UVs in metres. Its outer face is domed
  // and falls away to a rounded edge, so the thickness is never a straight slab; joined sides stay full thickness.
  const panel = (xa, xb, { roundL = false, roundR = false, dent = false, up = true, joinL = true, joinR = false, outer = leather, r = rc } = {}) => {
    const g = new THREE.BoxGeometry(xb - xa, lt, H, 40, 1, 110);
    g.translate((xa + xb) / 2, -lt / 2, 0);
    const p = g.attributes.position, uv = g.attributes.uv, mid = (xa + xb) / 2, hw = (xb - xa) / 2;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      let d = Math.min(joinL ? 1 : x - xa, joinR ? 1 : xb - x, H / 2 - Math.abs(z));
      for (const [on, cx] of [[roundR, xb - r], [roundL, xa + r]]) {
        if (!on) continue;
        const cz = Math.sign(z) * (H / 2 - r);
        if ((cx === xb - r ? x > cx : x < cx) && Math.abs(z) > H / 2 - r) {
          const dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz);
          if (l > r) { x = cx + dx / l * r; z = cz + dz / l * r; }
          d = r - Math.min(l, r);
        }
      }
      if (up ? y > -lt / 2 : y < -lt / 2) {
        const f = THREE.MathUtils.smoothstep(d, 0, .007);
        const dome = .0011 * Math.max(0, 1 - ((x - mid) / hw) ** 2) * Math.max(0, 1 - (z / (H / 2)) ** 2);
        y += (up ? 1 : -1) * (-lt * .6 * (1 - f) + dome);
      }
      p.setXYZ(i, x, y - (dent ? groove(x, z) : 0), z);
      uv.setXY(i, x, z);
    }
    g.computeVertexNormals();
    // faces ±x, ±y, ±z: the outer face gets the grain, the inner one suede, the rest the painted edge
    return new THREE.Mesh(g, up ? [edgeMat, edgeMat, outer, suede, edgeMat, edgeMat] : [edgeMat, edgeMat, suede, outer, edgeMat, edgeMat]);
  };
  // a half ring of leather: grain outside, suede inside, painted ends. side −1: the spine, +1: the fore-edge
  const halfRing = (r, side, outer = leather) => {
    const g = new THREE.Group(), a0 = side < 0 ? Math.PI / 2 : -Math.PI / 2, a1 = a0 + Math.PI;
    const strip = (rr, mat) => {
      const pos = [], uv = [], idx = [], n = 40;
      for (let i = 0; i <= n; i++) {
        const a = a0 + (a1 - a0) * i / n;
        for (const z of [-H / 2, H / 2]) { pos.push(Math.cos(a) * rr, Math.sin(a) * rr, z); uv.push(a * rr, z); }
        if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, mat.clone()); m.material.side = THREE.DoubleSide; return m;
    };
    g.add(strip(r, outer), strip(r - lt, suede));
    for (const z of [-H / 2, H / 2]) {
      const cap = new THREE.Mesh(new THREE.RingGeometry(r - lt, r, 32, 1, a0, Math.PI), edgeMat.clone());
      cap.material.side = THREE.DoubleSide; cap.position.z = z; g.add(cap);
    }
    return g;
  };

  // ── covers
  // under: the back runs round the fore-edge and closes as a flap under the front, which stops short so the tongue shows
  // over:  the flap (another hide) closes over the front cover, held by the band
  const xr = w / 2 + .001;
  const flapY = o.wrap === 'under' ? t + .0005 : t + lt + .0005;   // top of the flap
  const T = o.wrap === 'under' ? t + lt + .0005 : t;                  // top of the front cover
  const back = panel(x0, o.wrap ? xr : x1, { roundR: !o.wrap, up: false, joinR: !!o.wrap }); back.position.y = lt;
  const frontEnd = o.wrap === 'under' ? w / 2 - .014 : o.wrap === 'over' ? xr - .001 : x1;
  const front = panel(x0, frontEnd, { roundR: true, dent: true });
  const spine = halfRing(T / 2, -1); spine.position.set(x0, T / 2, 0);
  book.add(back, spine);

  // the pages are glued half to each cover, so the book opens in the middle: the front cover and the upper half of
  // the pages turn over the spine's axis and lie down mirrored on the left, while the soft spine flattens between them
  const pivot = new THREE.Group(); pivot.position.set(x0, T / 2, 0);
  const onFront = new THREE.Group(); onFront.position.set(-x0, -T / 2, 0); pivot.add(onFront);   // book coordinates inside
  front.position.y = T; onFront.add(front);
  book.add(pivot);

  // the wrap (fore-edge and flap) is one strip of leather bent round the fore-edge; opening unrolls it flat to the right
  let wrapStrip = null, xRight = x1, flapStart = frontEnd;
  if (o.wrap) {
    flapStart = o.wrap === 'under' ? x0 + .004 : -.004;
    const rm = flapY / 2 - lt / 2, Lr = Math.PI * rm, L = Lr + (xr - flapStart), N = 96, NZ = 28;
    const cr = o.wrap === 'over' ? .012 : .004;    // rounded corners at the flap's free end
    const grid = (mat) => {
      const geo = new THREE.BufferGeometry(), idx = [], uv = [];
      for (let i = 0; i <= N; i++) for (let j = 0; j <= NZ; j++) {
        uv.push(i / N * L, j / NZ * H - H / 2);
        if (i < N && j < NZ) { const a = i * (NZ + 1) + j, b2 = a + NZ + 1; idx.push(a, b2, a + 1, b2, b2 + 1, a + 1); }
      }
      geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((N + 1) * (NZ + 1) * 3), 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
      const m = new THREE.Mesh(geo, mat.clone()); m.material.side = THREE.DoubleSide; return m;
    };
    const outerSkin = grid(hide || leather), innerSkin = grid(suede);
    const bend = (k) => {   // k 0: wrapped round the fore-edge and over the top · 1: lying flat on the desk to the right
      let x = xr, y = lt / 2;
      const ds = L / N, po = outerSkin.geometry.attributes.position, pi = innerSkin.geometry.attributes.position;
      for (let i = 0; i <= N; i++) {
        const s = i * ds, th = (1 - k) * (s < Lr ? s / rm : Math.PI);
        if (i) { const sm = s - ds / 2, tm = (1 - k) * (sm < Lr ? sm / rm : Math.PI); x += Math.cos(tm) * ds; y += Math.sin(tm) * ds; }
        const nx = -Math.sin(th), ny = Math.cos(th);   // towards the inside of the book
        const e = L - s, zh = e < cr ? H / 2 - cr + Math.sqrt(Math.max(0, cr * cr - (cr - e) ** 2)) : H / 2;
        for (let j = 0; j <= NZ; j++) {
          const z = -zh + 2 * zh * j / NZ, n = i * (NZ + 1) + j;
          po.setXYZ(n, x - nx * lt / 2, y - ny * lt / 2, z);
          pi.setXYZ(n, x + nx * lt / 2, y + ny * lt / 2, z);
        }
      }
      for (const m of [outerSkin, innerSkin]) { m.geometry.attributes.position.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere(); }
    };
    bend(0);
    wrapStrip = { bend };
    book.add(outerSkin, innerSkin);
    xRight = xr + flapY / 2;
  }

  // ── the pages between two insert covers; the edges show fine cream sheets, the top sheet is ruled
  const edges = canvasTexture(256, 64, (ctx, cw, ch) => {
    ctx.fillStyle = `#${new THREE.Color(o.edge).getHexString()}`; ctx.fillRect(0, 0, cw, ch);
    if (o.edgeTint) { ctx.fillStyle = `#${new THREE.Color(o.edgeTint).getHexString()}55`; ctx.fillRect(0, 0, cw, ch); }
    for (let y = 0; y < ch; y += 2) { ctx.fillStyle = y % 4 ? 'rgba(110,90,70,.16)' : 'rgba(255,250,240,.12)'; ctx.fillRect(0, y, cw, 1); }
  });
  const paper = new THREE.MeshStandardMaterial({ map: edges, roughness: .95 });
  const insert = new THREE.MeshStandardMaterial({ color: o.map ? 0x4a2c1e : new THREE.Color(o.color).lerp(new THREE.Color(0x5c1220), .5), roughness: .75 });
  const inner = t - lt * 2 - .0015, card = .0012, bw = w - t / 2 - .002, bx = t / 4;
  const yb = lt + .0008 + card, yt = lt + .0008 + inner - card, ym = T / 2;   // page block bottom, top, and where it parts
  const pageBox = (y0, y1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, y1 - y0, h - .004, 48, 1, 1), paper); m.position.set(bx, (y0 + y1) / 2, 0); return m; };
  const lowerPages = pageBox(yb, ym - .0002), upperPages = pageBox(ym + .0002, yt);
  // a ruled page whose light changes across it: deep shade where it dives into the gutter, full light in the middle,
  // a soft fall-off again at the outer edge where the sheets curl away
  const lined = (gutterLeft) => canvasTexture(512, 800, (ctx, cw, ch) => {
    ctx.fillStyle = '#f4efe9'; ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = 'rgba(160,150,138,.6)';
    for (let y = 70; y < ch - 40; y += 27) ctx.fillRect(34, y, cw - 68, 1.4);
    const g = ctx.createLinearGradient(gutterLeft ? 0 : cw, 0, gutterLeft ? cw : 0, 0);
    g.addColorStop(0, 'rgba(70,52,40,.5)'); g.addColorStop(.05, 'rgba(70,52,40,.3)'); g.addColorStop(.18, 'rgba(70,52,40,.08)');
    g.addColorStop(.32, 'rgba(255,250,240,.06)'); g.addColorStop(.6, 'rgba(255,250,240,0)');
    g.addColorStop(.9, 'rgba(70,52,40,.04)'); g.addColorStop(1, 'rgba(70,52,40,.16)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, cw, ch);
  });
  const pageFace = (y, up) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(bw - .002, h - .008, 48, 1), new THREE.MeshStandardMaterial({ map: lined(up), roughness: .9 }));
    m.rotation.x = up ? -Math.PI / 2 : Math.PI / 2; if (!up) m.rotation.z = Math.PI;
    m.position.set(bx, y, 0); return m;
  };
  const rightPage = pageFace(ym + .0001, true), leftPage = pageFace(ym - .0001, false);   // the two pages that meet in the middle
  const backInsert = new THREE.Mesh(new THREE.BoxGeometry(bw + .003, card, h), insert);
  backInsert.position.set(bx, lt + .0008 + card / 2, 0);
  const topInsert = new THREE.Mesh(new THREE.BoxGeometry(bw + .003, card, h), insert);
  topInsert.position.set(bx, lt + .0008 + inner - card / 2, 0);
  book.add(lowerPages, rightPage, backInsert);
  onFront.add(upperPages, leftPage, topInsert);
  // where the pages meet, they sink towards the gutter the further the book is open
  const gutter = [lowerPages, rightPage, upperPages, leftPage].map((m) => {
    m.updateMatrix(); m.geometry.applyMatrix4(m.matrix); m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.updateMatrix();
    return { g: m.geometry, base: m.geometry.attributes.position.array.slice(), sign: m === lowerPages || m === rightPage ? -1 : 1 };
  });
  const sinkPages = (k) => {
    for (const { g, base, sign } of gutter) {
      const pos = g.attributes.position;
      for (let v = 0; v < pos.count; v++) {
        const x = base[v * 3], y = base[v * 3 + 1], near = Math.abs(y - ym) < .001;
        const dip = near ? .0055 * k * Math.exp(-(x - (bx - bw / 2)) / .014) : 0;
        pos.setY(v, y + sign * dip);
      }
      pos.needsUpdate = true; g.computeVertexNormals();
    }
  };

  // ── the band round the middle, over the spine and both covers; it comes off when the book opens
  const strap = new THREE.Group();
  const bandMat = o.band === 'chain' ? GOLD : new THREE.MeshStandardMaterial({ color: o.bandColor, roughness: .7 });
  const loop = bandLoop({ xs: x0, x1, z: bandZ, e: .0016,
    steps: o.wrap === 'under' ? [[frontEnd, T - A], [xr, flapY]] : o.wrap === 'over' ? [[flapStart, T - A * .5], [xr, flapY]] : [[x1, T - A]],
    ring: o.wrap ? flapY / 2 : 0, xr });
  strap.add(new THREE.Mesh(new THREE.TubeGeometry(loop, 160, o.band === 'chain' ? .0014 : .0011, 10, true), bandMat));
  (o.charms || []).forEach((kind, i) => {
    const c = kind === 'star' ? star(.008, metal) : kind === 'fish' ? fish() : shell();
    c.position.set(.012 + i * .02, (o.wrap === 'over' ? flapY : T - A) + .0016, bandZ - (o.band === 'chain' ? .014 + i * .004 : 0));
    c.rotation.z = (i ? -1 : 1) * .2;
    strap.add(c);
  });
  book.add(strap);

  // ── eyelets near both ends of the spine, each with a split ring; the head end carries the heart
  const eyeletZ = [];
  for (const end of [-1, 1]) for (let i = 0; i < 3; i++) eyeletZ.push(end * (H / 2 - .011 - i * .01));
  const spineBits = new THREE.Group(); book.add(spineBits);   // the metal is only trim on the back cover: it stays with it
  eyeletZ.forEach((z) => {
    const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(.0048, .00075, 8, 28), metal);
    ringMesh.position.set(x0 + .001, .0049, z);   // a ring through an eyelet at the back cover's spine edge
    spineBits.add(ringMesh);
  });
  if (o.ringCharm) { const s = star(.007, metal); s.rotation.set(0, -Math.PI / 2, 0); s.position.set(x0 - .007, .0012, eyeletZ[1]); s.rotation.set(0, 0, 0); spineBits.add(s); }
  if (o.padlock) spineBits.add(padlock(x0 - .006, .003, eyeletZ[4]));
  book.add(heartCharm(new THREE.Vector3(x0 - .0035, .0049, eyeletZ[0]), metal));

  if (o.cord) book.add(cord(t, h));
  if (o.cards) onFront.add(cardsAndClip(w, T, h));
  if (o.initial) {
    const mark = canvasTexture(128, 128, (ctx, cw, ch) => {
      ctx.clearRect(0, 0, cw, ch); ctx.fillStyle = '#fff'; ctx.font = `700 96px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.initial, cw / 2, ch / 2 + 6);
    }, { color: false });
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(.014, .014), new THREE.MeshStandardMaterial({ color: 0xd8b26a, metalness: 1, roughness: .3, alphaMap: mark, transparent: true }));
    decal.rotation.x = -Math.PI / 2; decal.position.set(w / 2 - .014, T + .0008, h / 2 - .016);
    onFront.add(decal);
  }

  book.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
  rightPage.castShadow = leftPage.castShadow = false;

  let lastFlap = 0, lastFront = 0;
  
  book.userData = {
    x0, xRight, T, w, h,
    setOpen(p) {
      // the soft wrap unrolls to the right while the book parts in the middle and its front half turns over to the left
      const flapK = !wrapStrip ? 0 : THREE.MathUtils.smoothstep(p, 0, .6);
      const frontK = !wrapStrip ? THREE.MathUtils.smoothstep(p, 0, 1) : THREE.MathUtils.smoothstep(p, .15, 1);
      if (wrapStrip && flapK !== lastFlap) { wrapStrip.bend(flapK); lastFlap = flapK; }
      pivot.rotation.z = Math.PI * frontK;
      // the soft spine flattens onto the desk as the book lies open
      spine.scale.set(1 - .97 * frontK, 1 - .94 * frontK, 1); spine.position.y = T / 2 * (1 - .94 * frontK);
      if (frontK !== lastFront) { sinkPages(frontK); lastFront = frontK; }
      strap.visible = p < .02;
    },
  };
  return book;
}

/** A closed loop round the book at height z: over the front (stepping as the layers step), round the fore-edge
 *  (square, or round a wrap of radius ring), under the back, round the spine. */
function bandLoop({ xs, x1, z, e, steps, ring, xr }) {
  const pts = [], P = (x, y) => pts.push(new THREE.Vector3(x, y, z));
  const arc = (cx, cy, r, a0, a1, n) => { for (let i = 1; i < n; i++) { const a = a0 + (a1 - a0) * i / n; P(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } };
  const top = steps[0][1];
  P(xs, top + e);
  steps.forEach(([x, y], i) => {
    if (i) { P(steps[i - 1][0] + .003, y + e); P(x, y + e); } else P(x - .003, y + e);
  });
  if (ring) { arc(xr, ring, ring + e, Math.PI / 2, -Math.PI / 2, 12); P(xr, -e + .0004); }
  else { const xe = x1 + e, y = steps[steps.length - 1][1]; P(xe, y - .004); P(xe, .004); P(xe - .004, -e + .0004); }
  P(xs, -e + .0004);
  arc(xs, (top + .001) / 2, (top + .001) / 2 + e, -Math.PI / 2, -Math.PI * 1.5, 12);
  return new THREE.CatmullRomCurve3(pts, true, 'catmullrom', .2);
}

/** A pink stitched-leather heart on a tab, hung by a clasp from the spine ring at `at`; it lies on the desk beside the spine. */
export function heartCharm(at, metal) {
  const g = new THREE.Group();
  const heart = (s) => {
    const sh = new THREE.Shape();
    sh.moveTo(0, -s * 1.1); sh.bezierCurveTo(s * 1.35, -s * .15, s * .95, s * 1.05, 0, s * .45); sh.bezierCurveTo(-s * .95, s * 1.05, -s * 1.35, -s * .15, 0, -s * 1.1);
    return sh;
  };
  const pink = new THREE.MeshPhysicalMaterial({
    color: 0xf08aa8, roughness: .5, sheen: .5, sheenColor: new THREE.Color(0xffd6e2),
    bumpMap: texture('leather-height.jpg', { color: false, repeat: [1 / .05, 1 / .05] }), bumpScale: .5 });
  const s = .015, d = .002;
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(heart(s), { depth: d, bevelEnabled: true, bevelThickness: .0005, bevelSize: .0005, bevelSegments: 2, curveSegments: 24 }), pink);
  const tabShape = new THREE.Shape(); tabShape.moveTo(-s * .32, s * .2); tabShape.lineTo(s * .32, s * .2); tabShape.lineTo(s * .32, s * 1.55); tabShape.absarc(0, s * 1.55, s * .32, 0, Math.PI, false); tabShape.lineTo(-s * .32, s * .2);
  const tab = new THREE.Mesh(new THREE.ExtrudeGeometry(tabShape, { depth: d * .8, bevelEnabled: true, bevelThickness: .0004, bevelSize: .0004, bevelSegments: 2 }), pink);
  tab.position.z = d * .7;
  // saddle stitches round the heart and up the tab
  const stitchPts = heart(s * .8).getSpacedPoints(34);
  const stitches = new THREE.InstancedMesh(new THREE.BoxGeometry(.0011, .00035, .0005), new THREE.MeshStandardMaterial({ color: 0xb4566f, roughness: .8 }), stitchPts.length - 1 + 10);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  let n = 0;
  const put = (a, b, zz) => { q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.atan2(b.y - a.y, b.x - a.x)); m4.compose(new THREE.Vector3((a.x + b.x) / 2, (a.y + b.y) / 2, zz), q, one); stitches.setMatrixAt(n++, m4); };
  for (let i = 0; i < stitchPts.length - 1; i += 1) if (i % 2 === 0) put(stitchPts[i], stitchPts[i + 1], d + .0005);
  for (const x of [-s * .2, s * .2]) for (let i = 0; i < 5; i++) { const y = s * (.45 + i * .22); put(new THREE.Vector2(x, y), new THREE.Vector2(x, y + s * .12), d * 1.5 + .0005); }
  stitches.count = n;
  const rivet = new THREE.Mesh(new THREE.CylinderGeometry(.0013, .0013, .0006, 16), metal);
  rivet.rotation.x = Math.PI / 2; rivet.position.set(0, s * 1.5, d * 1.6 + .0004);
  const dring = new THREE.Mesh(new THREE.TorusGeometry(.0026, .0006, 8, 20), metal); dring.position.set(0, s * 1.95, d * .9);
  const heartGroup = new THREE.Group(); heartGroup.add(body, tab, stitches, rivet, dring);
  // lie flat (shape's +y → toward the spine), beside the spine near its head
  heartGroup.rotation.set(-Math.PI / 2, 0, -Math.PI / 2 - .35);
  const pos = new THREE.Vector3(at.x - .034, .0012, at.z + .012);
  heartGroup.position.copy(pos);
  g.add(heartGroup);
  // a small clasp from the spine ring down to the D-ring
  heartGroup.updateMatrix();
  const dWorld = new THREE.Vector3(0, s * 1.95, d * .9).applyMatrix4(heartGroup.matrix);
  const link = new THREE.CatmullRomCurve3([at, new THREE.Vector3((at.x + dWorld.x) / 2, Math.max(.003, at.y * .4), (at.z + dWorld.z) / 2), dWorld]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(link, 24, .0007, 6, false), metal));
  const clasp = new THREE.Mesh(new THREE.TorusGeometry(.0022, .0007, 8, 18), metal);
  clasp.position.copy(link.getPoint(.5)); clasp.rotation.y = .6; g.add(clasp);
  return g;
}

function cord(t, h) {
  const map = canvasTexture(32, 256, (ctx, cw, ch) => {
    for (let y = -16; y < ch; y += 16) { ctx.fillStyle = ((y / 16) & 1) ? '#f4f0e8' : '#b3202b'; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(cw, y + 12); ctx.lineTo(cw, y + 28); ctx.lineTo(0, y + 16); ctx.fill(); }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(1, 4);
  const path = new THREE.CatmullRomCurve3([new THREE.Vector3(-.02, t * .6, h / 2 - .03), new THREE.Vector3(-.022, t * .62, h / 2 + .005),
    new THREE.Vector3(-.03, t * .7, h / 2 + .03), new THREE.Vector3(-.04, t * .75, h / 2 + .05)]);
  const m = new THREE.Mesh(new THREE.TubeGeometry(path, 40, .0018, 10, false), new THREE.MeshStandardMaterial({ map, roughness: .85 }));
  m.castShadow = true;
  return m;
}

/** Two playing cards and a photo held to the front cover by a gold binder clip at its top. */
function cardsAndClip(w, t, h) {
  const g = new THREE.Group();
  const cardTex = (rank, suit, red) => canvasTexture(252, 352, (ctx, cw, ch) => {
    ctx.fillStyle = '#fbfaf6'; ctx.fillRect(0, 0, cw, ch);
    ctx.strokeStyle = '#d9d4c8'; ctx.lineWidth = 3; ctx.strokeRect(2, 2, cw - 4, ch - 4);
    ctx.fillStyle = red ? '#c0262d' : '#1d1d1d'; ctx.font = '700 46px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(rank, 30, 52); ctx.fillText(suit, 30, 96);
    ctx.save(); ctx.translate(cw, ch); ctx.rotate(Math.PI); ctx.fillText(rank, 30, 52); ctx.fillText(suit, 30, 96); ctx.restore();
    ctx.fillStyle = red ? '#e7c7a0' : '#c9a26a'; ctx.fillRect(62, 70, cw - 124, ch - 140);
    ctx.fillStyle = red ? '#c0262d' : '#2b3a6b'; ctx.font = '700 120px Georgia, serif'; ctx.fillText(suit, cw / 2, ch / 2 + 40);
  });
  const photo = canvasTexture(300, 360, (ctx, cw, ch) => {
    ctx.fillStyle = '#f7f5f0'; ctx.fillRect(0, 0, cw, ch);
    const grd = ctx.createLinearGradient(0, 0, cw, ch); grd.addColorStop(0, '#c9c4bb'); grd.addColorStop(1, '#6d6a66');
    ctx.fillStyle = grd; ctx.fillRect(18, 18, cw - 36, ch - 90);
    ctx.fillStyle = 'rgba(30,30,30,.55)'; ctx.beginPath(); ctx.ellipse(cw * .55, ch * .4, 60, 34, -.5, 0, Math.PI * 2); ctx.fill();
  });
  const sheet = (tex, ww, hh, x, z, y, turn) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(ww, .0004, hh), [null, null, new THREE.MeshStandardMaterial({ map: tex, roughness: .6 }), null, null, null].map((mm) => mm || new THREE.MeshStandardMaterial({ color: 0xf4f1ea })));
    m.position.set(x, y, z); m.rotation.y = turn; m.castShadow = true; g.add(m); return m;
  };
  const top = t + .0009;
  sheet(cardTex('Q', '♥', true), .044, .062, .012, -h / 2 + .03, top, -.12);
  sheet(cardTex('J', '♣', false), .044, .062, .022, -h / 2 + .035, top + .0005, .05);
  sheet(photo, .042, .052, .036, -h / 2 + .032, top + .001, .1);
  // binder clip: a folded gold plate and two wire handles
  const clip = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.BoxGeometry(.026, .006, .012), GOLD);
  const wire = (dir) => { const c = new THREE.Mesh(new THREE.TorusGeometry(.009, .0006, 6, 24, Math.PI), GOLD); c.rotation.set(Math.PI / 2 * dir, 0, 0); c.position.set(0, .003 * dir, .009); return c; };
  clip.add(plate, wire(1), wire(-1));
  clip.position.set(.03, top + .002, -h / 2 + .002); clip.rotation.y = Math.PI;
  clip.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  g.add(clip);
  return g;
}

function star(size, mat = GOLD) {
  const s = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? size * .32 : size;
    i ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .0012, bevelEnabled: true, bevelThickness: .0007, bevelSize: .0007, bevelSegments: 3 }), mat);
  m.geometry.rotateX(-Math.PI / 2); m.castShadow = true;
  return m;
}
function shell() {
  const s = new THREE.Shape();
  s.moveTo(0, -.006); s.bezierCurveTo(.01, -.001, .009, .008, 0, .009); s.bezierCurveTo(-.009, .008, -.01, -.001, 0, -.006);
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .0016, bevelEnabled: true, bevelThickness: .0012, bevelSize: .001, bevelSegments: 4 }), GOLD);
  m.geometry.rotateX(-Math.PI / 2); m.castShadow = true;
  return m;
}
function fish() {
  const s = new THREE.Shape();
  s.moveTo(-.011, 0); s.quadraticCurveTo(-.002, .004, .006, .0015); s.lineTo(.011, .004); s.lineTo(.009, 0); s.lineTo(.011, -.004); s.lineTo(.006, -.0015); s.quadraticCurveTo(-.002, -.004, -.011, 0);
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .0014, bevelEnabled: true, bevelThickness: .0008, bevelSize: .0007, bevelSegments: 3 }), GOLD);
  m.geometry.rotateX(-Math.PI / 2); m.castShadow = true;
  return m;
}
function padlock(x, y, z) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(.0035, .006, .0055), GOLD);
  const shackle = new THREE.Mesh(new THREE.TorusGeometry(.0018, .0005, 8, 16, Math.PI), GOLD);
  shackle.rotation.y = Math.PI / 2; shackle.position.y = .003;
  g.add(body, shackle); g.position.set(x, y, z);
  return g;
}
