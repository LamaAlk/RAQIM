import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type {
  DeskWoodTone,
  SahifaBook,
  SahifaState,
  StudioLightingPreset,
  WallBoardCard,
  WallBoardThread,
} from '../types/sahifa';
import { DESK_WOOD_PALETTE, MAX_DESK_BOOKS } from '../data/sahifaData';
import {
  BINDER_HOLE_U,
  BINDER_PAD_D,
  BINDER_PAD_W,
  BINDER_RING_ZS,
  bindAtlasLeatherPocketPBR,
  bindBakedLeatherBinderAtlas,
  bindCorkPhotoPBR,
  bindCottonPaperPhotoPBR,
  bindDeskWoodPhotoPBR,
  bindPaperFiberRelief,
  bindRibbedFolioPhotoPBR,
  bindWalnutPhotoPBR,
  createBlueprintSheetTexture,
  createBrushedBrassTextures,
  createClippedJournalCardTextures,
  createMaskingTapeTexture,
  createReverseRuledPaperTexture,
  createSoftRectShadowTexture,
  createWallCardTexture,
  drawBinderPageToCanvas,
  drawCalendarToCanvas,
  preloadCottonPaperLayer,
  type PhotoPBRMaterialBinding,
  type SoftLeatherJournalSkin,
} from './sahifaTextures';
import {
  buildSoftWrapLeatherJournal,
  createCurvedBookBlockGeometry,
  shapeRestingSewnSheet,
  type SoftLeatherJournalHandle,
} from './softLeatherJournal';
import { PureTexelCanvasSlot } from './pureTexelPipeline';
import {
  bakeCorkboardAOTexture,
  bakeDeskLightingMaps,
  bakePlasterWallTexture,
  createPageStackEdgeTexture,
  type BakedDeskMaps,
  type DeskOccluderSpec,
} from './sahifaBaker';

export interface InteractiveMeta {
  type: 'calendar' | 'notebook' | 'board' | 'book' | 'lamp';
  label: string;
  bookId?: string;
}

export type ClickZone = 'center' | 'right_edge' | 'left_edge';

export interface BookEdgeActionResult {
  action: 'opened' | 'closed' | 'flipped' | 'finished';
  direction: 1 | -1;
  sheet: number;
  total: number;
}

export interface SahifaStudioHandles {
  root: THREE.Group;
  interactables: THREE.Object3D[];
  folioPivot: THREE.Group;
  lampBulbMat: THREE.MeshStandardMaterial;
  lampLight: THREE.PointLight;
  stationPos: THREE.Vector3;
  stationDropRing: THREE.Mesh;
  updateWoodTone: (tone: DeskWoodTone) => void;
  updateBakedAtmosphere: (preset: StudioLightingPreset, lampOn: boolean) => void;
  updateCalendar: (state: SahifaState, viewYear: number, viewMonth: number, selectedDate: string) => void;
  updateHeroNotebook: (book: SahifaBook, selectedDate: string) => void;
  updateBooksStack: (books: SahifaBook[], activeBookId: string) => void;
  updateWallBoard: (cards: WallBoardCard[], threads: WallBoardThread[]) => void;
  setPageTurn: (theta: number, bend: number, visible: boolean) => void;
  setTargetBookPageTurn: (
    target: 'binder' | string,
    theta: number,
    bend: number,
    visible: boolean
  ) => void;
  classifyClickZone: (meta: InteractiveMeta, worldHitPoint: THREE.Vector3) => ClickZone;
  getElementCameraFocus: (
    meta: InteractiveMeta
  ) => { pos: [number, number, number]; target: [number, number, number] } | null;
  handleBookEdgeAction: (
    target: 'binder' | string,
    edge: 'right_edge' | 'left_edge'
  ) => BookEdgeActionResult | null;
  setBinderFoldTarget: (folded: boolean) => void;
  getBinderFolded: () => boolean;
  toggleJournalOpen: (bookId: string) => boolean;
  setJournalOpen: (bookId: string, open: boolean) => void;
  advanceStationSheet: (delta: number) => { sheet: number; total: number };
  getStationBookId: () => string | null;
  placeBookInStation: (bookId: string | null) => void;
  beginDragBook: (target: 'binder' | string) => THREE.Object3D | null;
  updateDragPosition: (worldX: number, worldZ: number) => boolean;
  endDragBook: (
    dropOnStation: boolean,
    returnedToLibrary?: boolean
  ) => { stationBookId: string | null; draggedTarget: 'binder' | string | null };
  setPendingBookDropPos: (bookId: string, worldX: number, worldZ: number) => void;
  stepAnimations: (dt: number, isSoftwareGl: boolean) => boolean;
  syncTexelDensity: (
    camera: THREE.Camera,
    viewportW: number,
    viewportH: number,
    isIPadOrMobile: boolean
  ) => boolean;
  updateLODs: (camera: THREE.Camera) => void;
  updateDust: (elapsedSec: number) => void;
  dispose: () => void;
}

const PIN_COLORS: Record<WallBoardCard['pinColor'], number> = {
  brass: 0xc9a356,
  crimson: 0xa63c33,
  emerald: 0x1f5e39,
  obsidian: 0x262522,
};

function tagInteractive(obj: THREE.Object3D, meta: InteractiveMeta) {
  obj.userData.interactive = meta;
  obj.traverse((child) => {
    child.userData.interactive = meta;
  });
}

// Assigns exact top-down planar UV1 coordinates on a geometry so baked AO + Lightmaps align to the millimeter!
function applyPlanarTopUV1(geo: THREE.BufferGeometry, w: number, d: number) {
  const pos = geo.attributes.position;
  const uv1 = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    uv1[i * 2] = THREE.MathUtils.clamp((x + w / 2) / w, 0, 1);
    uv1[i * 2 + 1] = THREE.MathUtils.clamp(1 - (z + d / 2) / d, 0, 1);
  }
  geo.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
}

function copyUV0ToUV1(geo: THREE.BufferGeometry) {
  if (geo.attributes.uv) {
    geo.setAttribute('uv1', geo.attributes.uv.clone());
  }
}

// Sculpted gently curled sticky note geometry (natural lifted bottom-right corner)
function createCurledStickyNoteGeo(size: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(size, size, 12, 12);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const tz = Math.max(0, (z + size * 0.5) / size);
    const tx = Math.max(0, (x + size * 0.5) / size);
    const curl = Math.pow(tz, 2.5) * 0.016 + Math.pow(tz * tx, 2.2) * 0.014;
    pos.setY(i, curl);
  }
  geo.computeVertexNormals();
  return geo;
}

// Deforms a subdivided page mesh using the exact exponential arch & trailing flex equation from Raqim's masarat.html & Maya book rig!
function shapeCurvedBinderSheet(
  geo: THREE.BufferGeometry,
  nu: number,
  nv: number,
  w: number,
  d: number,
  yHinge: number,
  yFloorRight: number,
  yFloorLeft: number,
  theta: number,
  bend: number
) {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const c = Math.cos(theta);
  const sn = Math.sin(theta);
  const yt = yFloorRight + (yFloorLeft - yFloorRight) * (1 - c) * 0.5;
  const lam = w * 0.145; // Supple archival cotton settling curve from binder rings

  for (let i = 0; i <= nu; i++) {
    const u = i / nu;
    const s = w * u;
    const drop = (yt - yHinge) * (1 - Math.exp(-s / lam));
    const lag = bend * w * 0.36 * u * u;
    const archLift = Math.sin(u * Math.PI) * 0.016 * Math.abs(c);

    for (let j = 0; j <= nv; j++) {
      const v = j / nv; // 0 = top edge (-d/2), 1 = bottom edge (+d/2)
      // Subtle organic lower-corner peel lead during page turn (like real paper lifted by fingers)
      const cornerLead = bend * 0.045 * u * u * v * sn;
      const x = s * c + (lag + cornerLead) * sn;
      const y =
        yHinge +
        s * sn +
        drop * Math.abs(c) +
        archLift -
        Math.abs(lag) * c * c * 0.32 +
        Math.abs(cornerLead) * 0.18;
      const z = -d * 0.5 + d * v;
      const idx = j * (nu + 1) + i;
      pos.setXYZ(idx, x, y, z);
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
}

function createCurvedPageGridGeometry(nu: number, nv: number): THREE.BufferGeometry {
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

// Continuous, supple, rounded-corner soft-leather sheet for the center brown 6-ring binder!
// Eliminates stiff separated cardboard slabs & stretched stripes — bends organically in 2 stages like real oiled calfskin.
function createSuppleBinderShellGeometry(params: {
  leftWingW: number;
  spineArcLen: number;
  rightWingW: number;
  flapArcLen: number;
  flapTabW: number;
  depth: number;
  shellThick: number;
  cornerRadius: number;
}) {
  const {
    leftWingW,
    spineArcLen,
    rightWingW,
    flapArcLen,
    flapTabW,
    depth,
    shellThick,
    cornerRadius,
  } = params;
  const sMin = -(spineArcLen + leftWingW);
  const sMax = rightWingW + flapArcLen + flapTabW;
  const halfD = depth * 0.5;
  const halfT = shellThick * 0.5;
  const nu = 76;
  const nv = 24;
  const cols = nu + 1;
  const rows = nv + 1;
  const gridVerts = cols * rows;
  const rimQuads = nu * 2 + nv * 2;
  const totalVerts = gridVerts * 2 + rimQuads * 4;

  const positions = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const faceIndices: number[] = [];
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
      faceIndices.push(a, c, b, b, c, d);

      const ia = gridVerts + a;
      const ib = gridVerts + b;
      const ic = gridVerts + c;
      const id = gridVerts + d;
      faceIndices.push(ia, ib, ic, ib, id, ic);
    }
  }

  let rimCursor = gridVerts * 2;
  for (let k = 0; k < rimQuads; k++) {
    uvs[rimCursor * 2] = 0;
    uvs[rimCursor * 2 + 1] = 0;
    uvs[(rimCursor + 1) * 2] = 1;
    uvs[(rimCursor + 1) * 2 + 1] = 0;
    uvs[(rimCursor + 2) * 2] = 1;
    uvs[(rimCursor + 2) * 2 + 1] = 1;
    uvs[(rimCursor + 3) * 2] = 0;
    uvs[(rimCursor + 3) * 2 + 1] = 1;
    rimIndices.push(
      rimCursor,
      rimCursor + 1,
      rimCursor + 2,
      rimCursor,
      rimCursor + 2,
      rimCursor + 3
    );
    rimCursor += 4;
  }

  const allIndices = new Uint32Array(faceIndices.length + rimIndices.length);
  allIndices.set(faceIndices, 0);
  allIndices.set(rimIndices, faceIndices.length);

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(allIndices, 1));
  geo.addGroup(0, faceIndices.length, 0);
  geo.addGroup(faceIndices.length, rimIndices.length, 1);

  // Smooth rounded-rectangle corner contour so all 4 outer corners are softly rounded like real cut hide!
  const mapRoundedCorner = (sRaw: number, zRaw: number): { s: number; z: number } => {
    const inSMin = sMin + cornerRadius;
    const inSMax = sMax - cornerRadius;
    const inZMax = halfD - cornerRadius;
    const clampedS = THREE.MathUtils.clamp(sRaw, inSMin, inSMax);
    const clampedZ = THREE.MathUtils.clamp(zRaw, -inZMax, inZMax);
    const ds = sRaw - clampedS;
    const dz = zRaw - clampedZ;
    const dist = Math.hypot(ds, dz);
    if (dist <= cornerRadius || dist < 1e-6) {
      return { s: sRaw, z: zRaw };
    }
    const scale = cornerRadius / dist;
    return { s: clampedS + ds * scale, z: clampedZ + dz * scale };
  };

  // Evaluate 1D cross-section spine + flap bend (returns 2D center-line point & inward-top normal)
  const evalProfile = (
    s: number,
    zNorm: number,
    flapEase: number,
    coverEase: number,
    outP: THREE.Vector3,
    outN: THREE.Vector3
  ) => {
    const absZ = Math.abs(zNorm);
    // Subtle organic soft-leather drape & slight corner relax (never stiff cardboard!)
    const edgeSoftLift = Math.pow(absZ, 2.3) * 0.0055 * (1 - coverEase * 0.65);

    // 1. Right Wing resting softly on the desk: s in [0 .. rightWingW]
    if (s >= 0 && s <= rightWingW) {
      const t = s / rightWingW;
      const wave = Math.sin(t * Math.PI) * 0.0022;
      outP.set(s, halfT + wave + edgeSoftLift * (0.25 + 0.75 * t), 0);
      outN.set(0, 1, 0);
      return;
    }

    // 2. Right Full-Height Soft Leather Flap (Stage 1 bend: curls smoothly UP & INWARD over the 100 sheets!)
    if (s > rightWingW) {
      const sr = s - rightWingW;
      const thetaFlap = flapEase * Math.PI;
      if (sr <= flapArcLen) {
        if (thetaFlap < 0.025) {
          outP.set(rightWingW + sr, halfT + edgeSoftLift, 0);
          outN.set(0, 1, 0);
          return;
        }
        const r = flapArcLen / thetaFlap;
        const a = (sr / flapArcLen) * thetaFlap;
        const x = rightWingW + Math.sin(a) * r;
        const y = halfT + r * (1 - Math.cos(a)) + edgeSoftLift * (1 - flapEase * 0.7);
        outP.set(x, y, 0);
        outN.set(-Math.sin(a), Math.cos(a), 0);
        return;
      }

      const tabD = sr - flapArcLen;
      const tabFrac = THREE.MathUtils.clamp(tabD / Math.max(0.01, flapTabW), 0, 1);
      if (thetaFlap < 0.025) {
        const softTipCurl = Math.pow(tabFrac, 2.1) * 0.0085;
        outP.set(rightWingW + sr, halfT + edgeSoftLift + softTipCurl, 0);
        outN.set(0, 1, 0);
        return;
      }
      const r = flapArcLen / thetaFlap;
      const endX = rightWingW + Math.sin(thetaFlap) * r;
      const endY = halfT + r * (1 - Math.cos(thetaFlap));
      const tx = Math.cos(thetaFlap);
      const ty = Math.sin(thetaFlap);
      const nx = -ty;
      const ny = tx;
      // Supple leather settles softly onto the page stack when folded over
      const drapeSag = -0.012 * Math.pow(tabFrac, 1.7) * flapEase;
      outP.set(endX + tx * tabD + nx * drapeSag, Math.max(halfT, endY + ty * tabD + ny * drapeSag), 0);
      outN.set(nx, ny, 0);
      return;
    }

    // 3. Supple Continuous Spine + Left Cover Wing (Stage 2 bend: rolls softly OVER the folded right flap!)
    const sl = -s; // distance leftward from s = 0
    const thetaSpine = coverEase * Math.PI;
    if (sl <= spineArcLen) {
      if (thetaSpine < 0.025) {
        const spineCradle = Math.sin((sl / spineArcLen) * Math.PI) * 0.0028;
        outP.set(-sl, halfT + spineCradle + edgeSoftLift * 0.4, 0);
        outN.set(0, 1, 0);
        return;
      }
      const r = spineArcLen / thetaSpine;
      const a = (sl / spineArcLen) * thetaSpine;
      const x = -Math.sin(a) * r;
      const y = halfT + r * (1 - Math.cos(a));
      outP.set(x, y, 0);
      outN.set(Math.sin(a), Math.cos(a), 0);
      return;
    }

    const wingD = sl - spineArcLen;
    const wingFrac = THREE.MathUtils.clamp(wingD / Math.max(0.01, leftWingW), 0, 1);
    if (thetaSpine < 0.025) {
      const openCurl = Math.pow(wingFrac, 2.2) * 0.0075;
      const pillow = Math.sin(wingFrac * Math.PI) * 0.0025;
      outP.set(-sl, halfT + pillow + openCurl + edgeSoftLift * (0.3 + 0.7 * wingFrac), 0);
      outN.set(0, 1, 0);
      return;
    }

    const r = spineArcLen / thetaSpine;
    const endX = -Math.sin(thetaSpine) * r;
    const endY = halfT + r * (1 - Math.cos(thetaSpine));
    // Tangent along increasing sl (moving toward left wing edge)
    const tx = -Math.cos(thetaSpine);
    const ty = Math.sin(thetaSpine);
    // Top-interior normal (rotates smoothly from +Y when open to -Y when folded closed!)
    const nx = ty;
    const ny = -tx;
    // Supple leather outer drape: clean taut CONVEX arch when closed (zero concave sag!)
    const closedConvexCrown = -Math.sin(wingFrac * Math.PI) * 0.011 * coverEase;
    const closedEdgeHug = Math.pow(wingFrac, 3.2) * 0.008 * coverEase;
    const nOff = closedConvexCrown + closedEdgeHug;
    outP.set(
      endX + tx * wingD + nx * nOff,
      Math.max(halfT, endY + ty * wingD + ny * nOff),
      0
    );
    outN.set(nx, ny, 0);
  };

  const _p = new THREE.Vector3();
  const _n = new THREE.Vector3();

  const copyVert = (dstIdx: number, srcIdx: number) => {
    positions[dstIdx * 3] = positions[srcIdx * 3];
    positions[dstIdx * 3 + 1] = positions[srcIdx * 3 + 1];
    positions[dstIdx * 3 + 2] = positions[srcIdx * 3 + 2];
  };

  const updateMorph = (flapEase: number, coverEase: number) => {
    for (let j = 0; j <= nv; j++) {
      const v = j / nv;
      const zRaw = (v * 2 - 1) * halfD;
      for (let i = 0; i <= nu; i++) {
        const u = i / nu;
        const sRaw = THREE.MathUtils.lerp(sMin, sMax, u);
        const { s, z } = mapRoundedCorner(sRaw, zRaw);
        const zNorm = z / halfD;
        evalProfile(s, zNorm, flapEase, coverEase, _p, _n);

        // Top/interior surface (Group 0) and bottom/outer-suede surface (Group 1)
        const q = j * cols + i;
        positions[q * 3] = _p.x + _n.x * halfT;
        positions[q * 3 + 1] = _p.y + _n.y * halfT;
        positions[q * 3 + 2] = z;

        const iq = gridVerts + q;
        positions[iq * 3] = _p.x - _n.x * halfT;
        positions[iq * 3 + 1] = _p.y - _n.y * halfT;
        positions[iq * 3 + 2] = z;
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

    for (let i = 0; i < nu; i++) writeRim(i, i + 1, gridVerts + i + 1, gridVerts + i);
    for (let i = 0; i < nu; i++) {
      const o0 = nv * cols + i;
      writeRim(o0 + 1, o0, gridVerts + o0, gridVerts + o0 + 1);
    }
    for (let j = 0; j < nv; j++) {
      const o0 = j * cols;
      writeRim(o0 + cols, o0, gridVerts + o0, gridVerts + o0 + cols);
    }
    for (let j = 0; j < nv; j++) {
      const o0 = j * cols + nu;
      writeRim(o0, o0 + cols, gridVerts + o0 + cols, gridVerts + o0);
    }

    posAttr.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  };

  // Exact tangent frames so interior stitched pockets & snap studs ride seamlessly on the curving leather!
  const getLeftWingAnchor = (coverEase: number): { x: number; y: number; rotZ: number } => {
    const theta = coverEase * Math.PI;
    if (theta < 0.025) {
      return { x: -spineArcLen, y: halfT, rotZ: 0 };
    }
    const r = spineArcLen / theta;
    return {
      x: -Math.sin(theta) * r,
      y: halfT + r * (1 - Math.cos(theta)),
      rotZ: -theta,
    };
  };

  const getRightFlapAnchor = (flapEase: number): { x: number; y: number; rotZ: number } => {
    const theta = flapEase * Math.PI;
    if (theta < 0.025) {
      return { x: rightWingW + flapArcLen, y: halfT, rotZ: 0 };
    }
    const r = flapArcLen / theta;
    return {
      x: rightWingW + Math.sin(theta) * r,
      y: halfT + r * (1 - Math.cos(theta)),
      rotZ: theta,
    };
  };

  return { geo, updateMorph, getLeftWingAnchor, getRightFlapAnchor };
}

function disposeObjectSubtree(obj: THREE.Object3D, skipTextures?: Set<THREE.Texture>) {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((m) => {
        if (!m) return;
        const texKeys = ['map', 'normalMap', 'roughnessMap', 'aoMap', 'lightMap', 'bumpMap'] as const;
        texKeys.forEach((k) => {
          const val = (m as unknown as Record<string, unknown>)[k];
          if (val instanceof THREE.Texture && !skipTextures?.has(val)) {
            val.dispose();
          }
        });
        m.dispose();
      });
    }
  });
}

const BOOK_SLOTS: { x: number; z: number; rotY: number; yLift: number }[] = [
  { x: -0.76, z: -0.56, rotY: 0.06, yLift: 0.012 }, // Back-left outer
  { x: 0.16, z: -0.56, rotY: -0.1, yLift: 0.012 }, // Back-left inner
  { x: -0.78, z: 0.64, rotY: -0.05, yLift: 0.012 }, // Front-left outer
  { x: 0.16, z: 0.64, rotY: 0.08, yLift: 0.012 }, // Front-left inner (Cowhide Fur!)
  { x: 0.24, z: 0.56, rotY: -0.11, yLift: 0.168 }, // Artfully stacked chic pair on front-left (Zebra Fur!)
  { x: 5.72, z: 0.94, rotY: -0.14, yLift: 0.012 }, // Sunlit front-right beside calendar & brass lamp (Dalmatian Fur!)
  { x: -0.74, z: -0.52, rotY: -0.08, yLift: 0.168 },
  { x: 0.18, z: -0.52, rotY: 0.07, yLift: 0.168 },
  { x: -0.74, z: 0.6, rotY: 0.09, yLift: 0.168 },
];

export function buildSahifaStudioScene(
  initialState: SahifaState,
  activeBook: SahifaBook,
  viewYear: number,
  viewMonth: number,
  selectedDate: string,
  anisotropy: number,
  isIPadOrMobile: boolean,
  onTextureReady: () => void
): SahifaStudioHandles {
  const root = new THREE.Group();
  const interactables: THREE.Object3D[] = [];
  const pbrBindings: PhotoPBRMaterialBinding[] = [];
  const sharedTextures = new Set<THREE.Texture>();
  const lodObjects: THREE.LOD[] = [];

  // Keep latest state references for dynamic 2x PureTexel redraws on camera zoom
  let latestState: SahifaState = initialState;
  let latestActiveBook: SahifaBook = activeBook;
  let latestViewYear = viewYear;
  let latestViewMonth = viewMonth;
  let latestSelectedDate = selectedDate;

  const rectShadowTex = createSoftRectShadowTexture();
  const pageStackTex = createPageStackEdgeTexture(anisotropy);
  const maskingTapeTex = createMaskingTapeTexture(anisotropy);
  const blueprintTex = createBlueprintSheetTexture(anisotropy);
  const clippedCards = createClippedJournalCardTextures(anisotropy);
  const corkAOTex = bakeCorkboardAOTexture(anisotropy);
  corkAOTex.channel = 1;
  sharedTextures.add(rectShadowTex);
  sharedTextures.add(pageStackTex);
  sharedTextures.add(maskingTapeTex);
  sharedTextures.add(blueprintTex);
  sharedTextures.add(clippedCards.polaroidTex);
  sharedTextures.add(clippedCards.vintageCardTex);
  sharedTextures.add(clippedCards.kraftPaperTex);
  sharedTextures.add(corkAOTex);
  const bookPbrBindings: PhotoPBRMaterialBinding[] = [];

  const pageEdgesMat = new THREE.MeshStandardMaterial({
    map: pageStackTex,
    roughness: 0.9,
    metalness: 0.0,
  });

  // Track current baking inputs so any state/lighting change rebakes cleanly
  let currentPreset: StudioLightingPreset = initialState.preferences.lightingPreset;
  let currentLampOn: boolean = initialState.preferences.lampOn;
  let currentBookCount = Math.min(MAX_DESK_BOOKS, initialState.deskBookIds?.length ?? initialState.books.length);

  // =========================================================================
  // 1. PHOTOREALISTIC KNOTTY PINE SOLID WOOD DESK WITH BAKED AO & GI LIGHTMAP
  // =========================================================================
  const deskGroup = new THREE.Group();
  root.add(deskGroup);

  const deskW = 8.4;
  const deskD = 3.35;
  const deskH = 0.16;
  const deskCenterZ = 0.12;

  const computeDeskOccluders = (bookCount: number): DeskOccluderSpec[] => {
    const list: DeskOccluderSpec[] = [
      // Left linen strip
      { x: -2.52, z: 0.08, w: 2.18, d: 0.88, elevation: 0.02 },
      // Open full-grain leather ring binder + right closure strap
      { x: -0.62, z: 0.24, w: 2.02, d: 1.5, rotY: 0.045, elevation: 0.1 },
      { x: 0.5, z: 0.22, w: 0.36, d: 0.25, rotY: 0.045, elevation: 0.04 },
      // Large matte charcoal ribbed calendar portfolio
      { x: 1.49, z: 0.08, w: 1.66, d: 1.68, elevation: 0.13 },
      // Blush-pink & butter-yellow sticky notes
      { x: -1.82, z: 0.6, w: 0.42, d: 0.42, rotY: -0.15, elevation: 0.025 },
      { x: 0.62, z: 0.72, w: 0.42, d: 0.42, rotY: 0.22, elevation: 0.025 },
      // Far-right spun-brass dome lamp base & overhanging dome soft shadow
      { x: 3.5, z: -0.05, w: 0.76, d: 0.76, shape: 'circle', elevation: 0.12 },
      { x: 2.95, z: 0.09, w: 0.95, d: 0.95, shape: 'circle', elevation: 0.18 },
    ];
    // Add footprints for active ground-layer books on the left
    const groundBooks = Math.min(3, bookCount);
    for (let i = 0; i < groundBooks; i++) {
      const s = BOOK_SLOTS[i];
      list.push({
        x: -2.72 + s.x,
        z: 0.04 + s.z,
        w: 0.82,
        d: 1.1,
        rotY: s.rotY,
        elevation: 0.12,
      });
    }
    return list;
  };

  let bakedDeskMaps: BakedDeskMaps = bakeDeskLightingMaps(
    deskW,
    deskD,
    deskCenterZ,
    currentPreset,
    currentLampOn,
    computeDeskOccluders(currentBookCount),
    anisotropy
  );

  const deskTopMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.44,
    metalness: 0.02,
    normalScale: new THREE.Vector2(0.45, 0.45),
    clearcoat: 0.28,
    clearcoatRoughness: 0.3,
    aoMap: bakedDeskMaps.aoMap,
    aoMapIntensity: 1.15,
    lightMap: bakedDeskMaps.lightMap,
    lightMapIntensity: 0.95,
  });
  let deskWoodBinding = bindDeskWoodPhotoPBR(
    deskTopMat,
    initialState.preferences.deskWoodTone,
    anisotropy,
    onTextureReady
  );

  const rebakeDeskMaps = () => {
    const nextMaps = bakeDeskLightingMaps(
      deskW,
      deskD,
      deskCenterZ,
      currentPreset,
      currentLampOn,
      computeDeskOccluders(currentBookCount),
      anisotropy
    );
    deskTopMat.aoMap = nextMaps.aoMap;
    deskTopMat.lightMap = nextMaps.lightMap;
    deskTopMat.needsUpdate = true;
    bakedDeskMaps.dispose();
    bakedDeskMaps = nextMaps;
  };

  const deskTopGeo = new RoundedBoxGeometry(deskW, deskH, deskD, 3, 0.018);
  applyPlanarTopUV1(deskTopGeo, deskW, deskD);
  const deskTop = new THREE.Mesh(deskTopGeo, deskTopMat);
  deskTop.position.set(0, -deskH / 2, deskCenterZ);
  deskTop.receiveShadow = true;
  deskTop.castShadow = true;
  deskGroup.add(deskTop);

  // Dark espresso under-desk front apron band
  const underApron = new THREE.Mesh(
    new THREE.BoxGeometry(deskW + 1.4, 0.45, deskD + 0.7),
    new THREE.MeshStandardMaterial({ color: 0x1e1915, roughness: 0.88, metalness: 0.02 })
  );
  underApron.position.set(0, -deskH - 0.24, 0.28);
  deskGroup.add(underApron);

  const floorMat = new THREE.MeshStandardMaterial({ color: 0x1a1612, roughness: 0.92 });
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(28, 22), floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(0, -2.2, 0);
  deskGroup.add(floorMesh);

  // Sunlit Architectural Plaster Back Wall with Baked Corkboard & Ledge Shadow
  let wallTex = bakePlasterWallTexture(currentPreset === 'evening', anisotropy);
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    roughness: 0.94,
    metalness: 0.0,
  });
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(20, 10), wallMat);
  backWall.position.set(0, 2.2, -1.58);
  backWall.receiveShadow = true;
  deskGroup.add(backWall);

  // =========================================================================
  // 2. TOP WALL NATURAL CORK PINBOARD (WITH BAKED INNER-FRAME AO) + WALNUT LEDGE
  // =========================================================================
  const wallBoardGroup = new THREE.Group();
  wallBoardGroup.position.set(-0.04, 1.38, -1.52);
  root.add(wallBoardGroup);

  const boardW = 4.95;
  const boardH = 2.02;

  const walnutLedgeMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.4,
    metalness: 0.03,
    normalScale: new THREE.Vector2(0.58, 0.58),
    clearcoat: 0.28,
    clearcoatRoughness: 0.3,
  });
  pbrBindings.push(bindWalnutPhotoPBR(walnutLedgeMat, anisotropy, onTextureReady));

  const corkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.94,
    metalness: 0.0,
    normalScale: new THREE.Vector2(0.36, 0.36),
    aoMap: corkAOTex,
    aoMapIntensity: 0.78,
  });
  pbrBindings.push(bindCorkPhotoPBR(corkMat, anisotropy, onTextureReady));

  const corkGeo = new THREE.BoxGeometry(boardW, boardH, 0.045);
  copyUV0ToUV1(corkGeo);
  const corkSurface = new THREE.Mesh(corkGeo, corkMat);
  corkSurface.position.z = 0.022;
  corkSurface.receiveShadow = true;
  corkSurface.castShadow = true;
  wallBoardGroup.add(corkSurface);

  // Brushed architectural aluminum-gunmetal frame + 4 bolted corner brackets (inspired by investigation board)
  const brushedFrameMat = new THREE.MeshStandardMaterial({
    color: 0x4b4640,
    roughness: 0.34,
    metalness: 0.72,
  });
  const cornerBracketMat = new THREE.MeshStandardMaterial({
    color: 0x201d1a,
    roughness: 0.42,
    metalness: 0.58,
  });
  const ft = 0.056;
  const fd = 0.088;
  const topTrim = new THREE.Mesh(new RoundedBoxGeometry(boardW + ft * 2, ft, fd, 2, 0.01), brushedFrameMat);
  topTrim.position.set(0, boardH / 2 + ft / 2, fd / 2);
  wallBoardGroup.add(topTrim);

  const leftTrim = new THREE.Mesh(new RoundedBoxGeometry(ft, boardH, fd, 2, 0.01), brushedFrameMat);
  leftTrim.position.set(-boardW / 2 - ft / 2, 0, fd / 2);
  leftTrim.castShadow = true;
  wallBoardGroup.add(leftTrim);

  const rightTrim = new THREE.Mesh(new RoundedBoxGeometry(ft, boardH, fd, 2, 0.01), brushedFrameMat);
  rightTrim.position.set(boardW / 2 + ft / 2, 0, fd / 2);
  rightTrim.castShadow = true;
  wallBoardGroup.add(rightTrim);

  // 4 Molded Corner Brackets + Rivet Studs
  const cornerCoords: [number, number][] = [
    [-boardW / 2 - ft * 0.45, boardH / 2 + ft * 0.45],
    [boardW / 2 + ft * 0.45, boardH / 2 + ft * 0.45],
    [-boardW / 2 - ft * 0.45, -boardH / 2 + ft * 0.12],
    [boardW / 2 + ft * 0.45, -boardH / 2 + ft * 0.12],
  ];
  for (const [bx, by] of cornerCoords) {
    const cap = new THREE.Mesh(new RoundedBoxGeometry(0.115, 0.115, fd + 0.018, 2, 0.014), cornerBracketMat);
    cap.position.set(bx, by, fd * 0.5 + 0.004);
    wallBoardGroup.add(cap);
  }

  // Richly Grained Beveled American Walnut Shelf Ledge
  const walnutLedge = new THREE.Mesh(
    new RoundedBoxGeometry(boardW - 0.12, 0.108, 0.3, 3, 0.016),
    walnutLedgeMat
  );
  walnutLedge.position.set(0, -boardH / 2 - 0.054, 0.14);
  walnutLedge.castShadow = true;
  walnutLedge.receiveShadow = true;
  wallBoardGroup.add(walnutLedge);

  // Architectural Prussian Blueprint Sheet taped to the center-left of the corkboard
  const tapeMat = new THREE.MeshStandardMaterial({
    map: maskingTapeTex,
    transparent: true,
    opacity: 0.94,
    roughness: 0.82,
    depthWrite: false,
  });
  const blueprintGroup = new THREE.Group();
  blueprintGroup.position.set(-0.62, 0.12, 0.05);
  blueprintGroup.rotation.z = 0.018;
  wallBoardGroup.add(blueprintGroup);

  const bpShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.52, 1.14),
    new THREE.MeshBasicMaterial({ map: rectShadowTex, transparent: true, opacity: 0.4, depthWrite: false })
  );
  bpShadow.position.set(-0.02, -0.02, -0.003);
  blueprintGroup.add(bpShadow);

  const bpSheet = new THREE.Mesh(
    new THREE.PlaneGeometry(1.38, 1.02),
    new THREE.MeshStandardMaterial({ map: blueprintTex, roughness: 0.88 })
  );
  bpSheet.receiveShadow = true;
  blueprintGroup.add(bpSheet);

  for (const [tx, ty, trot] of [
    [-0.58, 0.48, 0.42],
    [0.58, 0.48, -0.36],
  ]) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.085), tapeMat);
    strip.position.set(tx, ty, 0.006);
    strip.rotation.z = trot;
    blueprintGroup.add(strip);
  }

  const boardItemsGroup = new THREE.Group();
  wallBoardGroup.add(boardItemsGroup);

  const rebuildWallBoard = (cards: WallBoardCard[], threads: WallBoardThread[]) => {
    while (boardItemsGroup.children.length > 0) {
      const child = boardItemsGroup.children[0];
      boardItemsGroup.remove(child);
      disposeObjectSubtree(child, sharedTextures);
    }

    const pinWorldPos = new Map<string, THREE.Vector3>();
    const cardW = 1.04;
    const cardH = 0.7;
    const usableW = boardW * 0.74;
    const usableH = boardH * 0.56;

    cards.forEach((card, idx) => {
      const cx = THREE.MathUtils.clamp(card.x, -1, 1) * (usableW / 2);
      const cy = THREE.MathUtils.clamp(card.y, -1, 1) * (usableH / 2);
      const cz = 0.062 + idx * 0.005;

      const cardGroup = new THREE.Group();
      cardGroup.position.set(cx, cy, cz);
      cardGroup.rotation.z = card.rotation;

      const dropShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(cardW + 0.18, cardH + 0.18),
        new THREE.MeshBasicMaterial({
          map: rectShadowTex,
          transparent: true,
          opacity: 0.48,
          depthWrite: false,
        })
      );
      dropShadow.position.set(-0.028, -0.024, -0.006);
      cardGroup.add(dropShadow);

      // Subtle forward curl on bottom corners of each pinned note card
      const cardTex = createWallCardTexture(card, anisotropy);
      const cardGeo = new THREE.PlaneGeometry(cardW, cardH, 8, 6);
      const cPos = cardGeo.attributes.position as THREE.BufferAttribute;
      for (let vi = 0; vi < cPos.count; vi++) {
        const vx = cPos.getX(vi);
        const vy = cPos.getY(vi);
        const bottomFactor = Math.max(0, (cardH * 0.5 - vy) / cardH);
        const edgeFactor = Math.abs(vx) / (cardW * 0.5);
        cPos.setZ(vi, Math.pow(bottomFactor, 2.2) * (0.012 + edgeFactor * 0.014));
      }
      cardGeo.computeVertexNormals();

      const cardMesh = new THREE.Mesh(
        cardGeo,
        new THREE.MeshStandardMaterial({ map: cardTex, roughness: 0.86, side: THREE.DoubleSide })
      );
      cardMesh.castShadow = true;
      cardGroup.add(cardMesh);

      // Crinkled masking tape strip holding alternating card corners (matching detective board reference!)
      const cornerTape = new THREE.Mesh(
        new THREE.PlaneGeometry(0.24, 0.072),
        new THREE.MeshStandardMaterial({
          map: maskingTapeTex,
          transparent: true,
          opacity: 0.92,
          roughness: 0.82,
          depthWrite: false,
        })
      );
      const tapeSide = idx % 2 === 0 ? 1 : -1;
      cornerTape.position.set(tapeSide * (cardW * 0.4), cardH * 0.46, 0.007);
      cornerTape.rotation.z = -tapeSide * 0.48;
      cardGroup.add(cornerTape);

      const pinHex = PIN_COLORS[card.pinColor] || PIN_COLORS.brass;
      const pinMat = new THREE.MeshStandardMaterial({
        color: pinHex,
        metalness: card.pinColor === 'brass' ? 0.88 : 0.2,
        roughness: card.pinColor === 'brass' ? 0.22 : 0.34,
      });
      const pinGroup = new THREE.Group();
      pinGroup.position.set(0, cardH / 2 - 0.055, 0.012);

      const needle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.006, 0.006, 0.032, 8),
        new THREE.MeshStandardMaterial({ color: 0xd0d0d0, metalness: 0.92, roughness: 0.18 })
      );
      needle.rotation.x = Math.PI / 2;
      pinGroup.add(needle);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.02, 0.028, 14), pinMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.z = 0.022;
      pinGroup.add(collar);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.032, 16, 12), pinMat);
      head.position.z = 0.04;
      head.scale.set(1, 1, 0.65);
      pinGroup.add(head);

      cardGroup.add(pinGroup);
      boardItemsGroup.add(cardGroup);

      const pinLocal = new THREE.Vector3(0, cardH / 2 - 0.055, 0.036);
      pinLocal.applyAxisAngle(new THREE.Vector3(0, 0, 1), card.rotation);
      pinLocal.add(new THREE.Vector3(cx, cy, cz));
      pinWorldPos.set(card.id, pinLocal);
    });

    threads.forEach((thr) => {
      const p1 = pinWorldPos.get(thr.fromCardId);
      const p2 = pinWorldPos.get(thr.toCardId);
      if (!p1 || !p2) return;
      const dist = p1.distanceTo(p2);
      const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
      mid.y -= Math.min(0.22, dist * 0.14);
      mid.z += 0.03;

      const curve = new THREE.CatmullRomCurve3([p1, mid, p2]);
      const threadMesh = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 24, 0.0075, 6, false),
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(thr.color || '#9F3A32'),
          roughness: 0.7,
        })
      );
      boardItemsGroup.add(threadMesh);
    });

    tagInteractive(wallBoardGroup, {
      type: 'board',
      label: 'اللوح الجداري · انقر لتقريب الكاميرا وفحص المخططات والبطاقات',
    });
  };
  rebuildWallBoard(initialState.wallCards, initialState.wallThreads);
  interactables.push(wallBoardGroup);

  // =========================================================================
  // 3. CENTER-LEFT BOOK STATION + FOLDABLE FULL-GRAIN LEATHER RING BINDER
  //    (Double-hinge spine + FULL-HEIGHT fold-in small leather flap -> THEN cover folds over!)
  // =========================================================================
  const STATION_POS = new THREE.Vector3(-0.62, 0.0, 0.24);
  const STATION_ROT_Y = 0.045;

  // Subtle glowing warm gold station drop-zone indicator (visible ONLY while dragging a leather book!)
  const stationDropRingMat = new THREE.MeshBasicMaterial({
    color: 0xe3b868,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const stationDropRing = new THREE.Mesh(
    new THREE.RingGeometry(0.92, 1.01, 48),
    stationDropRingMat
  );
  stationDropRing.rotation.x = -Math.PI / 2;
  stationDropRing.position.set(STATION_POS.x, 0.012, STATION_POS.z);
  stationDropRing.visible = false;
  root.add(stationDropRing);

  const binderGroup = new THREE.Group();
  binderGroup.position.copy(STATION_POS);
  binderGroup.rotation.y = STATION_ROT_Y;
  root.add(binderGroup);

  // Inner shift container so the binder stays visually centered when folded shut vs open flat
  const binderRigCenter = new THREE.Group();
  binderGroup.add(binderRigCenter);

  // Supple Oiled Full-Grain Calfskin Leather Material (continuous seamless sheet, zero stretched bands!)
  const leatherAtlasMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.58,
    metalness: 0.02,
    ior: 1.46,
    specularIntensity: 0.54,
    normalScale: new THREE.Vector2(0.4, 0.4),
    clearcoat: 0.15,
    clearcoatRoughness: 0.5,
    sheen: 0.46,
    sheenColor: new THREE.Color(0xa6744f),
    sheenRoughness: 0.58,
  });
  pbrBindings.push(bindBakedLeatherBinderAtlas(leatherAtlasMat, anisotropy, onTextureReady));

  // Soft velvety outer/edge leather material matching continuous oiled hide
  const leatherSuedeUndersideMat = new THREE.MeshPhysicalMaterial({
    color: 0x452819,
    roughness: 0.88,
    metalness: 0.0,
    sheen: 0.54,
    sheenColor: new THREE.Color(0x8c5e3f),
    sheenRoughness: 0.76,
  });

  const leatherUpperPocketMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.6,
    metalness: 0.02,
    ior: 1.46,
    specularIntensity: 0.52,
    normalScale: new THREE.Vector2(0.46, 0.46),
    clearcoat: 0.14,
    clearcoatRoughness: 0.52,
    sheen: 0.42,
    sheenColor: new THREE.Color(0x966644),
    sheenRoughness: 0.58,
  });
  pbrBindings.push(
    bindAtlasLeatherPocketPBR(leatherUpperPocketMat, {
      variant: 'upperPocket',
      anisotropy,
      onReady: onTextureReady,
    })
  );

  const leatherLowerPocketMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.58,
    metalness: 0.02,
    ior: 1.46,
    specularIntensity: 0.52,
    normalScale: new THREE.Vector2(0.46, 0.46),
    clearcoat: 0.14,
    clearcoatRoughness: 0.52,
    sheen: 0.42,
    sheenColor: new THREE.Color(0x9a6a47),
    sheenRoughness: 0.58,
  });
  pbrBindings.push(
    bindAtlasLeatherPocketPBR(leatherLowerPocketMat, {
      variant: 'lowerPocket',
      anisotropy,
      onReady: onTextureReady,
    })
  );

  const binderWingW = 0.94;
  const binderD = 1.48;
  const binderThick = 0.02; // Thin, supple genuine leather thickness (not thick rigid cardboard!)
  const spineArcLen = 0.295; // Continuous curving leather spine clearing full 6-ring steel mechanism + folded flap
  const flapArcLen = 0.205; // Continuous curving right edge clearing 100-sheet cotton pad
  const smallFlapW = 0.34; // Full-height rounded supple fold-in flap

  // 3A. SINGLE CONTINUOUS MORPHABLE SUPPLE LEATHER SHEET (Gently rounded corners + organic drape!)
  const suppleBinderShell = createSuppleBinderShellGeometry({
    leftWingW: binderWingW,
    spineArcLen,
    rightWingW: binderWingW,
    flapArcLen,
    flapTabW: smallFlapW,
    depth: binderD,
    shellThick: binderThick,
    cornerRadius: 0.088,
  });
  const suppleBinderMesh = new THREE.Mesh(suppleBinderShell.geo, [
    leatherAtlasMat,
    leatherSuedeUndersideMat,
  ]);
  suppleBinderMesh.castShadow = true;
  suppleBinderMesh.receiveShadow = true;
  suppleBinderMesh.frustumCulled = false;
  binderRigCenter.add(suppleBinderMesh);

  // 3B. RIGHT FULL-HEIGHT SOFT FLAP HARDWARE ANCHOR (tracks continuous leather bend frame)
  const strapFlapPivot = new THREE.Group();
  binderRigCenter.add(strapFlapPivot);

  // Dual Satin Antique-Gunmetal Snap Studs along the Soft Rounded Flap
  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0x2e2823,
    metalness: 0.84,
    roughness: 0.28,
  });
  for (const sz of [-0.46, 0.46]) {
    const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.01, 18), gunmetalMat);
    stud.position.set(smallFlapW * 0.66, binderThick * 0.5 + 0.005, sz);
    strapFlapPivot.add(stud);
  }

  // 3C. LEFT SOFT INTERIOR POCKET ANCHOR (tracks continuous spine roll — ZERO pencils!)
  const binderLeftPivot = new THREE.Group();
  binderRigCenter.add(binderLeftPivot);

  // Sleek thin stitched soft leather interior pockets with softly rounded edges
  const upperPocket = new THREE.Mesh(
    new RoundedBoxGeometry(0.54, 0.011, 0.54, 4, 0.0055),
    leatherUpperPocketMat
  );
  upperPocket.position.set(-0.49, binderThick * 0.5 + 0.0055, -0.35);
  upperPocket.castShadow = true;
  upperPocket.receiveShadow = true;
  binderLeftPivot.add(upperPocket);

  const cardPeek = new THREE.Mesh(
    new RoundedBoxGeometry(0.18, 0.005, 0.24, 2, 0.002),
    new THREE.MeshStandardMaterial({ color: 0xf4efe5, roughness: 0.86 })
  );
  cardPeek.position.set(-0.29, binderThick * 0.5 + 0.013, -0.35);
  binderLeftPivot.add(cardPeek);

  const lowerPocket = new THREE.Mesh(
    new RoundedBoxGeometry(0.6, 0.013, 0.68, 4, 0.0065),
    leatherLowerPocketMat
  );
  lowerPocket.position.set(-0.48, binderThick * 0.5 + 0.0065, 0.31);
  lowerPocket.castShadow = true;
  lowerPocket.receiveShadow = true;
  binderLeftPivot.add(lowerPocket);

  // 3D. GLEAMING SATIN STAINLESS-STEEL 6-RING BINDER MECHANISM ("السستة")
  //     Arched silver spine housing + top/bottom push-release tabs + 6 complete 360° closed rings!
  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xf2f4f7,
    metalness: 0.78,
    roughness: 0.22,
    clearcoat: 0.35,
    clearcoatRoughness: 0.12,
  });
  const brushedNickelMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e6ec,
    metalness: 0.72,
    roughness: 0.28,
    clearcoat: 0.22,
    clearcoatRoughness: 0.18,
  });

  // Exact ring-to-hole sub-millimeter math on the ~100-sheet cotton paper pad!
  const padW = BINDER_PAD_W;
  const padD = BINDER_PAD_D;
  const padH = 0.062; // ~100 sheets thick!
  const pageHingeX = 0.068;
  const holeWorldX = pageHingeX + BINDER_HOLE_U * padW;
  const ringRadius = 0.056;
  const ringTube = 0.0108;
  const ringCenterX = holeWorldX - ringRadius;
  const ringCenterY = binderThick + 0.012 + ringRadius;

  // Sculpted half-round arched stainless-steel spine housing seated cleanly at the base of all 6 rings (NEVER black!)
  const spineMechanismGroup = new THREE.Group();
  binderRigCenter.add(spineMechanismGroup);

  const spinePlate = new THREE.Mesh(
    new RoundedBoxGeometry(0.072, 0.012, binderD - 0.22, 3, 0.004),
    brushedNickelMat
  );
  spinePlate.position.set(ringCenterX, binderThick + 0.007, 0);
  spinePlate.castShadow = true;
  spinePlate.receiveShadow = true;
  spineMechanismGroup.add(spinePlate);

  const spineArchGeo = new THREE.CylinderGeometry(
    0.032,
    0.034,
    binderD - 0.24,
    24,
    1,
    false,
    0,
    Math.PI
  );
  spineArchGeo.rotateX(Math.PI / 2);
  spineArchGeo.rotateZ(Math.PI / 2);
  const spineArch = new THREE.Mesh(spineArchGeo, chromeMat);
  spineArch.scale.set(1.0, 0.56, 1.0);
  spineArch.position.set(ringCenterX, binderThick + 0.01, 0);
  spineArch.castShadow = true;
  spineMechanismGroup.add(spineArch);

  // Top & Bottom Thumb Release Tabs + Flush Rivets (authentic 6-ring binder clasp hardware!)
  for (const signZ of [-1, 1]) {
    const tabPivot = new THREE.Group();
    tabPivot.position.set(ringCenterX, binderThick + 0.018, signZ * (binderD * 0.5 - 0.11));
    tabPivot.rotation.x = signZ * -0.22;
    const lever = new THREE.Mesh(
      new RoundedBoxGeometry(0.044, 0.009, 0.052, 2, 0.003),
      chromeMat
    );
    lever.position.z = signZ * 0.022;
    lever.castShadow = true;
    tabPivot.add(lever);
    spineMechanismGroup.add(tabPivot);
  }

  const rivetInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.014, 0.015, 0.009, 18),
    chromeMat,
    2
  );
  rivetInst.frustumCulled = false;
  const _instDummy = new THREE.Object3D();
  [-0.56, 0.56].forEach((rvz, idx) => {
    _instDummy.position.set(ringCenterX, binderThick + 0.028, rvz);
    _instDummy.rotation.set(0, 0, 0);
    _instDummy.scale.set(1, 1, 1);
    _instDummy.updateMatrix();
    rivetInst.setMatrixAt(idx, _instDummy.matrix);
  });
  rivetInst.instanceMatrix.needsUpdate = true;
  rivetInst.computeBoundingSphere();
  spineMechanismGroup.add(rivetInst);

  // Complete 360° Closed Gleaming Steel Binder Rings (anchored cleanly inside spine rail -> zero floating tips & zero culling!)
  const buildInstancedRings = (radialSegs: number, tubularSegs: number) => {
    const geo = new THREE.TorusGeometry(ringRadius, ringTube, radialSegs, tubularSegs, Math.PI * 2);
    const inst = new THREE.InstancedMesh(geo, chromeMat, BINDER_RING_ZS.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.frustumCulled = false;
    BINDER_RING_ZS.forEach((rz, idx) => {
      _instDummy.position.set(ringCenterX, ringCenterY, rz);
      _instDummy.rotation.set(0, 0, 0);
      _instDummy.scale.set(1, 1, 1);
      _instDummy.updateMatrix();
      inst.setMatrixAt(idx, _instDummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    return inst;
  };

  const ringsLOD = new THREE.LOD();
  ringsLOD.position.set(ringCenterX, ringCenterY, 0);
  const ringsHi = buildInstancedRings(24, 56);
  ringsHi.position.set(-ringCenterX, -ringCenterY, 0);
  const ringsMid = buildInstancedRings(12, 28);
  ringsMid.position.set(-ringCenterX, -ringCenterY, 0);
  ringsLOD.addLevel(ringsHi, 0);
  ringsLOD.addLevel(ringsMid, 2.35);
  spineMechanismGroup.add(ringsLOD);
  lodObjects.push(ringsLOD);

  // ~100-Sheet Sculpted Curved Punched Cotton Paper Pad (ring-side subtle arch + fanned upper sheets, zero rigid cube!)
  const binderSpineLinerMat = new THREE.MeshStandardMaterial({ color: 0xe9e1d2, roughness: 0.92 });
  const padBlockCtrl = createCurvedBookBlockGeometry(padW, padD, 1, 24, 3);
  const padBlock = new THREE.Mesh(padBlockCtrl.geo, [
    pageEdgesMat,
    binderSpineLinerMat,
    new THREE.MeshStandardMaterial({ color: 0xfaf9f8, roughness: 0.84 }),
    new THREE.MeshStandardMaterial({ color: 0xeee8da, roughness: 0.88 }),
  ]);
  padBlock.position.set(pageHingeX, binderThick + 0.004, 0);
  padBlock.castShadow = true;
  padBlock.receiveShadow = true;
  padBlock.frustumCulled = false;
  binderRigCenter.add(padBlock);

  const binderDrapeMat = new THREE.MeshStandardMaterial({
    color: 0xf5f0e5,
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  const binderDrape1Geo = createCurvedPageGridGeometry(20, 4);
  const binderDrape1Mesh = new THREE.Mesh(binderDrape1Geo, binderDrapeMat);
  binderDrape1Mesh.position.set(pageHingeX, 0, 0);
  binderDrape1Mesh.receiveShadow = true;
  binderDrape1Mesh.frustumCulled = false;
  binderRigCenter.add(binderDrape1Mesh);

  const binderDrape2Geo = createCurvedPageGridGeometry(20, 4);
  const binderDrape2Mesh = new THREE.Mesh(binderDrape2Geo, binderDrapeMat);
  binderDrape2Mesh.position.set(pageHingeX, 0, 0);
  binderDrape2Mesh.receiveShadow = true;
  binderDrape2Mesh.frustumCulled = false;
  binderRigCenter.add(binderDrape2Mesh);

  // 3-Layer Pure 2x Texel-Density Binder Page Slot
  const binderTexelSlot = new PureTexelCanvasSlot({
    initialWidth: isIPadOrMobile ? 640 : 768,
    aspect: padW / padD,
    minWidth: 520,
    maxWidthDesktop: 2048,
    maxWidthMobile: 1400,
    anisotropy,
    draw: (canvas) => drawBinderPageToCanvas(canvas, latestActiveBook, latestSelectedDate),
  });

  const pageNu = 24;
  const pageNv = 10;
  const pageHingeY = binderThick + padH + 0.022;
  const pageFloorRightY = binderThick + padH + 0.01;
  const pageFloorLeftY = binderThick + 0.056;

  const restingPageGeo = createCurvedPageGridGeometry(pageNu, pageNv);
  const binderPageMat = new THREE.MeshStandardMaterial({
    map: binderTexelSlot.texture,
    roughness: 0.86,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  pbrBindings.push(bindPaperFiberRelief(binderPageMat, anisotropy, onTextureReady));

  const binderTurningFrontMat = new THREE.MeshStandardMaterial({
    map: binderTexelSlot.texture,
    roughness: 0.86,
    metalness: 0.0,
    side: THREE.FrontSide,
  });
  pbrBindings.push(bindPaperFiberRelief(binderTurningFrontMat, anisotropy, onTextureReady));

  const binderBackTex = createReverseRuledPaperTexture(anisotropy, true);
  sharedTextures.add(binderBackTex);
  const binderBackMat = new THREE.MeshStandardMaterial({
    map: binderBackTex,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.BackSide,
  });
  const binderLeftSurfaceMat = new THREE.MeshStandardMaterial({
    map: binderBackTex,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const binderPageMesh = new THREE.Mesh(restingPageGeo, binderPageMat);
  binderPageMesh.position.set(pageHingeX, 0, 0);
  binderPageMesh.receiveShadow = true;
  binderPageMesh.frustumCulled = false;
  binderRigCenter.add(binderPageMesh);

  // Persistent Left Flipped-Pages Stack on the left side of the 6 rings (so turned pages stay visible & NEVER vanish!)
  const leftPadHingeX = ringCenterX - ringRadius * 0.42;
  const leftPadBlockCtrl = createCurvedBookBlockGeometry(padW * 0.94, padD, -1, 22, 3);
  const leftPadBlockMesh = new THREE.Mesh(leftPadBlockCtrl.geo, [
    pageEdgesMat,
    binderSpineLinerMat,
    new THREE.MeshStandardMaterial({ color: 0xf7f2e8, roughness: 0.86 }),
    new THREE.MeshStandardMaterial({ color: 0xeee8da, roughness: 0.88 }),
  ]);
  leftPadBlockMesh.position.set(leftPadHingeX, binderThick + 0.004, 0);
  leftPadBlockMesh.castShadow = true;
  leftPadBlockMesh.receiveShadow = true;
  leftPadBlockMesh.frustumCulled = false;
  leftPadBlockMesh.visible = false;
  binderRigCenter.add(leftPadBlockMesh);

  const leftBinderPageGeo = createCurvedPageGridGeometry(pageNu, pageNv);
  const leftBinderPageMesh = new THREE.Mesh(leftBinderPageGeo, binderLeftSurfaceMat);
  leftBinderPageMesh.position.set(leftPadHingeX, 0, 0);
  leftBinderPageMesh.receiveShadow = true;
  leftBinderPageMesh.frustumCulled = false;
  leftBinderPageMesh.visible = false;
  binderRigCenter.add(leftBinderPageMesh);

  let binderFoldCur = 0;
  let binderFoldTarget = 0;
  let binderCurrentSheet = 1;

  const syncBinderPadBlock = (sheetNum: number) => {
    const remFrac = Math.max(0.12, (101 - sheetNum) / 100);
    const turnedFrac = THREE.MathUtils.clamp((sheetNum - 1) / 99, 0, 0.88);
    const curPadH = padH * remFrac;
    const binderArch = 0.42;
    const binderThrowUp = 0.0045;
    const padBaseY = binderThick + 0.004;
    // Gentle lay-flat cotton-super curve suited to 6-ring punched sheets (subtle inner arch, flat outer settling)
    padBlockCtrl.updateBlock(curPadH, padH, binderArch, binderThrowUp);
    shapeRestingSewnSheet(
      binderDrape1Geo,
      20,
      4,
      padW,
      padD,
      1,
      padBaseY,
      curPadH,
      padH,
      binderArch,
      binderThrowUp,
      0.0018,
      0.0028
    );
    shapeRestingSewnSheet(
      binderDrape2Geo,
      20,
      4,
      padW,
      padD,
      1,
      padBaseY,
      curPadH,
      padH,
      binderArch,
      binderThrowUp,
      0.0038,
      0.0056
    );
    shapeRestingSewnSheet(
      restingPageGeo,
      pageNu,
      pageNv,
      padW,
      padD,
      1,
      padBaseY,
      curPadH,
      padH,
      binderArch,
      binderThrowUp,
      0.0062,
      0.0086
    );

    const showLeftTurned = sheetNum > 1 && binderFoldCur < 0.14;
    leftPadBlockMesh.visible = showLeftTurned;
    leftBinderPageMesh.visible = showLeftTurned;
    if (showLeftTurned) {
      const leftH = Math.max(0.004, padH * turnedFrac);
      leftPadBlockCtrl.updateBlock(leftH, padH, binderArch, binderThrowUp);
      shapeRestingSewnSheet(
        leftBinderPageGeo,
        pageNu,
        pageNv,
        padW * 0.94,
        padD,
        -1,
        padBaseY,
        leftH,
        padH,
        binderArch,
        binderThrowUp,
        0.0048,
        0.0068
      );
    }
  };
  syncBinderPadBlock(1);

  const turningPageGeo = createCurvedPageGridGeometry(pageNu, pageNv);
  shapeCurvedBinderSheet(
    turningPageGeo,
    pageNu,
    pageNv,
    padW,
    padD,
    pageHingeY + 0.0015,
    pageFloorRightY + 0.0015,
    pageFloorLeftY + 0.0015,
    0,
    0
  );
  // Two-sided turning page (FrontSide front text + BackSide clean punched reverse ruled page -> ZERO mirrored Arabic!)
  const turningPageMesh = new THREE.Group();
  const turningPageFront = new THREE.Mesh(turningPageGeo, binderTurningFrontMat);
  turningPageFront.castShadow = true;
  turningPageFront.receiveShadow = true;
  turningPageFront.frustumCulled = false;
  const turningPageBack = new THREE.Mesh(turningPageGeo, binderBackMat);
  turningPageBack.receiveShadow = true;
  turningPageBack.frustumCulled = false;
  turningPageMesh.add(turningPageFront, turningPageBack);
  turningPageMesh.position.set(pageHingeX, 0, 0);
  turningPageMesh.visible = false;
  binderRigCenter.add(turningPageMesh);

  // Stitched Right Leather Pen Loop + Metallic Brushed Pen
  const penLoop = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.028, 0.14, 2, 0.006), leatherLowerPocketMat);
  penLoop.position.set(binderWingW - 0.01, binderThick + 0.016, -0.44);
  binderRigCenter.add(penLoop);

  const sidePen = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.36, 16), chromeMat);
  sidePen.rotation.x = Math.PI / 2;
  sidePen.position.set(binderWingW - 0.02, binderThick + 0.028, -0.42);
  binderRigCenter.add(sidePen);

  // Continuous Supple 2-Stage Soft Leather Folding Kinematics:
  // Stage 1 (0.00 -> 0.48): Right full-height soft leather flap curls smoothly up & inward over the 100 sheets!
  // Stage 2 (0.44 -> 1.00): Continuous leather spine rolls softly & drapes the left cover over the folded flap!
  const applyBinderFold = (f: number) => {
    const fold = THREE.MathUtils.clamp(f, 0, 1);
    binderFoldCur = fold;

    const flapStage = THREE.MathUtils.clamp(fold / 0.48, 0, 1);
    const flapEase = flapStage < 0.5 ? 2 * flapStage * flapStage : 1 - Math.pow(-2 * flapStage + 2, 2) / 2;

    const coverStage = THREE.MathUtils.clamp((fold - 0.44) / 0.56, 0, 1);
    const coverEase =
      coverStage < 0.5 ? 2 * coverStage * coverStage : 1 - Math.pow(-2 * coverStage + 2, 2) / 2;

    suppleBinderShell.updateMorph(flapEase, coverEase);

    const flapPose = suppleBinderShell.getRightFlapAnchor(flapEase);
    strapFlapPivot.position.set(flapPose.x, flapPose.y, 0);
    strapFlapPivot.rotation.z = flapPose.rotZ;

    const leftPose = suppleBinderShell.getLeftWingAnchor(coverEase);
    binderLeftPivot.position.set(leftPose.x, leftPose.y, 0);
    binderLeftPivot.rotation.z = leftPose.rotZ;

    // Keep left turned-pages stack synced cleanly when opening/folding the binder
    const showLeftTurned = binderCurrentSheet > 1 && fold < 0.14;
    if (leftPadBlockMesh.visible !== showLeftTurned) {
      syncBinderPadBlock(binderCurrentSheet);
    }

    // Keep binder centered visually between open flat spread and folded closed soft leather cover
    binderRigCenter.position.x = -0.02 - 0.44 * coverEase;
  };
  applyBinderFold(0);

  tagInteractive(binderGroup, {
    type: 'notebook',
    bookId: activeBook.id,
    label: `دفتر المكتب البني (١٠٠ ورقة) · اسحبه أو انقر لتقليب الصفحة أو طي الغلاف`,
  });
  interactables.push(binderGroup);

  // =========================================================================
  // 4. CENTER-RIGHT HERO: PHOTOGRAPHIC MATTE-CHARCOAL RIBBED CALENDAR FOLIO
  // =========================================================================
  const folioGroup = new THREE.Group();
  folioGroup.position.set(0.68, 0.0, 0.08);
  root.add(folioGroup);

  const folioW = 1.62;
  const folioD = 1.66;
  const folioThick = 0.028;
  const calStackH = 0.044;

  const ribbedFolioMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.56,
    metalness: 0.06,
    normalScale: new THREE.Vector2(0.85, 0.85),
    clearcoat: 0.1,
    clearcoatRoughness: 0.48,
  });
  pbrBindings.push(bindRibbedFolioPhotoPBR(ribbedFolioMat, anisotropy, onTextureReady));

  const folioBack = new THREE.Mesh(
    new RoundedBoxGeometry(folioW, folioThick, folioD, 3, 0.009),
    ribbedFolioMat
  );
  folioBack.position.set(folioW / 2, folioThick / 2, 0);
  folioBack.castShadow = true;
  folioBack.receiveShadow = true;
  folioGroup.add(folioBack);

  // Micro-striated stacked paper block inside portfolio
  const calBlock = new THREE.Mesh(new THREE.BoxGeometry(folioW - 0.08, calStackH, folioD - 0.08), [
    pageEdgesMat,
    pageEdgesMat,
    new THREE.MeshStandardMaterial({ color: 0xf7f3ea, roughness: 0.9 }),
    new THREE.MeshStandardMaterial({ color: 0xeee8da, roughness: 0.9 }),
    pageEdgesMat,
    pageEdgesMat,
  ]);
  calBlock.position.set(folioW / 2 + 0.01, folioThick + calStackH / 2, 0);
  calBlock.castShadow = true;
  calBlock.receiveShadow = true;
  folioGroup.add(calBlock);

  // 3-Layer Pure 2x Texel-Density Calendar Sheet Slot
  const calTexelSlot = new PureTexelCanvasSlot({
    initialWidth: isIPadOrMobile ? 768 : 1024,
    aspect: (folioW - 0.095) / (folioD - 0.095),
    minWidth: 640,
    maxWidthDesktop: 2048,
    maxWidthMobile: 1400,
    anisotropy,
    draw: (canvas) =>
      drawCalendarToCanvas(canvas, latestState, latestViewYear, latestViewMonth, latestSelectedDate),
  });

  const calSheetMat = new THREE.MeshStandardMaterial({
    map: calTexelSlot.texture,
    roughness: 0.86,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  pbrBindings.push(bindPaperFiberRelief(calSheetMat, anisotropy, onTextureReady));

  const calSheet = new THREE.Mesh(
    new THREE.PlaneGeometry(folioW - 0.095, folioD - 0.095),
    calSheetMat
  );
  calSheet.rotation.x = -Math.PI / 2;
  calSheet.position.set(folioW / 2 + 0.01, folioThick + calStackH + 0.0018, 0);
  calSheet.receiveShadow = true;
  folioGroup.add(calSheet);

  // Redraw both 3-layer paper slots cleanly once Layer 1 photographic cotton paper finishes loading
  preloadCottonPaperLayer(() => {
    binderTexelSlot.redrawContent();
    calTexelSlot.redrawContent();
    onTextureReady();
  });

  const folioSpine = new THREE.Mesh(
    new RoundedBoxGeometry(0.055, folioThick * 2 + calStackH + 0.01, folioD + 0.004, 2, 0.01),
    ribbedFolioMat
  );
  folioSpine.position.set(0.01, (folioThick * 2 + calStackH) / 2, 0);
  folioSpine.castShadow = true;
  folioGroup.add(folioSpine);

  const folioPivot = new THREE.Group();
  folioPivot.position.set(folioW / 2, folioThick + calStackH + 0.014, -folioD / 2);
  folioGroup.add(folioPivot);

  const folioFrontCover = new THREE.Mesh(
    new RoundedBoxGeometry(folioW, folioThick, folioD, 3, 0.009),
    ribbedFolioMat
  );
  folioFrontCover.position.set(0, folioThick / 2, folioD / 2);
  folioFrontCover.castShadow = true;
  folioFrontCover.receiveShadow = true;
  folioPivot.add(folioFrontCover);

  const folioInsideLining = new THREE.Mesh(
    new THREE.PlaneGeometry(folioW - 0.08, folioD - 0.08),
    new THREE.MeshStandardMaterial({
      color: 0x2c2824,
      roughness: 0.88,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  folioInsideLining.rotation.x = Math.PI / 2;
  folioInsideLining.position.set(0, -0.0015, folioD / 2);
  folioPivot.add(folioInsideLining);

  tagInteractive(folioGroup, {
    type: 'calendar',
    label: 'ملف التقويم الشهري · انقر لفتحه أو تحرير الخطط والستيكرات',
  });
  interactables.push(folioGroup);

  // =========================================================================
  // 5. LEFT DESK: COTTON RUNNER + SCULPTED BOOKS WITH CURVED "الخطط" RIBBONS
  // =========================================================================
  const BOOKS_AREA_X = -2.72;
  const BOOKS_AREA_Z = 0.04;
  const booksAreaGroup = new THREE.Group();
  booksAreaGroup.position.set(BOOKS_AREA_X, 0.0, BOOKS_AREA_Z);
  root.add(booksAreaGroup);

  const linenMat = new THREE.MeshStandardMaterial({
    color: 0xf4f2ed,
    roughness: 0.92,
    metalness: 0.0,
    normalScale: new THREE.Vector2(0.32, 0.32),
  });
  pbrBindings.push(bindCottonPaperPhotoPBR(linenMat, anisotropy, onTextureReady));

  const linenStrip = new THREE.Mesh(new RoundedBoxGeometry(2.18, 0.012, 0.88, 2, 0.004), linenMat);
  linenStrip.position.set(0.2, 0.006, 0.04);
  linenStrip.receiveShadow = true;
  booksAreaGroup.add(linenStrip);

  // Mount dynamic leather journals directly on root so shelf slots & Book Station share one exact world coordinate space!
  const dynamicBooksContainer = new THREE.Group();
  root.add(dynamicBooksContainer);

  interface JournalRigEntry {
    handle: SoftLeatherJournalHandle;
    homePos: THREE.Vector3;
    homeRotY: number;
    customPos: THREE.Vector3 | null;
    targetPos: THREE.Vector3;
    targetRotY: number;
    targetScale: number;
    slotIdx: number;
  }

  const journalRigs = new Map<string, JournalRigEntry>();
  const pendingDropPositions = new Map<string, THREE.Vector3>();
  let stationBookId: string | null = null;
  let userRequestedBinderFold = false;
  let binderCustomPos: THREE.Vector3 | null = null;

  const binderTargetPos = STATION_POS.clone();
  let binderTargetRotY = STATION_ROT_Y;
  let binderTargetScale = 1.0;

  let activeDragTarget: 'binder' | string | null = null;
  let dragLastX = 0;
  let dragLastZ = 0;
  let dragHoveringStation = false;
  let dropRingOpacityTarget = 0;
  const _localClickPt = new THREE.Vector3();
  const _worldFocusPt = new THREE.Vector3();

  const JOURNAL_SIZE_DIMS: Record<
    NonNullable<SahifaBook['journalSize']>,
    { width: number; depth: number; height: number }
  > = {
    A5: { width: 0.86, depth: 1.16, height: 0.16 },
    A6: { width: 0.78, depth: 1.06, height: 0.152 },
    A7: { width: 0.66, depth: 0.9, height: 0.144 },
    M5: { width: 0.58, depth: 0.78, height: 0.136 },
  };

  const syncStationTargets = () => {
    const activeEntry = stationBookId ? journalRigs.get(stationBookId) : undefined;
    if (stationBookId && !activeEntry) {
      stationBookId = null;
    }

    if (activeEntry) {
      // Park folded brown binder neatly in the vacated left shelf slot if not freely placed elsewhere
      if (!binderCustomPos) {
        binderFoldTarget = 1;
        binderTargetPos.set(activeEntry.homePos.x + 0.12, 0.012, activeEntry.homePos.z);
        binderTargetRotY = activeEntry.homeRotY;
        binderTargetScale = 0.78;
      }
    } else {
      binderFoldTarget = userRequestedBinderFold ? 1 : 0;
      binderTargetPos.copy(binderCustomPos ?? STATION_POS);
      binderTargetRotY = STATION_ROT_Y;
      binderTargetScale = 1.0;
    }

    journalRigs.forEach((entry, id) => {
      if (id === stationBookId && !entry.customPos) {
        entry.targetPos.set(STATION_POS.x + 0.04, 0.008, STATION_POS.z);
        entry.targetRotY = STATION_ROT_Y;
        entry.targetScale = 1.18;
      } else if (entry.customPos) {
        entry.targetPos.copy(entry.customPos);
        entry.targetRotY = 0.03;
        entry.targetScale = 1.12;
      } else {
        entry.targetPos.copy(entry.homePos);
        entry.targetRotY = entry.homeRotY;
        entry.targetScale = 1.0;
      }
    });
  };

  const rebuildBooksStack = (books: SahifaBook[], activeId: string) => {
    // Snapshot open state, custom desk position & current sheet before rebuilding so adding a book preserves everything
    const prevStates = new Map<
      string,
      { open: number; targetOpen: number; sheet: number; customPos: THREE.Vector3 | null }
    >();
    journalRigs.forEach((entry, id) => {
      prevStates.set(id, {
        open: entry.handle.openAmount,
        targetOpen: entry.handle.targetOpen,
        sheet: entry.handle.currentSheet,
        customPos: entry.customPos ? entry.customPos.clone() : null,
      });
    });

    for (let i = interactables.length - 1; i >= 0; i--) {
      if (interactables[i].userData.isStackBook) {
        interactables.splice(i, 1);
      }
    }
    while (bookPbrBindings.length > 0) {
      bookPbrBindings.pop()?.dispose();
    }
    while (dynamicBooksContainer.children.length > 0) {
      const child = dynamicBooksContainer.children[0];
      dynamicBooksContainer.remove(child);
      disposeObjectSubtree(child, sharedTextures);
    }
    journalRigs.clear();

    const displayBooks = books.slice(0, MAX_DESK_BOOKS);
    if (displayBooks.length !== currentBookCount) {
      currentBookCount = displayBooks.length;
      rebakeDeskMaps();
    }

    const coverToSkin = (book: SahifaBook, idx: number): SoftLeatherJournalSkin => {
      if (book.leatherSkin) return book.leatherSkin;
      if (idx === 0) return 'croc_oxblood';
      if (idx === 1) return 'espresso_supple';
      if (idx === 2) return 'hornback_cognac';
      switch (book.coverMaterial) {
        case 'damask':
          return 'croc_forest';
        case 'obsidian':
          return 'obsidian_wrinkled';
        case 'rose':
          return 'croc_oxblood';
        case 'linen':
        case 'fawn':
          return 'espresso_supple';
        case 'leather':
        default:
          return 'hornback_cognac';
      }
    };

    const resolveLayout = (book: SahifaBook, idx: number) => {
      if (book.journalLayout) return book.journalLayout;
      if (idx === 0) return 'band_wrap' as const;
      if (idx === 1) return 'trifold_wrap' as const;
      if (idx === 2) return 'tab_buckle' as const;
      return 'band_wrap' as const;
    };

    displayBooks.forEach((book, idx) => {
      const slot = BOOK_SLOTS[idx] || BOOK_SLOTS[0];
      const skin = coverToSkin(book, idx);
      const layout = resolveLayout(book, idx);
      const dims = JOURNAL_SIZE_DIMS[book.journalSize || 'A6'];
      const monogram = book.name?.trim().charAt(0) || 'ر';
      const totalSheets = book.sheetCount ?? 100;

      // Sculpted Articulated Soft-Wrap Leather Journal (~100 sheets, openable 0°->180°, 3 die-cut divisions)
      const handle = buildSoftWrapLeatherJournal({
        bookId: book.id,
        bookTitle: book.name,
        skin,
        layout,
        width: dims.width,
        depth: dims.depth,
        height: dims.height,
        totalSheets,
        monogram,
        charmType: skin === 'espresso_supple' ? 'shell' : 'star',
        hasBinderClipPhoto: skin === 'espresso_supple' && layout === 'band_wrap',
        hasTwistedBookmark: skin === 'espresso_supple' || idx === 2,
        pageStackTex,
        polaroidTex: clippedCards.polaroidTex,
        vintageCardTex: clippedCards.vintageCardTex,
        kraftPaperTex: clippedCards.kraftPaperTex,
        anisotropy,
        onTextureReady,
        design: book.liteDesign,
      });
      bookPbrBindings.push(handle.pbrBinding);

      const prev = prevStates.get(book.id);
      if (prev) {
        handle.targetOpen = prev.targetOpen;
        handle.setOpenAmount(prev.open);
        handle.setCurrentSheet(prev.sheet);
      }

      const isSelected = book.id === activeId;
      const homePos = new THREE.Vector3(
        BOOKS_AREA_X + slot.x,
        slot.yLift + (isSelected ? 0.004 : 0),
        BOOKS_AREA_Z + slot.z
      );

      const bGroup = handle.group;
      const inStation = stationBookId === book.id;
      const droppedPos = pendingDropPositions.get(book.id);
      if (droppedPos) {
        pendingDropPositions.delete(book.id);
      }
      const customPos = droppedPos ?? prev?.customPos ?? null;
      if (customPos) {
        bGroup.position.copy(customPos);
        bGroup.rotation.y = 0.03;
        bGroup.scale.setScalar(1.12);
      } else if (inStation) {
        bGroup.position.set(STATION_POS.x + 0.04, 0.008, STATION_POS.z);
        bGroup.rotation.y = STATION_ROT_Y;
        bGroup.scale.setScalar(1.18);
      } else {
        bGroup.position.copy(homePos);
        bGroup.rotation.y = slot.rotY;
        bGroup.scale.setScalar(1.0);
      }
      bGroup.userData.isStackBook = true;

      const sizeTag = book.journalSize || 'A6';
      tagInteractive(bGroup, {
        type: 'book',
        bookId: book.id,
        label: `دفتر «${book.name}» (${sizeTag} · ${totalSheets} ورقة) · الوسط للتقريب · الطرف للفتح والتقليب · اسحب لأي مكان`,
      });
      dynamicBooksContainer.add(bGroup);
      interactables.push(bGroup);

      journalRigs.set(book.id, {
        handle,
        homePos,
        homeRotY: slot.rotY,
        customPos,
        targetPos: customPos
          ? customPos.clone()
          : inStation
            ? new THREE.Vector3(STATION_POS.x + 0.04, 0.008, STATION_POS.z)
            : homePos.clone(),
        targetRotY: customPos ? 0.03 : inStation ? STATION_ROT_Y : slot.rotY,
        targetScale: customPos ? 1.12 : inStation ? 1.18 : 1.0,
        slotIdx: idx,
      });
    });

    syncStationTargets();
  };
  const initialDeskBooks = (initialState.deskBookIds || [])
    .map((id) => initialState.books.find((b) => b.id === id))
    .filter((b): b is SahifaBook => Boolean(b))
    .slice(0, MAX_DESK_BOOKS);
  rebuildBooksStack(
    initialDeskBooks.length > 0 ? initialDeskBooks : initialState.books.slice(0, MAX_DESK_BOOKS),
    activeBook.id
  );

  // =========================================================================
  // 6. TACTILE CURLED BLUSH-PINK & BUTTER-YELLOW STICKY NOTES
  // =========================================================================
  const stickyGeo = createCurledStickyNoteGeo(0.42);

  const pinkNote = new THREE.Mesh(
    stickyGeo,
    new THREE.MeshStandardMaterial({ color: 0xe6a9b2, roughness: 0.88, side: THREE.DoubleSide })
  );
  pinkNote.position.set(-1.82, 0.004, 0.6);
  pinkNote.rotation.y = -0.15;
  pinkNote.castShadow = true;
  pinkNote.receiveShadow = true;
  root.add(pinkNote);

  const yellowNote = new THREE.Mesh(
    stickyGeo,
    new THREE.MeshStandardMaterial({ color: 0xeee08c, roughness: 0.88, side: THREE.DoubleSide })
  );
  yellowNote.position.set(0.62, 0.004, 0.72);
  yellowNote.rotation.y = 0.22;
  yellowNote.castShadow = true;
  yellowNote.receiveShadow = true;
  root.add(yellowNote);

  // =========================================================================
  // 7. ARCHITECTURAL MULTI-PART SPUN SATIN-GOLD DOME DESK LAMP
  // =========================================================================
  const lampGroup = new THREE.Group();
  lampGroup.position.set(3.26, 0.0, 0.05);
  root.add(lampGroup);

  const brassTex = createBrushedBrassTextures(anisotropy);
  const spunBrassMat = new THREE.MeshPhysicalMaterial({
    map: brassTex.map,
    normalMap: brassTex.normalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughnessMap: brassTex.roughnessMap,
    roughness: 1.0,
    metalness: 0.94,
    clearcoat: 0.28,
    clearcoatRoughness: 0.18,
    side: THREE.DoubleSide,
  });

  // Stepped Weighted Spun-Brass Base + Rotary Dimmer Knob
  const lampBaseLower = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.37, 0.042, 48), spunBrassMat);
  lampBaseLower.position.set(0.24, 0.021, -0.1);
  lampBaseLower.castShadow = true;
  lampBaseLower.receiveShadow = true;
  lampGroup.add(lampBaseLower);

  const lampBaseUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.31, 0.032, 48), spunBrassMat);
  lampBaseUpper.position.set(0.24, 0.056, -0.1);
  lampBaseUpper.castShadow = true;
  lampGroup.add(lampBaseUpper);

  const dimmerPin = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.042, 18), spunBrassMat);
  dimmerPin.position.set(0.04, 0.06, 0.02);
  lampGroup.add(dimmerPin);

  // Graceful Arched Brass Goose-Neck Stem + Machined Brass Collar
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.24, 0.065, -0.1),
    new THREE.Vector3(0.34, 0.56, -0.08),
    new THREE.Vector3(0.18, 1.06, -0.02),
    new THREE.Vector3(-0.22, 1.18, 0.04),
    new THREE.Vector3(-0.34, 1.04, 0.04),
  ]);
  const lampStem = new THREE.Mesh(
    new THREE.TubeGeometry(stemCurve, 36, 0.024, 16, false),
    spunBrassMat
  );
  lampStem.castShadow = true;
  lampGroup.add(lampStem);

  const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.072, 0.065, 28), spunBrassMat);
  finial.position.set(-0.34, 1.02, 0.04);
  lampGroup.add(finial);

  // 64-Segment Ultra-Smooth Hemispherical Satin-Gold Dome Shade
  const domePts: THREE.Vector2[] = [];
  const domeRadius = 0.57;
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    const angle = t * (Math.PI * 0.52);
    const r = Math.sin(angle) * domeRadius;
    const y = Math.cos(angle) * (domeRadius * 0.72);
    domePts.push(new THREE.Vector2(Math.max(0.01, r), y));
  }
  const domeGroup = new THREE.Group();
  domeGroup.position.set(-0.34, 0.62, 0.04);
  domeGroup.rotation.z = 0.08;
  lampGroup.add(domeGroup);

  const domeMesh = new THREE.Mesh(new THREE.LatheGeometry(domePts, 64), spunBrassMat);
  domeMesh.castShadow = true;
  domeGroup.add(domeMesh);

  const domeLip = new THREE.Mesh(
    new THREE.TorusGeometry(domeRadius * 0.995, 0.013, 14, 64),
    spunBrassMat
  );
  domeLip.rotation.x = Math.PI / 2;
  domeLip.position.y = -0.01;
  domeGroup.add(domeLip);

  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff9ea,
    emissive: new THREE.Color(0xffd48c),
    emissiveIntensity: currentLampOn ? 3.2 : 0.7,
    roughness: 0.2,
  });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.115, 20, 16), lampBulbMat);
  bulb.position.y = 0.14;
  domeGroup.add(bulb);

  const lampLight = new THREE.PointLight(
    0xffd99c,
    currentLampOn ? 5.8 : 2.0,
    8.2,
    1.5
  );
  lampLight.position.set(-0.38, 0.74, 0.06);
  lampGroup.add(lampLight);

  tagInteractive(lampGroup, {
    type: 'lamp',
    label: 'مصباح النحاس الدافئ · انقر لتعديل شدة الإضاءة',
  });
  interactables.push(lampGroup);

  // =========================================================================
  // 8. MICROSCOPIC FLOATING SUNBEAM DUST MOTES (Sparkles in the Right Window Beam!)
  // =========================================================================
  const dustCount = isIPadOrMobile ? 35 : 65;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustBase = new Float32Array(dustCount * 3);
  const dustPhases = new Float32Array(dustCount);

  for (let i = 0; i < dustCount; i++) {
    const x = 0.2 + ((i * 73.1) % 34) * 0.1;
    const y = 0.28 + ((i * 41.7) % 19) * 0.095;
    const z = -0.85 + ((i * 29.3) % 21) * 0.095;
    dustPositions[i * 3] = x;
    dustPositions[i * 3 + 1] = y;
    dustPositions[i * 3 + 2] = z;
    dustBase[i * 3] = x;
    dustBase[i * 3 + 1] = y;
    dustBase[i * 3 + 2] = z;
    dustPhases[i] = i * 0.77;
  }

  const dustSpriteCanvas = document.createElement('canvas');
  dustSpriteCanvas.width = 64;
  dustSpriteCanvas.height = 64;
  const dCtx = dustSpriteCanvas.getContext('2d')!;
  const dGrad = dCtx.createRadialGradient(32, 32, 0, 32, 32, 30);
  dGrad.addColorStop(0, 'rgba(255, 240, 206, 0.95)');
  dGrad.addColorStop(0.35, 'rgba(255, 232, 190, 0.42)');
  dGrad.addColorStop(1, 'rgba(255, 232, 190, 0)');
  dCtx.fillStyle = dGrad;
  dCtx.fillRect(0, 0, 64, 64);
  const dustSpriteTex = new THREE.CanvasTexture(dustSpriteCanvas);
  dustSpriteTex.colorSpace = THREE.SRGBColorSpace;

  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    map: dustSpriteTex,
    color: 0xffe8c2,
    size: 0.048,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  root.add(dustPoints);

  // =========================================================================
  // DYNAMIC UPDATE HANDLES (Includes Pure 2x Texel Density & Lightmap Rebaking!)
  // =========================================================================
  return {
    root,
    interactables,
    folioPivot,
    lampBulbMat,
    lampLight,
    stationPos: STATION_POS,
    stationDropRing,

    updateWoodTone(tone: DeskWoodTone) {
      deskWoodBinding.dispose();
      deskWoodBinding = bindDeskWoodPhotoPBR(deskTopMat, tone, anisotropy, onTextureReady);
      void DESK_WOOD_PALETTE[tone];
    },

    updateBakedAtmosphere(preset: StudioLightingPreset, lampOn: boolean) {
      currentPreset = preset;
      currentLampOn = lampOn;
      rebakeDeskMaps();

      const nextWallTex = bakePlasterWallTexture(preset === 'evening', anisotropy);
      wallMat.map = nextWallTex;
      wallMat.needsUpdate = true;
      wallTex.dispose();
      wallTex = nextWallTex;
      floorMat.color.set(preset === 'evening' ? 0x100e0c : 0x181512);
      dustMat.opacity = preset === 'evening' ? (lampOn ? 0.5 : 0.12) : 0.4;
    },

    updateCalendar(state: SahifaState, year: number, month: number, dateIso: string) {
      latestState = state;
      latestViewYear = year;
      latestViewMonth = month;
      latestSelectedDate = dateIso;
      calTexelSlot.redrawContent();
    },

    updateHeroNotebook(book: SahifaBook, dateIso: string) {
      latestActiveBook = book;
      latestSelectedDate = dateIso;
      binderTexelSlot.redrawContent();
      tagInteractive(binderGroup, {
        type: 'notebook',
        bookId: book.id,
        label: `الدفتر البني (١٠٠ ورقة) · انقر لتقليب الورقة أو اسحبه لتبديله في محطة الكتب`,
      });
    },

    updateBooksStack(books: SahifaBook[], activeBookId: string) {
      rebuildBooksStack(books, activeBookId);
    },

    updateWallBoard(cards: WallBoardCard[], threads: WallBoardThread[]) {
      rebuildWallBoard(cards, threads);
    },

    setPageTurn(theta: number, bend: number, visible: boolean) {
      const target = stationBookId ?? 'binder';
      const entry = target !== 'binder' ? journalRigs.get(target) : undefined;
      if (entry) {
        turningPageMesh.visible = false;
        entry.handle.setPageTurn(theta, bend, visible);
        return;
      }
      journalRigs.forEach((e) => e.handle.setPageTurn(0, 0, false));
      turningPageMesh.visible = visible && binderFoldCur < 0.12;
      if (turningPageMesh.visible) {
        shapeCurvedBinderSheet(
          turningPageGeo,
          pageNu,
          pageNv,
          padW,
          padD,
          pageHingeY + 0.0015,
          pageFloorRightY + 0.0015,
          pageFloorLeftY + 0.0015,
          theta,
          bend
        );
      }
    },

    setTargetBookPageTurn(target: 'binder' | string, theta: number, bend: number, visible: boolean) {
      if (target === 'binder') {
        journalRigs.forEach((e) => e.handle.setPageTurn(0, 0, false));
        turningPageMesh.visible = visible && binderFoldCur < 0.12;
        if (turningPageMesh.visible) {
          shapeCurvedBinderSheet(
            turningPageGeo,
            pageNu,
            pageNv,
            padW,
            padD,
            pageHingeY + 0.0015,
            pageFloorRightY + 0.0015,
            pageFloorLeftY + 0.0015,
            theta,
            bend
          );
        }
        return;
      }
      turningPageMesh.visible = false;
      journalRigs.forEach((entry, id) => {
        if (id === target) {
          entry.handle.setPageTurn(theta, bend, visible);
        } else {
          entry.handle.setPageTurn(0, 0, false);
        }
      });
    },

    classifyClickZone(meta: InteractiveMeta, worldHitPoint: THREE.Vector3): ClickZone {
      if (meta.type === 'book' && meta.bookId) {
        const entry = journalRigs.get(meta.bookId);
        if (!entry) return 'center';
        _localClickPt.copy(worldHitPoint);
        entry.handle.group.worldToLocal(_localClickPt);
        const w = entry.handle.width;
        const isOpen = entry.handle.openAmount > 0.35;
        if (!isOpen) {
          // Closed book spans [-w/2 .. +w/2]: outer right fore-edge opens, center zooms!
          if (_localClickPt.x > w * 0.14) return 'right_edge';
          if (_localClickPt.x < -w * 0.34) return 'left_edge';
          return 'center';
        }
        // Open book spans roughly [-w .. +w]: outer right page edge flips forward, outer left edge flips back/closes, middle zooms!
        if (_localClickPt.x > w * 0.36) return 'right_edge';
        if (_localClickPt.x < -w * 0.36) return 'left_edge';
        return 'center';
      }

      if (meta.type === 'notebook') {
        _localClickPt.copy(worldHitPoint);
        binderGroup.worldToLocal(_localClickPt);
        if (binderFoldCur > 0.45) {
          return _localClickPt.x > 0.1 ? 'right_edge' : 'center';
        }
        if (_localClickPt.x > 0.54) return 'right_edge';
        if (_localClickPt.x < -0.52) return 'left_edge';
        return 'center';
      }

      if (meta.type === 'calendar') {
        _localClickPt.copy(worldHitPoint);
        folioGroup.worldToLocal(_localClickPt);
        if (_localClickPt.x > folioW * 0.72 || _localClickPt.z > folioD * 0.3) {
          return 'right_edge';
        }
        return 'center';
      }

      return 'center';
    },

    getElementCameraFocus(meta: InteractiveMeta) {
      if (meta.type === 'book' && meta.bookId) {
        const entry = journalRigs.get(meta.bookId);
        if (!entry) return null;
        entry.handle.group.getWorldPosition(_worldFocusPt);
        const isOpen = entry.handle.targetOpen > 0.5 || entry.handle.openAmount > 0.4;
        const lift = isOpen ? 1.55 : 1.18;
        const back = isOpen ? 1.12 : 0.92;
        return {
          pos: [_worldFocusPt.x + 0.08, _worldFocusPt.y + lift, _worldFocusPt.z + back],
          target: [_worldFocusPt.x, _worldFocusPt.y + 0.08, _worldFocusPt.z],
        };
      }
      if (meta.type === 'notebook') {
        binderGroup.getWorldPosition(_worldFocusPt);
        return {
          pos: [_worldFocusPt.x + 0.1, _worldFocusPt.y + 1.66, _worldFocusPt.z + 1.18],
          target: [_worldFocusPt.x, _worldFocusPt.y + 0.06, _worldFocusPt.z],
        };
      }
      if (meta.type === 'calendar') {
        folioGroup.getWorldPosition(_worldFocusPt);
        return {
          pos: [_worldFocusPt.x + 0.78, 2.08, _worldFocusPt.z + 1.38],
          target: [_worldFocusPt.x + 0.8, 0.05, _worldFocusPt.z],
        };
      }
      if (meta.type === 'lamp') {
        return { pos: [2.15, 1.48, 1.56], target: [2.95, 0.44, 0.04] };
      }
      if (meta.type === 'board') {
        return { pos: [-0.04, 1.42, 1.62], target: [-0.04, 1.38, -1.52] };
      }
      return null;
    },

    handleBookEdgeAction(target: 'binder' | string, edge: 'right_edge' | 'left_edge') {
      if (target === 'binder') {
        const isClosed = binderFoldTarget > 0.5 || binderFoldCur > 0.45;
        if (isClosed) {
          userRequestedBinderFold = false;
          binderFoldTarget = 0;
          return { action: 'opened', direction: 1, sheet: binderCurrentSheet, total: 100 };
        }
        if (edge === 'right_edge') {
          if (binderCurrentSheet >= 100) {
            // Reached the end of the 100-sheet binder -> finish & fold shut cleanly!
            binderCurrentSheet = 1;
            userRequestedBinderFold = true;
            binderFoldTarget = 1;
            syncBinderPadBlock(binderCurrentSheet);
            return { action: 'finished', direction: 1, sheet: 100, total: 100 };
          }
          binderCurrentSheet += 1;
          syncBinderPadBlock(binderCurrentSheet);
          return { action: 'flipped', direction: 1, sheet: binderCurrentSheet, total: 100 };
        }
        // Left edge on open binder: flip backward until sheet 1, then fold shut (small full-height flap first, then cover!)
        if (binderCurrentSheet > 1) {
          binderCurrentSheet -= 1;
          syncBinderPadBlock(binderCurrentSheet);
          return { action: 'flipped', direction: -1, sheet: binderCurrentSheet, total: 100 };
        }
        userRequestedBinderFold = true;
        binderFoldTarget = 1;
        return { action: 'closed', direction: -1, sheet: 1, total: 100 };
      }

      const entry = journalRigs.get(target);
      if (!entry) return null;
      const h = entry.handle;
      const isClosed = h.targetOpen < 0.5 && h.openAmount < 0.4;
      if (isClosed) {
        h.targetOpen = 1;
        return { action: 'opened', direction: 1, sheet: h.currentSheet, total: h.totalSheets };
      }

      if (edge === 'right_edge') {
        if (h.currentSheet >= h.totalSheets) {
          // Reached final sheet of book -> finish & close cleanly back to sheet 1!
          h.setCurrentSheet(1);
          h.targetOpen = 0;
          return { action: 'finished', direction: 1, sheet: h.totalSheets, total: h.totalSheets };
        }
        h.setCurrentSheet(h.currentSheet + 1);
        return { action: 'flipped', direction: 1, sheet: h.currentSheet, total: h.totalSheets };
      }

      // Left edge on open journal: flip back sheet by sheet until sheet 1, then close!
      if (h.currentSheet > 1) {
        h.setCurrentSheet(h.currentSheet - 1);
        return { action: 'flipped', direction: -1, sheet: h.currentSheet, total: h.totalSheets };
      }
      h.targetOpen = 0;
      return { action: 'closed', direction: -1, sheet: 1, total: h.totalSheets };
    },

    setBinderFoldTarget(folded: boolean) {
      userRequestedBinderFold = folded;
      binderFoldTarget = folded ? 1 : 0;
    },

    getBinderFolded() {
      return binderFoldTarget > 0.5;
    },

    toggleJournalOpen(bookId: string) {
      const entry = journalRigs.get(bookId);
      if (!entry) return false;
      const nextOpen = entry.handle.targetOpen < 0.5;
      entry.handle.targetOpen = nextOpen ? 1 : 0;
      return nextOpen;
    },

    setJournalOpen(bookId: string, open: boolean) {
      const entry = journalRigs.get(bookId);
      if (!entry) return;
      entry.handle.targetOpen = open ? 1 : 0;
    },

    advanceStationSheet(delta: number) {
      const stationEntry = stationBookId ? journalRigs.get(stationBookId) : undefined;
      if (stationEntry) {
        if (stationEntry.handle.targetOpen < 0.5) {
          stationEntry.handle.targetOpen = 1;
        }
        const total = stationEntry.handle.totalSheets;
        const nextSheet = THREE.MathUtils.clamp(
          stationEntry.handle.currentSheet + delta,
          1,
          total
        );
        stationEntry.handle.setCurrentSheet(nextSheet);
        return { sheet: nextSheet, total };
      }
      if (binderFoldTarget > 0.5) {
        userRequestedBinderFold = false;
        binderFoldTarget = 0;
      }
      binderCurrentSheet = THREE.MathUtils.clamp(binderCurrentSheet + delta, 1, 100);
      syncBinderPadBlock(binderCurrentSheet);
      return { sheet: binderCurrentSheet, total: 100 };
    },

    getStationBookId() {
      return stationBookId;
    },

    placeBookInStation(bookId: string | null) {
      if (bookId && !journalRigs.has(bookId)) {
        stationBookId = null;
      } else {
        if (stationBookId && stationBookId !== bookId) {
          const prev = journalRigs.get(stationBookId);
          if (prev) prev.handle.targetOpen = 0;
        }
        stationBookId = bookId;
        if (bookId) {
          const next = journalRigs.get(bookId);
          if (next) {
            next.customPos = null;
            next.handle.targetOpen = 1;
          }
          binderCustomPos = null;
        } else {
          binderCustomPos = null;
          userRequestedBinderFold = false;
        }
      }
      syncStationTargets();
    },

    beginDragBook(target: 'binder' | string) {
      if (target === 'binder') {
        activeDragTarget = 'binder';
        dragLastX = binderGroup.position.x;
        dragLastZ = binderGroup.position.z;
        binderFoldTarget = 1;
        stationDropRing.visible = false;
        dropRingOpacityTarget = 0;
        return binderGroup;
      }
      const entry = journalRigs.get(target);
      if (!entry) return null;
      activeDragTarget = target;
      dragLastX = entry.handle.group.position.x;
      dragLastZ = entry.handle.group.position.z;
      // Gently close book while carrying it across the open desk
      entry.handle.targetOpen = 0;
      stationDropRing.visible = false;
      dropRingOpacityTarget = 0;
      return entry.handle.group;
    },

    updateDragPosition(worldX: number, worldZ: number) {
      if (!activeDragTarget) return false;
      // Entire open wooden desk surface is freely usable!
      const clampedX = THREE.MathUtils.clamp(worldX, -3.55, 2.45);
      const clampedZ = THREE.MathUtils.clamp(worldZ, -0.92, 1.24);
      dragLastX = clampedX;
      dragLastZ = clampedZ;
      const distToBinder = Math.hypot(clampedX - binderTargetPos.x, clampedZ - binderTargetPos.z);
      dragHoveringStation = distToBinder < 0.85;

      if (activeDragTarget === 'binder') {
        binderGroup.position.set(clampedX, 0.22, clampedZ);
      } else {
        const entry = journalRigs.get(activeDragTarget);
        if (entry) {
          entry.handle.group.position.set(clampedX, 0.22, clampedZ);
        }
      }
      return dragHoveringStation;
    },

    setPendingBookDropPos(bookId: string, worldX: number, worldZ: number) {
      const clampedX = THREE.MathUtils.clamp(worldX, -3.55, 2.45);
      const clampedZ = THREE.MathUtils.clamp(worldZ, -0.92, 1.24);
      pendingDropPositions.set(bookId, new THREE.Vector3(clampedX, 0.008, clampedZ));
    },

    endDragBook(dropOnStation: boolean, returnedToLibrary = false) {
      const target = activeDragTarget;
      activeDragTarget = null;
      dragHoveringStation = false;
      dropRingOpacityTarget = 0;

      if (returnedToLibrary && target && target !== 'binder') {
        if (stationBookId === target) {
          stationBookId = null;
          binderCustomPos = null;
        }
        syncStationTargets();
        return { stationBookId, draggedTarget: target };
      }

      if (target === 'binder') {
        // Set brown binder down right wherever the user placed it on the open desk!
        const nearHomeStation = Math.hypot(dragLastX - STATION_POS.x, dragLastZ - STATION_POS.z) < 0.7;
        binderCustomPos = nearHomeStation ? null : new THREE.Vector3(dragLastX, 0.0, dragLastZ);
        if (nearHomeStation) {
          stationBookId = null;
        }
        userRequestedBinderFold = false;
        syncStationTargets();
        return { stationBookId, draggedTarget: target };
      }

      if (target && journalRigs.has(target)) {
        const entry = journalRigs.get(target)!;
        const distHome = Math.hypot(dragLastX - entry.homePos.x, dragLastZ - entry.homePos.z);
        const droppedOnBinder =
          dropOnStation || Math.hypot(dragLastX - binderTargetPos.x, dragLastZ - binderTargetPos.z) < 0.78;

        if (distHome < 0.45) {
          // Returned gently to its left cotton-runner spot
          entry.customPos = null;
          if (stationBookId === target) {
            stationBookId = null;
            binderCustomPos = null;
          }
        } else if (droppedOnBinder) {
          // Dropped right onto the brown binder's spot -> smoothly swap places & open!
          entry.customPos = new THREE.Vector3(dragLastX, 0.008, dragLastZ);
          stationBookId = target;
          entry.handle.targetOpen = 1;
          binderCustomPos = null;
        } else {
          // Placed freely anywhere on the open desk -> stays right there!
          entry.customPos = new THREE.Vector3(dragLastX, 0.008, dragLastZ);
        }
        syncStationTargets();
      }
      return { stationBookId, draggedTarget: target };
    },

    stepAnimations(dt: number, isSoftwareGl: boolean) {
      let moving = false;
      const lambda = 9.0;

      // 1. Two-stage Brown Binder Fold (Stage 1: Full-height small flap folds in; Stage 2: Spine + Left cover fold over top!)
      if (Math.abs(binderFoldCur - binderFoldTarget) > 0.002) {
        if (isSoftwareGl) {
          applyBinderFold(binderFoldTarget);
        } else {
          applyBinderFold(THREE.MathUtils.damp(binderFoldCur, binderFoldTarget, 6.8, dt));
          moving = true;
        }
      } else if (binderFoldCur !== binderFoldTarget) {
        applyBinderFold(binderFoldTarget);
      }

      // 2. Brown Binder Glide Position / Rotation / Scale (skipped while actively dragged)
      if (activeDragTarget !== 'binder') {
        if (isSoftwareGl) {
          binderGroup.position.copy(binderTargetPos);
          binderGroup.rotation.y = binderTargetRotY;
          binderGroup.scale.setScalar(binderTargetScale);
        } else {
          const bDist = binderGroup.position.distanceTo(binderTargetPos);
          const bRotD = Math.abs(binderGroup.rotation.y - binderTargetRotY);
          const bScD = Math.abs(binderGroup.scale.x - binderTargetScale);
          if (bDist > 0.003 || bRotD > 0.003 || bScD > 0.003) {
            binderGroup.position.x = THREE.MathUtils.damp(binderGroup.position.x, binderTargetPos.x, lambda, dt);
            binderGroup.position.y = THREE.MathUtils.damp(binderGroup.position.y, binderTargetPos.y, lambda, dt);
            binderGroup.position.z = THREE.MathUtils.damp(binderGroup.position.z, binderTargetPos.z, lambda, dt);
            binderGroup.rotation.y = THREE.MathUtils.damp(binderGroup.rotation.y, binderTargetRotY, lambda, dt);
            const ns = THREE.MathUtils.damp(binderGroup.scale.x, binderTargetScale, lambda, dt);
            binderGroup.scale.setScalar(ns);
            moving = true;
          }
        }
      }

      // 3. Soft-Wrap Leather Journals: Open/Close Cover Articulation + Station/Shelf Glide!
      journalRigs.forEach((entry, id) => {
        const h = entry.handle;
        if (Math.abs(h.openAmount - h.targetOpen) > 0.002) {
          if (isSoftwareGl) {
            h.setOpenAmount(h.targetOpen);
          } else {
            h.setOpenAmount(THREE.MathUtils.damp(h.openAmount, h.targetOpen, 7.2, dt));
            moving = true;
          }
        } else if (h.openAmount !== h.targetOpen) {
          h.setOpenAmount(h.targetOpen);
        }

        if (activeDragTarget !== id) {
          const g = h.group;
          if (isSoftwareGl) {
            g.position.copy(entry.targetPos);
            g.rotation.y = entry.targetRotY;
            g.scale.setScalar(entry.targetScale);
          } else {
            const jDist = g.position.distanceTo(entry.targetPos);
            const jRotD = Math.abs(g.rotation.y - entry.targetRotY);
            const jScD = Math.abs(g.scale.x - entry.targetScale);
            if (jDist > 0.003 || jRotD > 0.003 || jScD > 0.003) {
              g.position.x = THREE.MathUtils.damp(g.position.x, entry.targetPos.x, lambda, dt);
              g.position.y = THREE.MathUtils.damp(g.position.y, entry.targetPos.y, lambda, dt);
              g.position.z = THREE.MathUtils.damp(g.position.z, entry.targetPos.z, lambda, dt);
              g.rotation.y = THREE.MathUtils.damp(g.rotation.y, entry.targetRotY, lambda, dt);
              const ns = THREE.MathUtils.damp(g.scale.x, entry.targetScale, lambda, dt);
              g.scale.setScalar(ns);
              moving = true;
            }
          }
        }
      });

      // 4. Book Station Golden Drop-Zone Ring Glow
      if (Math.abs(stationDropRingMat.opacity - dropRingOpacityTarget) > 0.008) {
        stationDropRingMat.opacity = isSoftwareGl
          ? dropRingOpacityTarget
          : THREE.MathUtils.damp(stationDropRingMat.opacity, dropRingOpacityTarget, 10, dt);
        stationDropRing.visible = stationDropRingMat.opacity > 0.01;
        const ringScale = dragHoveringStation ? 1.06 : 0.96;
        const curRS = THREE.MathUtils.damp(stationDropRing.scale.x, ringScale, 10, dt);
        stationDropRing.scale.setScalar(curRS);
        moving = true;
      } else if (dropRingOpacityTarget === 0) {
        stationDropRingMat.opacity = 0;
        stationDropRing.visible = false;
      }

      return moving;
    },

    syncTexelDensity(
      camera: THREE.Camera,
      viewportW: number,
      viewportH: number,
      mobileTier: boolean
    ) {
      const updatedBinder = binderTexelSlot.syncWithScreenProjection(
        binderPageMesh,
        camera,
        viewportW,
        viewportH,
        mobileTier,
        binderPageMat
      );
      if (updatedBinder) {
        binderTurningFrontMat.map = binderTexelSlot.texture;
        binderTurningFrontMat.needsUpdate = true;
      }
      const updatedCal = calTexelSlot.syncWithScreenProjection(
        calSheet,
        camera,
        viewportW,
        viewportH,
        mobileTier,
        calSheetMat
      );
      return updatedBinder || updatedCal;
    },

    updateLODs(camera: THREE.Camera) {
      for (const lod of lodObjects) {
        lod.update(camera);
      }
    },

    updateDust(elapsedSec: number) {
      const posAttr = dustGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < dustCount; i++) {
        const ph = dustPhases[i];
        posAttr.setXYZ(
          i,
          dustBase[i * 3] + Math.sin(elapsedSec * 0.22 + ph) * 0.08,
          dustBase[i * 3 + 1] + Math.cos(elapsedSec * 0.17 + ph * 1.3) * 0.06,
          dustBase[i * 3 + 2] + Math.sin(elapsedSec * 0.19 + ph * 0.8) * 0.07
        );
      }
      posAttr.needsUpdate = true;
    },

    dispose() {
      deskWoodBinding.dispose();
      pbrBindings.forEach((b) => b.dispose());
      bookPbrBindings.forEach((b) => b.dispose());
      bakedDeskMaps.dispose();
      brassTex.dispose();
      clippedCards.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      dustSpriteTex.dispose();
      stationDropRing.geometry.dispose();
      stationDropRingMat.dispose();
      binderTexelSlot.dispose();
      calTexelSlot.dispose();
      disposeObjectSubtree(root, sharedTextures);
      wallTex.dispose();
      sharedTextures.forEach((t) => t.dispose());
    },
  };
}
