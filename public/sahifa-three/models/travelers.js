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
    band: 'chain', charms: ['fish', 'shell'], cord: true, cards: true, initial: 'ل', ringCharm: 'star', edge: 0xf3ecdf });
  // standing on its foot, front cover to the room
  brown.rotation.set(-Math.PI / 2, Math.PI, 0, 'YXZ');
  brown.position.set(-.6, TOP_Y + .104, -.3);
  brown.rotation.y = Math.PI + .25;

  const croc = travelerNotebook({
    w: .12, h: .19, t: .036, color: 0x4f0f17, relief: 'croc-height.jpg', tile: .3, bump: 2.4, roughness: .26, gloss: .6,
    band: 'elastic', bandColor: 0x5a1019, charms: ['star'], padlock: true, edge: 0xf5ebe6, edgeTint: 0xe7b3b8 });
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

  // the two covers: rounded at the fore-edge, straight where they meet the spine
  const panel = () => {
    const x0 = -w / 2 + t / 2, x1 = w / 2 + over, z0 = -H / 2, z1 = H / 2, s = new THREE.Shape();
    s.moveTo(x0, z0); s.lineTo(x1 - rc, z0); s.quadraticCurveTo(x1, z0, x1, z0 + rc);
    s.lineTo(x1, z1 - rc); s.quadraticCurveTo(x1, z1, x1 - rc, z1); s.lineTo(x0, z1); s.lineTo(x0, z0);
    const g = new THREE.ExtrudeGeometry(s, { depth: lt, bevelEnabled: true, bevelThickness: .0006, bevelSize: .0006, bevelSegments: 2, curveSegments: 12 });
    g.rotateX(Math.PI / 2);   // shape y → book z, the thickness → −y
    return g;
  };
  const back = new THREE.Mesh(panel(), leather); back.position.y = lt;
  const front = new THREE.Mesh(panel(), leather); front.position.y = t;
  // the spine: a half ring of leather joining them
  const r = t / 2, ring = new THREE.Shape();
  ring.absarc(0, 0, r, Math.PI / 2, Math.PI * 1.5, false);
  ring.lineTo(0, -r + lt);
  ring.absarc(0, 0, r - lt, Math.PI * 1.5, Math.PI / 2, true);
  ring.lineTo(0, r);
  const spineGeo = new THREE.ExtrudeGeometry(ring, { depth: H, bevelEnabled: false, curveSegments: 28 });
  spineGeo.translate(0, 0, -H / 2);
  const spine = new THREE.Mesh(spineGeo, leather); spine.position.set(-w / 2 + t / 2, r, 0);
  for (const m of [back, front, spine]) { m.castShadow = m.receiveShadow = true; book.add(m); }

  // the pages between two burgundy insert covers; the edges show fine sheets
  const edges = canvasTexture(256, 64, (ctx, cw, ch) => {
    ctx.fillStyle = `#${new THREE.Color(o.edge).getHexString()}`; ctx.fillRect(0, 0, cw, ch);
    if (o.edgeTint) { ctx.fillStyle = `#${new THREE.Color(o.edgeTint).getHexString()}55`; ctx.fillRect(0, 0, cw, ch); }
    for (let y = 0; y < ch; y += 2) { ctx.fillStyle = y % 4 ? 'rgba(110,90,70,.14)' : 'rgba(255,255,255,.35)'; ctx.fillRect(0, y, cw, 1); }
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
  const bandZ = -.012;
  const bandMat = o.band === 'chain' ? GOLD : new THREE.MeshStandardMaterial({ color: o.bandColor, roughness: .7 });
  const band = new THREE.Mesh(new THREE.TubeGeometry(bandLoop(w, t, over, bandZ), 160, o.band === 'chain' ? .0014 : .0011, 10, true), bandMat);
  band.castShadow = true;
  book.add(band);
  (o.charms || []).forEach((kind, i) => {
    const c = kind === 'star' ? star(.008) : kind === 'fish' ? fish() : shell();
    c.position.set(.012 + i * .02, t + .0016, bandZ - (o.band === 'chain' ? .014 + i * .004 : 0));   // charms hang just below the band
    c.rotation.z = (i ? -1 : 1) * .2;
    book.add(c);
  });

  // eyelets near both ends of the spine, each with a split ring
  const eyeletZ = [];
  for (const end of [-1, 1]) for (let i = 0; i < 3; i++) eyeletZ.push(end * (H / 2 - .011 - i * .01));
  eyeletZ.forEach((z) => {
    for (const y of [lt * .5 + .0004, t - lt * .5]) {
      const e = new THREE.Mesh(new THREE.TorusGeometry(.0026, .0008, 8, 20), GOLD);
      e.rotation.x = Math.PI / 2; e.position.set(-w / 2 + t / 2 + .004, y, z); book.add(e);
    }
    const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(.0048, .00075, 8, 28), GOLD);
    ringMesh.position.set(-w / 2 + .002, t / 2, z); ringMesh.rotation.y = Math.PI / 2;
    ringMesh.castShadow = true; book.add(ringMesh);
  });
  if (o.ringCharm) { const s = star(.007); s.rotation.set(0, -Math.PI / 2, 0); s.position.set(-w / 2 - .004, t / 2 - .008, eyeletZ[1]); book.add(s); }
  if (o.padlock) book.add(padlock(-w / 2 - .003, t / 2 - .007, eyeletZ[4]));

  if (o.cord) book.add(cord(t, h));
  if (o.cards) book.add(cardsAndClip(w, t, h, lt));
  if (o.initial) {
    const mark = canvasTexture(128, 128, (ctx, cw, ch) => {
      ctx.clearRect(0, 0, cw, ch); ctx.fillStyle = '#fff'; ctx.font = `700 96px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.initial, cw / 2, ch / 2 + 6);
    }, { color: false });
    mark.center.set(.5, .5); mark.rotation = Math.PI;
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(.014, .014), new THREE.MeshStandardMaterial({ color: 0xd8b26a, metalness: 1, roughness: .3, alphaMap: mark, transparent: true }));
    decal.rotation.x = -Math.PI / 2; decal.position.set(w / 2 - .012, t + .0008, -h / 2 + .016);
    book.add(decal);
  }
  return book;
}

/** A closed loop round the book at height z: over the front, round the fore-edge, under the back, round the spine. */
function bandLoop(w, t, over, z) {
  const e = .0016, x1 = w / 2 + over + e, xs = -w / 2 + t / 2, r = t / 2 + e, pts = [];
  pts.push(new THREE.Vector3(xs, t + e, z), new THREE.Vector3(x1 - .004, t + e, z), new THREE.Vector3(x1, t - .004, z),
    new THREE.Vector3(x1, .004, z), new THREE.Vector3(x1 - .004, -e + .0004, z), new THREE.Vector3(xs, -e + .0004, z));
  for (let i = 1; i < 12; i++) { const a = -Math.PI / 2 - i / 12 * Math.PI; pts.push(new THREE.Vector3(xs + Math.cos(a) * r, t / 2 + Math.sin(a) * r, z)); }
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
