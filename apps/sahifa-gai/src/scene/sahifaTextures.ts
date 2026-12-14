import * as THREE from 'three';
import type {
  CoverMaterial,
  DeskWoodTone,
  PaperPattern,
  SahifaBook,
  SahifaState,
  WallBoardCard,
} from '../types/sahifa';
import {
  COVER_MATERIAL_HEX,
  PLAN_ACCENT_HEX,
  WALL_CARD_PALETTE,
  addDaysIso,
  dateToIso,
  diffDaysIso,
  formatSahifaDate,
  getTodayIso,
  isoToDate,
} from '../data/sahifaData';

// Bundled high-resolution studio photographic PBR textures (zero external network dependencies)
import pineWoodUrl from '../assets/images/wood_pine_desk_tex_1797201578982.jpg';
import walnutWoodUrl from '../assets/images/walnut_dark_wood_tex_1797201578164.jpg';
import leatherGrainUrl from '../assets/images/leather_brown_grain_tex_1797201579339.jpg';
import corkBoardUrl from '../assets/images/cork_board_natural_tex_1797201577767.jpg';
import ribbedFolioUrl from '../assets/images/ribbed_folio_cloth_tex_1797201596281.jpg';
import cottonPaperUrl from '../assets/images/paper_cotton_ash_tex_1797201596292.jpg';

// User-supplied real baked leather binder UV texture atlas & artisan leather/paper maps (/public/assets/aistudio/)
const USER_LEATHER_ATLAS_URL = '/assets/aistudio/Gemini_Generated_Image_9fyd6o9fyd6o9fyd_1c95c169.jfif';
const USER_COTTON_FLECK_PAPER_URL = '/assets/aistudio/image_bef0f9a4.png';
const USER_SPECKLED_KRAFT_PAPER_URL = '/assets/aistudio/image_99a4b8e6.png';
const USER_WRINKLED_LEATHER_HEIGHT_URL = '/assets/aistudio/60e6f202c1f5af6c4a1dafc919aedfdd_29039268.jpg';
const USER_CROC_LEATHER_HEIGHT_URL = '/assets/aistudio/6b7efafb67bd3493177493ded90b7dab_f5686f27.jpg';
const USER_HORNBACK_HEIGHT_URL = '/assets/aistudio/9d7d9c56947224f09b5fd43f16552111_e3a1c9b0.jpg';
const USER_PONY_COWHIDE_URL = '/assets/aistudio/_______3__d55ed39a.png';
const USER_PONY_ZEBRA_URL = '/assets/aistudio/bf3f6d0d540be52aca7711f5dc145357_23edf695.jpg';
const USER_PONY_DALMATIAN_URL = '/assets/aistudio/3ddad0c5bb352f899f2a3de52fff457a_5bc9cb8a.jpg';

export interface PhotoPBRMaterialBinding {
  dispose: () => void;
}

// Cache loaded HTMLImageElements so switching wood tones or rebuilding objects is instant
const imageCache = new Map<string, Promise<HTMLImageElement>>();

function loadImageCached(url: string): Promise<HTMLImageElement> {
  const existing = imageCache.get(url);
  if (existing) return existing;
  const p = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
  imageCache.set(url, p);
  return p;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Derives crisp tangent-space NormalMap + calibrated RoughnessMap directly from real photographic pixels
function buildNormalAndRoughnessFromCanvas(
  sourceCanvas: HTMLCanvasElement,
  normalStrength: number,
  roughMin: number,
  roughMax: number,
  invertRoughness: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): { normalMap: THREE.DataTexture; roughnessMap: THREE.DataTexture } {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const ctx = sourceCanvas.getContext('2d')!;
  const pixels = ctx.getImageData(0, 0, w, h).data;

  const luma = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    luma[i] = (pixels[p] * 0.299 + pixels[p + 1] * 0.587 + pixels[p + 2] * 0.114) / 255;
  }

  const normalData = new Uint16Array(w * h * 4);
  const roughData = new Uint8Array(w * h * 4);
  const toHalf = THREE.DataUtils.toHalfFloat;

  for (let y = 0; y < h; y++) {
    const ym = y > 0 ? y - 1 : 0;
    const yp = y < h - 1 ? y + 1 : h - 1;
    for (let x = 0; x < w; x++) {
      const xm = x > 0 ? x - 1 : 0;
      const xp = x < w - 1 ? x + 1 : w - 1;

      const tl = luma[ym * w + xm];
      const t = luma[ym * w + x];
      const tr = luma[ym * w + xp];
      const l = luma[y * w + xm];
      const r = luma[y * w + xp];
      const bl = luma[yp * w + xm];
      const b = luma[yp * w + x];
      const br = luma[yp * w + xp];

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * normalStrength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * normalStrength;
      const dz = 1.0;
      const inv = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      // 16-bit HalfFloat linear tangent-space normal precision (zero 8-bit banding!)
      normalData[idx] = toHalf(-dx * inv * 0.5 + 0.5);
      normalData[idx + 1] = toHalf(dy * inv * 0.5 + 0.5);
      normalData[idx + 2] = toHalf(dz * inv * 0.5 + 0.5);
      normalData[idx + 3] = toHalf(1.0);

      const c = luma[y * w + x];
      const rt = invertRoughness ? 1 - c : c;
      const rv = Math.round(clamp01(roughMin + rt * (roughMax - roughMin)) * 255);
      roughData[idx] = rv;
      roughData[idx + 1] = rv;
      roughData[idx + 2] = rv;
      roughData[idx + 3] = 255;
    }
  }

  const configure = (tex: THREE.DataTexture) => {
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = Math.max(1, anisotropy);
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.flipY = true;
    if (repeatX !== 1 || repeatY !== 1) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX, repeatY);
    }
    tex.needsUpdate = true;
    return tex;
  };

  return {
    normalMap: configure(
      new THREE.DataTexture(normalData, w, h, THREE.RGBAFormat, THREE.HalfFloatType)
    ),
    roughnessMap: configure(new THREE.DataTexture(roughData, w, h, THREE.RGBAFormat)),
  };
}

function configureColorTexture(
  tex: THREE.CanvasTexture,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
) {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.max(1, anisotropy);
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

// Applies a high-resolution photographic albedo + derived normalMap & roughnessMap onto a PBR material
export function bindPhotoPBRMaterial(
  material: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  options: {
    url: string;
    width: number;
    height: number;
    normalStrength: number;
    roughMin: number;
    roughMax: number;
    invertRoughness?: boolean;
    repeatX?: number;
    repeatY?: number;
    anisotropy: number;
    postDraw?: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
    onReady: () => void;
  }
): PhotoPBRMaterialBinding {
  let disposed = false;
  const createdTextures: THREE.Texture[] = [];

  loadImageCached(options.url)
    .then((img) => {
      if (disposed) return;

      const albedoCanvas = document.createElement('canvas');
      albedoCanvas.width = options.width;
      albedoCanvas.height = options.height;
      const ctx = albedoCanvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, options.width, options.height);

      if (options.postDraw) {
        options.postDraw(ctx, options.width, options.height);
      }

      const mapTex = configureColorTexture(
        new THREE.CanvasTexture(albedoCanvas),
        options.anisotropy,
        options.repeatX ?? 1,
        options.repeatY ?? 1
      );

      // Compute Sobel normal & roughness at 512px scale for snappy frame-0 load & smooth mipmaps
      const mapScaleW = Math.min(options.width, 768);
      const mapScaleH = Math.min(options.height, 512);
      const mapCanvas = document.createElement('canvas');
      mapCanvas.width = mapScaleW;
      mapCanvas.height = mapScaleH;
      const mCtx = mapCanvas.getContext('2d')!;
      mCtx.drawImage(albedoCanvas, 0, 0, mapScaleW, mapScaleH);

      const { normalMap, roughnessMap } = buildNormalAndRoughnessFromCanvas(
        mapCanvas,
        options.normalStrength,
        options.roughMin,
        options.roughMax,
        options.invertRoughness ?? true,
        options.anisotropy,
        options.repeatX ?? 1,
        options.repeatY ?? 1
      );

      createdTextures.push(mapTex, normalMap, roughnessMap);

      material.map = mapTex;
      material.normalMap = normalMap;
      material.roughnessMap = roughnessMap;
      material.roughness = 1.0;
      material.needsUpdate = true;
      options.onReady();
    })
    .catch(() => {
      // Fallback color already set on material
    });

  return {
    dispose() {
      disposed = true;
      createdTextures.forEach((t) => t.dispose());
    },
  };
}

// High-level photo PBR helpers for each studio material
export function bindDeskWoodPhotoPBR(
  material: THREE.MeshPhysicalMaterial,
  tone: DeskWoodTone,
  anisotropy: number,
  onReady: () => void
): PhotoPBRMaterialBinding {
  const url = tone === 'walnut' ? walnutWoodUrl : pineWoodUrl;
  return bindPhotoPBRMaterial(material, {
    url,
    width: 1536,
    height: 864,
    normalStrength: tone === 'walnut' ? 1.85 : 1.55,
    roughMin: tone === 'walnut' ? 0.3 : 0.28,
    roughMax: tone === 'walnut' ? 0.62 : 0.58,
    invertRoughness: true,
    anisotropy,
    postDraw:
      tone === 'ash'
        ? (ctx, w, h) => {
            ctx.fillStyle = 'rgba(246, 240, 230, 0.34)';
            ctx.fillRect(0, 0, w, h);
          }
        : tone === 'oak'
          ? (ctx, w, h) => {
              // Subtle warm Scandinavian honey-pine warmth matching the reference desk
              ctx.fillStyle = 'rgba(222, 186, 134, 0.08)';
              ctx.fillRect(0, 0, w, h);
            }
          : undefined,
    onReady,
  });
}

export function bindWalnutPhotoPBR(
  material: THREE.MeshPhysicalMaterial,
  anisotropy: number,
  onReady: () => void
): PhotoPBRMaterialBinding {
  return bindPhotoPBRMaterial(material, {
    url: walnutWoodUrl,
    width: 1024,
    height: 576,
    normalStrength: 1.9,
    roughMin: 0.28,
    roughMax: 0.6,
    invertRoughness: true,
    anisotropy,
    onReady,
  });
}

export function bindStitchedLeatherPhotoPBR(
  material: THREE.MeshPhysicalMaterial,
  options: {
    darkenAlpha?: number;
    withStitchBorder?: boolean;
    stitchInset?: number;
    anisotropy: number;
    onReady: () => void;
  }
): PhotoPBRMaterialBinding {
  return bindPhotoPBRMaterial(material, {
    url: leatherGrainUrl,
    width: 1024,
    height: 1024,
    normalStrength: 2.35,
    roughMin: 0.38,
    roughMax: 0.78,
    invertRoughness: true,
    anisotropy: options.anisotropy,
    postDraw: (ctx, w, h) => {
      // Rich burnished edge vignette & optional warm pull-up tone shift
      if (options.darkenAlpha && options.darkenAlpha > 0) {
        ctx.fillStyle = `rgba(28, 14, 7, ${options.darkenAlpha})`;
        ctx.fillRect(0, 0, w, h);
      }

      const vignette = ctx.createRadialGradient(w / 2, h / 2, w * 0.28, w / 2, h / 2, w * 0.72);
      vignette.addColorStop(0, 'rgba(130, 74, 38, 0.08)');
      vignette.addColorStop(1, 'rgba(20, 10, 5, 0.42)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, w, h);

      if (options.withStitchBorder) {
        const inset = options.stitchInset ?? 30;
        // Creased stitching channel shadow
        ctx.strokeStyle = 'rgba(14, 7, 3, 0.65)';
        ctx.lineWidth = 6;
        ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);

        // Crisp waxed cream linen saddle-stitching
        ctx.strokeStyle = '#EFE6D5';
        ctx.lineWidth = 3.8;
        ctx.lineCap = 'round';
        ctx.setLineDash([16, 12]);
        ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
        ctx.setLineDash([]);
      }
    },
    onReady: options.onReady,
  });
}

// Helper that loads the user's real baked leather UV atlas (with instant fallback to bundled cowhide)
function loadAtlasOrFallback(): Promise<{ img: HTMLImageElement; isAtlas: boolean }> {
  return loadImageCached(USER_LEATHER_ATLAS_URL)
    .then((img) => ({ img, isAtlas: true }))
    .catch(() => loadImageCached(leatherGrainUrl).then((img) => ({ img, isAtlas: false })));
}

// Crops a genuine stitched supple leather pocket directly from the hide without harsh stretching!
export function bindAtlasLeatherPocketPBR(
  material: THREE.MeshPhysicalMaterial,
  options: {
    variant: 'upperPocket' | 'lowerPocket' | 'strap';
    anisotropy: number;
    onReady: () => void;
  }
): PhotoPBRMaterialBinding {
  let disposed = false;
  const created: THREE.Texture[] = [];

  material.ior = 1.46;
  material.specularIntensity = 0.52;
  material.clearcoat = 0.14;
  material.clearcoatRoughness = 0.52;
  material.sheen = 0.42;
  material.sheenColor = new THREE.Color(0x9a6a47);
  material.sheenRoughness = 0.58;

  loadAtlasOrFallback()
    .then(({ img, isAtlas }) => {
      if (disposed) return;
      const w = 768;
      const h = 768;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d')!;

      if (isAtlas) {
        const iw = img.naturalWidth || img.width;
        const ih = img.naturalHeight || img.height;
        const crop =
          options.variant === 'lowerPocket'
            ? { sx: 0.312, sy: 0.236, sw: 0.2, sh: 0.335 }
            : options.variant === 'upperPocket'
              ? { sx: 0.522, sy: 0.112, sw: 0.17, sh: 0.206 }
              : { sx: 0.312, sy: 0.585, sw: 0.335, sh: 0.19 };
        ctx.drawImage(
          img,
          crop.sx * iw,
          crop.sy * ih,
          crop.sw * iw,
          crop.sh * ih,
          0,
          0,
          w,
          h
        );
      } else {
        ctx.drawImage(img, 0, 0, w, h);
      }

      // Soft warm oiled pull-up patina & gentle edge burnishing
      ctx.fillStyle = 'rgba(84, 46, 22, 0.14)';
      ctx.fillRect(0, 0, w, h);
      const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.28, w / 2, h / 2, w * 0.72);
      vig.addColorStop(0, 'rgba(148, 92, 50, 0.08)');
      vig.addColorStop(1, 'rgba(18, 9, 4, 0.32)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      const mapTex = configureColorTexture(new THREE.CanvasTexture(canvas), options.anisotropy);
      const mapCanvas = document.createElement('canvas');
      mapCanvas.width = 512;
      mapCanvas.height = 512;
      mapCanvas.getContext('2d')!.drawImage(canvas, 0, 0, 512, 512);

      const { normalMap, roughnessMap } = buildNormalAndRoughnessFromCanvas(
        mapCanvas,
        0.92,
        0.46,
        0.72,
        true,
        options.anisotropy
      );

      created.push(mapTex, normalMap, roughnessMap);
      material.map = mapTex;
      material.normalMap = normalMap;
      material.normalScale = new THREE.Vector2(0.46, 0.46);
      material.roughnessMap = roughnessMap;
      material.roughness = 1.0;
      material.needsUpdate = true;
      options.onReady();
    })
    .catch(() => {
      // Keep base color fallback
    });

  return {
    dispose() {
      disposed = true;
      created.forEach((t) => t.dispose());
    },
  };
}

// Builds physical leather PBR triad:
// - poresMap (normalMap): fine calfskin leather pores & micro-grain
// - wearMap (roughnessMap): edge-burnished hand-wear polish (smoother along edges/creases, matte across body)
// - aoMap (channel 0): soft ambient occlusion inside leather micro-crevices & wrinkles
function buildLeatherPoreWearAOMaps(
  sourceCanvas: HTMLCanvasElement,
  normalStrength: number,
  anisotropy: number,
  creaseUs: number[] = []
): {
  poresMap: THREE.DataTexture;
  wearMap: THREE.DataTexture;
  aoMap: THREE.DataTexture;
} {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const ctx = sourceCanvas.getContext('2d')!;
  const pixels = ctx.getImageData(0, 0, w, h).data;

  // Add subtle high-frequency dermal pores directly onto the height field
  const luma = new Float32Array(w * h);
  const rnd = mulberry32(9187);
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    const base = (pixels[p] * 0.299 + pixels[p + 1] * 0.587 + pixels[p + 2] * 0.114) / 255;
    const pore = rnd() < 0.085 ? -0.095 * rnd() : (rnd() - 0.5) * 0.028;
    luma[i] = clamp01(base + pore);
  }

  const normalData = new Uint16Array(w * h * 4);
  const wearData = new Uint8Array(w * h * 4);
  const aoData = new Uint8Array(w * h * 4);
  const toHalf = THREE.DataUtils.toHalfFloat;

  for (let y = 0; y < h; y++) {
    const v = y / Math.max(1, h - 1);
    const edgeV = Math.min(v, 1 - v);
    const ym = y > 0 ? y - 1 : 0;
    const yp = y < h - 1 ? y + 1 : h - 1;
    for (let x = 0; x < w; x++) {
      const u = x / Math.max(1, w - 1);
      const edgeU = Math.min(u, 1 - u);
      const xm = x > 0 ? x - 1 : 0;
      const xp = x < w - 1 ? x + 1 : w - 1;

      const idx = y * w + x;
      const tl = luma[ym * w + xm];
      const t = luma[ym * w + x];
      const tr = luma[ym * w + xp];
      const l = luma[y * w + xm];
      const c = luma[idx];
      const r = luma[y * w + xp];
      const bl = luma[yp * w + xm];
      const b = luma[yp * w + x];
      const br = luma[yp * w + xp];

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * normalStrength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * normalStrength;
      const nz = 1.0;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + nz * nz);

      const o = idx * 4;
      normalData[o] = toHalf((-dx * invLen) * 0.5 + 0.5);
      normalData[o + 1] = toHalf((-dy * invLen) * 0.5 + 0.5);
      normalData[o + 2] = toHalf((nz * invLen) * 0.5 + 0.5);
      normalData[o + 3] = toHalf(1.0);

      // Edge-burnished wear roughness multiplier (used with material.roughness = 0.6):
      // Polished edges & fold creases -> lower roughness (~0.58 * 0.6 = 0.35), inner matte grain -> ~0.98 * 0.6 = 0.59!
      const borderDist = Math.min(edgeU, edgeV);
      const edgePolish = Math.exp(-Math.pow(borderDist / 0.085, 1.8));
      let creasePolish = 0;
      for (let k = 0; k < creaseUs.length; k++) {
        const dCrease = Math.abs(u - creaseUs[k]);
        creasePolish = Math.max(creasePolish, Math.exp(-Math.pow(dCrease / 0.045, 2.0)));
      }
      const grainRough = 0.86 + (1 - c) * 0.14;
      const wearVal = clamp01(grainRough - edgePolish * 0.32 - creasePolish * 0.2);
      const wByte = Math.round(wearVal * 255);
      wearData[o] = wByte;
      wearData[o + 1] = wByte;
      wearData[o + 2] = wByte;
      wearData[o + 3] = 255;

      // Micro-crevice & wrinkle ambient occlusion (deep pores/valleys gently shaded, ridges bright!)
      const localAvg = (tl + t + tr + l + r + bl + b + br) * 0.125;
      const cavity = Math.max(0, localAvg - c);
      const aoVal = clamp01(0.76 + c * 0.24 - cavity * 1.35);
      const aoByte = Math.round(aoVal * 255);
      aoData[o] = aoByte;
      aoData[o + 1] = aoByte;
      aoData[o + 2] = aoByte;
      aoData[o + 3] = 255;
    }
  }

  const poresMap = new THREE.DataTexture(normalData, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  poresMap.wrapS = THREE.ClampToEdgeWrapping;
  poresMap.wrapT = THREE.ClampToEdgeWrapping;
  poresMap.minFilter = THREE.LinearFilter;
  poresMap.magFilter = THREE.LinearFilter;
  poresMap.anisotropy = Math.max(1, anisotropy);
  poresMap.needsUpdate = true;

  const wearMap = new THREE.DataTexture(wearData, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  wearMap.wrapS = THREE.ClampToEdgeWrapping;
  wearMap.wrapT = THREE.ClampToEdgeWrapping;
  wearMap.minFilter = THREE.LinearFilter;
  wearMap.magFilter = THREE.LinearFilter;
  wearMap.anisotropy = Math.max(1, anisotropy);
  wearMap.needsUpdate = true;

  const aoMap = new THREE.DataTexture(aoData, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  aoMap.channel = 0; // Sample directly from UV0 on all parametric leather geometries!
  aoMap.wrapS = THREE.ClampToEdgeWrapping;
  aoMap.wrapT = THREE.ClampToEdgeWrapping;
  aoMap.minFilter = THREE.LinearFilter;
  aoMap.magFilter = THREE.LinearFilter;
  aoMap.anisotropy = Math.max(1, anisotropy);
  aoMap.needsUpdate = true;

  return { poresMap, wearMap, aoMap };
}

// Seamless Continuous Supple Full-Grain Oiled Leather Texture for the Center Soft Leather Binder
// Physical leather PBR: warm 0x5a2e1a hide + wearMap (edge polish) + poresMap (skin pores) + aoMap (wrinkle AO)
export function bindBakedLeatherBinderAtlas(
  material: THREE.MeshPhysicalMaterial,
  anisotropy: number,
  onReady: () => void
): PhotoPBRMaterialBinding {
  let disposed = false;
  const created: THREE.Texture[] = [];

  material.ior = 1.46;
  material.specularIntensity = 0.52;
  material.clearcoat = 0.12;
  material.clearcoatRoughness = 0.52;
  material.sheen = 0.4;
  material.sheenColor = new THREE.Color(0x9a6443);
  material.sheenRoughness = 0.7;

  Promise.all([
    loadAtlasOrFallback(),
    loadImageCached(USER_WRINKLED_LEATHER_HEIGHT_URL).catch(() => loadImageCached(leatherGrainUrl)),
  ])
    .then(([{ img: atlasImg, isAtlas }, grainImg]) => {
      if (disposed) return;
      const w = 1536;
      const h = 1024;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d')!;

      // 1. Rich supple chestnut leather base (#5A2E1A) tiled seamlessly with zero stretching!
      ctx.fillStyle = '#5A2E1A';
      ctx.fillRect(0, 0, w, h);

      if (isAtlas) {
        const iw = atlasImg.naturalWidth || atlasImg.width;
        const ih = atlasImg.naturalHeight || atlasImg.height;
        const tile = 512;
        ctx.save();
        ctx.globalAlpha = 0.72;
        for (let ty = 0; ty < h + tile; ty += tile) {
          for (let tx = 0; tx < w + tile; tx += tile) {
            const flipX = Math.floor(tx / tile) % 2 === 1;
            const flipY = Math.floor(ty / tile) % 2 === 1;
            ctx.save();
            ctx.translate(tx + (flipX ? tile : 0), ty + (flipY ? tile : 0));
            ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
            ctx.drawImage(atlasImg, 0.32 * iw, 0.24 * ih, 0.19 * iw, 0.3 * ih, 0, 0, tile, tile);
            ctx.restore();
          }
        }
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalAlpha = 0.72;
        ctx.drawImage(atlasImg, 0, 0, w, h);
        ctx.restore();
      }

      // 2. Warm genuine #5A2E1A chestnut oil-tanned pull-up glaze
      ctx.fillStyle = 'rgba(90, 46, 26, 0.32)';
      ctx.fillRect(0, 0, w, h);

      // Gentle pull-up lighter amber warmth along the two organic fold zones (spine u~0.425, right flap u~0.84)
      for (const creaseU of [0.425, 0.84]) {
        const cx = w * creaseU;
        const pullUp = ctx.createLinearGradient(cx - 54, 0, cx + 54, 0);
        pullUp.addColorStop(0, 'rgba(138, 86, 48, 0)');
        pullUp.addColorStop(0.38, 'rgba(148, 94, 52, 0.14)');
        pullUp.addColorStop(0.5, 'rgba(32, 16, 7, 0.2)');
        pullUp.addColorStop(0.62, 'rgba(148, 94, 52, 0.12)');
        pullUp.addColorStop(1, 'rgba(138, 86, 48, 0)');
        ctx.fillStyle = pullUp;
        ctx.fillRect(cx - 54, 0, 108, h);
      }

      // 3. Soft hand-burnished outer edge patina around rounded leather sheet
      const edgeVig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.3, w * 0.5, h * 0.5, w * 0.72);
      edgeVig.addColorStop(0, 'rgba(155, 98, 56, 0.06)');
      edgeVig.addColorStop(0.78, 'rgba(36, 18, 9, 0.1)');
      edgeVig.addColorStop(1, 'rgba(24, 12, 6, 0.32)');
      ctx.fillStyle = edgeVig;
      ctx.fillRect(0, 0, w, h);

      // 4. Delicate fine waxed saddle-stitching inset cleanly inside the rounded soft-leather contour
      const insetX = 34;
      const insetY = 30;
      const radius = 58;
      ctx.save();
      ctx.strokeStyle = 'rgba(24, 12, 6, 0.44)';
      ctx.lineWidth = 4.0;
      ctx.beginPath();
      ctx.roundRect(insetX, insetY, w - insetX * 2, h - insetY * 2, radius);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(235, 220, 194, 0.78)';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.roundRect(insetX, insetY, w - insetX * 2, h - insetY * 2, radius);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // 5. Dedicated supple calfskin pores + edge-wear + wrinkle-AO maps
      const mapCanvas = document.createElement('canvas');
      mapCanvas.width = 768;
      mapCanvas.height = 512;
      const mCtx = mapCanvas.getContext('2d')!;
      const gTile = 256;
      for (let ty = 0; ty < 512 + gTile; ty += gTile) {
        for (let tx = 0; tx < 768 + gTile; tx += gTile) {
          mCtx.drawImage(grainImg, tx, ty, gTile, gTile);
        }
      }
      mCtx.globalAlpha = 0.22;
      mCtx.drawImage(canvas, 0, 0, 768, 512);
      mCtx.globalAlpha = 1;

      const mapTex = configureColorTexture(new THREE.CanvasTexture(canvas), anisotropy);
      const { poresMap, wearMap, aoMap } = buildLeatherPoreWearAOMaps(
        mapCanvas,
        0.78,
        anisotropy,
        [0.425, 0.84]
      );

      created.push(mapTex, poresMap, wearMap, aoMap);
      material.map = mapTex;
      material.normalMap = poresMap;
      material.normalScale = new THREE.Vector2(0.42, 0.42);
      material.roughnessMap = wearMap;
      material.roughness = 0.6;
      material.aoMap = aoMap;
      material.aoMapIntensity = 0.72;
      material.sheen = 0.4;
      material.sheenRoughness = 0.7;
      material.needsUpdate = true;
      onReady();
    })
    .catch(() => {
      // Fallback color remains active
    });

  return {
    dispose() {
      disposed = true;
      created.forEach((t) => t.dispose());
    },
  };
}

export function bindCorkPhotoPBR(
  material: THREE.MeshStandardMaterial,
  anisotropy: number,
  onReady: () => void
): PhotoPBRMaterialBinding {
  return bindPhotoPBRMaterial(material, {
    url: corkBoardUrl,
    width: 1280,
    height: 720,
    normalStrength: 1.25,
    roughMin: 0.86,
    roughMax: 0.97,
    invertRoughness: true,
    // 2.2x finer micro-cork granules (removes chunky bark look on close-up!)
    repeatX: 3.4,
    repeatY: 2.2,
    anisotropy,
    postDraw: (ctx, w, h) => {
      // Neutralize excessive orange-yellow saturation into refined pale Scandinavian sand-taupe cork!
      const imgData = ctx.getImageData(0, 0, w, h);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        const luma = r * 0.299 + g * 0.587 + b * 0.114;
        // Pull 52% toward neutral luminance (removes harsh yellowing) and lift softly toward pale greige-taupe
        const nr = luma + (r - luma) * 0.44;
        const ng = luma + (g - luma) * 0.46;
        const nb = luma + (b - luma) * 0.52;
        d[i] = Math.min(255, Math.round(nr * 0.82 + 46));
        d[i + 1] = Math.min(255, Math.round(ng * 0.82 + 40));
        d[i + 2] = Math.min(255, Math.round(nb * 0.86 + 38));
      }
      ctx.putImageData(imgData, 0, 0);
    },
    onReady,
  });
}

export function bindRibbedFolioPhotoPBR(
  material: THREE.MeshPhysicalMaterial,
  anisotropy: number,
  onReady: () => void
): PhotoPBRMaterialBinding {
  return bindPhotoPBRMaterial(material, {
    url: ribbedFolioUrl,
    width: 1024,
    height: 1024,
    normalStrength: 2.2,
    roughMin: 0.44,
    roughMax: 0.72,
    invertRoughness: true,
    anisotropy,
    postDraw: (ctx, w, h) => {
      // Signature subtle left vertical spine crease depression (matching reference's dark ribbed folio!)
      const spineX = Math.round(w * 0.145);
      const grad = ctx.createLinearGradient(spineX - 18, 0, spineX + 18, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.45, 'rgba(0,0,0,0.42)');
      grad.addColorStop(0.55, 'rgba(255,255,255,0.06)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(spineX - 18, 0, 36, h);
    },
    onReady,
  });
}

export function bindCottonPaperPhotoPBR(
  material: THREE.MeshStandardMaterial,
  anisotropy: number,
  onReady: () => void
): PhotoPBRMaterialBinding {
  return bindPhotoPBRMaterial(material, {
    url: cottonPaperUrl,
    width: 512,
    height: 512,
    normalStrength: 1.0,
    roughMin: 0.84,
    roughMax: 0.96,
    invertRoughness: true,
    anisotropy,
    onReady,
  });
}

// Cached photographic handmade cotton paper sheet for Layer 1 of the 3-layer paper pipeline
let cachedCottonPaperImg: HTMLImageElement | null = null;
function loadBestCottonPaperImg(): Promise<HTMLImageElement> {
  return loadImageCached(USER_COTTON_FLECK_PAPER_URL).catch(() => loadImageCached(cottonPaperUrl));
}

export function preloadCottonPaperLayer(onReady: () => void) {
  if (cachedCottonPaperImg) {
    onReady();
    return;
  }
  loadBestCottonPaperImg()
    .then((img) => {
      cachedCottonPaperImg = img;
      onReady();
    })
    .catch(() => {});
}

// Binds ONLY the 16-bit linear micro-fiber NormalMap + RoughnessMap (Layer 1 tactile relief)
// so dynamic 2x PureTexel CanvasTexture (Layers 1+2+3 albedo) receives real raking light across paper fibers!
export function bindPaperFiberRelief(
  material: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  anisotropy: number,
  onReady: () => void
): PhotoPBRMaterialBinding {
  let disposed = false;
  const created: THREE.Texture[] = [];

  loadBestCottonPaperImg()
    .then((img) => {
      if (disposed) return;
      cachedCottonPaperImg = img;
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 512;
      const pCtx = c.getContext('2d')!;
      // Soften raw kraft speckles gently so writing paper feels like smooth archival cotton, never bumpy craters!
      pCtx.filter = 'blur(1.4px)';
      pCtx.drawImage(img, 0, 0, 512, 512);
      pCtx.filter = 'none';
      pCtx.fillStyle = 'rgba(244, 239, 228, 0.58)';
      pCtx.fillRect(0, 0, 512, 512);
      const { normalMap, roughnessMap } = buildNormalAndRoughnessFromCanvas(
        c,
        0.22,
        0.84,
        0.95,
        true,
        anisotropy,
        2,
        2
      );
      created.push(normalMap, roughnessMap);
      material.normalMap = normalMap;
      material.normalScale = new THREE.Vector2(0.09, 0.09);
      material.roughnessMap = roughnessMap;
      material.roughness = 1.0;
      material.needsUpdate = true;
      onReady();
    })
    .catch(() => {});

  return {
    dispose() {
      disposed = true;
      created.forEach((t) => t.dispose());
    },
  };
}

export type SoftLeatherJournalSkin =
  | 'croc_oxblood'
  | 'espresso_supple'
  | 'hornback_cognac'
  | 'croc_forest'
  | 'obsidian_wrinkled'
  | 'pony_cowhide'
  | 'pony_zebra'
  | 'pony_dalmatian'
  | 'croc_cowhide_split';

// Builds clean, physically accurate luxury leather & hair-on-hide fur PBR materials
export function bindSculptedLeatherJournalPBR(
  material: THREE.MeshPhysicalMaterial,
  options: {
    skin: SoftLeatherJournalSkin;
    monogram?: string;
    anisotropy: number;
    onReady: () => void;
    /** مولد الكتب اللايت: a dye colour, an uploaded cover picture and/or an uploaded relief over the chosen hide */
    custom?: { color?: string; image?: string; relief?: string; reliefTile?: number };
  }
): PhotoPBRMaterialBinding {
  let disposed = false;
  const created: THREE.Texture[] = [];

  const skinSpec: Record<
    SoftLeatherJournalSkin,
    {
      url: string;
      mode: 'dyed_height' | 'photo_fur' | 'split_croc_cowhide';
      tileX: number;
      tileY: number;
      baseHex: string;
      normalStrength: number;
      normalScale: number;
      roughMin: number;
      roughMax: number;
      clearcoat: number;
      clearcoatRoughness: number;
      sheen: number;
      sheenHex: number;
    }
  > = {
    croc_oxblood: {
      url: USER_CROC_LEATHER_HEIGHT_URL,
      mode: 'dyed_height',
      tileX: 1.8,
      tileY: 1.48,
      baseHex: '#4F151D',
      normalStrength: 1.05,
      normalScale: 0.46,
      roughMin: 0.36,
      roughMax: 0.52,
      clearcoat: 0.28,
      clearcoatRoughness: 0.36,
      sheen: 0.14,
      sheenHex: 0x6f1e27,
    },
    espresso_supple: {
      url: USER_WRINKLED_LEATHER_HEIGHT_URL,
      mode: 'dyed_height',
      tileX: 2.5,
      tileY: 2.0,
      baseHex: '#342119',
      normalStrength: 0.56,
      normalScale: 0.32,
      roughMin: 0.48,
      roughMax: 0.6,
      clearcoat: 0.14,
      clearcoatRoughness: 0.46,
      sheen: 0.24,
      sheenHex: 0x52372b,
    },
    hornback_cognac: {
      url: USER_HORNBACK_HEIGHT_URL,
      mode: 'dyed_height',
      tileX: 1.75,
      tileY: 1.4,
      baseHex: '#6E3B20',
      normalStrength: 0.96,
      normalScale: 0.44,
      roughMin: 0.38,
      roughMax: 0.54,
      clearcoat: 0.24,
      clearcoatRoughness: 0.38,
      sheen: 0.18,
      sheenHex: 0x8f522e,
    },
    croc_forest: {
      url: USER_CROC_LEATHER_HEIGHT_URL,
      mode: 'dyed_height',
      tileX: 1.8,
      tileY: 1.48,
      baseHex: '#1B3E2D',
      normalStrength: 1.02,
      normalScale: 0.46,
      roughMin: 0.36,
      roughMax: 0.52,
      clearcoat: 0.26,
      clearcoatRoughness: 0.36,
      sheen: 0.15,
      sheenHex: 0x2c5c43,
    },
    obsidian_wrinkled: {
      url: USER_WRINKLED_LEATHER_HEIGHT_URL,
      mode: 'dyed_height',
      tileX: 2.35,
      tileY: 1.9,
      baseHex: '#252321',
      normalStrength: 0.64,
      normalScale: 0.35,
      roughMin: 0.44,
      roughMax: 0.58,
      clearcoat: 0.16,
      clearcoatRoughness: 0.42,
      sheen: 0.2,
      sheenHex: 0x3b3835,
    },
    // Real Hair-on-Hide Cowhide Fur (true photographic chocolate & crisp ivory calfskin!)
    pony_cowhide: {
      url: USER_PONY_COWHIDE_URL,
      mode: 'photo_fur',
      tileX: 1.0,
      tileY: 1.0,
      baseHex: '#FFFFFF',
      normalStrength: 0.34,
      normalScale: 0.2,
      roughMin: 0.54,
      roughMax: 0.72,
      clearcoat: 0.0,
      clearcoatRoughness: 0.85,
      sheen: 0.12,
      sheenHex: 0xffffff,
    },
    // Real Hair-on-Hide Zebra Fur (true crisp ivory & deep charcoal stripes!)
    pony_zebra: {
      url: USER_PONY_ZEBRA_URL,
      mode: 'photo_fur',
      tileX: 1.0,
      tileY: 1.0,
      baseHex: '#FFFFFF',
      normalStrength: 0.34,
      normalScale: 0.2,
      roughMin: 0.54,
      roughMax: 0.72,
      clearcoat: 0.0,
      clearcoatRoughness: 0.85,
      sheen: 0.12,
      sheenHex: 0xffffff,
    },
    // Real Hair-on-Hide Dalmatian Spotted Fur (true crisp ivory & rich black spots!)
    pony_dalmatian: {
      url: USER_PONY_DALMATIAN_URL,
      mode: 'photo_fur',
      tileX: 1.0,
      tileY: 1.0,
      baseHex: '#FFFFFF',
      normalStrength: 0.34,
      normalScale: 0.2,
      roughMin: 0.54,
      roughMax: 0.72,
      clearcoat: 0.0,
      clearcoatRoughness: 0.85,
      sheen: 0.12,
      sheenHex: 0xffffff,
    },
    // Signature Two-Tone Split Cover: Espresso Crocodile Spine/Left + Rounded Speckled Cowhide Fur Flap!
    croc_cowhide_split: {
      url: USER_PONY_COWHIDE_URL,
      mode: 'split_croc_cowhide',
      tileX: 1.75,
      tileY: 1.45,
      baseHex: '#3A1E17',
      normalStrength: 0.86,
      normalScale: 0.38,
      roughMin: 0.42,
      roughMax: 0.76,
      clearcoat: 0.12,
      clearcoatRoughness: 0.46,
      sheen: 0.14,
      sheenHex: 0xf4eee4,
    },
  };

  const cfg = { ...skinSpec[options.skin] };
  const custom = options.custom;
  if (custom?.relief) {   // her own relief: the cover becomes dyed leather pressed with it
    cfg.url = custom.relief;
    cfg.mode = 'dyed_height';
    cfg.tileX = cfg.tileY = custom.reliefTile || 2;
  }
  if (custom?.color && cfg.mode !== 'photo_fur') cfg.baseHex = custom.color;

  material.ior = cfg.mode === 'photo_fur' ? 1.48 : 1.46;
  material.specularIntensity = cfg.mode === 'photo_fur' ? 0.28 : 0.52;
  material.clearcoat = cfg.mode === 'photo_fur' ? 0.0 : Math.min(0.22, cfg.clearcoat);
  material.clearcoatRoughness = Math.max(0.42, cfg.clearcoatRoughness);
  material.sheen = cfg.mode === 'photo_fur' ? cfg.sheen : Math.min(0.24, cfg.sheen + 0.04);
  material.sheenColor = new THREE.Color(cfg.sheenHex);
  material.sheenRoughness = cfg.mode === 'photo_fur' ? 0.68 : 0.62;

  const drawCoverFit = (
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    dx: number,
    dy: number,
    dw: number,
    dh: number
  ) => {
    const srcAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
    const dstAspect = dw / Math.max(1, dh);
    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;
    if (srcAspect > dstAspect) {
      sw = img.naturalHeight * dstAspect;
      sx = (img.naturalWidth - sw) * 0.5;
    } else {
      sh = img.naturalWidth / dstAspect;
      sy = (img.naturalHeight - sh) * 0.5;
    }
    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  };

  const loadPromise: Promise<{ primary: HTMLImageElement; secondary?: HTMLImageElement }> =
    cfg.mode === 'split_croc_cowhide'
      ? Promise.all([
          loadImageCached(USER_PONY_COWHIDE_URL),
          loadImageCached(USER_CROC_LEATHER_HEIGHT_URL).catch(() => loadImageCached(leatherGrainUrl)),
        ]).then(([cowImg, crocImg]) => ({ primary: cowImg, secondary: crocImg }))
      : loadImageCached(cfg.url)
          .catch(() => loadImageCached(leatherGrainUrl))
          .then((img) => ({ primary: img }));
  const customImagePromise: Promise<HTMLImageElement | null> = custom?.image
    ? loadImageCached(custom.image).catch(() => null)
    : Promise.resolve(null);

  Promise.all([loadPromise, customImagePromise])
    .then(([{ primary: img, secondary }, customImg]) => {
      if (disposed) return;

      const size = 1024;
      const albedoCanvas = document.createElement('canvas');
      albedoCanvas.width = size;
      albedoCanvas.height = size;
      const aCtx = albedoCanvas.getContext('2d')!;

      const heightCanvas = document.createElement('canvas');
      heightCanvas.width = size;
      heightCanvas.height = size;
      const hCtx = heightCanvas.getContext('2d')!;

      if (cfg.mode === 'photo_fur') {
        // Pure 100% original photographic color (zero tint/dimming washout!)
        drawCoverFit(aCtx, img, 0, 0, size, size);
        // Subtle fine hair-stroke micro-relief in heightMap (so dark/light spots stay smooth & true-color!)
        hCtx.fillStyle = '#808080';
        hCtx.fillRect(0, 0, size, size);
        hCtx.globalAlpha = 0.24;
        drawCoverFit(hCtx, img, 0, 0, size, size);
        hCtx.globalAlpha = 1.0;
        const rndFur = mulberry32(4173);
        for (let i = 0; i < 6500; i++) {
          const fx = rndFur() * size;
          const fy = rndFur() * size;
          const len = 5 + rndFur() * 11;
          hCtx.strokeStyle = rndFur() > 0.5 ? 'rgba(220,220,220,0.16)' : 'rgba(65,65,65,0.16)';
          hCtx.lineWidth = 1.0;
          hCtx.beginPath();
          hCtx.moveTo(fx, fy);
          hCtx.lineTo(fx + len * 0.22, fy + len);
          hCtx.stroke();
        }
      } else if (cfg.mode === 'split_croc_cowhide') {
        aCtx.fillStyle = cfg.baseHex;
        aCtx.fillRect(0, 0, size, size);

        const splitX = Math.round(size * 0.78);
        aCtx.save();
        aCtx.shadowColor = 'rgba(18, 8, 4, 0.45)';
        aCtx.shadowBlur = 12;
        aCtx.shadowOffsetX = -4;
        aCtx.beginPath();
        aCtx.roundRect(splitX, 14, size - splitX + 24, size - 28, [34, 0, 0, 34]);
        aCtx.fillStyle = '#EAE2D6';
        aCtx.fill();
        aCtx.restore();

        aCtx.save();
        aCtx.beginPath();
        aCtx.roundRect(splitX, 14, size - splitX + 24, size - 28, [34, 0, 0, 34]);
        aCtx.clip();
        drawCoverFit(aCtx, img, splitX - 40, 0, size - splitX + 80, size);
        aCtx.restore();

        const tileW = Math.round(size / cfg.tileX);
        const tileH = Math.round(size / cfg.tileY);
        const crocImg = secondary || img;
        for (let ty = 0; ty < size + tileH; ty += tileH) {
          for (let tx = 0; tx < size + tileW; tx += tileW) {
            hCtx.drawImage(crocImg, tx, ty, tileW, tileH);
          }
        }
        hCtx.save();
        hCtx.beginPath();
        hCtx.roundRect(splitX, 14, size - splitX + 24, size - 28, [34, 0, 0, 34]);
        hCtx.clip();
        hCtx.fillStyle = '#909090';
        hCtx.fillRect(splitX, 0, size - splitX, size);
        hCtx.globalAlpha = 0.42;
        drawCoverFit(hCtx, img, splitX - 40, 0, size - splitX + 80, size);
        hCtx.restore();
      } else {
        aCtx.fillStyle = cfg.baseHex;
        aCtx.fillRect(0, 0, size, size);

        const edgeGrad = aCtx.createRadialGradient(
          size * 0.5,
          size * 0.5,
          size * 0.35,
          size * 0.5,
          size * 0.5,
          size * 0.76
        );
        edgeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.02)');
        edgeGrad.addColorStop(1, 'rgba(0, 0, 0, 0.08)');
        aCtx.fillStyle = edgeGrad;
        aCtx.fillRect(0, 0, size, size);

        if (options.monogram) {
          aCtx.save();
          aCtx.font = '700 38px Alexandria, Tajawal, serif';
          aCtx.textAlign = 'center';
          aCtx.textBaseline = 'middle';
          aCtx.fillStyle = 'rgba(0, 0, 0, 0.35)';
          aCtx.fillText(options.monogram, size * 0.91 + 2, size * 0.875 + 2);
          aCtx.fillStyle = '#D9B66C';
          aCtx.fillText(options.monogram, size * 0.91, size * 0.875);
          aCtx.restore();
        }

        const tileW = Math.round(size / cfg.tileX);
        const tileH = Math.round(size / cfg.tileY);
        for (let ty = 0; ty < size + tileH; ty += tileH) {
          for (let tx = 0; tx < size + tileW; tx += tileW) {
            hCtx.drawImage(img, tx, ty, tileW, tileH);
          }
        }
      }

      // مولد الكتب اللايت: the uploaded picture covers the whole unfolded cover; a dye tints a fur photo
      if (customImg) {
        drawCoverFit(aCtx, customImg, 0, 0, size, size);
      } else if (custom?.color && cfg.mode === 'photo_fur') {
        aCtx.save();
        aCtx.globalCompositeOperation = 'multiply';
        aCtx.fillStyle = custom.color;
        aCtx.fillRect(0, 0, size, size);
        aCtx.restore();
      }

      const mapTex = configureColorTexture(new THREE.CanvasTexture(albedoCanvas), options.anisotropy);
      if (cfg.mode === 'dyed_height') {
        // Full physical leather triad: poresMap (skin pores) + wearMap (edge polish) + aoMap (crevice/wrinkle AO)
        const { poresMap, wearMap, aoMap } = buildLeatherPoreWearAOMaps(
          heightCanvas,
          cfg.normalStrength,
          options.anisotropy,
          [0.5]
        );
        created.push(mapTex, poresMap, wearMap, aoMap);
        material.map = mapTex;
        material.normalMap = poresMap;
        material.normalScale = new THREE.Vector2(cfg.normalScale, cfg.normalScale);
        material.roughnessMap = wearMap;
        material.roughness = 0.6;
        material.aoMap = aoMap;
        material.aoMapIntensity = 0.68;
        material.sheen = 0.4;
        material.sheenRoughness = 0.7;
      } else {
        const { normalMap, roughnessMap } = buildNormalAndRoughnessFromCanvas(
          heightCanvas,
          cfg.normalStrength,
          cfg.roughMin,
          cfg.roughMax,
          true,
          options.anisotropy
        );
        created.push(mapTex, normalMap, roughnessMap);
        material.map = mapTex;
        material.normalMap = normalMap;
        material.normalScale = new THREE.Vector2(cfg.normalScale, cfg.normalScale);
        material.roughnessMap = roughnessMap;
        material.roughness = 1.0;
      }
      material.needsUpdate = true;
      options.onReady();
    })
    .catch(() => {});

  return {
    dispose() {
      disposed = true;
      created.forEach((t) => t.dispose());
    },
  };
}

/** مولد الكتب اللايت: where each hide's picture comes from, for the flat (unfolded) cover preview. */
export function liteSkinSource(skin: SoftLeatherJournalSkin): { url: string; photo: boolean; baseHex: string; tile: number } {
  switch (skin) {
    case 'croc_oxblood': return { url: USER_CROC_LEATHER_HEIGHT_URL, photo: false, baseHex: '#4F151D', tile: 1.8 };
    case 'espresso_supple': return { url: USER_WRINKLED_LEATHER_HEIGHT_URL, photo: false, baseHex: '#342119', tile: 2.5 };
    case 'hornback_cognac': return { url: USER_HORNBACK_HEIGHT_URL, photo: false, baseHex: '#6E3B20', tile: 1.75 };
    case 'croc_forest': return { url: USER_CROC_LEATHER_HEIGHT_URL, photo: false, baseHex: '#1B3E2D', tile: 1.8 };
    case 'obsidian_wrinkled': return { url: USER_WRINKLED_LEATHER_HEIGHT_URL, photo: false, baseHex: '#252321', tile: 2.35 };
    case 'pony_cowhide': return { url: USER_PONY_COWHIDE_URL, photo: true, baseHex: '#FFFFFF', tile: 1 };
    case 'pony_zebra': return { url: USER_PONY_ZEBRA_URL, photo: true, baseHex: '#FFFFFF', tile: 1 };
    case 'pony_dalmatian': return { url: USER_PONY_DALMATIAN_URL, photo: true, baseHex: '#FFFFFF', tile: 1 };
    default: return { url: USER_PONY_COWHIDE_URL, photo: true, baseHex: '#3A1E17', tile: 1 };
  }
}

// Mini Vintage Card & Instant Photo tucked beneath the gold binder clip on the espresso leather journal
export function createClippedJournalCardTextures(anisotropy: number): {
  polaroidTex: THREE.CanvasTexture;
  vintageCardTex: THREE.CanvasTexture;
  kraftPaperTex: THREE.CanvasTexture;
  dispose: () => void;
} {
  // 1. Warm minimalist instant Polaroid snapshot
  const pCanvas = document.createElement('canvas');
  pCanvas.width = 256;
  pCanvas.height = 310;
  const pCtx = pCanvas.getContext('2d')!;
  pCtx.fillStyle = '#F4F1EA';
  pCtx.fillRect(0, 0, 256, 310);

  // Soft poetic studio-window silhouette photo inside the frame
  const photoGrad = pCtx.createLinearGradient(18, 18, 238, 240);
  photoGrad.addColorStop(0, '#5A5048');
  photoGrad.addColorStop(0.45, '#8A7B6B');
  photoGrad.addColorStop(1, '#2D2723');
  pCtx.fillStyle = photoGrad;
  pCtx.fillRect(18, 18, 220, 224);

  // Warm sunbeam window glow inside photo
  const sun = pCtx.createRadialGradient(140, 95, 10, 140, 95, 92);
  sun.addColorStop(0, 'rgba(255, 244, 220, 0.72)');
  sun.addColorStop(1, 'rgba(255, 244, 220, 0)');
  pCtx.fillStyle = sun;
  pCtx.fillRect(18, 18, 220, 224);

  // Subtle handwritten Arabic date in bottom Polaroid margin
  pCtx.direction = 'rtl';
  pCtx.textAlign = 'center';
  pCtx.fillStyle = '#574F46';
  pCtx.font = '500 18px Amiri, Tajawal, serif';
  pCtx.fillText('ذكرى صباح هادئ', 128, 282);

  // 2. Cream vintage botanical / archival playing-style card peeking behind the Polaroid
  const cCanvas = document.createElement('canvas');
  cCanvas.width = 256;
  cCanvas.height = 340;
  const cCtx = cCanvas.getContext('2d')!;
  cCtx.fillStyle = '#F7F3EA';
  cCtx.fillRect(0, 0, 256, 340);
  cCtx.strokeStyle = '#9D2B2B';
  cCtx.lineWidth = 3;
  cCtx.strokeRect(14, 14, 228, 312);
  cCtx.strokeStyle = '#26221E';
  cCtx.lineWidth = 1.2;
  cCtx.strokeRect(22, 22, 212, 296);

  // Corner motif (diamond + crimson heart/star)
  cCtx.fillStyle = '#9D2B2B';
  cCtx.font = '700 32px serif';
  cCtx.fillText('✦', 30, 56);
  cCtx.fillText('✦', 202, 306);
  cCtx.fillStyle = '#2B241E';
  cCtx.direction = 'rtl';
  cCtx.textAlign = 'center';
  cCtx.font = '700 24px Alexandria, serif';
  cCtx.fillText('رقيم', 128, 175);

  // 3. Speckled kraft paper texture (with async upgrade from user's image_99a4b8e6.png)
  const kCanvas = document.createElement('canvas');
  kCanvas.width = 256;
  kCanvas.height = 256;
  const kCtx = kCanvas.getContext('2d')!;
  kCtx.fillStyle = '#E6DFD1';
  kCtx.fillRect(0, 0, 256, 256);
  const kraftPaperTex = configureColorTexture(new THREE.CanvasTexture(kCanvas), anisotropy);
  loadImageCached(USER_SPECKLED_KRAFT_PAPER_URL)
    .then((img) => {
      kCtx.drawImage(img, 0, 0, 256, 256);
      kraftPaperTex.needsUpdate = true;
    })
    .catch(() => {});

  const polaroidTex = configureColorTexture(new THREE.CanvasTexture(pCanvas), anisotropy);
  const vintageCardTex = configureColorTexture(new THREE.CanvasTexture(cCanvas), anisotropy);

  return {
    polaroidTex,
    vintageCardTex,
    kraftPaperTex,
    dispose() {
      polaroidTex.dispose();
      vintageCardTex.dispose();
      kraftPaperTex.dispose();
    },
  };
}

// Spun radial satin-gold brushed metal PBR (ideal for LatheGeometry brass dome lamp!)
export function createBrushedBrassTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
  dispose: () => void;
} {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(613);

  ctx.fillStyle = '#DFC085';
  ctx.fillRect(0, 0, w, h);

  // Ultra-fine concentric lathe-spun satin brush streaks
  for (let y = 0; y < h; y++) {
    const delta = (rand() - 0.5) * 18;
    ctx.fillStyle = delta > 0 ? `rgba(255,244,218,${delta / 110})` : `rgba(110,82,36,${-delta / 110})`;
    ctx.fillRect(0, y, w, 1);
  }

  const map = configureColorTexture(new THREE.CanvasTexture(canvas), anisotropy);
  const { normalMap, roughnessMap } = buildNormalAndRoughnessFromCanvas(
    canvas,
    0.85,
    0.16,
    0.32,
    true,
    anisotropy
  );

  return {
    map,
    normalMap,
    roughnessMap,
    dispose() {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

// =========================================================================
// PHOTOGRAPHIC RECTANGULAR AMBIENT-OCCLUSION CONTACT SHADOWS
// =========================================================================
export function createSoftRectShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Layered feathered rounded-rectangle shadow (far more realistic than circles under books & binders!)
  const layers = [
    { pad: 14, blur: 22, alpha: 0.14 },
    { pad: 24, blur: 14, alpha: 0.22 },
    { pad: 34, blur: 7, alpha: 0.28 },
  ];
  for (const l of layers) {
    ctx.save();
    ctx.shadowColor = `rgba(22, 13, 6, ${l.alpha})`;
    ctx.shadowBlur = l.blur;
    ctx.fillStyle = `rgba(22, 13, 6, ${l.alpha})`;
    ctx.beginPath();
    ctx.roundRect(l.pad, l.pad, 256 - l.pad * 2, 256 - l.pad * 2, 16);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createSoftCircleShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 120);
  grad.addColorStop(0, 'rgba(22, 13, 6, 0.34)');
  grad.addColorStop(0.55, 'rgba(22, 13, 6, 0.14)');
  grad.addColorStop(1, 'rgba(22, 13, 6, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createPlasterWallTexture(isEvening: boolean, anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  if (isEvening) {
    grad.addColorStop(0, '#2B2520');
    grad.addColorStop(1, '#1B1814');
  } else {
    grad.addColorStop(0, '#F7F5F0');
    grad.addColorStop(0.55, '#EFECE6');
    grad.addColorStop(1, '#E6E1D8');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  return configureColorTexture(new THREE.CanvasTexture(canvas), anisotropy);
}

export function createBookmarkTagTexture(label: string, anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 220;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 220);
  grad.addColorStop(0, '#AA1A2B');
  grad.addColorStop(0.5, '#921423');
  grad.addColorStop(1, '#78101C');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 160, 220);

  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1;
  for (let x = 5; x < 160; x += 5) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 220);
    ctx.stroke();
  }

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FDF4EE';
  ctx.font = '700 34px Alexandria, Tajawal, sans-serif';
  ctx.fillText(label, 80, 118);

  return configureColorTexture(new THREE.CanvasTexture(canvas), anisotropy);
}

// =========================================================================
// LIVE ARABIC CANVAS RENDERERS (Calendar, Binder Notepad, Books, Wall Cards)
// =========================================================================
function wrapArabicLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

// LAYER 1: Real Photographic Cotton Paper Surface (warm serene archival cream #F4EFE4)
function drawPaperLayer1Texture(
  ctx: CanvasRenderingContext2D,
  pattern: PaperPattern,
  w: number,
  h: number
) {
  ctx.fillStyle = pattern === 'parchment' ? '#F0E6D2' : '#F4EFE4';
  ctx.fillRect(0, 0, w, h);

  if (cachedCottonPaperImg) {
    ctx.save();
    ctx.globalAlpha = pattern === 'parchment' ? 0.34 : 0.24;
    ctx.drawImage(cachedCottonPaperImg, 0, 0, w, h);
    ctx.restore();
  }

  // Subtle calm warm-cream glaze matching user paper reference
  ctx.fillStyle =
    pattern === 'parchment' ? 'rgba(238, 224, 192, 0.32)' : 'rgba(244, 239, 228, 0.56)';
  ctx.fillRect(0, 0, w, h);
}

// LAYER 2: Pure Resolution-Independent Vector Ruling & Layout Guides
function drawPaperLayer2VectorLayout(
  ctx: CanvasRenderingContext2D,
  pattern: PaperPattern,
  w: number,
  h: number,
  topMargin = 110
) {
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  if (pattern === 'ruled') {
    ctx.strokeStyle = 'rgba(155, 145, 128, 0.38)';
    ctx.lineWidth = 1.05;
    for (let y = topMargin; y < h - 54; y += 30) {
      ctx.beginPath();
      ctx.moveTo(64, y + 0.5);
      ctx.lineTo(w - 52, y + 0.5);
      ctx.stroke();
    }
  } else if (pattern === 'dotted') {
    ctx.fillStyle = 'rgba(122, 106, 84, 0.32)';
    for (let y = topMargin; y < h - 42; y += 32) {
      for (let x = 54; x < w - 44; x += 32) {
        ctx.beginPath();
        ctx.arc(x, y, 1.45, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (pattern === 'grid') {
    ctx.strokeStyle = 'rgba(132, 115, 90, 0.2)';
    ctx.lineWidth = 0.9;
    for (let y = topMargin; y < h - 42; y += 34) {
      ctx.beginPath();
      ctx.moveTo(50, y);
      ctx.lineTo(w - 40, y);
      ctx.stroke();
    }
    for (let x = 50; x < w - 40; x += 34) {
      ctx.beginPath();
      ctx.moveTo(x, topMargin);
      ctx.lineTo(x, h - 42);
      ctx.stroke();
    }
  } else if (pattern === 'parchment') {
    const grad = ctx.createRadialGradient(w / 2, h / 2, w * 0.22, w / 2, h / 2, w * 0.72);
    grad.addColorStop(0, 'rgba(255,250,240,0)');
    grad.addColorStop(1, 'rgba(166,133,86,0.18)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(154, 118, 66, 0.34)';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(28, 28, w - 56, h - 56);
  }
  ctx.restore();
}

function drawPaperPattern(
  ctx: CanvasRenderingContext2D,
  pattern: PaperPattern,
  w: number,
  h: number,
  topMargin = 110
) {
  drawPaperLayer1Texture(ctx, pattern, w, h);
  drawPaperLayer2VectorLayout(ctx, pattern, w, h, topMargin);
}

export function createBookCoverTexture(
  material: CoverMaterial,
  title: string,
  subtitle: string,
  anisotropy: number
): THREE.CanvasTexture {
  const cfg = COVER_MATERIAL_HEX[material];
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 700;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = cfg.base;
  ctx.fillRect(0, 0, 512, 700);

  // Dishonored-inspired tactile patina, edge wear & aged bookcloth/leather shading
  const grad = ctx.createLinearGradient(0, 0, 512, 700);
  grad.addColorStop(0, 'rgba(255,244,225,0.09)');
  grad.addColorStop(0.48, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.24)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 700);

  const rand = mulberry32(title.length * 37 + material.charCodeAt(0) * 19);
  // Fine cloth/grain weave fibers + weathered organic scuffs
  for (let i = 0; i < 3600; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(rand() * 512, rand() * 700, 1 + rand() * 2.5, 1 + rand() * 2.5);
  }
  for (let i = 0; i < 18; i++) {
    const sx = rand() * 512;
    const sy = rand() * 700;
    const sr = 24 + rand() * 68;
    const scuff = ctx.createRadialGradient(sx, sy, 2, sx, sy, sr);
    scuff.addColorStop(0, rand() > 0.45 ? 'rgba(255,235,205,0.055)' : 'rgba(12,6,2,0.085)');
    scuff.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = scuff;
    ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
  }

  // Quarter-bound dark leather spine band + raised hinge crease (Dishonored dossier aesthetic)
  ctx.fillStyle = cfg.spine;
  ctx.fillRect(0, 0, 82, 700);
  const spineGrad = ctx.createLinearGradient(0, 0, 88, 0);
  spineGrad.addColorStop(0, 'rgba(0,0,0,0.34)');
  spineGrad.addColorStop(0.75, 'rgba(0,0,0,0.12)');
  spineGrad.addColorStop(0.92, 'rgba(0,0,0,0.44)');
  spineGrad.addColorStop(1, 'rgba(255,240,210,0.12)');
  ctx.fillStyle = spineGrad;
  ctx.fillRect(0, 0, 88, 700);

  // Subtle gold/blind-tooled vertical spine seam rule
  ctx.strokeStyle = cfg.foil;
  ctx.globalAlpha = 0.42;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(86, 22);
  ctx.lineTo(86, 678);
  ctx.stroke();

  // Subtle debossed ornate inner border frame
  ctx.strokeStyle = cfg.foil;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 2.2;
  ctx.strokeRect(102, 26, 384, 648);
  ctx.globalAlpha = 0.16;
  ctx.lineWidth = 1;
  ctx.strokeRect(110, 34, 368, 632);
  ctx.globalAlpha = 1;

  // Edge rubbing wear along outer fore-edge & top/bottom borders
  const edgeWear = ctx.createLinearGradient(485, 0, 512, 0);
  edgeWear.addColorStop(0, 'rgba(0,0,0,0)');
  edgeWear.addColorStop(0.75, 'rgba(245,228,198,0.11)');
  edgeWear.addColorStop(1, 'rgba(18,10,4,0.34)');
  ctx.fillStyle = edgeWear;
  ctx.fillRect(485, 0, 27, 700);

  // Vintage stitched archival title label plate (like Dishonored 2 field dossiers)
  ctx.save();
  ctx.fillStyle = 'rgba(244, 236, 218, 0.14)';
  ctx.strokeStyle = cfg.foil;
  ctx.globalAlpha = 0.52;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(138, 286, 312, 166, 8);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Quiet refined Arabic title inside the debossed plate
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = cfg.text;
  ctx.globalAlpha = 0.92;
  ctx.font = '700 31px Alexandria, Tajawal, sans-serif';
  const titleLines = wrapArabicLines(ctx, title, 286, 2);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, 294, 348 + idx * 44);
  });

  if (subtitle) {
    ctx.fillStyle = cfg.foil;
    ctx.globalAlpha = 0.8;
    ctx.font = '500 17px Tajawal, sans-serif';
    const subLines = wrapArabicLines(ctx, subtitle, 268, 2);
    subLines.forEach((line, idx) => {
      ctx.fillText(line, 294, 424 + idx * 26);
    });
  }
  ctx.globalAlpha = 1;

  return configureColorTexture(new THREE.CanvasTexture(canvas), anisotropy);
}

// Semi-translucent crinkled archival masking tape strip for corkboard cards & blueprints
export function createMaskingTapeTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 72;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(919);

  ctx.clearRect(0, 0, w, h);

  // Torn-edge polygon path
  ctx.beginPath();
  ctx.moveTo(8, 8);
  ctx.lineTo(w - 10, 7);
  for (let y = 12; y <= h - 10; y += 8) {
    ctx.lineTo(w - 6 - rand() * 9, y);
  }
  ctx.lineTo(w - 9, h - 8);
  ctx.lineTo(10, h - 7);
  for (let y = h - 12; y >= 10; y -= 8) {
    ctx.lineTo(5 + rand() * 9, y);
  }
  ctx.closePath();

  const tapeGrad = ctx.createLinearGradient(0, 0, w, h);
  tapeGrad.addColorStop(0, 'rgba(229, 217, 190, 0.82)');
  tapeGrad.addColorStop(0.5, 'rgba(238, 228, 204, 0.88)');
  tapeGrad.addColorStop(1, 'rgba(218, 204, 174, 0.8)');
  ctx.fillStyle = tapeGrad;
  ctx.fill();

  // Subtle crepe-paper wrinkles
  ctx.strokeStyle = 'rgba(130, 114, 86, 0.14)';
  ctx.lineWidth = 1;
  for (let x = 14; x < w - 14; x += 4) {
    ctx.beginPath();
    ctx.moveTo(x, 8);
    ctx.lineTo(x + (rand() - 0.5) * 4, h - 8);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

// Architectural Planning Blueprint & Checklist Sheet pinned on the corkboard (inspired by investigation board)
export function createBlueprintSheetTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Deep Prussian blueprint paper
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#1B365C');
  bg.addColorStop(1, '#122642');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Fine engineering grid
  ctx.strokeStyle = 'rgba(182, 214, 248, 0.14)';
  ctx.lineWidth = 1;
  for (let x = 24; x < w; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 24; y < h; y += 24) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Schematic milestone roadmap lines & geometric nodes
  ctx.strokeStyle = 'rgba(228, 242, 255, 0.78)';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  ctx.beginPath();
  ctx.arc(145, 205, 68, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(145, 205, 42, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeRect(255, 128, 200, 152);
  ctx.beginPath();
  ctx.moveTo(213, 205);
  ctx.lineTo(255, 205);
  ctx.moveTo(255, 178);
  ctx.lineTo(455, 178);
  ctx.moveTo(255, 228);
  ctx.lineTo(455, 228);
  ctx.stroke();

  // Red hand-drawn marker circle & arrow callout
  ctx.strokeStyle = '#D9433B';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(354, 202, 76, 36, -0.08, 0, Math.PI * 2);
  ctx.stroke();

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#E6F2FF';
  ctx.font = '700 22px Alexandria, Tajawal, sans-serif';
  ctx.fillText('مخطط مسار الصحيفة', w - 38, 66);
  ctx.fillStyle = 'rgba(210, 232, 255, 0.78)';
  ctx.font = '500 15px Tajawal, sans-serif';
  ctx.fillText('توزيع الأهداف · المسارات الزمنية · الأولويات', w - 38, 94);

  return configureColorTexture(new THREE.CanvasTexture(canvas), anisotropy);
}

export function drawCalendarToCanvas(
  canvas: HTMLCanvasElement,
  state: SahifaState,
  viewYear: number,
  viewMonth: number,
  selectedDate: string
) {
  const ctx = canvas.getContext('2d')!;
  const w = 1024;
  const h = 1024;
  ctx.save();
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  const todayIso = getTodayIso();

  drawPaperPattern(ctx, state.preferences.calendarPaper, w, h, 148);

  const topShadow = ctx.createLinearGradient(0, 0, 0, 44);
  topShadow.addColorStop(0, 'rgba(38, 26, 16, 0.2)');
  topShadow.addColorStop(1, 'rgba(38, 26, 16, 0)');
  ctx.fillStyle = topShadow;
  ctx.fillRect(0, 0, w, 44);

  ctx.strokeStyle = 'rgba(130, 112, 84, 0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 22, w - 48, h - 44);

  const monthDate = new Date(viewYear, viewMonth, 1);
  const monthTitle = monthDate.toLocaleDateString('ar-SA', { month: 'long', year: 'numeric' });
  const hijriMeta = formatSahifaDate(new Date(viewYear, viewMonth, 15));

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#1E5631';
  ctx.font = '700 40px Alexandria, Tajawal, sans-serif';
  ctx.fillText(monthTitle, w - 54, 86);

  ctx.fillStyle = '#7A6F5E';
  ctx.font = '500 20px Tajawal, sans-serif';
  ctx.fillText(hijriMeta.hijri, w - 54, 118);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#8A7B64';
  ctx.font = '600 18px Alexandria, sans-serif';
  ctx.fillText('صحيفة رقيم', 56, 86);
  const activeCount = state.books.filter((b) => b.activeOnCalendar).length;
  ctx.fillStyle = '#6B6256';
  ctx.font = '500 16px Tajawal, sans-serif';
  ctx.fillText(`${activeCount} خطط نشطة`, 56, 114);

  ctx.strokeStyle = 'rgba(30, 86, 49, 0.24)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(48, 138);
  ctx.lineTo(w - 48, 138);
  ctx.stroke();

  const weekdays = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const gridLeft = 48;
  const gridRight = w - 48;
  const gridTop = 182;
  const gridBottom = h - 48;
  const colW = (gridRight - gridLeft) / 7;

  ctx.textAlign = 'center';
  ctx.font = '700 18px Alexandria, Tajawal, sans-serif';
  for (let c = 0; c < 7; c++) {
    const xCenter = gridRight - (c + 0.5) * colW;
    ctx.fillStyle = c === 5 ? '#1E5631' : '#5D5549';
    ctx.fillText(weekdays[c], xCenter, 166);
  }

  const firstOfMonth = new Date(viewYear, viewMonth, 1);
  const startDow = firstOfMonth.getDay();
  const startCellDate = new Date(viewYear, viewMonth, 1 - startDow);
  const rows = 6;
  const rowH = (gridBottom - gridTop) / rows;
  const activeBooks = state.books.filter((b) => b.activeOnCalendar);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < 7; c++) {
      const idx = r * 7 + c;
      const cellDate = new Date(startCellDate);
      cellDate.setDate(startCellDate.getDate() + idx);
      const iso = dateToIso(cellDate);
      const inMonth = cellDate.getMonth() === viewMonth;
      const isToday = iso === todayIso;
      const isSelected = iso === selectedDate;

      const x = gridRight - (c + 1) * colW;
      const y = gridTop + r * rowH;

      if (isSelected) {
        ctx.fillStyle = 'rgba(30, 86, 49, 0.11)';
        ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
      } else if (!inMonth) {
        ctx.fillStyle = 'rgba(130, 118, 98, 0.05)';
        ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
      }

      ctx.strokeStyle = 'rgba(148, 134, 110, 0.26)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, colW, rowH);

      const dayNum = cellDate.getDate();
      if (isToday) {
        ctx.fillStyle = '#1E5631';
        ctx.beginPath();
        ctx.arc(x + colW - 22, y + 20, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
      } else {
        ctx.fillStyle = inMonth ? '#2B2620' : '#AAA091';
      }
      ctx.textAlign = 'center';
      ctx.font = isToday ? '700 15px Alexandria, sans-serif' : '600 15px Alexandria, sans-serif';
      ctx.fillText(String(dayNum), x + colW - 22, y + 25);

      let slot = 0;
      for (const book of activeBooks) {
        if (slot >= 3) break;
        const diff = diffDaysIso(book.startDate, iso);
        if (diff >= 0 && diff < book.durationDays) {
          const barY = y + 38 + slot * 16;
          if (barY + 12 < y + rowH - 3) {
            ctx.fillStyle = PLAN_ACCENT_HEX[book.accentColor] || '#1E5631';
            ctx.fillRect(x + 6, barY, colW - 12, 12);
            if (diff === 0 || c === 0) {
              ctx.fillStyle = '#FFFFFF';
              ctx.textAlign = 'right';
              ctx.font = '600 10px Tajawal, sans-serif';
              const shortName = book.name.length > 13 ? `${book.name.slice(0, 12)}…` : book.name;
              ctx.fillText(shortName, x + colW - 10, barY + 9.5);
            }
          }
          slot++;
        }
      }
    }
  }
  ctx.restore();
}

// Exact shared binder ring geometry coordinates so punched paper holes align to the sub-millimeter with the 3D chrome torus rings!
export const BINDER_RING_ZS = [-0.47, -0.35, -0.23, 0.23, 0.35, 0.47] as const;
export const BINDER_PAD_W = 0.88;
export const BINDER_PAD_D = 1.28;
export const BINDER_HOLE_U = 0.056; // Exact U coordinate where each chrome ring pierces the arched cotton page

export function drawBinderPageToCanvas(
  canvas: HTMLCanvasElement,
  book: SahifaBook,
  selectedDate: string
) {
  const ctx = canvas.getContext('2d')!;
  // Logical vector coordinate space (640x928) scaled crisply to any dynamic 2x Texel-Density canvas size!
  const w = 640;
  const h = 928;
  ctx.save();
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);

  const diff = diffDaysIso(book.startDate, selectedDate);
  const dayIndex = Math.max(1, Math.min(book.durationDays, diff >= 0 ? diff + 1 : 1));
  const entry = book.pages[dayIndex];
  const dateIso = entry?.dateIso || addDaysIso(book.startDate, dayIndex - 1);
  const dateMeta = formatSahifaDate(isoToDate(dateIso));
  const accent = PLAN_ACCENT_HEX[book.accentColor] || '#1E5631';

  drawPaperPattern(ctx, book.paperPattern, w, h, 165);

  const gutter = ctx.createLinearGradient(0, 0, 48, 0);
  gutter.addColorStop(0, 'rgba(32, 20, 10, 0.26)');
  gutter.addColorStop(0.55, 'rgba(32, 20, 10, 0.07)');
  gutter.addColorStop(1, 'rgba(32, 20, 10, 0)');
  ctx.fillStyle = gutter;
  ctx.fillRect(0, 0, 48, h);

  // Mathematically exact punched ring holes matching BINDER_RING_ZS on BINDER_PAD_D!
  const holeX = BINDER_HOLE_U * w;
  for (const rz of BINDER_RING_ZS) {
    const holeV = (rz + BINDER_PAD_D * 0.5) / BINDER_PAD_D;
    const hy = holeV * h;

    // Subtle recessed paper bevel shadow around punched hole
    ctx.fillStyle = 'rgba(42, 26, 14, 0.24)';
    ctx.beginPath();
    ctx.arc(holeX - 1.2, hy + 1.2, 12.2, 0, Math.PI * 2);
    ctx.fill();

    // Crisp dark hole opening passing through stack
    ctx.fillStyle = '#23140A';
    ctx.beginPath();
    ctx.arc(holeX, hy, 10.6, 0, Math.PI * 2);
    ctx.fill();

    // Tiny rim highlight on right paper edge of hole
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.48)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(holeX, hy, 10.9, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
  }

  // LAYER 3: Pure Vector Ink & Arabic Typography (multiply blend, generous margins so zero text clips!)
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';

  const rightPad = w - 52;
  const maxTextW = w - 138;

  ctx.fillStyle = accent;
  ctx.fillRect(rightPad - 6, 48, 7, 50);

  ctx.fillStyle = '#1E1B18';
  ctx.font = '700 29px Alexandria, Tajawal, sans-serif';
  const titleLines = wrapArabicLines(ctx, book.name, maxTextW - 18, 1);
  ctx.fillText(titleLines[0] || book.name, rightPad - 22, 78);

  ctx.fillStyle = '#756C5E';
  ctx.font = '500 17px Tajawal, sans-serif';
  ctx.fillText(`اليوم ${dayIndex} من ${book.durationDays} · ${dateMeta.hijri}`, rightPad - 22, 106);

  ctx.strokeStyle = 'rgba(130, 112, 84, 0.26)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(74, 132);
  ctx.lineTo(rightPad, 132);
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.font = '700 20px Alexandria, sans-serif';
  ctx.fillText('مهام وأوراد اليوم', rightPad, 170);

  const completedIds = entry?.completedTaskIds || [];
  book.tasks.slice(0, 4).forEach((task, idx) => {
    const y = 218 + idx * 54;
    const done = completedIds.includes(task.id);

    ctx.strokeStyle = done ? accent : '#9A8E7A';
    ctx.fillStyle = done ? accent : 'transparent';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.roundRect(rightPad - 24, y - 19, 22, 22, 5);
    ctx.fill();
    ctx.stroke();

    if (done) {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(rightPad - 19, y - 8);
      ctx.lineTo(rightPad - 14, y - 3);
      ctx.lineTo(rightPad - 6, y - 13);
      ctx.stroke();
    }

    ctx.fillStyle = done ? '#8A8070' : '#24201B';
    ctx.font = '500 19px Tajawal, sans-serif';
    const taskLines = wrapArabicLines(ctx, task.title, maxTextW - 36, 1);
    ctx.fillText(taskLines[0] || task.title, rightPad - 36, y - 2);
  });

  const noteTop = 462;
  ctx.strokeStyle = 'rgba(130, 112, 84, 0.22)';
  ctx.beginPath();
  ctx.moveTo(74, noteTop);
  ctx.lineTo(rightPad, noteTop);
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.font = '700 19px Alexandria, sans-serif';
  ctx.fillText('تدوين اليوم', rightPad, noteTop + 36);

  const noteText =
    entry?.note?.trim() || 'انقر على الدفتر لتقليب الأوراق وتدوين ملاحظاتك اليومية بهدوء.';
  ctx.fillStyle = entry?.note?.trim() ? '#26221C' : '#857B6C';
  ctx.font = '500 20px Amiri, Tajawal, serif';
  const lines = wrapArabicLines(ctx, noteText, maxTextW, 6);
  lines.forEach((line, idx) => {
    ctx.fillText(line, rightPad, noteTop + 78 + idx * 40);
  });

  ctx.fillStyle = '#8A7F6E';
  ctx.font = '500 14px Tajawal, sans-serif';
  ctx.fillText(book.hashtags.slice(0, 3).join('  '), rightPad, h - 38);
  ctx.restore(); // end Layer 3 multiply ink
  ctx.restore(); // end logical vector transform
}

/**
 * Generates a clean reverse-side warm cream ruled sheet texture (for the back face of turning pages
 * so flipped pages NEVER show mirrored front-side Arabic text!).
 */
export function createReverseRuledPaperTexture(anisotropy: number, withPunchHoles = false): THREE.CanvasTexture {
  const w = 512;
  const h = 740;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F4EFE4';
  ctx.fillRect(0, 0, w, h);

  // Subtle spine gutter shadow along u=0 (which sits at the spine/rings on the turning page mesh!)
  const gutter = ctx.createLinearGradient(0, 0, 44, 0);
  gutter.addColorStop(0, 'rgba(38, 28, 18, 0.2)');
  gutter.addColorStop(0.5, 'rgba(38, 28, 18, 0.04)');
  gutter.addColorStop(1, 'rgba(38, 28, 18, 0)');
  ctx.fillStyle = gutter;
  ctx.fillRect(0, 0, 44, h);

  // Clean horizontal ruled lines
  ctx.strokeStyle = 'rgba(155, 145, 128, 0.38)';
  ctx.lineWidth = 1.0;
  for (let y = 78; y <= h - 62; y += 26) {
    ctx.beginPath();
    ctx.moveTo(58, y + 0.5);
    ctx.lineTo(w - 46, y + 0.5);
    ctx.stroke();
  }

  if (withPunchHoles) {
    const holeX = BINDER_HOLE_U * w;
    for (const rz of BINDER_RING_ZS) {
      const holeV = (rz + BINDER_PAD_D * 0.5) / BINDER_PAD_D;
      const hy = holeV * h;
      ctx.fillStyle = '#23140A';
      ctx.beginPath();
      ctx.arc(holeX, hy, 8.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return configureColorTexture(new THREE.CanvasTexture(canvas), anisotropy);
}

export function createWallCardTexture(card: WallBoardCard, anisotropy: number): THREE.CanvasTexture {
  const pal = WALL_CARD_PALETTE[card.color] || WALL_CARD_PALETTE.cream;
  const canvas = document.createElement('canvas');
  canvas.width = 420;
  canvas.height = 300;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, 420, 300);

  ctx.fillStyle = pal.accent;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(0, 0, 420, 12);
  ctx.globalAlpha = 1;

  ctx.strokeStyle = pal.border;
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 20, 400, 270);

  ctx.strokeStyle = 'rgba(110, 95, 74, 0.14)';
  ctx.lineWidth = 1.5;
  for (let y = 128; y < 270; y += 36) {
    ctx.beginPath();
    ctx.moveTo(26, y);
    ctx.lineTo(394, y);
    ctx.stroke();
  }

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';

  ctx.fillStyle = pal.accent;
  ctx.font = '700 28px Alexandria, Tajawal, sans-serif';
  ctx.fillText(card.title, 390, 82);

  ctx.fillStyle = pal.ink;
  ctx.font = '500 22px Tajawal, sans-serif';
  const lines = wrapArabicLines(ctx, card.body, 360, 4);
  lines.forEach((line, idx) => {
    ctx.fillText(line, 390, 124 + idx * 36);
  });

  return configureColorTexture(new THREE.CanvasTexture(canvas), anisotropy);
}
