import * as THREE from 'three';
import {
  bindSculptedLeatherJournalPBR,
  createReverseRuledPaperTexture,
  type PhotoPBRMaterialBinding,
  type SoftLeatherJournalSkin,
} from './sahifaTextures';

import type { JournalLayoutType } from '../types/sahifa';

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
  pageStackNormalMap?: THREE.Texture;
  contactShadowTex?: THREE.Texture;
  polaroidTex?: THREE.Texture;
  vintageCardTex?: THREE.Texture;
  kraftPaperTex?: THREE.Texture;
  anisotropy: number;
  onTextureReady: () => void;
}

export interface SoftLeatherJournalHandle {
  bookId: string;
  group: THREE.Group;
  rigRoot: THREE.Group;
  shellMesh: THREE.Mesh;
  rightSpreadMesh: THREE.Mesh;
  leftSpreadMesh: THREE.Mesh;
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
  evalCoverAnchor: (
    uNorm: number,
    vNorm: number,
    outPos: THREE.Vector3,
    outQuat: THREE.Quaternion
  ) => boolean;
  evalPageAnchor: (
    side: 'left' | 'right',
    uNorm: number,
    vNorm: number,
    outPos: THREE.Vector3,
    outQuat: THREE.Quaternion
  ) => boolean;
  projectWorldToCoverUV: (worldPt: THREE.Vector3) => { u: number; v: number };
  projectWorldToPageUV: (
    worldPt: THREE.Vector3
  ) => { side: 'left' | 'right'; u: number; v: number };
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

    // Re-engineered clean smooth corner rounding & convex cover arch (zero pinched notches or sharp corners!)
    const cornerZone = THREE.MathUtils.clamp((Math.abs(zNorm) - 0.72) / 0.28, 0, 1);
    const edgeRoundPull = (1 - Math.sqrt(Math.max(0, 1 - cornerZone * cornerZone))) * 0.048;
    const zConvexCrown = Math.cos(zNorm * Math.PI * 0.5) * 0.0046 * closedWeight;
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
      // Clean, smooth continuous curved spine (zero raised ribs or bumps!)
      const rx = arcRadius * 1.02;
      const ry = arcRadius;
      // Anchor circle bottom tangent at (spineStartX, shellThick * 0.5)
      const cx = spineStartX;
      const cy = shellThick * 0.5 + arcRadius;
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
 * Builds and updates in-place a watertight, thick 3-material parametric leather wrap BufferGeometry:
 * - Group 0: outer full-grain / croc aniline leather
 * - Group 1: inner velvety suede lining
 * - Group 2: hand-waxed dark burnished leather edge paint (zero bright jagged edge aliasing!)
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
  const innerIndices: number[] = [];
  const rimIndices: number[] = [];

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
      innerIndices.push(ia, ib, ic, ib, id, ic);
    }
  }

  // Pre-build burnished rim index topology & UV coordinates once (dedicated Group 2!)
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
    rimIndices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    rimVertexCursor += 4;
  };
  for (let k = 0; k < rimQuads; k++) pushRimQuadTopology();

  const allIndices = new Uint32Array(
    outerIndices.length + innerIndices.length + rimIndices.length
  );
  allIndices.set(outerIndices, 0);
  allIndices.set(innerIndices, outerIndices.length);
  allIndices.set(rimIndices, outerIndices.length + innerIndices.length);

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  const uvAttr = new THREE.BufferAttribute(uvs, 2);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('uv', uvAttr);
  geo.setAttribute('uv2', uvAttr);
  geo.setIndex(new THREE.BufferAttribute(allIndices, 1));
  geo.addGroup(0, outerIndices.length, 0);
  geo.addGroup(outerIndices.length, innerIndices.length, 1);
  geo.addGroup(outerIndices.length + innerIndices.length, rimIndices.length, 2);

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
        // Smooth 2-ring hand-burnished cosine edge roll so grazing highlights glide continuously around silhouettes!
        const distFromEdge = Math.min(i, nu - i, j, nv - j);
        const edgeFactor =
          distFromEdge === 0 ? 0.62 : distFromEdge === 1 ? 0.86 : distFromEdge === 2 ? 0.96 : 1.0;
        const localHalfT = halfT * edgeFactor;
        const q = j * cols + i;
        positions[q * 3] = p.x + n.x * localHalfT;
        positions[q * 3 + 1] = p.y + n.y * localHalfT;
        positions[q * 3 + 2] = p.z + n.z * localHalfT;

        const iq = gridVerts + q;
        positions[iq * 3] = p.x - n.x * localHalfT;
        positions[iq * 3 + 1] = p.y - n.y * localHalfT;
        positions[iq * 3 + 2] = p.z - n.z * localHalfT;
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
 * Builds a rounded-corner, softly beveled leather panel (ExtrudeGeometry) for trifold flaps & snap tabs,
 * mapped onto the front-cover leather UV region so full-grain pores & patina match seamlessly.
 */
function createBeveledLeatherPanelGeo(
  lenX: number,
  thickY: number,
  depthZ: number,
  cornerRad: number
): THREE.BufferGeometry {
  const bevel = Math.min(0.0024, thickY * 0.24);
  const w = Math.max(0.02, lenX - bevel * 2);
  const d = Math.max(0.02, depthZ - bevel * 2);
  const r = Math.min(cornerRad, w * 0.45, d * 0.45);
  const hd = d * 0.5;

  // Shape in XY where X goes 0..w (panel length) and Y goes -hd..+hd (panel depth)
  const s = new THREE.Shape();
  s.moveTo(0, -hd);
  s.lineTo(w - r, -hd);
  s.quadraticCurveTo(w, -hd, w, -hd + r);
  s.lineTo(w, hd - r);
  s.quadraticCurveTo(w, hd, w - r, hd);
  s.lineTo(0, hd);
  s.closePath();

  const extrudeDepth = Math.max(0.001, thickY - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: extrudeDepth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 6,
    curveSegments: 24,
  });

  // Rotate so shape XY maps onto XZ plane (X = 0..lenX, Z = -depthZ/2..+depthZ/2, Y centered at 0)
  geo.rotateX(Math.PI / 2);
  geo.translate(bevel, extrudeDepth * 0.5, 0);

  // Normalize planar UVs onto the clean central front-cover leather texture region (u: 0.72..0.93, v: 0.14..0.86)
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const pz = pos.getZ(i);
    const uNorm = THREE.MathUtils.clamp(px / Math.max(0.05, lenX), 0, 1);
    const vNorm = THREE.MathUtils.clamp((pz + depthZ * 0.5) / Math.max(0.05, depthZ), 0, 1);
    uv.setXY(i, THREE.MathUtils.lerp(0.73, 0.92, uNorm), THREE.MathUtils.lerp(0.14, 0.86, vNorm));
  }
  uv.needsUpdate = true;
  geo.setAttribute('uv2', uv);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Generates a fine striped woven silk-and-cotton bookbinding headband (endband) texture
 * tucked into the top & bottom spine throat of classic sewn books.
 */
function createHeadbandSilkTexture(
  primaryHex: string,
  stripeHex: string,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 32;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 128, 32);

  // Diagonal woven silk threads (classic alternating burgundy/gold or cream/espresso endband stripes!)
  ctx.strokeStyle = stripeHex;
  ctx.lineWidth = 4;
  for (let x = -32; x < 160; x += 12) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 14, 32);
    ctx.stroke();
  }
  // Micro-weave cross grain
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (let y = 0; y < 32; y += 3) {
    ctx.fillRect(0, y, 128, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a woven grosgrain satin bookmark ribbon texture with delicate twill ribs & stitched selvedge edges.
 */
function createSatinRibbonTexture(
  ribbonHex: string,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const baseGrad = ctx.createLinearGradient(0, 0, 64, 0);
  const c = new THREE.Color(ribbonHex);
  const edge = c.clone().offsetHSL(0, 0.04, -0.09);
  const mid = c.clone().offsetHSL(0, -0.02, 0.06);
  baseGrad.addColorStop(0, `#${edge.getHexString()}`);
  baseGrad.addColorStop(0.14, `#${c.getHexString()}`);
  baseGrad.addColorStop(0.5, `#${mid.getHexString()}`);
  baseGrad.addColorStop(0.86, `#${c.getHexString()}`);
  baseGrad.addColorStop(1, `#${edge.getHexString()}`);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 64, 256);

  // Fine horizontal grosgrain silk ribs
  for (let y = 0; y < 256; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255, 240, 228, 0.09)' : 'rgba(18, 4, 4, 0.11)';
    ctx.fillRect(0, y, 64, 1);
  }
  // Delicate woven selvedge border shimmer
  ctx.fillStyle = 'rgba(245, 214, 154, 0.22)';
  ctx.fillRect(3, 0, 1.5, 256);
  ctx.fillRect(59.5, 0, 1.5, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a flat, softly twisting silk bookmark ribbon along a 3D curve ending in a classic V-notch swallowtail cut!
 */
function createDrapedRibbonGeometry(
  curve: THREE.CatmullRomCurve3,
  ribbonWidth: number,
  segments = 32
): THREE.BufferGeometry {
  const halfW = ribbonWidth * 0.5;
  const cols = 3; // Left edge, Center seam (recessed at tip for V-cut!), Right edge
  const vertCount = (segments + 1) * cols;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3();
  const norm = new THREE.Vector3();

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    curve.getPointAt(t, pt);
    curve.getTangentAt(t, tan).normalize();

    side.crossVectors(up, tan);
    if (side.lengthSq() < 1e-5) side.set(1, 0, 0);
    side.normalize();
    norm.crossVectors(tan, side).normalize();

    // Gentle natural silk ribbon twist & micro-curl
    const twist = Math.sin(t * Math.PI * 1.45) * 0.18;
    const cosT = Math.cos(twist);
    const sinT = Math.sin(twist);
    const rx = side.x * cosT + norm.x * sinT;
    const ry = side.y * cosT + norm.y * sinT;
    const rz = side.z * cosT + norm.z * sinT;

    // Classic tailor V-notch swallowtail cut on the final segment!
    const isTip = i === segments;
    const notchBack = isTip ? ribbonWidth * 0.55 : 0;

    const base = i * cols;
    // Left edge (col 0)
    positions[base * 3] = pt.x - rx * halfW;
    positions[base * 3 + 1] = pt.y - ry * halfW;
    positions[base * 3 + 2] = pt.z - rz * halfW;
    uvs[base * 2] = 0;
    uvs[base * 2 + 1] = t;

    // Center spine (col 1 — pulled back at tip for crisp V-notch!)
    positions[(base + 1) * 3] = pt.x - tan.x * notchBack;
    positions[(base + 1) * 3 + 1] = pt.y - tan.y * notchBack + 0.0006;
    positions[(base + 1) * 3 + 2] = pt.z - tan.z * notchBack;
    uvs[(base + 1) * 2] = 0.5;
    uvs[(base + 1) * 2 + 1] = t;

    // Right edge (col 2)
    positions[(base + 2) * 3] = pt.x + rx * halfW;
    positions[(base + 2) * 3 + 1] = pt.y + ry * halfW;
    positions[(base + 2) * 3 + 2] = pt.z + rz * halfW;
    uvs[(base + 2) * 2] = 1;
    uvs[(base + 2) * 2 + 1] = t;
  }

  for (let i = 0; i < segments; i++) {
    const r0 = i * cols;
    const r1 = (i + 1) * cols;
    // Left half strip
    indices.push(r0, r1, r0 + 1, r0 + 1, r1, r1 + 1);
    // Right half strip
    indices.push(r0 + 1, r1 + 1, r0 + 2, r0 + 2, r1 + 1, r1 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Generates a print-grade 1024x1400 tactile cotton-rag archival spread texture
 * with authentic deep central spine gutter ambient occlusion & subtle edge patina.
 */
function createJournalSpreadCanvasTexture(
  title: string,
  sheetNum: number,
  totalSheets: number,
  side: 'left' | 'right',
  anisotropy: number
): THREE.CanvasTexture {
  const w = 1024;
  const h = 1400;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Layer 1: Warm handmade cotton-rag cream paper base (#F5F0E5)
  ctx.fillStyle = '#F5F0E5';
  ctx.fillRect(0, 0, w, h);

  // Subtle radial warm edge patina (mimics real sunlit archival cotton sheet)
  const edgePatina = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.28, w * 0.5, h * 0.5, w * 0.85);
  edgePatina.addColorStop(0, 'rgba(255, 253, 248, 0.14)');
  edgePatina.addColorStop(0.75, 'rgba(220, 206, 182, 0.04)');
  edgePatina.addColorStop(1, 'rgba(176, 156, 128, 0.16)');
  ctx.fillStyle = edgePatina;
  ctx.fillRect(0, 0, w, h);

  // Fine organic cotton-rag paper fibers & micro-flecks
  let seed = (sheetNum * 131 + (side === 'right' ? 17 : 73)) >>> 0;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(142, 126, 102, 0.055)' : 'rgba(186, 174, 150, 0.04)';
    ctx.fillRect(rnd() * w, rnd() * h, 1.5 + rnd() * 3.5, 1 + rnd() * 1.6);
  }

  // Deep photorealistic spine gutter ambient occlusion (key visual cue of real open sewn books!)
  const gutterW = 135;
  const gutterGrad =
    side === 'right'
      ? ctx.createLinearGradient(0, 0, gutterW, 0)
      : ctx.createLinearGradient(w, 0, w - gutterW, 0);
  gutterGrad.addColorStop(0, 'rgba(26, 18, 10, 0.42)');
  gutterGrad.addColorStop(0.18, 'rgba(34, 24, 14, 0.24)');
  gutterGrad.addColorStop(0.46, 'rgba(42, 30, 18, 0.08)');
  gutterGrad.addColorStop(1, 'rgba(42, 30, 18, 0)');
  ctx.fillStyle = gutterGrad;
  ctx.fillRect(side === 'right' ? 0 : w - gutterW, 0, gutterW, h);

  // Layer 2: Ultra-crisp editorial hairline ruling + delicate gilded header divider
  const marginX = 96;
  const topY = 160;
  const bottomY = h - 124;
  const lineStep = 48;

  ctx.strokeStyle = 'rgba(138, 114, 78, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(marginX, 114);
  ctx.lineTo(w - marginX, 114);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(155, 144, 126, 0.36)';
  ctx.lineWidth = 1.4;
  for (let y = topY; y <= bottomY; y += lineStep) {
    ctx.beginPath();
    ctx.moveTo(marginX, y + 0.5);
    ctx.lineTo(w - marginX, y + 0.5);
    ctx.stroke();
  }

  // Layer 3: Multiply-blended ink Arabic typography & live sheet counter (absorbs naturally into paper grain!)
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(54, 44, 34, 0.84)';
  ctx.font = '700 34px Alexandria, Tajawal, sans-serif';
  ctx.fillText(title, w - marginX, 92);

  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(116, 100, 80, 0.82)';
  ctx.font = '500 25px Tajawal, sans-serif';
  const counterLabel =
    side === 'right'
      ? sheetNum >= totalSheets
        ? `الورقة الأخيرة · ${sheetNum} / ${totalSheets}`
        : `ورقة ${sheetNum} / ${totalSheets}`
      : sheetNum > 1
        ? `ورقة ${sheetNum - 1} / ${totalSheets}`
        : 'بداية الدفتر';
  ctx.fillText(counterLabel, marginX, 92);

  // Refined bottom folio numeral with subtle ornament
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(122, 106, 86, 0.78)';
  ctx.font = '600 24px Alexandria, sans-serif';
  const pageNum = side === 'right' ? sheetNum * 2 - 1 : Math.max(0, (sheetNum - 1) * 2);
  if (pageNum > 0) {
    ctx.fillText(`— ${pageNum} —`, w * 0.5, h - 52);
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

export function evalSewnBookProfile(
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
  const { geo: shellGeo, updateMorph } = createMorphableWrapShellGeometry(surf, 116, 48);

  const fallbackColor: Record<SoftLeatherJournalSkin, number> = {
    croc_oxblood: 0x5e1b24,
    espresso_supple: 0x482d21,
    hornback_cognac: 0x7d4524,
    croc_forest: 0x214a35,
    obsidian_wrinkled: 0x312e2b,
    pony_cowhide: 0xede6d9,
    pony_zebra: 0xeae3d5,
    pony_dalmatian: 0xf0eae0,
    croc_cowhide_split: 0x56392c,
  };
  const edgePaintColor: Record<SoftLeatherJournalSkin, number> = {
    croc_oxblood: 0x2a0b10,
    espresso_supple: 0x1e110c,
    hornback_cognac: 0x3a1d0d,
    croc_forest: 0x10251a,
    obsidian_wrinkled: 0x141312,
    pony_cowhide: 0x3d2e24,
    pony_zebra: 0x1f1d1b,
    pony_dalmatian: 0x22201e,
    croc_cowhide_split: 0x251610,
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
    roughness: 0.54,
    metalness: 0.02,
    ior: 1.48,
    specularIntensity: 0.62,
    envMapIntensity: 1.35,
  });

  // Interior leather: exact same grain/hide texture as exterior, slightly lighter & cleanly desaturated!
  const innerSuedeMat = new THREE.MeshPhysicalMaterial({
    color: suedeColor[spec.skin],
    roughness: 0.92,
    metalness: 0.0,
    sheen: 0.48,
    sheenColor: new THREE.Color(suedeColor[spec.skin]).offsetHSL(0, -0.12, 0.14),
    sheenRoughness: 0.82,
  });

  const extraOwnedTextures: THREE.Texture[] = [];
  const pbrBindingRaw = bindSculptedLeatherJournalPBR(outerLeatherMat, {
    skin: spec.skin,
    monogram: undefined,
    anisotropy: spec.anisotropy,
    innerMaterial: innerSuedeMat,
    onReady: () => {
      outerLeatherMat.color.setHex(0xffffff);
      spec.onTextureReady();
    },
  });
  const pbrBinding: PhotoPBRMaterialBinding = {
    dispose() {
      pbrBindingRaw.dispose();
      extraOwnedTextures.forEach((t) => t.dispose());
    },
  };

  // Re-engineered smooth hand-waxed burnished leather edge (silky micro-specular contour visible even from afar!)
  const edgeBurnishMat = new THREE.MeshPhysicalMaterial({
    color: edgePaintColor[spec.skin],
    roughness: 0.36,
    metalness: 0.0,
    clearcoat: 0.34,
    clearcoatRoughness: 0.28,
    sheen: 0.25,
    sheenColor: new THREE.Color(edgePaintColor[spec.skin]).offsetHSL(0, -0.05, 0.22),
    sheenRoughness: 0.58,
    envMapIntensity: 1.15,
  });

  const shellMesh = new THREE.Mesh(shellGeo, [outerLeatherMat, innerSuedeMat, edgeBurnishMat]);
  shellMesh.castShadow = true;
  shellMesh.receiveShadow = true;
  shellMesh.frustumCulled = false;
  rigRoot.add(shellMesh);

  // Grounded dynamic contact shadow plane traveling smoothly with every book (expands as book opens flat!)
  let bookContactShadow: THREE.Mesh | null = null;
  if (spec.contactShadowTex) {
    const shGeo = new THREE.PlaneGeometry(1, 1);
    shGeo.rotateX(-Math.PI / 2);
    bookContactShadow = new THREE.Mesh(
      shGeo,
      new THREE.MeshBasicMaterial({
        map: spec.contactShadowTex,
        transparent: true,
        opacity: 0.46,
        depthWrite: false,
      })
    );
    bookContactShadow.position.set(0, 0.0016, 0);
    bookContactShadow.renderOrder = 0;
    group.add(bookContactShadow);
  }

  const goldHardwareMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6c474,
    metalness: 0.96,
    roughness: 0.16,
    anisotropy: 0.72,
    clearcoat: 0.38,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.45,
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
    color: 0xfffcf6,
    map: spec.pageStackTex,
    normalMap: spec.pageStackNormalMap ?? null,
    normalScale: new THREE.Vector2(0.84, 0.84),
    roughness: 0.84,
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
  const rightBlock = createCurvedBookBlockGeometry(pageW, pageD, 1, 48, 12);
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

  // Authentic woven silk bookbinding headbands (endbands) tucked cleanly at top & bottom spine throat!
  const headbandTex = createHeadbandSilkTexture(
    spec.skin === 'croc_forest' ? '#1E4631' : '#7D1E26',
    '#E8CFA0',
    spec.anisotropy
  );
  extraOwnedTextures.push(headbandTex);
  const headbandMat = new THREE.MeshPhysicalMaterial({
    map: headbandTex,
    roughness: 0.72,
    sheen: 0.65,
    sheenColor: new THREE.Color(0xf5e2bc),
    sheenRoughness: 0.55,
  });
  const headbandGeo = new THREE.CylinderGeometry(0.011, 0.011, maxBlockH * 0.96, 24);
  const topHeadband = new THREE.Mesh(headbandGeo, headbandMat);
  const botHeadband = new THREE.Mesh(headbandGeo, headbandMat);
  topHeadband.position.set(spineHingeX - 0.008, shellThick + maxBlockH * 0.5 + 0.004, -pageD * 0.5 + 0.004);
  botHeadband.position.set(spineHingeX - 0.008, shellThick + maxBlockH * 0.5 + 0.004, pageD * 0.5 - 0.004);
  rigRoot.add(topHeadband, botHeadband);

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
  const leftBlock = createCurvedBookBlockGeometry(pageW, pageD, -1, 48, 12);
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
  const bridgeNu = 28;
  const spineBridgeGeo = createJournalCurvedSheetGeo(bridgeNu, 2);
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
  const sheetNu = 36;
  const sheetNv = 14;
  let currentSheet = 18; // Opens naturally around sheet 18 of 100 so both left & right curved stacks show rich thickness!
  let rightTex = createJournalSpreadCanvasTexture(
    spec.bookTitle,
    currentSheet,
    totalSheets,
    'right',
    spec.anisotropy
  );
  let leftTex = createJournalSpreadCanvasTexture(
    spec.bookTitle,
    currentSheet,
    totalSheets,
    'left',
    spec.anisotropy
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
  const drapeSheetMatLight = new THREE.MeshStandardMaterial({
    color: 0xf4eee2,
    roughness: 0.89,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const drapeSheetMatShade = new THREE.MeshStandardMaterial({
    color: 0xe6dccb,
    roughness: 0.92,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  // Count-accurate fanned paper sheet pools: up to 5 right sheets (thinning as you read) & 10 left turned sheets (growing 1-by-1 per turn!)
  const MAX_RIGHT_LAYERS = 5;
  const MAX_LEFT_LAYERS = 10;
  const rightSheetLayers: { geo: THREE.BufferGeometry; mesh: THREE.Mesh }[] = [];
  for (let k = 0; k < MAX_RIGHT_LAYERS; k++) {
    const geo = createJournalCurvedSheetGeo(sheetNu, 8);
    const mesh = new THREE.Mesh(geo, k % 2 === 0 ? drapeSheetMatShade : drapeSheetMatLight);
    mesh.receiveShadow = true;
    mesh.castShadow = k === MAX_RIGHT_LAYERS - 1;
    mesh.frustumCulled = false;
    rigRoot.add(mesh);
    rightSheetLayers.push({ geo, mesh });
  }

  const leftSheetLayers: { geo: THREE.BufferGeometry; mesh: THREE.Mesh }[] = [];
  for (let k = 0; k < MAX_LEFT_LAYERS; k++) {
    const geo = createJournalCurvedSheetGeo(sheetNu, 8);
    const mesh = new THREE.Mesh(geo, k % 2 === 0 ? drapeSheetMatShade : drapeSheetMatLight);
    mesh.receiveShadow = true;
    mesh.castShadow = k === MAX_LEFT_LAYERS - 1;
    mesh.frustumCulled = false;
    leftPageGroup.add(mesh);
    leftSheetLayers.push({ geo, mesh });
  }

  const rightSpreadGeo = createJournalCurvedSheetGeo(sheetNu, sheetNv);
  const rightSpreadMesh = new THREE.Mesh(rightSpreadGeo, rightSpreadMat);
  rightSpreadMesh.receiveShadow = true;
  rightSpreadMesh.castShadow = true;
  rightSpreadMesh.frustumCulled = false;
  rigRoot.add(rightSpreadMesh);

  const leftSpreadGeo = createJournalCurvedSheetGeo(sheetNu, sheetNv);
  const leftSpreadMesh = new THREE.Mesh(leftSpreadGeo, leftSpreadMat);
  leftSpreadMesh.receiveShadow = true;
  leftSpreadMesh.castShadow = true;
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
  // 3. ARTISAN TIED DOUBLE-WRAP BINDING CORD + SCULPTED KNOT & DRAPED TAILS
  //    (Physically ties EVERY closed journal cleanly — zero gold squares/eyelets/studs!)
  // -------------------------------------------------------------------------
  const cordRadius = 0.0056;
  const hasFlap = layout === 'trifold_wrap' || layout === 'tab_buckle';
  const flapThickForCord = hasFlap ? shellThick * 0.96 : 0;
  const tmpP = new THREE.Vector3();
  const tmpN = new THREE.Vector3();
  const cordV = 0.5;

  // Fine braided waxed-cord bump texture so macro close-ups reveal real twisted cord fibers
  const cordTexCanvas = document.createElement('canvas');
  cordTexCanvas.width = 256;
  cordTexCanvas.height = 64;
  const ctCtx = cordTexCanvas.getContext('2d')!;
  ctCtx.fillStyle = '#9e968c';
  ctCtx.fillRect(0, 0, 256, 64);
  for (let x = -64; x < 320; x += 10) {
    ctCtx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctCtx.lineWidth = 3.2;
    ctCtx.beginPath();
    ctCtx.moveTo(x, 0);
    ctCtx.lineTo(x + 28, 64);
    ctCtx.stroke();
    ctCtx.strokeStyle = 'rgba(20,14,10,0.34)';
    ctCtx.lineWidth = 2.0;
    ctCtx.beginPath();
    ctCtx.moveTo(x + 4, 0);
    ctCtx.lineTo(x + 32, 64);
    ctCtx.stroke();
  }
  const cordBumpTex = new THREE.CanvasTexture(cordTexCanvas);
  cordBumpTex.wrapS = THREE.RepeatWrapping;
  cordBumpTex.wrapT = THREE.RepeatWrapping;
  cordBumpTex.repeat.set(18, 2);
  cordBumpTex.anisotropy = Math.max(1, spec.anisotropy);
  cordBumpTex.needsUpdate = true;
  extraOwnedTextures.push(cordBumpTex);

  const cordMat = new THREE.MeshPhysicalMaterial({
    color: cordColor[spec.skin],
    bumpMap: cordBumpTex,
    bumpScale: 0.0032,
    roughness: 0.78,
    metalness: 0.02,
    sheen: 0.36,
    sheenColor: new THREE.Color(cordColor[spec.skin]).offsetHSL(0, -0.08, 0.2),
    sheenRoughness: 0.72,
  });

  const tiedCordGroup = new THREE.Group();
  rigRoot.add(tiedCordGroup);

  const buildWrapCordLoop = (vCenter: number, zWobble: number, extraRadial: number) => {
    const pts: THREE.Vector3[] = [];
    const baseOffset = shellThick * 0.5 + cordRadius * 0.65 + extraRadial;
    const samples = 96;
    for (let i = 0; i <= samples; i++) {
      const u = i / samples;
      // Gently cross slightly across the front cover so the two wraps look hand-tied
      const vLocal = THREE.MathUtils.clamp(
        vCenter + Math.sin(u * Math.PI * 2) * zWobble,
        0.18,
        0.82
      );
      surf.evalPoint(u, vLocal, 0, tmpP);
      surf.evalNormal(u, vLocal, 0, tmpN);
      // Clear the folded front flap smoothly on trifold_wrap / tab_buckle covers!
      const flapLift = hasFlap && u > 0.76 ? flapThickForCord + 0.004 : 0;
      const off = baseOffset + flapLift;
      pts.push(
        new THREE.Vector3(
          tmpP.x + tmpN.x * off,
          tmpP.y + tmpN.y * off,
          tmpP.z + tmpN.z * off
        )
      );
    }

    const topLip = pts[pts.length - 1];
    const botLip = pts[0];
    const lipRadius = Math.max(0.01, shellThick * 0.5 + cordRadius * 0.6 + flapThickForCord);
    const edgeX = Math.max(topLip.x, botLip.x) + (hasFlap ? flapThickForCord * 0.92 : 0);
    const foreSteps = 12;
    for (let k = 1; k < foreSteps; k++) {
      const t = k / foreSteps;
      const y = THREE.MathUtils.lerp(topLip.y, botLip.y, t);
      const zFore = THREE.MathUtils.lerp(topLip.z, botLip.z, t);
      const bulge = Math.sin(t * Math.PI) * lipRadius * 0.32;
      pts.push(new THREE.Vector3(edgeX + lipRadius * 0.36 + bulge * 0.25, y, zFore));
    }

    const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.5);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 160, cordRadius, 16, true), cordMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  // Two snugly tied parallel/crossed cord wraps around the notebook waist
  tiedCordGroup.add(buildWrapCordLoop(0.486, 0.012, 0.0005));
  tiedCordGroup.add(buildWrapCordLoop(0.514, -0.012, 0.002));

  // Sleek low-profile flat tied cord crossover + resting tails (zero bulky protruding knot bump!)
  const knotU = hasFlap ? 0.74 : 0.82;
  surf.evalPoint(knotU, cordV, 0, tmpP);
  surf.evalNormal(knotU, cordV, 0, tmpN);
  const knotLift = shellThick * 0.5 + cordRadius * 0.62 + (hasFlap ? flapThickForCord * 0.45 : 0);
  const knotGroup = new THREE.Group();
  knotGroup.position.copy(tmpP).addScaledVector(tmpN, knotLift);
  knotGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tmpN);

  const flatTieWrap = new THREE.Mesh(
    new THREE.TorusGeometry(cordRadius * 1.45, cordRadius * 0.62, 16, 32),
    cordMat
  );
  flatTieWrap.rotation.x = Math.PI * 0.5;
  flatTieWrap.scale.set(1.0, 1.0, 0.38);
  flatTieWrap.castShadow = true;
  knotGroup.add(flatTieWrap);

  // Two natural resting cord tails flowing softly out of the tied knot
  const tailACurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.002, 0.002, 0.004),
    new THREE.Vector3(-0.022, 0.005, 0.036),
    new THREE.Vector3(-0.048, -0.001, 0.082),
    new THREE.Vector3(-0.068, -0.003, 0.125),
  ]);
  const tailAMesh = new THREE.Mesh(
    new THREE.TubeGeometry(tailACurve, 32, cordRadius * 0.88, 12, false),
    cordMat
  );
  tailAMesh.castShadow = true;
  knotGroup.add(tailAMesh);

  const tailBCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.002, 0.002, -0.004),
    new THREE.Vector3(-0.026, 0.004, -0.038),
    new THREE.Vector3(-0.014, -0.001, -0.088),
    new THREE.Vector3(-0.032, -0.003, -0.132),
  ]);
  const tailBMesh = new THREE.Mesh(
    new THREE.TubeGeometry(tailBCurve, 32, cordRadius * 0.88, 12, false),
    cordMat
  );
  tailBMesh.castShadow = true;
  knotGroup.add(tailBMesh);

  tiedCordGroup.add(knotGroup);

  // -------------------------------------------------------------------------
  // 3B. SCULPTED BEVELED CLOSURE FLAPS ('trifold_wrap' & 'tab_buckle') — CLEAN LEATHER, ZERO GOLD STUDS!
  // -------------------------------------------------------------------------
  let flapRiserPivot: THREE.Group | null = null;
  let flapTonguePivot: THREE.Group | null = null;
  if (layout === 'trifold_wrap' || layout === 'tab_buckle') {
    const isFullHeight = layout === 'trifold_wrap';
    // Match the softly rounded fore-edge depth cleanly so zero sharp corners stick out past the cover!
    const flapDepth = isFullHeight ? bD * 0.935 : Math.min(0.24, bD * 0.24);
    const flapThick = shellThick * 0.92;
    // Exact clearance above the convex front-cover crown so the tongue rests flush atop the leather with zero clipping!
    const flapRiserLen = bH * 1.02 + 0.017;
    const flapTongueLen = isFullHeight ? bW * 0.31 : bW * 0.26;

    flapRiserPivot = new THREE.Group();
    flapRiserPivot.position.set(bW - 0.004, shellThick * 0.5, 0);
    rigRoot.add(flapRiserPivot);

    // Continuous curved leather fold-gusset along the lower fore-edge bend (eliminates corner gap!)
    const foldRollGeo = new THREE.CylinderGeometry(
      flapThick * 0.52,
      flapThick * 0.52,
      flapDepth - 0.016,
      28
    );
    foldRollGeo.rotateX(Math.PI / 2);
    const bottomBendRoll = new THREE.Mesh(foldRollGeo, outerLeatherMat);
    bottomBendRoll.castShadow = true;
    bottomBendRoll.receiveShadow = true;
    flapRiserPivot.add(bottomBendRoll);

    const riserGeo = createBeveledLeatherPanelGeo(flapRiserLen, flapThick, flapDepth, 0.022);
    const riserMesh = new THREE.Mesh(riserGeo, [outerLeatherMat, edgeBurnishMat]);
    riserMesh.castShadow = true;
    riserMesh.receiveShadow = true;
    flapRiserPivot.add(riserMesh);

    flapTonguePivot = new THREE.Group();
    flapTonguePivot.position.set(flapRiserLen, 0, 0);
    flapRiserPivot.add(flapTonguePivot);

    const topBendRoll = new THREE.Mesh(foldRollGeo, outerLeatherMat);
    topBendRoll.castShadow = true;
    topBendRoll.receiveShadow = true;
    flapTonguePivot.add(topBendRoll);

    const tongueGeo = createBeveledLeatherPanelGeo(
      flapTongueLen,
      flapThick,
      flapDepth,
      isFullHeight ? 0.056 : 0.06
    );
    const tongueMesh = new THREE.Mesh(tongueGeo, [outerLeatherMat, edgeBurnishMat]);
    tongueMesh.castShadow = true;
    tongueMesh.receiveShadow = true;
    flapTonguePivot.add(tongueMesh);
  }

  // -------------------------------------------------------------------------
  // 6. SUPPLE DRAPED WOVEN SILK RIBBON BOOKMARK (V-NOTCH SWALLOWTAIL CUT!) & BINDER CLIP
  // -------------------------------------------------------------------------
  let bmGroup: THREE.Group | null = null;
  if (spec.hasTwistedBookmark) {
    bmGroup = new THREE.Group();
    const ribbonColorHex =
      spec.skin === 'croc_forest'
        ? '#B89756'
        : spec.skin === 'croc_oxblood'
          ? '#C49F5E'
          : '#8D232B';
    const ribbonTex = createSatinRibbonTexture(ribbonColorHex, spec.anisotropy);
    extraOwnedTextures.push(ribbonTex);
    const ribbonMat = new THREE.MeshPhysicalMaterial({
      map: ribbonTex,
      roughness: 0.54,
      metalness: 0.04,
      sheen: 0.84,
      sheenColor: new THREE.Color(ribbonColorHex).offsetHSL(0, -0.05, 0.25),
      sheenRoughness: 0.45,
      side: THREE.DoubleSide,
    });
    // Natural gravity-draped ribbon emerging from between the pages at the spine throat & resting gently on the desk
    const bmCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(spineHingeX + 0.03, bH * 0.44, -bD * 0.36),
      new THREE.Vector3(spineHingeX + 0.055, bH * 0.38, -bD * 0.5),
      new THREE.Vector3(spineHingeX + 0.095, bH * 0.16, -bD * 0.58),
      new THREE.Vector3(spineHingeX + 0.145, 0.011, -bD * 0.65),
      new THREE.Vector3(spineHingeX + 0.22, 0.0055, -bD * 0.72),
    ]);
    const ribbonGeo = createDrapedRibbonGeometry(bmCurve, 0.034, 56);
    const bmMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
    bmMesh.castShadow = true;
    bmMesh.receiveShadow = true;
    bmGroup.add(bmMesh);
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
      new THREE.TubeGeometry(handleCurve, 32, 0.0042, 12, false),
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
    const turnedCount = Math.max(0, currentSheet - 1);
    const remainingCount = Math.max(0, totalSheets - currentSheet);
    const sheetFrac = THREE.MathUtils.clamp(turnedCount / Math.max(1, totalSheets - 1), 0, 0.985);

    // Smooth open-arch ramp (0 when closed inside U-cover -> 1 full Smyth-sewn saddle & spine throw-up when open!)
    const openArch = THREE.MathUtils.smoothstep(o, 0.18, 0.96);
    const sharedThrowUpH = computeSharedThrowUp(openArch);

    // True proportional stack heights: right stack thins smoothly as pages turn, left stack grows from sheet 1 upward!
    const rightFrac = Math.max(0.015, 1 - sheetFrac * o);
    const leftFrac = sheetFrac * o;
    const rightH = Math.max(0.0022, maxBlockH * rightFrac);
    const leftH = turnedCount === 0 ? 0.0018 : Math.max(0.0022, maxBlockH * leftFrac);

    const spineCenterNow = bH * 0.51 * (1 - o) + Math.PI * (bH * 0.51 - shellThick * 0.5) * 0.5 * o;
    const stackBaseY = shellThick + 0.004;
    const spineGutterX = spineCenterNow - 0.012;

    // Update curved right book-block
    rightStackMesh.visible = remainingCount > 0 || o < 0.25;
    rightBlock.updateBlock(rightH, maxBlockH, openArch, sharedThrowUpH);
    rightStackMesh.position.set(spineGutterX + 0.002, stackBaseY, 0);

    midCardSheet.visible = o < 0.22;
    midCardSheet.position.set(spineCenterNow + pageW * 0.48 - 0.012, stackBaseY + rightH * 0.48, 0);

    looseSlip.visible = o < 0.28;
    looseSlip.position.set(spineCenterNow + pageW * 0.52, stackBaseY + rightH * 0.42, -0.14);

    // Update curved left book-block + left turned sheet layers pivoting together from the shared sewn spine hinge
    leftPageGroup.visible = o > 0.14;
    if (leftPageGroup.visible) {
      leftStackMesh.visible = turnedCount >= 2;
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

    // Count-accurate fanned individual paper sheets per side!
    const showSpreads = o > 0.22;
    rightSpreadMesh.visible = showSpreads;
    leftSpreadMesh.visible = showSpreads;

    const visibleRightLayers = showSpreads ? Math.min(MAX_RIGHT_LAYERS, remainingCount) : 0;
    const visibleLeftLayers = showSpreads ? Math.min(MAX_LEFT_LAYERS, Math.max(0, turnedCount - 1)) : 0;

    for (let k = 0; k < MAX_RIGHT_LAYERS; k++) {
      rightSheetLayers[k].mesh.visible = k < visibleRightLayers;
    }
    for (let k = 0; k < MAX_LEFT_LAYERS; k++) {
      leftSheetLayers[k].mesh.visible = k < visibleLeftLayers;
    }

    if (showSpreads) {
      const spreadFade = THREE.MathUtils.smoothstep(o, 0.22, 0.82);

      // Right side: visible remaining fanned sheets beneath top spread
      const rightStepLift = 0.0018 * spreadFade;
      for (let k = 0; k < visibleRightLayers; k++) {
        const layer = rightSheetLayers[k];
        const frac = (k + 1) / (visibleRightLayers + 1);
        const edgeStagger = (visibleRightLayers - k) * 0.0016;
        layer.mesh.position.set(spineGutterX + 0.002, 0, 0);
        shapeRestingSewnSheet(
          layer.geo,
          sheetNu,
          4,
          pageW + edgeStagger,
          pageD,
          1,
          stackBaseY,
          rightH,
          maxBlockH,
          openArch,
          sharedThrowUpH,
          rightStepLift * (k + 1),
          (0.0024 + frac * 0.0068) * spreadFade
        );
      }

      const rightTopLift = (0.0022 + visibleRightLayers * 0.0018) * spreadFade;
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
        rightTopLift,
        (0.0048 + Math.min(1, remainingCount / 8) * 0.0064) * spreadFade
      );

      // Left side: EVERY turned page up to 10 adds a distinct visible fanned sheet layer with natural edge stagger!
      const leftStepLift = 0.0017 * spreadFade;
      for (let k = 0; k < visibleLeftLayers; k++) {
        const layer = leftSheetLayers[k];
        const frac = (k + 1) / (visibleLeftLayers + 1);
        // Subtle organic stair-stepped paper fore-edge stagger so each individual turned sheet is countable!
        const edgeStagger =
          (visibleLeftLayers - k) * 0.0024 + Math.sin(k * 2.1) * 0.0012;
        layer.mesh.position.set(0, 0, 0);
        shapeRestingSewnSheet(
          layer.geo,
          sheetNu,
          4,
          pageW + edgeStagger,
          pageD,
          -1,
          0,
          leftH,
          maxBlockH,
          openArch,
          sharedThrowUpH,
          leftStepLift * (k + 1),
          (0.0022 + frac * 0.0078) * spreadFade
        );
      }

      const leftTopLift = (0.0018 + visibleLeftLayers * 0.0017) * spreadFade;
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
        leftTopLift,
        (0.0036 + Math.min(1, turnedCount / 10) * 0.0082) * spreadFade
      );
    }
  };

  const applyOpenState = (open: number) => {
    curOpen = THREE.MathUtils.clamp(open, 0, 1);
    updateMorph(curOpen);

    // Recenter rigRoot smoothly: when closed, center on [-w/2..+w/2]; when open, center on spine (x=0)
    rigRoot.position.x = -bW * 0.5 * (1 - curOpen);

    // Grounded contact shadow widens smoothly from closed cover width to full 2-page spread width!
    if (bookContactShadow) {
      const shW = THREE.MathUtils.lerp(bW + 0.24, bW * 2.08 + 0.3, curOpen);
      const shD = bD + 0.24;
      bookContactShadow.scale.set(shW, 1, shD);
      bookContactShadow.position.set(-0.02, 0.0016, 0.014);
    }

    // Slip tied double-wrap binding cord smoothly off once opening begins (active on ALL closed journals!)
    tiedCordGroup.visible = curOpen < 0.18;
    tiedCordGroup.scale.setScalar(1 + curOpen * 0.14);

    // Animate sculpted beveled trifold flap / side snap tab cleanly with zero corner gap
    if (flapRiserPivot && flapTonguePivot) {
      const closeFactor = 1 - curOpen;
      const riserT = THREE.MathUtils.clamp(closeFactor / 0.6, 0, 1);
      const tongueT = THREE.MathUtils.clamp((closeFactor - 0.35) / 0.65, 0, 1);
      const spineHalfFlat = Math.PI * (bH * 0.51 - shellThick * 0.5) * 0.5;
      const rightEdgeX =
        bH * 0.51 * (1 - curOpen) + spineHalfFlat * curOpen + (bW - bH * 0.51) - 0.004;
      flapRiserPivot.position.set(rightEdgeX, shellThick * 0.5, 0);
      flapRiserPivot.rotation.z = riserT * (Math.PI * 0.5);
      flapTonguePivot.rotation.z = tongueT * (Math.PI * 0.5);
    }

    // Keep woven silk headbands tucked inside the closed/opening spine throat
    const hbVisible = curOpen < 0.48;
    topHeadband.visible = hbVisible;
    botHeadband.visible = hbVisible;
    if (hbVisible) {
      const spineCenterNow =
        bH * 0.51 * (1 - curOpen) + Math.PI * (bH * 0.51 - shellThick * 0.5) * 0.5 * curOpen;
      topHeadband.position.x = spineCenterNow - 0.012;
      botHeadband.position.x = spineCenterNow - 0.012;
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
      bmGroup.position.y = -curOpen * 0.004;
    }

    syncPaperStacks();
  };

  applyOpenState(0);

  const _ancP0 = new THREE.Vector3();
  const _ancP1 = new THREE.Vector3();
  const _ancN = new THREE.Vector3();
  const _ancX = new THREE.Vector3();
  const _ancY = new THREE.Vector3();
  const _ancZ = new THREE.Vector3();
  const _ancMat = new THREE.Matrix4();
  const _ancSample: SewnProfileSample = { bottomY: 0, topY: 0, shingleTopX: 0 };
  const _ancSample2: SewnProfileSample = { bottomY: 0, topY: 0, shingleTopX: 0 };
  const _projLocal = new THREE.Vector3();
  const _leftRotQuat = new THREE.Quaternion();
  const _zAxisVec = new THREE.Vector3(0, 0, 1);

  const handle: SoftLeatherJournalHandle = {
    bookId: spec.bookId,
    group,
    rigRoot,
    shellMesh,
    rightSpreadMesh,
    leftSpreadMesh,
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
        spec.anisotropy
      );
      const nextLeft = createJournalSpreadCanvasTexture(
        spec.bookTitle,
        currentSheet,
        totalSheets,
        'left',
        spec.anisotropy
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

    evalCoverAnchor(
      uNorm: number,
      vNorm: number,
      outPos: THREE.Vector3,
      outQuat: THREE.Quaternion
    ): boolean {
      const uSurf = THREE.MathUtils.lerp(0.69, 0.955, THREE.MathUtils.clamp((uNorm + 1) * 0.5, 0, 1));
      const vSurf = THREE.MathUtils.lerp(0.11, 0.89, THREE.MathUtils.clamp((vNorm + 1) * 0.5, 0, 1));

      surf.evalPoint(uSurf, vSurf, curOpen, _ancP0);
      surf.evalNormal(uSurf, vSurf, curOpen, _ancN);

      const du = 0.006;
      surf.evalPoint(Math.min(0.995, uSurf + du), vSurf, curOpen, _ancP1);
      _ancX.subVectors(_ancP1, _ancP0).normalize();
      _ancZ.copy(_ancN).normalize();
      _ancY.crossVectors(_ancZ, _ancX).normalize();
      _ancX.crossVectors(_ancY, _ancZ).normalize();

      _ancMat.makeBasis(_ancX, _ancY, _ancZ);
      outQuat.setFromRotationMatrix(_ancMat);
      outPos.copy(_ancP0).addScaledVector(_ancZ, shellThick * 0.5 + 0.0085);

      // Stays visibly glued onto the cover throughout the entire opening arc, tucking cleanly beneath when flat on desk
      return curOpen < 0.84;
    },

    evalPageAnchor(
      side: 'left' | 'right',
      uNorm: number,
      vNorm: number,
      outPos: THREE.Vector3,
      outQuat: THREE.Quaternion
    ): boolean {
      if (curOpen < 0.34) return false;
      const o = curOpen;
      const openArch = THREE.MathUtils.smoothstep(o, 0.14, 0.96);
      const spreadFade = THREE.MathUtils.smoothstep(o, 0.22, 0.82);
      const sharedThrowUpH = computeSharedThrowUp(o);
      const sheetFrac = THREE.MathUtils.clamp((currentSheet - 1) / Math.max(1, totalSheets - 1), 0.04, 0.96);
      const rightH = Math.max(0.006, maxBlockH * (1 - sheetFrac * o));
      const leftH = Math.max(0.004, maxBlockH * (sheetFrac * o));
      const spineCenterNow = bH * 0.51 * (1 - o) + Math.PI * (bH * 0.51 - shellThick * 0.5) * 0.5 * o;
      const stackBaseY = shellThick + 0.004;
      const spineGutterX = spineCenterNow - 0.012;

      const zNorm = THREE.MathUtils.clamp(vNorm, -0.84, 0.84);
      const z = zNorm * (pageD * 0.46);
      const sideSign: 1 | -1 = side === 'right' ? 1 : -1;
      const stackH = side === 'right' ? rightH : leftH;
      const uRadial =
        side === 'right'
          ? THREE.MathUtils.clamp((uNorm + 1) * 0.5, 0.09, 0.91)
          : THREE.MathUtils.clamp((1 - uNorm) * 0.5, 0.09, 0.91);

      const layerLift = 0.0074 * spreadFade;
      const foreCurl = (side === 'right' ? 0.0108 : 0.0112) * spreadFade;

      const evalPageY = (uR: number, sample: SewnProfileSample) => {
        evalSewnBookProfile(uR, stackH, maxBlockH, openArch, sharedThrowUpH, sample);
        const archBreath = Math.sin(uR * Math.PI) * layerLift * 0.55;
        const outerFan = Math.pow(uR, 2.35) * foreCurl;
        const cornerWave = Math.pow(uR, 2.4) * Math.pow(Math.abs(zNorm), 2.0) * foreCurl * 0.42;
        return sample.topY + 0.0012 + layerLift * (0.2 + 0.8 * uR) + archBreath + outerFan + cornerWave;
      };

      const y0 = evalPageY(uRadial, _ancSample);
      const x0 = sideSign * (uRadial * pageW + _ancSample.shingleTopX);

      const du = 0.012;
      const uNext = Math.min(0.98, uRadial + du);
      const y1 = evalPageY(uNext, _ancSample2);
      const x1 = sideSign * (uNext * pageW + _ancSample2.shingleTopX);

      // Compute rightward tangent (+X on page)
      if (side === 'right') {
        _ancX.set(x1 - x0, y1 - y0, 0).normalize();
      } else {
        _ancX.set(x0 - x1, y0 - y1, 0).normalize();
      }
      _ancY.set(0, 0, -1); // Top of page
      _ancZ.crossVectors(_ancX, _ancY).normalize();
      _ancY.crossVectors(_ancZ, _ancX).normalize();
      _ancMat.makeBasis(_ancX, _ancY, _ancZ);
      outQuat.setFromRotationMatrix(_ancMat);

      if (side === 'right') {
        outPos.set(spineGutterX + 0.002 + x0, stackBaseY + y0, z).addScaledVector(_ancZ, 0.0085);
      } else {
        const leftAngle = (1 - o) * Math.PI * 0.84;
        _ancP0.set(x0, y0, z).addScaledVector(_ancZ, 0.0085);
        _leftRotQuat.setFromAxisAngle(_zAxisVec, -leftAngle);
        _ancP0.applyQuaternion(_leftRotQuat);
        outPos.set(spineGutterX - 0.002 + _ancP0.x, stackBaseY + _ancP0.y, _ancP0.z);
        outQuat.premultiply(_leftRotQuat);
      }
      return true;
    },

    projectWorldToCoverUV(worldPt: THREE.Vector3): { u: number; v: number } {
      rigRoot.updateWorldMatrix(true, false);
      _projLocal.copy(worldPt);
      rigRoot.worldToLocal(_projLocal);
      const spineX = bH * 0.51;
      const uFrac = (_projLocal.x - spineX) / Math.max(0.15, bW - spineX);
      const u = THREE.MathUtils.clamp(uFrac * 2 - 1, -0.84, 0.84);
      const v = THREE.MathUtils.clamp(_projLocal.z / (bD * 0.44), -0.84, 0.84);
      return { u, v };
    },

    projectWorldToPageUV(
      worldPt: THREE.Vector3
    ): { side: 'left' | 'right'; u: number; v: number } {
      rigRoot.updateWorldMatrix(true, false);
      _projLocal.copy(worldPt);
      rigRoot.worldToLocal(_projLocal);
      const o = curOpen;
      const spineCenterNow = bH * 0.51 * (1 - o) + Math.PI * (bH * 0.51 - shellThick * 0.5) * 0.5 * o;
      const spineGutterX = spineCenterNow - 0.012;
      const side: 'left' | 'right' = _projLocal.x >= spineGutterX ? 'right' : 'left';
      const uRadial = Math.abs(_projLocal.x - spineGutterX) / Math.max(0.15, pageW);
      const u =
        side === 'right'
          ? THREE.MathUtils.clamp(uRadial * 2 - 1, -0.82, 0.82)
          : THREE.MathUtils.clamp(1 - uRadial * 2, -0.82, 0.82);
      const v = THREE.MathUtils.clamp(_projLocal.z / (pageD * 0.44), -0.82, 0.82);
      return { side, u, v };
    },
  };

  return handle;
}
