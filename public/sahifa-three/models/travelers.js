// Traveler's notebooks after Lama's references: a soft leather wrap folded round the page block (front flap,
// spine, back), a gold elastic round the middle with charms, eyelets with rings at the spine, a twisted
// bookmark cord. The leather's relief comes from her height pictures (crocodile, crinkled hide).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { texture, canvasTexture } from '../materials.js';
import { TOP_Y } from './table.js';

const GOLD = new THREE.MeshStandardMaterial({ color: 0xd4af62, metalness: 1, roughness: .28 });

export function travelersNotebooks() {
  const group = new THREE.Group();
  group.name = 'travelers-notebooks';

  const brown = travelerNotebook({ w: .125, h: .2, t: .05, color: 0x3b2018, height: 'leather-height.jpg', bump: 1.2, roughness: .5, repeat: [1.6, 1.6], charm: 'shell', cord: true });
  brown.position.set(-.62, TOP_Y, -.17); brown.rotation.y = .22;
  const croc = travelerNotebook({ w: .12, h: .19, t: .034, color: 0x5e141c, height: 'croc-height.jpg', bump: 2.2, roughness: .32, repeat: [1.2, .8], charm: 'star', cord: false });
  croc.position.set(-.6, TOP_Y + .05, -.2); croc.rotation.y = -.1;
  group.add(brown, croc);
  return group;
}

/** One notebook lying on its back: x across the cover, y up through the pages, z along the height. */
function travelerNotebook({ w, h, t, color, height, bump, roughness, repeat, charm, cord }) {
  const book = new THREE.Group();
  const lt = .0022;                                   // leather thickness
  const relief = texture(height, { color: false, repeat });
  const leather = new THREE.MeshPhysicalMaterial({ color, roughness, bumpMap: relief, bumpScale: bump, sheen: .35, sheenColor: new THREE.Color(color).offsetHSL(0, -.1, .25), clearcoat: roughness < .4 ? .35 : .1, clearcoatRoughness: .4 });

  // the wrap: back, a round spine on the left, and a front flap a little wider than the block
  const r = t / 2, outer = new THREE.Shape();
  outer.moveTo(w / 2, 0); outer.lineTo(-w / 2 + r, 0);
  outer.absarc(-w / 2 + r, r, r, -Math.PI / 2, Math.PI / 2, true);
  outer.lineTo(w / 2 + .004, t); outer.lineTo(w / 2 + .004, t - lt);
  outer.lineTo(-w / 2 + r, t - lt);
  outer.absarc(-w / 2 + r, r, r - lt, Math.PI / 2, -Math.PI / 2, false);
  outer.lineTo(w / 2, lt); outer.lineTo(w / 2, 0);
  const wrapGeo = new THREE.ExtrudeGeometry(outer, { depth: h, bevelEnabled: true, bevelThickness: .0008, bevelSize: .0006, bevelSegments: 2, curveSegments: 24 });
  wrapGeo.translate(0, 0, -h / 2);
  wrapUV(wrapGeo, w, h, t);
  const wrap = new THREE.Mesh(wrapGeo, leather);
  wrap.castShadow = wrap.receiveShadow = true;
  book.add(wrap);

  // the page block, inset from the wrap, its edges drawn as fine sheets
  const edges = canvasTexture(64, 256, (ctx, cw, ch) => {
    ctx.fillStyle = '#f1e9d8'; ctx.fillRect(0, 0, cw, ch);
    for (let y = 0; y < ch; y += 2) { ctx.fillStyle = y % 4 ? 'rgba(120,100,80,.12)' : 'rgba(255,255,255,.3)'; ctx.fillRect(0, y, cw, 1); }
  });
  edges.wrapS = edges.wrapT = THREE.RepeatWrapping; edges.rotation = Math.PI / 2;
  const paper = new THREE.MeshStandardMaterial({ map: edges, roughness: .95 });
  const inner = new THREE.MeshStandardMaterial({ color: 0x6b1626, roughness: .8 });   // the burgundy insert covers
  const blockH = t - lt * 2 - .002;
  const block = new THREE.Mesh(new RoundedBoxGeometry(w - .006, blockH, h - .012, 2, .0015), [paper, paper, inner, inner, paper, paper]);
  block.position.set(.002, lt + .001 + blockH / 2, 0);
  block.castShadow = block.receiveShadow = true;
  book.add(block);

  // gold elastic round the middle (across the width), with a charm hanging off the front
  const band = new THREE.Mesh(new THREE.TubeGeometry(bandPath(w + .006, t + .002, -.01), 96, .0011, 8, true), GOLD);
  band.castShadow = true;
  book.add(band);
  const c = charm === 'star' ? star() : shell();
  c.position.set(.025, t + .003, -.01 + .012);
  book.add(c);

  // eyelets with split rings near both ends of the spine
  for (const zEnd of [-1, 1]) for (let i = 0; i < 3; i++) {
    const z = zEnd * (h / 2 - .012 - i * .011);
    const eyelet = new THREE.Mesh(new THREE.TorusGeometry(.0028, .0009, 8, 20), GOLD);
    eyelet.position.set(-w / 2 + .004, t / 2 + (i - 1) * .0, z); eyelet.rotation.y = Math.PI / 2;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.0045, .0007, 8, 24), GOLD);
    ring.position.set(-w / 2 - .002, t / 2, z); ring.rotation.x = Math.PI / 2;
    book.add(eyelet, ring);
  }

  if (cord) {   // a twisted red and white bookmark cord out of the top
    const cordMap = canvasTexture(32, 256, (ctx, cw, ch) => {
      for (let y = 0; y < ch; y += 16) { ctx.fillStyle = (y / 16) % 2 ? '#f3efe8' : '#b0202a'; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(cw, y + 10); ctx.lineTo(cw, y + 18); ctx.lineTo(0, y + 8); ctx.fill(); }
    });
    cordMap.wrapS = cordMap.wrapT = THREE.RepeatWrapping; cordMap.repeat.set(1, 3);
    const path = new THREE.CatmullRomCurve3([new THREE.Vector3(-.01, t - .004, h / 2 - .02), new THREE.Vector3(-.008, t - .002, h / 2 + .01), new THREE.Vector3(-.004, t - .004, h / 2 + .045)]);
    const c2 = new THREE.Mesh(new THREE.TubeGeometry(path, 24, .0016, 8, false), new THREE.MeshStandardMaterial({ map: cordMap, roughness: .8 }));
    c2.castShadow = true;
    book.add(c2);
  }
  return book;
}

/** UVs for the wrap: the leather picture laid flat across the whole unfolded cover, the same scale on every face. */
function wrapUV(geo, w, h, t) {
  const p = geo.attributes.position, uv = geo.attributes.uv, span = w * 2 + Math.PI * t / 2;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const along = y < t / 2 ? (w / 2 - x) : span - (w / 2 - x);   // back first, then over the spine to the front
    uv.setXY(i, along / span * 2, z / h + .5);
  }
  uv.needsUpdate = true;
}

function bandPath(w, t, z) {
  const pts = [], r = .002, hw = w / 2;
  const corners = [[hw, t], [-hw, t], [-hw, 0], [hw, 0]];
  for (const [x, y] of corners) pts.push(new THREE.Vector3(x - Math.sign(x) * r, y - Math.sign(y - t / 2) * r, z));
  return new THREE.CatmullRomCurve3(pts, true, 'catmullrom', .05);
}

function star() {
  const s = new THREE.Shape(), n = 4;
  for (let i = 0; i < n * 2; i++) {
    const a = i / (n * 2) * Math.PI * 2 + Math.PI / 4, rr = i % 2 ? .0035 : .009;
    const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
    if (i) s.lineTo(x, y); else s.moveTo(x, y);
  }
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .0015, bevelEnabled: true, bevelThickness: .0006, bevelSize: .0006, bevelSegments: 2 }), GOLD);
  m.rotation.x = -Math.PI / 2; m.castShadow = true;
  return m;
}

function shell() {
  const s = new THREE.Shape();
  s.moveTo(0, -.006); s.bezierCurveTo(.009, -.002, .009, .007, 0, .008); s.bezierCurveTo(-.009, .007, -.009, -.002, 0, -.006);
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .0018, bevelEnabled: true, bevelThickness: .0009, bevelSize: .0008, bevelSegments: 3 }), GOLD);
  m.rotation.x = -Math.PI / 2; m.castShadow = true;
  return m;
}
