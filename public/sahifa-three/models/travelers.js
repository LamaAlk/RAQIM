// Traveler's notebooks after Lama's references.
//  · the dark brown one stands up: soft leather wrap a little larger than its pages, rounded fore-edge corners,
//    a gold snake-chain band with a fish and a shell, eyelets with split rings and a star charm at the spine,
//    a twisted red-white cord, playing cards and a photo held by a gold binder clip, a gold initial
//  · the burgundy crocodile one lies in front of it: glossy scales, a thin burgundy elastic with a gold star,
//    rings at the spine and a tiny padlock, white pages with a rosy edge between burgundy insert covers
// The leather's relief is her height pictures (crocodile, crinkled hide), laid at a real-world scale.
import * as THREE from 'three';
import { texture, canvasTexture, FONT } from '../materials.js';
import { TOP_Y } from './table.js';

const GOLD = new THREE.MeshStandardMaterial({ color: 0xd8b26a, metalness: 1, roughness: .26 });

export function travelersNotebooks() {
  const group = new THREE.Group();
  group.name = 'travelers-notebooks';

  const brown = travelerNotebook({
    w: .125, h: .2, t: .052, color: 0x2e1a14, relief: 'leather-height.jpg', tile: .18, bump: 1.1, roughness: .48, gloss: .15,
    inner: 0x8b6a50, band: 'chain', charms: ['fish', 'shell'], cord: true, cards: true, initial: 'ل', ringCharm: 'star', edge: 0xdccfb8, groove: .0009 });
  // standing on its foot, front cover to the room
  brown.rotation.set(-Math.PI / 2, Math.PI, 0, 'YXZ');
  brown.position.set(-.6, TOP_Y + .104, -.3);
  brown.rotation.y = Math.PI + .25;

  const croc = travelerNotebook({
    w: .12, h: .19, t: .036, color: 0x4f0f17, relief: 'croc-height.jpg', tile: .3, bump: 2.4, roughness: .26, gloss: .6,
    inner: 0xb48a80, band: 'elastic', bandColor: 0x5a1019, charms: ['star'], padlock: true, edge: 0xddd0b9, edgeTint: 0xd9a9a6, wrap: true, groove: .0026 });
  croc.position.set(-.58, TOP_Y, -.1);
  croc.rotation.y = -.35;
  group.add(brown, croc);
  return group;
}

/** One notebook lying on its back: x across the cover (spine at −x), y up through the pages, z along its height. */
function travelerNotebook(o) {
  const { w, h, t } = o;
  const book = new THREE.Group();
  const lt = .0024, over = .004, H = h + over * 2, rc = .009;   // leather thickness, overhang, height of the leather, corner radius

  const relief = texture(o.relief, { color: false, repeat: [1 / o.tile, 1 / o.tile] });
  const leather = new THREE.MeshPhysicalMaterial({
    color: o.color, roughness: o.roughness, bumpMap: relief, bumpScale: o.bump,
    clearcoat: o.gloss, clearcoatRoughness: .35, sheen: .3, sheenColor: new THREE.Color(o.color).offsetHSL(0, -.1, .22) });

  const bandZ = -.012, A = o.groove || 0;
  // the leather gives where the band pulls on it: a soft groove across the front cover, deepest at the fore-edge
  const groove = (x, z) => A * Math.exp(-(((z - bandZ) / .008) ** 2)) * (.45 + .55 * THREE.MathUtils.smoothstep(x, -w / 2, w / 2 + over));
  const x0 = -w / 2 + t / 2, x1 = w / 2 + over;
  // the inside of the hide is a different, suede-like colour; the cut edges are painted darker
  const suede = new THREE.MeshStandardMaterial({ color: o.inner, roughness: .95 });
  const edgeMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(o.color).multiplyScalar(.55), roughness: .55 });
  // a cover panel as a fine grid (so it can bend), rounded at the fore-edge corners when asked, UVs in metres.
  // Its outer face is domed and falls away to a rounded edge, so the thickness is never a straight slab.
  const panel = (xa, xb, round, dent, outerUp, joinL = true, joinR = false) => {   // joined sides stay full thickness
    const g = new THREE.BoxGeometry(xb - xa, lt, H, 40, 1, 110);
    g.translate((xa + xb) / 2, -lt / 2, 0);
    const p = g.attributes.position, uv = g.attributes.uv, mid = (xa + xb) / 2, hw = (xb - xa) / 2;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      let d = Math.min(joinL ? 1 : x - xa, joinR ? 1 : xb - x, H / 2 - Math.abs(z));
      if (round) {
        const cx = xb - rc, cz = Math.sign(z) * (H / 2 - rc);
        if (x > cx && Math.abs(z) > H / 2 - rc) { const dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz); if (l > rc) { x = cx + dx / l * rc; z = cz + dz / l * rc; } d = rc - Math.min(l, rc); }
      }
      const isOuter = outerUp ? y > -lt / 2 : y < -lt / 2;
      if (isOuter) {
        const f = THREE.MathUtils.smoothstep(d, 0, .007);
        const dome = .0011 * Math.max(0, 1 - ((x - mid) / hw) ** 2) * Math.max(0, 1 - (z / (H / 2)) ** 2);
        const lift = -lt * .6 * (1 - f) + dome;
        y += outerUp ? lift : -lift;
      }
      p.setXYZ(i, x, y - (dent ? groove(x, z) : 0), z);
      uv.setXY(i, x, z);
    }
    g.computeVertexNormals();
    // faces: ±x, ±y (top, bottom), ±z — the outer face gets the grain, the inner one suede, the rest the painted edge
    return new THREE.Mesh(g, outerUp ? [edgeMat, edgeMat, leather, suede, edgeMat, edgeMat] : [edgeMat, edgeMat, suede, leather, edgeMat, edgeMat]);
  };
  // the wrap-round books: the back cover runs on round the fore-edge and closes as a full flap under the front cover,
  // and the front cover stops short so the flap's tongue shows before it curls round
  const T = o.wrap ? t + lt + .0005 : t;    // top of the front cover
  const back = panel(x0, o.wrap ? w / 2 + .001 : x1, !o.wrap, false, false, true, !!o.wrap); back.position.y = lt;
  const front = panel(x0, o.wrap ? w / 2 - .014 : x1, true, true, true); front.position.y = T;
  const halfRing = (r, side) => {   // side −1: the spine (left), +1: the fore-edge (right): grain outside, suede inside, edge on the ends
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
      const m = new THREE.Mesh(geo, mat); m.material = mat.clone(); m.material.side = THREE.DoubleSide; return m;
    };
    g.add(strip(r, leather), strip(r - lt, suede));
    for (const z of [-H / 2, H / 2]) {
      const cap = new THREE.Mesh(new THREE.RingGeometry(r - lt, r, 32, 1, a0, Math.PI), edgeMat.clone());
      cap.material.side = THREE.DoubleSide; cap.position.z = z; g.add(cap);
    }
    g.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
    return g;
  };
  // the spine: a half ring of leather joining them
  const r = T / 2, spine = halfRing(r, -1); spine.position.set(x0, r, 0);
  const parts = [back, front, spine];
  const r2 = (t + .0005) / 2, xr = w / 2 + .001;
  if (o.wrap) {
    const fore = halfRing(r2, 1); fore.position.set(xr, r2, 0);
    const flap = panel(x0 + .004, xr, false, true, true, false, true); flap.position.y = t + .0005;
    parts.push(fore, flap);
  }
  for (const m of parts) { m.traverse((c) => { if (c.isMesh) c.castShadow = c.receiveShadow = true; }); book.add(m); }

  // the pages between two burgundy insert covers; the edges show fine sheets
  const edges = canvasTexture(256, 64, (ctx, cw, ch) => {
    ctx.fillStyle = `#${new THREE.Color(o.edge).getHexString()}`; ctx.fillRect(0, 0, cw, ch);
    if (o.edgeTint) { ctx.fillStyle = `#${new THREE.Color(o.edgeTint).getHexString()}55`; ctx.fillRect(0, 0, cw, ch); }
    for (let y = 0; y < ch; y += 2) { ctx.fillStyle = y % 4 ? 'rgba(110,90,70,.16)' : 'rgba(255,250,240,.12)'; ctx.fillRect(0, y, cw, 1); }
  });
  const paper = new THREE.MeshStandardMaterial({ map: edges, roughness: .95 });
  const insert = new THREE.MeshStandardMaterial({ color: 0x5c1220, roughness: .75 });
  const inner = t - lt * 2 - .0015, card = .0012;
  const block = new THREE.Mesh(new THREE.BoxGeometry(w - t / 2 - .002, inner - card * 2, h - .004), paper);
  block.position.set(t / 4, lt + .0008 + card + (inner - card * 2) / 2, 0);
  for (const y of [lt + .0008 + card / 2, lt + .0008 + inner - card / 2]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(w - t / 2 + .001, card, h), insert);
    c.position.set(t / 4, y, 0); c.castShadow = c.receiveShadow = true; book.add(c);
  }
  block.castShadow = block.receiveShadow = true;
  book.add(block);

  // the band round the middle, over the spine and both covers
  const bandMat = o.band === 'chain' ? GOLD : new THREE.MeshStandardMaterial({ color: o.bandColor, roughness: .7 });
  const band = new THREE.Mesh(new THREE.TubeGeometry(bandLoop({ xs: x0, x1, top: T - A, z: bandZ, wrap: o.wrap ? { xr, r: r2, xf: w / 2 - .014, dip: A * .8 } : null }), 160, o.band === 'chain' ? .0014 : .0011, 10, true), bandMat);
  band.castShadow = true;
  book.add(band);
  (o.charms || []).forEach((kind, i) => {
    const c = kind === 'star' ? star(.008) : kind === 'fish' ? fish() : shell();
    c.position.set(.012 + i * .02, T - A + .0016, bandZ - (o.band === 'chain' ? .014 + i * .004 : 0));   // charms hang just below the band
    c.rotation.z = (i ? -1 : 1) * .2;
    book.add(c);
  });

  // eyelets near both ends of the spine, each with a split ring
  const eyeletZ = [];
  for (const end of [-1, 1]) for (let i = 0; i < 3; i++) eyeletZ.push(end * (H / 2 - .011 - i * .01));
  eyeletZ.forEach((z) => {
    for (const y of [lt * .5 + .0004, T - lt * .5]) {
      const e = new THREE.Mesh(new THREE.TorusGeometry(.0026, .0008, 8, 20), GOLD);
      e.rotation.x = Math.PI / 2; e.position.set(-w / 2 + t / 2 + .004, y, z); book.add(e);
    }
    const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(.0048, .00075, 8, 28), GOLD);
    ringMesh.position.set(-w / 2 + .002, T / 2, z); ringMesh.rotation.y = Math.PI / 2;
    ringMesh.castShadow = true; book.add(ringMesh);
  });
  if (o.ringCharm) { const s = star(.007); s.rotation.set(0, -Math.PI / 2, 0); s.position.set(-w / 2 - .004, t / 2 - .008, eyeletZ[1]); book.add(s); }
  if (o.padlock) book.add(padlock(-w / 2 - .003, t / 2 - .007, eyeletZ[4]));

  if (o.cord) book.add(cord(t, h));
  if (o.cards) book.add(cardsAndClip(w, T, h, lt));
  if (o.initial) {
    const mark = canvasTexture(128, 128, (ctx, cw, ch) => {
      ctx.clearRect(0, 0, cw, ch); ctx.fillStyle = '#fff'; ctx.font = `700 96px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.initial, cw / 2, ch / 2 + 6);
    }, { color: false });
    mark.center.set(.5, .5); mark.rotation = Math.PI;
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(.014, .014), new THREE.MeshStandardMaterial({ color: 0xd8b26a, metalness: 1, roughness: .3, alphaMap: mark, transparent: true }));
    decal.rotation.x = -Math.PI / 2; decal.position.set(w / 2 - .012, T + .0008, -h / 2 + .016);
    book.add(decal);
  }
  return book;
}

/** A closed loop round the book at height z: over the front, round the fore-edge, under the back, round the spine. */
function bandLoop({ xs, x1, top, z, wrap }) {
  const e = .0016, pts = [], arc = (cx, cy, r, a0, a1, n) => { for (let i = 1; i < n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push(new THREE.Vector3(cx + Math.cos(a) * r, cy + Math.sin(a) * r, z)); } };
  pts.push(new THREE.Vector3(xs, top + e, z));
  if (wrap) {
    pts.push(new THREE.Vector3(wrap.xf - .002, top + e, z), new THREE.Vector3(wrap.xf + .003, wrap.r * 2 - wrap.dip + e, z), new THREE.Vector3(wrap.xr, wrap.r * 2 - wrap.dip + e, z));
    arc(wrap.xr, wrap.r, wrap.r + e, Math.PI / 2, -Math.PI / 2, 12);
    pts.push(new THREE.Vector3(wrap.xr, -e + .0004, z));
  } else {
    const xe = x1 + e;
    pts.push(new THREE.Vector3(xe - .004, top + e, z), new THREE.Vector3(xe, top - .004, z), new THREE.Vector3(xe, .004, z), new THREE.Vector3(xe - .004, -e + .0004, z));
  }
  pts.push(new THREE.Vector3(xs, -e + .0004, z));
  arc(xs, (top + .001) / 2, (top + .001) / 2 + e, -Math.PI / 2, -Math.PI * 1.5, 12);
  return new THREE.CatmullRomCurve3(pts, true, 'catmullrom', .2);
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
function cardsAndClip(w, t, h, lt) {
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
    tex.center.set(.5, .5); tex.rotation = Math.PI;   // read upright when the notebook stands (its height runs up)
    const m = new THREE.Mesh(new THREE.BoxGeometry(ww, .0004, hh), [null, null, new THREE.MeshStandardMaterial({ map: tex, roughness: .6 }), null, null, null].map((mm) => mm || new THREE.MeshStandardMaterial({ color: 0xf4f1ea })));
    m.position.set(x, y, z); m.rotation.y = turn; m.castShadow = true; g.add(m); return m;
  };
  const top = t + .0009;
  sheet(cardTex('Q', '♥', true), .044, .062, .012, h / 2 - .03, top, .12);
  sheet(cardTex('J', '♣', false), .044, .062, .022, h / 2 - .035, top + .0005, -.05);
  sheet(photo, .042, .052, .036, h / 2 - .032, top + .001, -.1);
  // binder clip: a folded gold plate and two wire handles
  const clip = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.BoxGeometry(.026, .006, .012), GOLD);
  const wire = (dir) => { const c = new THREE.Mesh(new THREE.TorusGeometry(.009, .0006, 6, 24, Math.PI), GOLD); c.rotation.set(Math.PI / 2 * dir, 0, 0); c.position.set(0, .003 * dir, .009); return c; };
  clip.add(plate, wire(1), wire(-1));
  clip.position.set(.03, top + .002, h / 2 - .002);
  clip.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  g.add(clip);
  return g;
}

function star(size) {
  const s = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? size * .32 : size;
    i ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .0012, bevelEnabled: true, bevelThickness: .0007, bevelSize: .0007, bevelSegments: 3 }), GOLD);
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
