import * as THREE from 'three';
import {
  bindSculptedLeatherJournalPBR,
  createReverseRuledPaperTexture,
  type PhotoPBRMaterialBinding,
  type SoftLeatherJournalSkin,
} from './sahifaTextures';

import type { JournalLayoutType, LiteBookDesign } from '../types/sahifa';

export interface SoftLeatherJournalSpec {
  bookId: string;
  bookTitle: string;
  skin: SoftLeatherJournalSkin;
  layout?: JournalLayoutType; // 'band_wrap' | 'trifold_wrap' (full-height flap) | 'tab_buckle' (side snap tab)
  width: number;
  depth: number;
  height: number;
  totalSheets?: number; // Default ~100 sheets (200 pages)
  monogram?: string;
  charmType: 'star' | 'shell' | 'padlock_only';
  hasBinderClipPhoto?: boolean;
  hasTwistedBookmark?: boolean;
  pageStackTex: THREE.Texture;
  polaroidTex?: THREE.Texture;
  vintageCardTex?: THREE.Texture;
  kraftPaperTex?: THREE.Texture;
  anisotropy: number;
  onTextureReady: () => void;
  /** مولد الكتب اللايت: the visitor's cover, paper, type and sections */
  design?: LiteBookDesign;
}

export interface SoftLeatherJournalHandle {
  bookId: string;
  group: THREE.Group;
  pbrBinding: PhotoPBRMaterialBinding;
  width: number;
  depth: number;
  totalSheets: number;
  currentSheet: number;
  openAmount: number;
  targetOpen: number;
  setOpenAmount: (open: number) => void;
  setCurrentSheet: (sheet: number) => void;
  setPageTurn: (theta: number, bend: number, visible: boolean) => void;
}

interface ShellSurfaceEvaluator {
  evalPoint: (u: number, v: number, open: number, target: THREE.Vector3) => THREE.Vector3;
  evalNormal: (u: number, v: number, open: number, target: THREE.Vector3) => THREE.Vector3;
  shellThick: number;
}

/**
 * Evaluates a continuous, supple, single-sheet wrap-around Traveler's / Louise Carmen leather cover
 * that morphs smoothly from CLOSED (open = 0, U-wrapped with pinched waist) to FLAT OPEN (open = 1, 180° spread)!
 *
 * Coordinate origin sits at the SPINE CENTER LINE (x = 0) so opening expands symmetrically to the left (-X)
 * while the right back cover rests stably on the desk (x in [0, +w]).
 */
function createArticulatedSoftWrapEvaluator(
  w: number,
  d: number,
  h: number,
  shellThick: number
): ShellSurfaceEvaluator {
  const spineR = h * 0.51;
  const flatLen = w - spineR;
  const uSpineStart = 0.365;
  const uSpineEnd = 0.635;
  const yMid = h * 0.5;
  const spineArcLen = Math.PI * (spineR - shellThick * 0.5);

  const evalPoint = (u: number, v: number, open: number, target: THREE.Vector3): THREE.Vector3 => {
    const o = THREE.MathUtils.clamp(open, 0, 1);
    const closedWeight = 1 - o;
    const zNorm = v * 2 - 1; // -1 (top) to +1 (bottom)
    const z = zNorm * (d * 0.5);

    // Crisp taut CONVEX cover arch (zero concave cinch dip so light/shadow roll cleanly over a convex crown & pages never poke through!)
    const edgeRoundPull = Math.pow(Math.max(0, (Math.abs(zNorm) - 0.8) / 0.2), 2.0) * 0.036;
    const zConvexCrown = Math.cos(zNorm * Math.PI * 0.5) * 0.0042 * closedWeight;
    const midFlex = Math.sin(o * Math.PI); // Smooth elastic flex only during mid-turn

    // Spine center shifts gently rightward as U-spine flattens onto desk
    const spineHalfFlat = spineArcLen * 0.5;
    const spineStartX = spineR * closedWeight + spineHalfFlat * o;

    if (u < uSpineStart) {
      // Back/Right cover resting flat & supple on desk: s = 0 at spine tangent, s = 1 at right fore-edge
      const s = 1 - u / uSpineStart;
      const x = spineStartX + s * flatLen - edgeRoundPull * Math.pow(s, 2.2);
      const bottomCushion = Math.sin(s * Math.PI) * 0.0022 * closedWeight;
      const openOuterRelax = Math.pow(s, 2.5) * Math.pow(Math.abs(zNorm), 2.0) * 0.0028 * o;
      const y = shellThick * 0.5 + bottomCushion + openOuterRelax;
      return target.set(x, y, z);
    }

    // Spine wrap angle: sweeps 180 deg when closed (o=0) -> cleanly 0 deg flat when open (o=1)!
    const totalSweep = Math.PI * (1 - o);
    const arcRadius = totalSweep > 0.035 ? spineArcLen / totalSweep : 1e5;

    if (u <= uSpineEnd) {
      const t = (u - uSpineStart) / (uSpineEnd - uSpineStart); // 0 (right/bottom) -> 1 (left/top)
      if (totalSweep <= 0.035) {
        // Fully flat cradled leather spine lying cleanly beneath the open sewn pages
        const x = spineStartX - t * spineArcLen;
        const y = shellThick * 0.5 + Math.sin(t * Math.PI) * 0.0018;
        return target.set(x, y, z);
      }
      const theta = -Math.PI * 0.5 - t * totalSweep;
      const rx = arcRadius * 1.02;
      const ry = arcRadius;
      // Anchor circle bottom tangent at (spineStartX, shellThick * 0.5)
      const cx = spineStartX;
      const cy = shellThick * 0.5 + ry;
      const x = cx + Math.cos(theta) * rx;
      const y = cy + Math.sin(theta) * ry;
      return target.set(x, y, z);
    }

    // Front/Left cover flap: starts smoothly tangent to the end of the spine arc!
    const s = (u - uSpineEnd) / (1 - uSpineEnd);
    const overhang = 0.028;
    const flapLen = flatLen + overhang;

    let endX: number;
    let endY: number;
    let tanX: number;
    let tanY: number;
    if (totalSweep <= 0.035) {
      endX = spineStartX - spineArcLen;
      endY = shellThick * 0.5;
      tanX = -1;
      tanY = 0;
    } else {
      const endTheta = -Math.PI * 0.5 - totalSweep;
      const rx = arcRadius * 1.02;
      const ry = arcRadius;
      const cx = spineStartX;
      const cy = shellThick * 0.5 + ry;
      endX = cx + Math.cos(endTheta) * rx;
      endY = cy + Math.sin(endTheta) * ry;
      // Tangent direction along increasing u (decreasing theta): (+sin(theta), -cos(theta))
      const rawTx = Math.sin(endTheta) * rx;
      const rawTy = -Math.cos(endTheta) * ry;
      const len = Math.hypot(rawTx, rawTy) || 1;
      tanX = rawTx / len;
      tanY = rawTy / len;
    }
    // Outward normal of the top flap (90° CW from tangent: closed -> (0,+1) UP; open -> (0,-1) DOWN)
    const outX = -tanY;
    const outY = tanX;

    const along = s * flapLen - edgeRoundPull * Math.pow(s, 2.2);
    // Crisp, taut CONVEX arch across the closed cover (strictly positive clearance above 100-sheet page block!)
    const convexArch = (Math.sin(s * Math.PI) * 0.0115 + 0.0055 * (1 - Math.pow(s, 3.2))) * closedWeight;
    const crispForeBevel = -0.0038 * Math.pow(s, 4.0) * closedWeight;
    const suppleTurnLag = -0.018 * Math.pow(s, 2.0) * midFlex;
    // When fully open (o=1), cover rests flat on the desk strictly BELOW left pages (never rises through pages!)
    const openOuterRelax = Math.pow(s, 2.5) * Math.pow(Math.abs(zNorm), 2.0) * 0.0028 * o;

    const normalOffset = convexArch + zConvexCrown + crispForeBevel + suppleTurnLag - openOuterRelax;
    const x = endX + tanX * along + outX * normalOffset;
    const y = Math.max(shellThick * 0.5, endY + tanY * along + outY * normalOffset);
    void yMid;
    return target.set(x, y, z);
  };

  const _p0 = new THREE.Vector3();
  const _pu = new THREE.Vector3();
  const _pv = new THREE.Vector3();
  const _du = new THREE.Vector3();
  const _dv = new THREE.Vector3();

  const evalNormal = (u: number, v: number, open: number, target: THREE.Vector3): THREE.Vector3 => {
    const eps = 0.002;
    const u0 = Math.max(0, u - eps);
    const u1 = Math.min(1, u + eps);
    const v0 = Math.max(0, v - eps);
    const v1 = Math.min(1, v + eps);
    evalPoint(u0, v, open, _p0);
    evalPoint(u1, v, open, _pu);
    _du.subVectors(_pu, _p0);

    evalPoint(u, v0, open, _p0);
    evalPoint(u, v1, open, _pv);
    _dv.subVectors(_pv, _p0);

    target.crossVectors(_dv, _du).normalize();
    return target;
  };

  return { evalPoint, evalNormal, shellThick };
}

/**
 * Builds and updates in-place a watertight, thick 2-material parametric leather wrap BufferGeometry
 * (Group 0 = outer full-grain / croc leather; Group 1 = inner suede lining + 4 sealed burnished edges).
 */
function createMorphableWrapShellGeometry(
  surf: ShellSurfaceEvaluator,
  nu = 52,
  nv = 20
): { geo: THREE.BufferGeometry; updateMorph: (open: number) => void } {
  const halfT = surf.shellThick * 0.5;
  const cols = nu + 1;
  const rows = nv + 1;
  const gridVerts = cols * rows;
  const rimQuads = nu * 2 + nv * 2;
  const totalVerts = gridVerts * 2 + rimQuads * 4;

  const positions = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const outerIndices: number[] = [];
  const innerAndRimIndices: number[] = [];

  for (let j = 0; j <= nv; j++) {
    const v = j / nv;
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      const q = j * cols + i;
      uvs[q * 2] = u;
      uvs[q * 2 + 1] = 1 - v;
      uvs[(gridVerts + q) * 2] = u;
      uvs[(gridVerts + q) * 2 + 1] = 1 - v;
    }
  }

  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * cols + i;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      outerIndices.push(a, c, b, b, c, d);

      const ia = gridVerts + a;
      const ib = gridVerts + b;
      const ic = gridVerts + c;
      const id = gridVerts + d;
      innerAndRimIndices.push(ia, ib, ic, ib, id, ic);
    }
  }

  // Pre-build rim index topology & UV coordinates once
  let rimVertexCursor = gridVerts * 2;
  const pushRimQuadTopology = () => {
    const base = rimVertexCursor;
    uvs[base * 2] = 0;
    uvs[base * 2 + 1] = 0;
    uvs[(base + 1) * 2] = 1;
    uvs[(base + 1) * 2 + 1] = 0;
    uvs[(base + 2) * 2] = 1;
    uvs[(base + 2) * 2 + 1] = 1;
    uvs[(base + 3) * 2] = 0;
    uvs[(base + 3) * 2 + 1] = 1;
    innerAndRimIndices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    rimVertexCursor += 4;
  };
  for (let k = 0; k < rimQuads; k++) pushRimQuadTopology();

  const allIndices = new Uint32Array(outerIndices.length + innerAndRimIndices.length);
  allIndices.set(outerIndices, 0);
  allIndices.set(innerAndRimIndices, outerIndices.length);

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(allIndices, 1));
  geo.addGroup(0, outerIndices.length, 0);
  geo.addGroup(outerIndices.length, innerAndRimIndices.length, 1);

  const p = new THREE.Vector3();
  const n = new THREE.Vector3();

  const copyVert = (dstIdx: number, srcIdx: number) => {
    positions[dstIdx * 3] = positions[srcIdx * 3];
    positions[dstIdx * 3 + 1] = positions[srcIdx * 3 + 1];
    positions[dstIdx * 3 + 2] = positions[srcIdx * 3 + 2];
  };

  const updateMorph = (open: number) => {
    for (let j = 0; j <= nv; j++) {
      const v = j / nv;
      for (let i = 0; i <= nu; i++) {
        const u = i / nu;
        surf.evalPoint(u, v, open, p);
        surf.evalNormal(u, v, open, n);
        const q = j * cols + i;
        positions[q * 3] = p.x + n.x * halfT;
        positions[q * 3 + 1] = p.y + n.y * halfT;
        positions[q * 3 + 2] = p.z + n.z * halfT;

        const iq = gridVerts + q;
        positions[iq * 3] = p.x - n.x * halfT;
        positions[iq * 3 + 1] = p.y - n.y * halfT;
        positions[iq * 3 + 2] = p.z - n.z * halfT;
      }
    }

    let cursor = gridVerts * 2;
    const writeRim = (a: number, b: number, c: number, d: number) => {
      copyVert(cursor, a);
      copyVert(cursor + 1, b);
      copyVert(cursor + 2, c);
      copyVert(cursor + 3, d);
      cursor += 4;
    };

    for (let i = 0; i < nu; i++) {
      writeRim(i, i + 1, gridVerts + i + 1, gridVerts + i);
    }
    for (let i = 0; i < nu; i++) {
      const o0 = nv * cols + i;
      const o1 = o0 + 1;
      writeRim(o1, o0, gridVerts + o0, gridVerts + o1);
    }
    for (let j = 0; j < nv; j++) {
      const o0 = j * cols;
      const o1 = (j + 1) * cols;
      writeRim(o1, o0, gridVerts + o0, gridVerts + o1);
    }
    for (let j = 0; j < nv; j++) {
      const o0 = j * cols + nu;
      const o1 = (j + 1) * cols + nu;
      writeRim(o0, o1, gridVerts + o1, gridVerts + o0);
    }

    posAttr.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  };

  updateMorph(0);
  return { geo, updateMorph };
}

/**
 * Generates a realistic 100-sheet micro-striated page block edge texture + crisp 3-layer cotton spread texture
 */
const LITE_PAPER: Record<LiteBookDesign['paperBase'], { base: string; grain: [string, string]; specks: number }> = {
  cream: { base: '#F4EFE4', grain: ['rgba(148,134,110,0.045)', 'rgba(186,174,152,0.035)'], specks: 0 },
  white: { base: '#FBFAF7', grain: ['rgba(150,150,150,0.03)', 'rgba(190,190,190,0.025)'], specks: 0 },
  cotton: { base: '#F1EDE4', grain: ['rgba(140,128,108,0.06)', 'rgba(200,190,170,0.05)'], specks: 160 },
  kraft: { base: '#C9AE86', grain: ['rgba(90,66,40,0.09)', 'rgba(235,215,180,0.07)'], specks: 420 },
  parchment: { base: '#EFE2C6', grain: ['rgba(150,120,80,0.06)', 'rgba(220,200,160,0.05)'], specks: 60 },
};

/** مولد الكتب اللايت: one page of a visitor-designed notebook — layer 1 the paper, layer 2 the vector layout, then
 *  the type in her chosen face and size, and the tab of the section the sheet belongs to. Drawn on a 512 × 700 page. */
export function drawLiteJournalPage(
  ctx: CanvasRenderingContext2D,
  design: LiteBookDesign,
  title: string,
  sheetNum: number,
  totalSheets: number,
  side: 'left' | 'right'
) {
  const w = 512, h = 700;
  const paper = LITE_PAPER[design.paperBase] || LITE_PAPER.cream;
  // layer 1: the paper
  ctx.fillStyle = paper.base;
  ctx.fillRect(0, 0, w, h);
  let seed = (sheetNum * 131 + (side === 'right' ? 17 : 73)) >>> 0;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = rnd() > 0.5 ? paper.grain[0] : paper.grain[1];
    ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2.0, 1 + rnd() * 1.1);
  }
  for (let i = 0; i < paper.specks; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(70,52,34,0.22)' : 'rgba(255,250,240,0.35)';
    ctx.beginPath(); ctx.arc(rnd() * w, rnd() * h, 0.5 + rnd() * 1.3, 0, Math.PI * 2); ctx.fill();
  }
  if (design.paperBase === 'parchment') {
    const g = ctx.createRadialGradient(w / 2, h / 2, w * 0.25, w / 2, h / 2, w * 0.75);
    g.addColorStop(0, 'rgba(255,250,240,0)'); g.addColorStop(1, 'rgba(150,115,70,0.22)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }
  const gutterGrad = side === 'right' ? ctx.createLinearGradient(0, 0, 48, 0) : ctx.createLinearGradient(w, 0, w - 48, 0);
  gutterGrad.addColorStop(0, 'rgba(38, 28, 18, 0.22)');
  gutterGrad.addColorStop(0.45, 'rgba(38, 28, 18, 0.05)');
  gutterGrad.addColorStop(1, 'rgba(38, 28, 18, 0)');
  ctx.fillStyle = gutterGrad;
  ctx.fillRect(side === 'right' ? 0 : w - 48, 0, 48, h);

  // layer 2: the vector layout
  const marginX = 46, topY = 74, bottomY = h - 62, ink = design.paperBase === 'kraft' ? 'rgba(80,58,36,0.45)' : 'rgba(155,145,128,0.42)';
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  if (design.paperPattern === 'ruled') {
    ctx.strokeStyle = ink; ctx.lineWidth = 1;
    for (let y = topY; y <= bottomY; y += 24) { ctx.beginPath(); ctx.moveTo(marginX, y + 0.5); ctx.lineTo(w - marginX, y + 0.5); ctx.stroke(); }
  } else if (design.paperPattern === 'dotted') {
    ctx.fillStyle = ink;
    for (let y = topY; y <= bottomY; y += 24) for (let x = marginX; x <= w - marginX; x += 24) { ctx.beginPath(); ctx.arc(x, y, 1.3, 0, Math.PI * 2); ctx.fill(); }
  } else if (design.paperPattern === 'grid') {
    ctx.strokeStyle = ink; ctx.lineWidth = 0.8;
    for (let y = topY; y <= bottomY; y += 24) { ctx.beginPath(); ctx.moveTo(marginX, y); ctx.lineTo(w - marginX, y); ctx.stroke(); }
    for (let x = marginX; x <= w - marginX; x += 24) { ctx.beginPath(); ctx.moveTo(x, topY); ctx.lineTo(x, bottomY); ctx.stroke(); }
  } else if (design.paperPattern === 'parchment') {
    ctx.strokeStyle = 'rgba(154,118,66,0.4)'; ctx.lineWidth = 1.8; ctx.strokeRect(28, 28, w - 56, h - 56);
  }
  ctx.restore();

  // the section this sheet belongs to, and its tab at the outer edge
  const sections = [...(design.sections || [])].sort((a, b) => a.fromSheet - b.fromSheet);
  const current = [...sections].reverse().find((sec) => sec.fromSheet <= sheetNum);
  const fs = Math.max(0.7, Math.min(1.5, design.fontScale || 1));
  const face = `${design.font || 'Alexandria'}, Tajawal, sans-serif`;
  if (current) {
    const idx = sections.indexOf(current), tabH = 92, tabW = 24, ty = 60 + (idx % 6) * (tabH + 6);
    const tx = side === 'right' ? w - tabW : 0;
    ctx.fillStyle = current.color;
    ctx.beginPath();
    ctx.roundRect(tx, ty, tabW, tabH, side === 'right' ? [8, 0, 0, 8] : [0, 8, 8, 0]);
    ctx.fill();
    ctx.save();
    ctx.translate(tx + tabW / 2, ty + tabH / 2);
    ctx.rotate(side === 'right' ? Math.PI / 2 : -Math.PI / 2);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = `600 ${Math.round(12 * fs)}px ${face}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.direction = 'rtl';
    ctx.fillText(current.name, 0, 0, tabH - 10);
    ctx.restore();
  }

  // the type
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(72, 60, 48, 0.78)';
  ctx.font = `600 ${Math.round(17 * fs)}px ${face}`;
  ctx.fillText(current ? `${title} · ${current.name}` : title, w - marginX - (side === 'right' && current ? 18 : 0), 46);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(122, 108, 90, 0.8)';
  ctx.font = `500 ${Math.round(13 * fs)}px ${face}`;
  const counterLabel = side === 'right'
    ? (sheetNum >= totalSheets ? `الورقة الأخيرة · ${sheetNum} / ${totalSheets}` : `ورقة ${sheetNum} / ${totalSheets}`)
    : (sheetNum > 1 ? `ورقة ${sheetNum - 1} / ${totalSheets}` : 'بداية الدفتر');
  ctx.fillText(counterLabel, marginX + (side === 'left' && current ? 18 : 0), 46);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(132, 118, 100, 0.78)';
  const pageNum = side === 'right' ? sheetNum * 2 - 1 : Math.max(0, (sheetNum - 1) * 2);
  if (pageNum > 0) ctx.fillText(`${pageNum}`, w * 0.5, h - 26);
  ctx.restore();
}

function createJournalSpreadCanvasTexture(
  title: string,
  sheetNum: number,
  totalSheets: number,
  side: 'left' | 'right',
  anisotropy: number,
  design?: LiteBookDesign
): THREE.CanvasTexture {
  if (design) {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 700;
    drawLiteJournalPage(canvas.getContext('2d')!, design, title, sheetNum, totalSheets, side);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.anisotropy = Math.max(1, anisotropy);
    tex.needsUpdate = true;
    return tex;
  }
  const w = 512;
  const h = 700;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Layer 1: Serene warm archival cream paper base matching user reference (#F4EFE4)
  ctx.fillStyle = '#F4EFE4';
  ctx.fillRect(0, 0, w, h);

  // Whisper-light organic handmade paper micro-grain
  let seed = (sheetNum * 131 + (side === 'right' ? 17 : 73)) >>> 0;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(148, 134, 110, 0.045)' : 'rgba(186, 174, 152, 0.035)';
    ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2.0, 1 + rnd() * 1.1);
  }

  // Soft natural spine crease shading
  const gutterGrad =
    side === 'right'
      ? ctx.createLinearGradient(0, 0, 48, 0)
      : ctx.createLinearGradient(w, 0, w - 48, 0);
  gutterGrad.addColorStop(0, 'rgba(38, 28, 18, 0.22)');
  gutterGrad.addColorStop(0.45, 'rgba(38, 28, 18, 0.05)');
  gutterGrad.addColorStop(1, 'rgba(38, 28, 18, 0)');
  ctx.fillStyle = gutterGrad;
  ctx.fillRect(side === 'right' ? 0 : w - 48, 0, 48, h);

  // Layer 2: Ultra-clean minimalist horizontal vector ruling lines with generous calm margins
  const marginX = 46;
  const topY = 74;
  const bottomY = h - 62;
  const lineStep = 24;
  ctx.strokeStyle = 'rgba(155, 145, 128, 0.42)';
  ctx.lineWidth = 1.0;
  for (let y = topY; y <= bottomY; y += lineStep) {
    ctx.beginPath();
    ctx.moveTo(marginX, y + 0.5);
    ctx.lineTo(w - marginX, y + 0.5);
    ctx.stroke();
  }

  // Layer 3: Subtle multiply-blended Arabic header & live sheet counter (1..100)
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(72, 60, 48, 0.72)';
  ctx.font = '600 17px Alexandria, Tajawal, sans-serif';
  ctx.fillText(title, w - marginX, 46);

  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(122, 108, 90, 0.78)';
  ctx.font = '500 13px Tajawal, sans-serif';
  const counterLabel =
    side === 'right'
      ? sheetNum >= totalSheets
        ? `الورقة الأخيرة · ${sheetNum} / ${totalSheets}`
        : `ورقة ${sheetNum} / ${totalSheets}`
      : sheetNum > 1
        ? `ورقة ${sheetNum - 1} / ${totalSheets}`
        : 'بداية الدفتر';
  ctx.fillText(counterLabel, marginX, 46);

  // Clean delicate page numeral at bottom margin
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(132, 118, 100, 0.75)';
  ctx.font = '500 13px Alexandria, sans-serif';
  const pageNum = side === 'right' ? sheetNum * 2 - 1 : Math.max(0, (sheetNum - 1) * 2);
  if (pageNum > 0) {
    ctx.fillText(`${pageNum}`, w * 0.5, h - 26);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Bookbinding physics profile (inspired by classic Smyth-sewn "2 cotton supers" & soft-glue binding):
 * Computes the exact curved bottom (spine throw-up hollow arch) and curved top (gull-wing saddle arch)
 * for any horizontal fraction u ∈ [0=spine gutter .. 1=outer fore-edge].
 */
export interface SewnProfileSample {
  bottomY: number;
  topY: number;
  shingleTopX: number; // Inward pull of top sheets along the arch (arc-length conservation)
}

function evalSewnBookProfile(
  u: number,
  stackH: number,
  totalH: number,
  openArch: number,
  sharedThrowUpH: number,
  out: SewnProfileSample
): SewnProfileSample {
  const o = THREE.MathUtils.clamp(openArch, 0, 1);
  const oPow = Math.pow(o, 1.3);

  // 1. Spine "throw-up" hollow arch underneath the gutter: lifts gracefully off the leather cover at u=0
  // and settles flat onto the cover by u ≈ 0.42 (creating the realistic hollow tunnel under the open spine!).
  const bottomY = sharedThrowUpH * Math.exp(-Math.pow(u / 0.21, 1.65));

  // 2. Local paper-stack thickness along u:
  // Compresses gently inside the sewn gutter fold (u=0), lofts smoothly into the gull-wing saddle crest (u≈0.28),
  // and settles cleanly to true stack thickness at the outer fore-edge (u=1).
  const gutterPinchFactor = 1 - 0.3 * oPow * Math.exp(-Math.pow(u / 0.085, 1.45));
  const archShape = Math.sin(Math.pow(u, 0.68) * Math.PI) * (1 - 0.18 * u);
  const archLoft = (0.014 + stackH * 0.36) * oPow * archShape;
  const localThick = Math.max(0.0022, stackH * gutterPinchFactor) + archLoft;

  out.bottomY = bottomY;
  out.topY = bottomY + localThick;

  // 3. Natural fore-edge shingling: upper pages wrap a tighter inner arc around the spine,
  // pulling subtly inward relative to the bottom pages at the outer fore-edge.
  const thicknessRatio = THREE.MathUtils.clamp(stackH / Math.max(0.025, totalH), 0.15, 1);
  out.shingleTopX = -0.026 * oPow * Math.pow(u, 1.35) * thicknessRatio;
  return out;
}

/**
 * Builds a morphable, watertight 6-face Curved Book-Block BufferGeometry for either the right (+1)
 * or left (-1) half of a sewn journal.
 * - Origin x = 0 sits right at the sewn spine edge; y = 0 sits flush on the leather cover surface.
 * - Front (+Z) & Back (-Z) cut faces map UV.v = yFrac ∈ [0..1] so the 100-sheet striations bend
 *   continuously with the saddle arch and spine throw-up hollow!
 * - Material groups: 0 = pageEdgeMat (front, back, fore-edge), 1 = spineLinerMat (inner spine),
 *   2 = creamPaperMat (curved top), 3 = insertCoverMat (curved bottom).
 */
export function createCurvedBookBlockGeometry(
  pageW: number,
  pageD: number,
  sideSign: 1 | -1,
  nu = 28,
  ny = 4
): {
  geo: THREE.BufferGeometry;
  updateBlock: (stackH: number, totalH: number, openArch: number, sharedThrowUpH: number) => void;
} {
  const halfD = pageD * 0.5;
  const cols = nu + 1;
  const rowsY = ny + 1;

  // Vertex counts per face (dedicated vertices per face for crisp crease normals between cut edges and top/bottom!)
  const topVerts = cols * 2;
  const botVerts = cols * 2;
  const frontVerts = cols * rowsY;
  const backVerts = cols * rowsY;
  const foreVerts = 2 * rowsY;
  const spineVerts = 2 * rowsY;

  const offTop = 0;
  const offBot = offTop + topVerts;
  const offFront = offBot + botVerts;
  const offBack = offFront + frontVerts;
  const offFore = offBack + backVerts;
  const offSpine = offFore + foreVerts;
  const totalVerts = offSpine + spineVerts;

  const positions = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  const edgeIndices: number[] = []; // Group 0: front, back, outer fore-edge (striated pages!)
  const spineIndices: number[] = []; // Group 1: inner spine binding edge
  const topIndices: number[] = []; // Group 2: curved top sheet surface
  const botIndices: number[] = []; // Group 3: curved bottom endpaper surface

  const flip = sideSign < 0;
  const pushTri = (arr: number[], a: number, b: number, c: number) => {
    if (flip) arr.push(a, c, b);
    else arr.push(a, b, c);
  };

  // 1. Top & Bottom UVs + Topology
  for (let k = 0; k <= 1; k++) {
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      const idxT = offTop + k * cols + i;
      uvs[idxT * 2] = u;
      uvs[idxT * 2 + 1] = 1 - k;

      const idxB = offBot + k * cols + i;
      uvs[idxB * 2] = u;
      uvs[idxB * 2 + 1] = 1 - k;
    }
  }
  for (let i = 0; i < nu; i++) {
    const aT = offTop + i;
    const bT = aT + 1;
    const cT = aT + cols;
    const dT = cT + 1;
    pushTri(topIndices, aT, cT, bT);
    pushTri(topIndices, bT, cT, dT);

    const aB = offBot + i;
    const bB = aB + 1;
    const cB = aB + cols;
    const dB = cB + 1;
    pushTri(botIndices, aB, bB, cB);
    pushTri(botIndices, bB, dB, cB);
  }

  // 2. Front (+Z) & Back (-Z) Cut Edge UVs + Topology (UV.y = yFrac so page lines curve with the arch!)
  for (let r = 0; r <= ny; r++) {
    const yFrac = r / ny;
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      const idxF = offFront + r * cols + i;
      uvs[idxF * 2] = u;
      uvs[idxF * 2 + 1] = yFrac;

      const idxBk = offBack + r * cols + i;
      uvs[idxBk * 2] = u;
      uvs[idxBk * 2 + 1] = yFrac;
    }
  }
  for (let r = 0; r < ny; r++) {
    for (let i = 0; i < nu; i++) {
      const aF = offFront + r * cols + i;
      const bF = aF + 1;
      const cF = aF + cols;
      const dF = cF + 1;
      pushTri(edgeIndices, aF, bF, cF);
      pushTri(edgeIndices, bF, dF, cF);

      const aBk = offBack + r * cols + i;
      const bBk = aBk + 1;
      const cBk = aBk + cols;
      const dBk = cBk + 1;
      pushTri(edgeIndices, aBk, cBk, bBk);
      pushTri(edgeIndices, bBk, cBk, dBk);
    }
  }

  // 3. Outer Fore-Edge (u = 1) & Inner Spine Edge (u = 0) UVs + Topology
  for (let r = 0; r <= ny; r++) {
    const yFrac = r / ny;
    for (let k = 0; k <= 1; k++) {
      const idxFo = offFore + r * 2 + k;
      uvs[idxFo * 2] = k;
      uvs[idxFo * 2 + 1] = yFrac;

      const idxSp = offSpine + r * 2 + k;
      uvs[idxSp * 2] = k;
      uvs[idxSp * 2 + 1] = yFrac;
    }
  }
  for (let r = 0; r < ny; r++) {
    const aFo = offFore + r * 2;
    const bFo = aFo + 1;
    const cFo = aFo + 2;
    const dFo = cFo + 1;
    pushTri(edgeIndices, aFo, cFo, bFo);
    pushTri(edgeIndices, bFo, cFo, dFo);

    const aSp = offSpine + r * 2;
    const bSp = aSp + 1;
    const cSp = aSp + 2;
    const dSp = cSp + 1;
    pushTri(spineIndices, aSp, bSp, cSp);
    pushTri(spineIndices, bSp, dSp, cSp);
  }

  const allIndices = new Uint32Array(
    edgeIndices.length + spineIndices.length + topIndices.length + botIndices.length
  );
  let idxCursor = 0;
  allIndices.set(edgeIndices, idxCursor);
  const g0Start = idxCursor;
  idxCursor += edgeIndices.length;

  allIndices.set(spineIndices, idxCursor);
  const g1Start = idxCursor;
  idxCursor += spineIndices.length;

  allIndices.set(topIndices, idxCursor);
  const g2Start = idxCursor;
  idxCursor += topIndices.length;

  allIndices.set(botIndices, idxCursor);
  const g3Start = idxCursor;

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(allIndices, 1));
  geo.addGroup(g0Start, edgeIndices.length, 0);
  geo.addGroup(g1Start, spineIndices.length, 1);
  geo.addGroup(g2Start, topIndices.length, 2);
  geo.addGroup(g3Start, botIndices.length, 3);

  const sample: SewnProfileSample = { bottomY: 0, topY: 0, shingleTopX: 0 };

  const setV = (idx: number, x: number, y: number, z: number) => {
    positions[idx * 3] = x;
    positions[idx * 3 + 1] = y;
    positions[idx * 3 + 2] = z;
  };

  const updateBlock = (
    stackH: number,
    totalH: number,
    openArch: number,
    sharedThrowUpH: number
  ) => {
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      evalSewnBookProfile(u, stackH, totalH, openArch, sharedThrowUpH, sample);
      const baseX = u * pageW;
      const topX = sideSign * (baseX + sample.shingleTopX);
      const botX = sideSign * baseX;

      // Top & Bottom faces
      setV(offTop + i, topX, sample.topY, -halfD);
      setV(offTop + cols + i, topX, sample.topY, halfD);

      setV(offBot + i, botX, sample.bottomY, -halfD);
      setV(offBot + cols + i, botX, sample.bottomY, halfD);

      // Front (+Z) & Back (-Z) cut faces with smooth arched vertical layers
      for (let r = 0; r <= ny; r++) {
        const yFrac = r / ny;
        // Subtle convex bow along the vertical shingle curve so the fore-edge feels softly cut, not razor-straight
        const shingleCurve = Math.pow(yFrac, 1.15);
        const x = sideSign * (baseX + sample.shingleTopX * shingleCurve);
        const y = THREE.MathUtils.lerp(sample.bottomY, sample.topY, yFrac);
        setV(offFront + r * cols + i, x, y, halfD);
        setV(offBack + r * cols + i, x, y, -halfD);

        if (i === nu) {
          setV(offFore + r * 2, x, y, -halfD);
          setV(offFore + r * 2 + 1, x, y, halfD);
        }
        if (i === 0) {
          setV(offSpine + r * 2, x, y, -halfD);
          setV(offSpine + r * 2 + 1, x, y, halfD);
        }
      }
    }

    posAttr.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  };

  updateBlock(0.06, 0.12, 0, 0);
  return { geo, updateBlock };
}

/**
 * Curved arched page mesh for open journal spreads, fanned upper loose sheets,
 * & live 0.5s 3D page-turning animation.
 */
function createJournalCurvedSheetGeo(nu: number, nv: number): THREE.BufferGeometry {
  const vertCount = (nu + 1) * (nv + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const q = j * (nu + 1) + i;
      uvs[q * 2] = i / nu;
      uvs[q * 2 + 1] = 1 - j / nv;
    }
  }
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i;
      const b = a + 1;
      const c = a + nu + 1;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

const _sheetSample: SewnProfileSample = { bottomY: 0, topY: 0, shingleTopX: 0 };

/**
 * Shapes a resting open spread or fanned upper loose drape sheet so it conforms EXACTLY
 * to the underlying Smyth-sewn curved book block (zero clipping, realistic layered fore-edge air gaps!).
 */
export function shapeRestingSewnSheet(
  geo: THREE.BufferGeometry,
  nu: number,
  nv: number,
  pageW: number,
  pageD: number,
  sideSign: 1 | -1,
  baseY: number,
  stackH: number,
  totalH: number,
  openArch: number,
  sharedThrowUpH: number,
  layerLift: number,
  foreCurl: number
) {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const flipU = sideSign < 0;
  for (let i = 0; i <= nu; i++) {
    // Keep UV left-to-right readable on both left & right spreads!
    const uGeo = i / nu;
    const uRadial = flipU ? 1 - uGeo : uGeo;
    evalSewnBookProfile(uRadial, stackH, totalH, openArch, sharedThrowUpH, _sheetSample);

    const x = sideSign * (uRadial * pageW + _sheetSample.shingleTopX);
    // Gentle layered paper separation: tight at the sewn spine (uRadial=0), delicately fanned toward the outer edge!
    const archBreath = Math.sin(uRadial * Math.PI) * layerLift * 0.55;
    const outerFan = Math.pow(uRadial, 2.35) * foreCurl;
    const yBase = baseY + _sheetSample.topY + 0.0012 + layerLift * (0.2 + 0.8 * uRadial) + archBreath + outerFan;

    for (let j = 0; j <= nv; j++) {
      const v = j / nv;
      const zNorm = v * 2 - 1; // -1 (top edge) to +1 (bottom edge)
      // Whisper-subtle organic corner lift so upper sheets feel alive and tactile
      const cornerWave = Math.pow(uRadial, 2.4) * Math.pow(Math.abs(zNorm), 2.0) * foreCurl * 0.42;
      const z = zNorm * (pageD * 0.5);
      pos.setXYZ(j * (nu + 1) + i, x, yBase + cornerWave, z);
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
}

/**
 * Shapes the live 3D turning sheet as it lifts off the curved right saddle arch,
 * arcs smoothly over the spine gutter, and lands flush onto the curved left saddle arch.
 */
function shapeJournalSheet(
  geo: THREE.BufferGeometry,
  nu: number,
  nv: number,
  w: number,
  d: number,
  baseY: number,
  rightH: number,
  leftH: number,
  totalH: number,
  sharedThrowUpH: number,
  theta: number,
  bend: number
) {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const c = Math.cos(theta);
  const sn = Math.sin(theta);
  const blendLeft = (1 - c) * 0.5; // 0 when on right, 1 when on left
  const activeStackH = THREE.MathUtils.lerp(rightH, leftH, blendLeft);

  evalSewnBookProfile(0, activeStackH, totalH, 1, sharedThrowUpH, _sheetSample);
  const yGutter = baseY + _sheetSample.topY + 0.008;

  for (let i = 0; i <= nu; i++) {
    const u = i / nu;
    evalSewnBookProfile(u, activeStackH, totalH, 1, sharedThrowUpH, _sheetSample);
    const s = w * u + _sheetSample.shingleTopX * Math.abs(c);
    const restingY = baseY + _sheetSample.topY + 0.011;
    const saddleOffset = (restingY - yGutter) * Math.abs(c);
    const lag = bend * w * 0.34 * u * u;

    for (let j = 0; j <= nv; j++) {
      const v = j / nv;
      const cornerLead = bend * 0.042 * u * u * v * sn;
      const x = s * c + (lag + cornerLead) * sn;
      const y =
        yGutter +
        s * sn +
        saddleOffset -
        Math.abs(lag) * c * c * 0.26 +
        Math.abs(cornerLead) * 0.16;
      const z = -d * 0.5 + d * v;
      pos.setXYZ(j * (nu + 1) + i, x, y, z);
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
}

function createFourPointStarCharm(goldMat: THREE.Material, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const buildStar = (outerR: number, innerR: number, depth: number) => {
    const shape = new THREE.Shape();
    shape.moveTo(0, outerR);
    shape.quadraticCurveTo(innerR * 0.45, innerR * 0.45, outerR * 0.86, 0);
    shape.quadraticCurveTo(innerR * 0.45, -innerR * 0.45, 0, -outerR);
    shape.quadraticCurveTo(-innerR * 0.45, -innerR * 0.45, -outerR * 0.86, 0);
    shape.quadraticCurveTo(-innerR * 0.45, innerR * 0.45, 0, outerR);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: depth * 0.42,
      bevelSize: outerR * 0.045,
      bevelSegments: 3,
      curveSegments: 14,
    });
    geo.center();
    return new THREE.Mesh(geo, goldMat);
  };

  const mainStar = buildStar(0.068 * scale, 0.022 * scale, 0.008 * scale);
  mainStar.castShadow = true;
  g.add(mainStar);

  const miniStar = buildStar(0.026 * scale, 0.009 * scale, 0.006 * scale);
  miniStar.position.set(0.048 * scale, 0.032 * scale, 0.002 * scale);
  g.add(miniStar);

  const bail = new THREE.Mesh(new THREE.TorusGeometry(0.011 * scale, 0.0026 * scale, 10, 18), goldMat);
  bail.position.set(0, 0.068 * scale, 0);
  g.add(bail);

  return g;
}

function createShellAndFishCharms(goldMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const shellShape = new THREE.Shape();
  shellShape.moveTo(0, 0.038);
  shellShape.bezierCurveTo(0.048, 0.03, 0.056, -0.018, 0.032, -0.044);
  shellShape.quadraticCurveTo(0, -0.058, -0.032, -0.044);
  shellShape.bezierCurveTo(-0.056, -0.018, -0.048, 0.03, 0, 0.038);
  const shellGeo = new THREE.ExtrudeGeometry(shellShape, {
    depth: 0.01,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 3,
    curveSegments: 16,
  });
  shellGeo.center();
  const shell = new THREE.Mesh(shellGeo, goldMat);
  shell.position.set(0.042, 0.004, 0.025);
  shell.rotation.z = -0.18;
  shell.castShadow = true;
  g.add(shell);

  const fishShape = new THREE.Shape();
  fishShape.moveTo(0, 0.038);
  fishShape.quadraticCurveTo(0.018, 0.006, 0.008, -0.026);
  fishShape.lineTo(0.018, -0.044);
  fishShape.lineTo(0, -0.036);
  fishShape.lineTo(-0.018, -0.044);
  fishShape.lineTo(-0.008, -0.026);
  fishShape.quadraticCurveTo(-0.018, 0.006, 0, 0.038);
  const fishGeo = new THREE.ExtrudeGeometry(fishShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  fishGeo.center();
  const fish = new THREE.Mesh(fishGeo, goldMat);
  fish.position.set(-0.036, 0.003, 0.032);
  fish.rotation.z = 0.24;
  fish.castShadow = true;
  g.add(fish);
  return g;
}

function createMiniPadlockCharm(goldMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.032, 0.014), goldMat);
  body.position.y = -0.026;
  g.add(body);
  const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.0095, 0.0025, 8, 16, Math.PI), goldMat);
  shackle.position.y = -0.008;
  g.add(shackle);
  return g;
}

/**
 * Builds a complete, OPENABLE 100-Sheet Soft-Wrap Leather Journal Rig!
 * Closed (open=0): Sculpted pinched leather wrap with brass eyelets, elastic cord, charms & recessed inserts.
 * Open (open=1): Continuous leather sheet unfolds flat on the desk revealing ~100 cotton sheets split into
 * left & right dynamic stacks with arched open pages and a live 3D curved page-turning mesh!
 */
export function buildSoftWrapLeatherJournal(spec: SoftLeatherJournalSpec): SoftLeatherJournalHandle {
  const { width: bW, depth: bD, height: bH } = spec;
  const layout: JournalLayoutType = spec.layout || 'band_wrap';
  const totalSheets = spec.totalSheets ?? 100;
  const group = new THREE.Group();
  const shellThick = 0.0138;

  // Offset inner container so when closed (open=0), visual center aligns with group origin (x = 0)
  const rigRoot = new THREE.Group();
  group.add(rigRoot);

  const surf = createArticulatedSoftWrapEvaluator(bW, bD, bH, shellThick);
  const { geo: shellGeo, updateMorph } = createMorphableWrapShellGeometry(surf, 52, 20);

  const fallbackColor: Record<SoftLeatherJournalSkin, number> = {
    croc_oxblood: 0x4b1018,
    espresso_supple: 0x33211a,
    hornback_cognac: 0x6c361a,
    croc_forest: 0x1a3e2c,
    obsidian_wrinkled: 0x22201e,
    pony_cowhide: 0xede6d9,
    pony_zebra: 0xeae3d5,
    pony_dalmatian: 0xf0eae0,
    croc_cowhide_split: 0x4d3428,
  };
  const suedeColor: Record<SoftLeatherJournalSkin, number> = {
    croc_oxblood: 0x69343b,
    espresso_supple: 0x564035,
    hornback_cognac: 0x7a4e33,
    croc_forest: 0x335342,
    obsidian_wrinkled: 0x423e3b,
    pony_cowhide: 0xc2bcb2,
    pony_zebra: 0xbeb8ae,
    pony_dalmatian: 0xc6c0b6,
    croc_cowhide_split: 0xbcb5aa,
  };
  const cordColor: Record<SoftLeatherJournalSkin, number> = {
    croc_oxblood: 0x5c111b,
    espresso_supple: 0xd4b26a,
    hornback_cognac: 0x3c1e0e,
    croc_forest: 0xb99a54,
    obsidian_wrinkled: 0xc9aa66,
    pony_cowhide: 0x2d211b,
    pony_zebra: 0x22201e,
    pony_dalmatian: 0x242220,
    croc_cowhide_split: 0x2b1913,
  };

  const outerLeatherMat = new THREE.MeshPhysicalMaterial({
    color: fallbackColor[spec.skin],
    roughness: 0.48,
    metalness: 0.02,
    ior: 1.46,
    specularIntensity: 0.54,
  });
  const pbrBinding = bindSculptedLeatherJournalPBR(outerLeatherMat, {
    skin: spec.skin,
    monogram: spec.monogram,
    anisotropy: spec.anisotropy,
    custom: spec.design
      ? { color: spec.design.coverColor, image: spec.design.coverImage, relief: spec.design.coverRelief, reliefTile: spec.design.reliefTile }
      : undefined,
    onReady: () => {
      outerLeatherMat.color.setHex(0xffffff);
      spec.onTextureReady();
    },
  });

  // Authentic velvety unlined suede underside (soft grazing nap sheen matching raw leather reverse!)
  const innerSuedeMat = new THREE.MeshPhysicalMaterial({
    color: suedeColor[spec.skin],
    roughness: 0.94,
    metalness: 0.0,
    sheen: 0.64,
    sheenColor: new THREE.Color(suedeColor[spec.skin]).offsetHSL(0, -0.05, 0.14),
    sheenRoughness: 0.8,
  });

  const shellMesh = new THREE.Mesh(shellGeo, [outerLeatherMat, innerSuedeMat]);
  shellMesh.castShadow = true;
  shellMesh.receiveShadow = true;
  shellMesh.frustumCulled = false;
  rigRoot.add(shellMesh);

  const goldHardwareMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6c474,
    metalness: 0.95,
    roughness: 0.19,
    clearcoat: 0.35,
    clearcoatRoughness: 0.12,
  });

  // -------------------------------------------------------------------------
  // 2. ~100-SHEET COTTON PAPER BLOCK (Right Stack + Left Stack + Open Spread + Live 3D Turning Page!)
  // -------------------------------------------------------------------------
  const maxBlockH = bH - shellThick * 2.55; // ~100 sheets tucked cleanly inside convex leather cover!
  const pageW = bW - 0.12;
  const pageD = bD - 0.095;
  const spineHingeX = bH * 0.51; // Exact inner spine crease X

  const insertCoverHex =
    spec.skin === 'croc_oxblood'
      ? 0xe3c2c6
      : spec.skin === 'espresso_supple'
        ? 0x591822
        : 0xd9ccb6;
  const insertCoverMat = new THREE.MeshStandardMaterial({ color: insertCoverHex, roughness: 0.84 });
  const pageEdgeMat = new THREE.MeshStandardMaterial({
    map: spec.pageStackTex,
    roughness: 0.9,
    metalness: 0.0,
  });
  const creamPaperMat = new THREE.MeshStandardMaterial({ color: 0xf7f2e8, roughness: 0.9 });

  const spineLinerMat = new THREE.MeshStandardMaterial({
    color: 0xe6ded0, // Natural woven cotton-super cloth backing
    roughness: 0.95,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  // Right curved Smyth-sewn book block (morphs from neat closed slab to curved gull-wing saddle arch with spine throw-up hollow!)
  const rightBlock = createCurvedBookBlockGeometry(pageW, pageD, 1, 28, 4);
  const rightStackMesh = new THREE.Mesh(rightBlock.geo, [
    pageEdgeMat,
    spineLinerMat,
    creamPaperMat,
    insertCoverMat,
  ]);
  rightStackMesh.castShadow = true;
  rightStackMesh.receiveShadow = true;
  rightStackMesh.frustumCulled = false;
  rigRoot.add(rightStackMesh);

  // Subtle divider band visible on fore-edge when closed showing 2 bound 50-sheet signatures (= 100 sheets total!)
  const midCardSheet = new THREE.Mesh(
    new THREE.BoxGeometry(pageW * 0.96, 0.0034, pageD * 0.98),
    insertCoverMat
  );
  rigRoot.add(midCardSheet);

  // Shared Left-Half Pivot Group so curved left stack, loose drape sheets & readable spread stay glued together at EVERY opening angle!
  const leftPageGroup = new THREE.Group();
  rigRoot.add(leftPageGroup);

  // Left curved Smyth-sewn book block (rises smoothly as you open & flip through all 100 sheets!)
  const leftBlock = createCurvedBookBlockGeometry(pageW, pageD, -1, 28, 4);
  const leftStackMesh = new THREE.Mesh(leftBlock.geo, [
    pageEdgeMat,
    spineLinerMat,
    creamPaperMat,
    insertCoverMat,
  ]);
  leftStackMesh.castShadow = true;
  leftStackMesh.receiveShadow = true;
  leftStackMesh.frustumCulled = false;
  leftPageGroup.add(leftStackMesh);

  // Woven "cotton super" spine arch bridge spanning the hollow throw-up tunnel underneath the gutter!
  const bridgeNu = 16;
  const spineBridgeGeo = createJournalCurvedSheetGeo(bridgeNu, 1);
  const spineBridgeMesh = new THREE.Mesh(spineBridgeGeo, spineLinerMat);
  spineBridgeMesh.receiveShadow = true;
  spineBridgeMesh.frustumCulled = false;
  spineBridgeMesh.visible = false;
  rigRoot.add(spineBridgeMesh);

  // Organic loose kraft slip tucked cleanly inside the right fore-edge (never pokes through top cover!)
  const looseSlip = new THREE.Mesh(
    new THREE.BoxGeometry(pageW * 0.62, 0.0028, pageD * 0.36),
    new THREE.MeshStandardMaterial({
      color: 0xf6efe2,
      map: spec.kraftPaperTex || null,
      roughness: 0.88,
    })
  );
  looseSlip.rotation.y = 0.055;
  looseSlip.castShadow = false;
  rigRoot.add(looseSlip);

  // Open Arched Left & Right Cotton Spreads + 2 Fanned Upper Loose Drape Sheets per side + Live 3D Turning Page!
  const sheetNu = 22;
  const sheetNv = 8;
  let currentSheet = 18; // Opens naturally around sheet 18 of 100 so both left & right curved stacks show rich thickness!
  let rightTex = createJournalSpreadCanvasTexture(
    spec.bookTitle,
    currentSheet,
    totalSheets,
    'right',
    spec.anisotropy,
    spec.design
  );
  let leftTex = createJournalSpreadCanvasTexture(
    spec.bookTitle,
    currentSheet,
    totalSheets,
    'left',
    spec.anisotropy,
    spec.design
  );

  const rightSpreadMat = new THREE.MeshStandardMaterial({
    map: rightTex,
    roughness: 0.86,
    side: THREE.DoubleSide,
  });
  const leftSpreadMat = new THREE.MeshStandardMaterial({
    map: leftTex,
    roughness: 0.86,
    side: THREE.DoubleSide,
  });
  const turningBackTex = createReverseRuledPaperTexture(spec.anisotropy, false);
  const turningBackMat = new THREE.MeshStandardMaterial({
    map: turningBackTex,
    roughness: 0.88,
    side: THREE.BackSide,
  });
  const drapeSheetMat = new THREE.MeshStandardMaterial({
    color: 0xf2ece0,
    roughness: 0.9,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  // 2 delicate splayed loose upper sheets per side beneath the top spread (just like sewn-book cross-sections!)
  const rightDrape1Geo = createJournalCurvedSheetGeo(sheetNu, 4);
  const rightDrape1Mesh = new THREE.Mesh(rightDrape1Geo, drapeSheetMat);
  rightDrape1Mesh.receiveShadow = true;
  rightDrape1Mesh.frustumCulled = false;
  rigRoot.add(rightDrape1Mesh);

  const rightDrape2Geo = createJournalCurvedSheetGeo(sheetNu, 4);
  const rightDrape2Mesh = new THREE.Mesh(rightDrape2Geo, drapeSheetMat);
  rightDrape2Mesh.receiveShadow = true;
  rightDrape2Mesh.frustumCulled = false;
  rigRoot.add(rightDrape2Mesh);

  const leftDrape1Geo = createJournalCurvedSheetGeo(sheetNu, 4);
  const leftDrape1Mesh = new THREE.Mesh(leftDrape1Geo, drapeSheetMat);
  leftDrape1Mesh.receiveShadow = true;
  leftDrape1Mesh.frustumCulled = false;
  leftPageGroup.add(leftDrape1Mesh);

  const leftDrape2Geo = createJournalCurvedSheetGeo(sheetNu, 4);
  const leftDrape2Mesh = new THREE.Mesh(leftDrape2Geo, drapeSheetMat);
  leftDrape2Mesh.receiveShadow = true;
  leftDrape2Mesh.frustumCulled = false;
  leftPageGroup.add(leftDrape2Mesh);

  const rightSpreadGeo = createJournalCurvedSheetGeo(sheetNu, sheetNv);
  const rightSpreadMesh = new THREE.Mesh(rightSpreadGeo, rightSpreadMat);
  rightSpreadMesh.receiveShadow = true;
  rightSpreadMesh.frustumCulled = false;
  rigRoot.add(rightSpreadMesh);

  const leftSpreadGeo = createJournalCurvedSheetGeo(sheetNu, sheetNv);
  const leftSpreadMesh = new THREE.Mesh(leftSpreadGeo, leftSpreadMat);
  leftSpreadMesh.receiveShadow = true;
  leftSpreadMesh.frustumCulled = false;
  leftPageGroup.add(leftSpreadMesh);

  // Two-sided turning page (FrontSide front text + BackSide clean reverse ruled page -> ZERO mirrored text!)
  const turningGeo = createJournalCurvedSheetGeo(sheetNu, sheetNv);
  const turningMesh = new THREE.Group();
  const turningFrontMat = new THREE.MeshStandardMaterial({
    map: rightTex,
    roughness: 0.86,
    side: THREE.FrontSide,
  });
  const turningFront = new THREE.Mesh(turningGeo, turningFrontMat);
  turningFront.castShadow = true;
  turningFront.receiveShadow = true;
  turningFront.frustumCulled = false;
  const turningBack = new THREE.Mesh(turningGeo, turningBackMat);
  turningBack.receiveShadow = true;
  turningBack.frustumCulled = false;
  turningMesh.add(turningFront, turningBack);
  turningMesh.visible = false;
  rigRoot.add(turningMesh);

  // -------------------------------------------------------------------------
  // 3. TAUT ELASTIC CLOSURE CORD (Physically flush against cover & smoothly hugging fore-edge!)
  // -------------------------------------------------------------------------
  const cordRadius = spec.skin === 'espresso_supple' ? 0.0048 : 0.0052;
  const cordPts: THREE.Vector3[] = [];
  const tmpP = new THREE.Vector3();
  const tmpN = new THREE.Vector3();
  const cordV = 0.5;
  const cordOffset = shellThick * 0.5 + cordRadius * 0.42; // Seated snugly into the leather surface (zero air gap!)
  const samples = 64;
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    surf.evalPoint(u, cordV, 0, tmpP);
    surf.evalNormal(u, cordV, 0, tmpN);
    cordPts.push(
      new THREE.Vector3(
        tmpP.x + tmpN.x * cordOffset,
        tmpP.y + tmpN.y * cordOffset,
        tmpP.z + tmpN.z * cordOffset
      )
    );
  }

  // Smooth taut arc around the right fore-edge lip & vertical page block (zero kink, zero floating loop!)
  const topLip = cordPts[cordPts.length - 1];
  const botLip = cordPts[0];
  const lipRadius = Math.max(0.008, shellThick * 0.5 + cordRadius * 0.45);
  const edgeX = Math.max(topLip.x, botLip.x);
  const foreSteps = 8;
  for (let k = 1; k < foreSteps; k++) {
    const t = k / foreSteps; // 0 = top front cover lip -> 1 = bottom back cover lip
    const y = THREE.MathUtils.lerp(topLip.y, botLip.y, t);
    // Subtle taut elastic hug: wraps smoothly around the top & bottom leather lips, pulls taut along the pages!
    const bulge = Math.sin(t * Math.PI) * lipRadius * 0.35 + (1 - Math.abs(t * 2 - 1)) * 0.002;
    cordPts.push(new THREE.Vector3(edgeX + lipRadius * 0.42 + bulge * 0.3, y, 0));
  }

  const cordCurve = new THREE.CatmullRomCurve3(cordPts, true, 'centripetal', 0.5);
  const cordMat = new THREE.MeshStandardMaterial({
    color: cordColor[spec.skin],
    roughness: spec.skin === 'espresso_supple' ? 0.42 : 0.76,
    metalness: spec.skin === 'espresso_supple' ? 0.38 : 0.04,
  });
  const elasticCordMesh = new THREE.Mesh(
    new THREE.TubeGeometry(cordCurve, 112, cordRadius, 12, true),
    cordMat
  );
  elasticCordMesh.castShadow = false;
  elasticCordMesh.receiveShadow = true;
  elasticCordMesh.visible = layout === 'band_wrap';
  rigRoot.add(elasticCordMesh);

  // -------------------------------------------------------------------------
  // 3B. DIE-CUT CLOSURE FLAPS FOR 'trifold_wrap' (Full-Height Flap!) & 'tab_buckle' (Side Snap Tab!)
  // -------------------------------------------------------------------------
  let flapRiserPivot: THREE.Group | null = null;
  let flapTonguePivot: THREE.Group | null = null;
  if (layout === 'trifold_wrap' || layout === 'tab_buckle') {
    const isFullHeight = layout === 'trifold_wrap';
    const flapDepth = isFullHeight ? bD * 0.99 : Math.min(0.24, bD * 0.24);
    const flapRiserLen = bH - shellThick * 0.4; // Exact height of the closed journal!
    const flapTongueLen = isFullHeight ? bW * 0.34 : bW * 0.28;

    flapRiserPivot = new THREE.Group();
    flapRiserPivot.position.set(bW, shellThick * 0.5, 0);
    rigRoot.add(flapRiserPivot);

    const riserMesh = new THREE.Mesh(
      new THREE.BoxGeometry(flapRiserLen, shellThick * 0.92, flapDepth),
      outerLeatherMat
    );
    riserMesh.position.set(flapRiserLen * 0.5, 0, 0);
    riserMesh.castShadow = true;
    riserMesh.receiveShadow = true;
    flapRiserPivot.add(riserMesh);

    flapTonguePivot = new THREE.Group();
    flapTonguePivot.position.set(flapRiserLen, 0, 0);
    flapRiserPivot.add(flapTonguePivot);

    const tongueMesh = new THREE.Mesh(
      new THREE.BoxGeometry(flapTongueLen, shellThick * 0.92, flapDepth),
      outerLeatherMat
    );
    tongueMesh.position.set(flapTongueLen * 0.5, 0, 0);
    tongueMesh.castShadow = true;
    tongueMesh.receiveShadow = true;
    flapTonguePivot.add(tongueMesh);

    // Polished brass snap studs (dual snap on full-height trifold like m5双扣 / a6half; single snap on side tab!)
    const studZs = isFullHeight ? [-flapDepth * 0.32, flapDepth * 0.32] : [0];
    for (const sz of studZs) {
      const stud = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.02, 0.01, 16),
        goldHardwareMat
      );
      stud.position.set(flapTongueLen * 0.72, -shellThick * 0.52, sz);
      flapTonguePivot.add(stud);
    }
  }

  // -------------------------------------------------------------------------
  // 4. 6 BRASS SPINE EYELETS + HANGING MINI PADLOCK (Follow live spine morph!)
  // -------------------------------------------------------------------------
  const eyeletGeo = new THREE.TorusGeometry(0.0135, 0.0042, 10, 20);
  const holeDotGeo = new THREE.CircleGeometry(0.0095, 12);
  const holeDotMat = new THREE.MeshStandardMaterial({ color: 0x0d0604, roughness: 0.95 });
  const spineUs = [0.435, 0.5, 0.565];
  const spineVs = [0.068, 0.932];
  const eyeletRefs: { u: number; v: number; grommet: THREE.Mesh; dot: THREE.Mesh }[] = [];

  for (const ev of spineVs) {
    for (const eu of spineUs) {
      const grommet = new THREE.Mesh(eyeletGeo, goldHardwareMat);
      const dot = new THREE.Mesh(holeDotGeo, holeDotMat);
      rigRoot.add(grommet);
      rigRoot.add(dot);
      eyeletRefs.push({ u: eu, v: ev, grommet, dot });
    }
  }

  const padlock = createMiniPadlockCharm(goldHardwareMat);
  rigRoot.add(padlock);

  // -------------------------------------------------------------------------
  // 5. FRONT ELASTIC CORD CHARM (4-Point Gold Star OR Scalloped Shell & Fish)
  // -------------------------------------------------------------------------
  const charmAnchor = new THREE.Group();
  if (spec.charmType === 'star') {
    const star = createFourPointStarCharm(goldHardwareMat, 1.05);
    star.rotation.x = -Math.PI / 2;
    star.rotation.z = 0.14;
    charmAnchor.add(star);
  } else if (spec.charmType === 'shell') {
    const shellGroup = createShellAndFishCharms(goldHardwareMat);
    shellGroup.rotation.x = -Math.PI / 2;
    charmAnchor.add(shellGroup);
  }
  rigRoot.add(charmAnchor);

  // -------------------------------------------------------------------------
  // 6. OPTIONAL TWISTED BOOKMARK CORD & GOLD BINDER CLIP + POLAROID
  // -------------------------------------------------------------------------
  let bmGroup: THREE.Group | null = null;
  if (spec.hasTwistedBookmark) {
    bmGroup = new THREE.Group();
    const bmCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(spineHingeX + 0.04, bH * 0.54, -bD * 0.36),
      new THREE.Vector3(spineHingeX + 0.08, bH * 0.58, -bD * 0.52),
      new THREE.Vector3(spineHingeX + 0.14, bH * 0.55, -bD * 0.63),
      new THREE.Vector3(spineHingeX + 0.18, bH * 0.44, -bD * 0.69),
    ]);
    const bmMesh = new THREE.Mesh(
      new THREE.TubeGeometry(bmCurve, 20, 0.008, 8, false),
      new THREE.MeshStandardMaterial({ color: 0x9b242c, roughness: 0.72 })
    );
    bmMesh.castShadow = true;
    bmGroup.add(bmMesh);

    const knot = new THREE.Mesh(
      new THREE.SphereGeometry(0.0125, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xf4eee4, roughness: 0.78 })
    );
    knot.position.set(spineHingeX + 0.18, bH * 0.44, -bD * 0.69);
    bmGroup.add(knot);
    rigRoot.add(bmGroup);
  }

  let clipAnchor: THREE.Group | null = null;
  if (spec.hasBinderClipPhoto && spec.polaroidTex && spec.vintageCardTex) {
    clipAnchor = new THREE.Group();
    const cardMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.003, 0.3),
      new THREE.MeshStandardMaterial({ map: spec.vintageCardTex, roughness: 0.82 })
    );
    cardMesh.position.set(-0.055, 0.003, 0.11);
    cardMesh.rotation.y = 0.14;
    cardMesh.castShadow = true;
    clipAnchor.add(cardMesh);

    const polaroidMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.21, 0.0035, 0.255),
      new THREE.MeshStandardMaterial({ map: spec.polaroidTex, roughness: 0.42 })
    );
    polaroidMesh.position.set(0.025, 0.0075, 0.095);
    polaroidMesh.rotation.y = -0.09;
    polaroidMesh.castShadow = true;
    clipAnchor.add(polaroidMesh);

    const clipBody = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.024, 0.068), goldHardwareMat);
    clipBody.position.set(0, 0.018, -0.045);
    clipBody.castShadow = true;
    clipAnchor.add(clipBody);

    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.036, 0.026, -0.072),
      new THREE.Vector3(-0.052, 0.036, -0.155),
      new THREE.Vector3(0, 0.04, -0.178),
      new THREE.Vector3(0.052, 0.036, -0.155),
      new THREE.Vector3(0.036, 0.026, -0.072),
    ]);
    const handleWire = new THREE.Mesh(
      new THREE.TubeGeometry(handleCurve, 22, 0.0042, 8, false),
      goldHardwareMat
    );
    clipAnchor.add(handleWire);
    rigRoot.add(clipAnchor);
  }

  // -------------------------------------------------------------------------
  // LIVE ARTICULATION UPDATER (Synchronizes cover, 100-sheet stacks, eyelets, cord & charms!)
  // -------------------------------------------------------------------------
  const upZ = new THREE.Vector3(0, 0, 1);
  const upY = new THREE.Vector3(0, 1, 0);
  const quat = new THREE.Quaternion();
  let curOpen = 0;

  const computeSharedThrowUp = (openArch: number) =>
    (0.019 + maxBlockH * 0.16) * Math.pow(THREE.MathUtils.clamp(openArch, 0, 1), 1.35);

  const syncPaperStacks = () => {
    const o = curOpen;
    const sheetFrac = THREE.MathUtils.clamp((currentSheet - 1) / Math.max(1, totalSheets - 1), 0.04, 0.96);

    // Smooth open-arch ramp (0 when closed inside U-cover -> 1 full Smyth-sewn saddle & spine throw-up when open!)
    const openArch = THREE.MathUtils.smoothstep(o, 0.18, 0.96);
    const sharedThrowUpH = computeSharedThrowUp(openArch);

    // When closed (o=0), all 100 sheets sit stacked on the right inside the U-cover.
    // As book opens (o->1), sheets split cleanly into left stack (sheetFrac) & right stack (1 - sheetFrac)!
    const rightFrac = 1 - sheetFrac * o;
    const leftFrac = sheetFrac * o;
    const rightH = Math.max(0.006, maxBlockH * rightFrac);
    const leftH = Math.max(0.004, maxBlockH * leftFrac);

    const spineCenterNow = bH * 0.51 * (1 - o) + Math.PI * (bH * 0.51 - shellThick * 0.5) * 0.5 * o;
    const stackBaseY = shellThick + 0.004;
    const spineGutterX = spineCenterNow - 0.012;

    // Update curved right book-block
    rightBlock.updateBlock(rightH, maxBlockH, openArch, sharedThrowUpH);
    rightStackMesh.position.set(spineGutterX + 0.002, stackBaseY, 0);

    midCardSheet.visible = o < 0.22;
    midCardSheet.position.set(spineCenterNow + pageW * 0.48 - 0.012, stackBaseY + rightH * 0.48, 0);

    looseSlip.visible = o < 0.28;
    looseSlip.position.set(spineCenterNow + pageW * 0.52, stackBaseY + rightH * 0.42, -0.14);

    // Update curved left book-block + left pages pivoting cleanly together from the shared sewn spine hinge
    leftPageGroup.visible = o > 0.14;
    if (leftPageGroup.visible) {
      leftBlock.updateBlock(leftH, maxBlockH, openArch, sharedThrowUpH);
      const leftAngle = (1 - o) * Math.PI * 0.84;
      leftPageGroup.rotation.z = -leftAngle;
      leftPageGroup.position.set(spineGutterX - 0.002, stackBaseY, 0);
      leftStackMesh.position.set(0, 0, 0);
      leftStackMesh.rotation.z = 0;
    }

    // Update woven cotton-super spine arch bridge spanning underneath the hollow throw-up tunnel!
    spineBridgeMesh.visible = o > 0.34;
    if (spineBridgeMesh.visible) {
      const bPos = spineBridgeGeo.attributes.position as THREE.BufferAttribute;
      const bridgeSpan = pageW * 0.18;
      const halfD = pageD * 0.5 - 0.004;
      for (let i = 0; i <= bridgeNu; i++) {
        const t = i / bridgeNu; // 0..1 across [-bridgeSpan..+bridgeSpan]
        const x = (t * 2 - 1) * bridgeSpan;
        const uAbs = Math.abs(x) / pageW;
        const y = stackBaseY + sharedThrowUpH * Math.exp(-Math.pow(uAbs / 0.21, 1.65)) - 0.0016;
        bPos.setXYZ(i, x, y, -halfD);
        bPos.setXYZ(bridgeNu + 1 + i, x, y, halfD);
      }
      bPos.needsUpdate = true;
      spineBridgeGeo.computeVertexNormals();
      spineBridgeGeo.computeBoundingSphere();
      spineBridgeMesh.position.set(spineGutterX, 0, 0);
    }

    // Open arched cotton spreads + 2 fanned loose drape sheets per side appear smoothly as soon as cover lifts past 22%!
    const showSpreads = o > 0.22;
    rightSpreadMesh.visible = showSpreads;
    leftSpreadMesh.visible = showSpreads;
    rightDrape1Mesh.visible = showSpreads;
    rightDrape2Mesh.visible = showSpreads;
    leftDrape1Mesh.visible = showSpreads;
    leftDrape2Mesh.visible = showSpreads;

    if (showSpreads) {
      const spreadFade = THREE.MathUtils.smoothstep(o, 0.22, 0.82);
      // Right side: 2 subtly fanned loose drape sheets beneath the crisp readable spread
      rightDrape1Mesh.position.set(spineGutterX + 0.002, 0, 0);
      shapeRestingSewnSheet(
        rightDrape1Geo,
        sheetNu,
        4,
        pageW,
        pageD,
        1,
        stackBaseY,
        rightH,
        maxBlockH,
        openArch,
        sharedThrowUpH,
        0.0022 * spreadFade,
        0.0036 * spreadFade
      );
      rightDrape2Mesh.position.set(spineGutterX + 0.002, 0, 0);
      shapeRestingSewnSheet(
        rightDrape2Geo,
        sheetNu,
        4,
        pageW,
        pageD,
        1,
        stackBaseY,
        rightH,
        maxBlockH,
        openArch,
        sharedThrowUpH,
        0.0046 * spreadFade,
        0.0072 * spreadFade
      );
      rightSpreadMesh.position.set(spineGutterX + 0.002, 0, 0);
      shapeRestingSewnSheet(
        rightSpreadGeo,
        sheetNu,
        sheetNv,
        pageW,
        pageD,
        1,
        stackBaseY,
        rightH,
        maxBlockH,
        openArch,
        sharedThrowUpH,
        0.0074 * spreadFade,
        0.0108 * spreadFade
      );

      // Left side (children of leftPageGroup -> local origin at spineGutterX - 0.002, stackBaseY!)
      leftDrape1Mesh.position.set(0, 0, 0);
      shapeRestingSewnSheet(
        leftDrape1Geo,
        sheetNu,
        4,
        pageW,
        pageD,
        -1,
        0,
        leftH,
        maxBlockH,
        openArch,
        sharedThrowUpH,
        0.0022 * spreadFade,
        0.0038 * spreadFade
      );
      leftDrape2Mesh.position.set(0, 0, 0);
      shapeRestingSewnSheet(
        leftDrape2Geo,
        sheetNu,
        4,
        pageW,
        pageD,
        -1,
        0,
        leftH,
        maxBlockH,
        openArch,
        sharedThrowUpH,
        0.0046 * spreadFade,
        0.0074 * spreadFade
      );
      leftSpreadMesh.position.set(0, 0, 0);
      shapeRestingSewnSheet(
        leftSpreadGeo,
        sheetNu,
        sheetNv,
        pageW,
        pageD,
        -1,
        0,
        leftH,
        maxBlockH,
        openArch,
        sharedThrowUpH,
        0.0074 * spreadFade,
        0.0112 * spreadFade
      );
    }
  };

  const applyOpenState = (open: number) => {
    curOpen = THREE.MathUtils.clamp(open, 0, 1);
    updateMorph(curOpen);

    // Recenter rigRoot smoothly: when closed, center on [-w/2..+w/2]; when open, center on spine (x=0)
    rigRoot.position.x = -bW * 0.5 * (1 - curOpen);

    // Slip elastic closure cord smoothly off once opening begins (only on band_wrap layout!)
    elasticCordMesh.visible = layout === 'band_wrap' && curOpen < 0.18;
    elasticCordMesh.scale.setScalar(1 + curOpen * 0.14);

    // Animate die-cut trifold full-height flap / side snap tab:
    // When closed (curOpen=0), riser stands upright at full journal height (+90°) & tongue folds inward (+90°);
    // When opening (curOpen->1), tongue unlatches first, then riser lays flat out to the right!
    if (flapRiserPivot && flapTonguePivot) {
      const closeFactor = 1 - curOpen;
      const riserT = THREE.MathUtils.clamp(closeFactor / 0.6, 0, 1);
      const tongueT = THREE.MathUtils.clamp((closeFactor - 0.35) / 0.65, 0, 1);
      const spineHalfFlat = Math.PI * (bH * 0.51 - shellThick * 0.5) * 0.5;
      const rightEdgeX =
        bH * 0.51 * (1 - curOpen) + spineHalfFlat * curOpen + (bW - bH * 0.51);
      flapRiserPivot.position.set(rightEdgeX, shellThick * 0.5, 0);
      flapRiserPivot.rotation.z = riserT * (Math.PI * 0.5);
      flapTonguePivot.rotation.z = tongueT * (Math.PI * 0.5);
    }

    // Update all 6 brass eyelets & mini padlock along live spine surface
    for (const ref of eyeletRefs) {
      surf.evalPoint(ref.u, ref.v, curOpen, tmpP);
      surf.evalNormal(ref.u, ref.v, curOpen, tmpN);
      quat.setFromUnitVectors(upZ, tmpN);
      ref.grommet.position.copy(tmpP).addScaledVector(tmpN, shellThick * 0.5 + 0.0022);
      ref.grommet.quaternion.copy(quat);
      ref.dot.position.copy(tmpP).addScaledVector(tmpN, shellThick * 0.5 + 0.0012);
      ref.dot.quaternion.copy(quat);
    }

    surf.evalPoint(0.5, 0.068, curOpen, tmpP);
    surf.evalNormal(0.5, 0.068, curOpen, tmpN);
    padlock.position.copy(tmpP).addScaledVector(tmpN, shellThick * 0.5 + 0.012);
    padlock.rotation.set(0.35, -Math.PI * 0.5, 0.4 + curOpen * 1.1);

    // Front cord charm rests on front cover when closed on band_wrap journals
    charmAnchor.visible = layout === 'band_wrap' && curOpen < 0.22;
    if (charmAnchor.visible) {
      surf.evalPoint(0.785, cordV, curOpen, tmpP);
      surf.evalNormal(0.785, cordV, curOpen, tmpN);
      charmAnchor.position.copy(tmpP).addScaledVector(tmpN, shellThick * 0.5 + cordRadius * 1.45);
      charmAnchor.quaternion.setFromUnitVectors(upY, tmpN);
    }

    // Optional binder clip + Polaroid travels right along with the opening front cover!
    if (clipAnchor) {
      surf.evalPoint(0.85, 0.16, curOpen, tmpP);
      surf.evalNormal(0.85, 0.16, curOpen, tmpN);
      clipAnchor.position.copy(tmpP).addScaledVector(tmpN, shellThick * 0.5 + 0.005);
      clipAnchor.quaternion.setFromUnitVectors(upY, tmpN);
      clipAnchor.visible = curOpen < 0.55; // Tucked cleanly beneath opened cover once flipped flat
    }

    if (bmGroup) {
      bmGroup.position.y = -curOpen * 0.04;
    }

    syncPaperStacks();
  };

  applyOpenState(0);

  const handle: SoftLeatherJournalHandle = {
    bookId: spec.bookId,
    group,
    pbrBinding,
    width: bW,
    depth: bD,
    totalSheets,
    currentSheet,
    openAmount: 0,
    targetOpen: 0,

    setOpenAmount(open: number) {
      handle.openAmount = THREE.MathUtils.clamp(open, 0, 1);
      applyOpenState(handle.openAmount);
    },

    setCurrentSheet(sheet: number) {
      const clamped = Math.max(1, Math.min(totalSheets, Math.round(sheet)));
      if (clamped === currentSheet) return;
      currentSheet = clamped;
      handle.currentSheet = clamped;

      const nextRight = createJournalSpreadCanvasTexture(
        spec.bookTitle,
        currentSheet,
        totalSheets,
        'right',
        spec.anisotropy,
        spec.design
      );
      const nextLeft = createJournalSpreadCanvasTexture(
        spec.bookTitle,
        currentSheet,
        totalSheets,
        'left',
        spec.anisotropy,
        spec.design
      );
      rightSpreadMat.map = nextRight;
      rightSpreadMat.needsUpdate = true;
      turningFrontMat.map = nextRight;
      turningFrontMat.needsUpdate = true;
      leftSpreadMat.map = nextLeft;
      leftSpreadMat.needsUpdate = true;
      rightTex.dispose();
      leftTex.dispose();
      rightTex = nextRight;
      leftTex = nextLeft;

      syncPaperStacks();
    },

    setPageTurn(theta: number, bend: number, visible: boolean) {
      turningMesh.visible = visible && curOpen > 0.5;
      if (!turningMesh.visible) return;
      const sheetFrac = THREE.MathUtils.clamp((currentSheet - 1) / Math.max(1, totalSheets - 1), 0.04, 0.96);
      const rightH = Math.max(0.006, maxBlockH * (1 - sheetFrac));
      const leftH = Math.max(0.004, maxBlockH * sheetFrac);
      const spineCenterNow = Math.PI * (bH * 0.51 - shellThick * 0.5) * 0.5;
      const sharedThrowUpH = computeSharedThrowUp(1);
      turningMesh.position.set(spineCenterNow - 0.012, 0, 0);
      shapeJournalSheet(
        turningGeo,
        sheetNu,
        sheetNv,
        pageW,
        pageD,
        shellThick + 0.002,
        rightH,
        leftH,
        maxBlockH,
        sharedThrowUpH,
        theta,
        bend
      );
    },
  };

  return handle;
}
