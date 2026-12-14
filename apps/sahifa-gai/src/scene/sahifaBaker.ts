import * as THREE from 'three';
import type { StudioLightingPreset } from '../types/sahifa';

// =========================================================================
// 1. CUSTOM STUDIO SOFTBOX HDRI ENVIRONMENT (For Photographic Brass, Chrome & Wood Reflections)
// =========================================================================
export function createStudioHDRIEnvironment(
  renderer: THREE.WebGLRenderer,
  preset: StudioLightingPreset
): THREE.WebGLRenderTarget {
  const envScene = new THREE.Scene();

  const isEvening = preset === 'evening';
  const isGolden = preset === 'golden';

  // Warm natural interior study room cyclorama base (soft room shade without crushed blacks!)
  const domeMat = new THREE.MeshBasicMaterial({
    color: isEvening ? 0x161311 : isGolden ? 0x42352a : 0x4a4540,
    side: THREE.BackSide,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(18, 24, 16), domeMat);
  envScene.add(dome);

  // Studio Floor Bounce Card (warm wood bounce lifting book undersides softly)
  const floorBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.MeshBasicMaterial({
      color: isEvening ? 0x261e17 : 0x8a725a,
      side: THREE.DoubleSide,
    })
  );
  floorBounce.rotation.x = Math.PI / 2;
  floorBounce.position.y = -4;
  envScene.add(floorBounce);

  // Soft Right-Side Bedroom Window Softbox (natural directional light + gentle satin highlights)
  const windowSoftbox = new THREE.Mesh(
    new THREE.PlaneGeometry(11.5, 8.2),
    new THREE.MeshBasicMaterial({
      color: isEvening
        ? new THREE.Color(2.2, 1.4, 0.72)
        : isGolden
          ? new THREE.Color(5.0, 3.3, 1.75)
          : new THREE.Color(5.2, 4.7, 3.95),
      side: THREE.DoubleSide,
    })
  );
  windowSoftbox.position.set(8.6, 4.8, 2.2);
  windowSoftbox.lookAt(0, 0, 0);
  envScene.add(windowSoftbox);

  // Gentle Overhead Diffused Ceiling Fill (keeps metal & leather highlights smooth and balanced)
  const topStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(9.5, 3.5),
    new THREE.MeshBasicMaterial({
      color: isEvening
        ? new THREE.Color(0.95, 0.72, 0.48)
        : new THREE.Color(2.4, 2.28, 2.1),
      side: THREE.DoubleSide,
    })
  );
  topStrip.position.set(1.4, 9.6, 1.2);
  topStrip.lookAt(0, 0, 0);
  envScene.add(topStrip);

  // Soft Cool-Warm Room Bounce on Left (prevents dark black shadows on left-side books!)
  const coolFill = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 7.5),
    new THREE.MeshBasicMaterial({
      color: isEvening
        ? new THREE.Color(0.32, 0.36, 0.48)
        : new THREE.Color(1.15, 1.22, 1.32),
      side: THREE.DoubleSide,
    })
  );
  coolFill.position.set(-9.2, 4.2, 2.5);
  coolFill.lookAt(0, 0, 0);
  envScene.add(coolFill);

  // Warm Golden Low Reflector near Brass Lamp
  const goldBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(5.5, 4.5),
    new THREE.MeshBasicMaterial({
      color: isEvening
        ? new THREE.Color(3.4, 2.05, 0.95)
        : new THREE.Color(2.6, 2.0, 1.25),
      side: THREE.DoubleSide,
    })
  );
  goldBounce.position.set(7.4, 1.4, -2.0);
  goldBounce.lookAt(0, 0, 0);
  envScene.add(goldBounce);

  // Soft Neutral Room Wall behind camera (gentle contrast, NEVER pitch black!)
  const negFill = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 10),
    new THREE.MeshBasicMaterial({ color: isEvening ? 0x141210 : 0x3b352f, side: THREE.DoubleSide })
  );
  negFill.position.set(-3.5, 2.5, 9.2);
  negFill.lookAt(0, 0, 0);
  envScene.add(negFill);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();

  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      (obj.material as THREE.Material).dispose();
    }
  });

  return envRT;
}

// =========================================================================
// 2. BAKED DESK GLOBAL ILLUMINATION, CONTACT AO & SUNLIGHT BLOOM LIGHTMAP
// =========================================================================
// Maps world desk XZ (deskW = 8.4, deskD = 3.35, center z = 0.12) into a 1024x512 baked lightmap!
export interface DeskOccluderSpec {
  x: number;
  z: number;
  w: number;
  d: number;
  rotY?: number;
  elevation?: number; // taller objects cast slightly longer soft penumbra shadows to the left
  shape?: 'rect' | 'circle';
}

export interface BakedDeskMaps {
  aoMap: THREE.CanvasTexture;
  lightMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function bakeDeskLightingMaps(
  deskW: number,
  deskD: number,
  deskCenterZ: number,
  preset: StudioLightingPreset,
  lampOn: boolean,
  occluders: DeskOccluderSpec[],
  anisotropy: number
): BakedDeskMaps {
  const cw = 1024;
  const ch = 512;
  const isEvening = preset === 'evening';
  const isGolden = preset === 'golden';

  const toU = (wx: number) => ((wx + deskW / 2) / deskW) * cw;
  const toV = (wz: number) => ((wz - (deskCenterZ - deskD / 2)) / deskD) * ch;
  const scaleX = cw / deskW;
  const scaleZ = ch / deskD;

  // --- MAP A: BAKED AMBIENT OCCLUSION + MULTI-LAYER SOFT DIRECTIONAL CAST SHADOWS ---
  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = cw;
  aoCanvas.height = ch;
  const aoCtx = aoCanvas.getContext('2d')!;

  aoCtx.fillStyle = '#FFFFFF';
  aoCtx.fillRect(0, 0, cw, ch);

  // Soft translucent bedroom room gradient (natural daylight falloff, NEVER pitch black!)
  const roomFalloff = aoCtx.createLinearGradient(0, ch * 0.12, cw * 0.78, ch * 0.78);
  roomFalloff.addColorStop(0, isEvening ? 'rgba(32, 28, 26, 0.44)' : 'rgba(64, 58, 52, 0.24)');
  roomFalloff.addColorStop(0.38, isEvening ? 'rgba(34, 30, 28, 0.26)' : 'rgba(66, 60, 54, 0.12)');
  roomFalloff.addColorStop(0.72, 'rgba(60, 54, 48, 0.03)');
  roomFalloff.addColorStop(1, 'rgba(60, 54, 48, 0)');
  aoCtx.fillStyle = roomFalloff;
  aoCtx.fillRect(0, 0, cw, ch);

  // Soft rear wall & overhanging walnut-ledge ambient shadow along back of desk
  const rearAO = aoCtx.createLinearGradient(0, 0, 0, ch * 0.34);
  rearAO.addColorStop(0, 'rgba(56, 46, 38, 0.36)');
  rearAO.addColorStop(0.45, 'rgba(58, 48, 40, 0.14)');
  rearAO.addColorStop(1, 'rgba(58, 48, 40, 0)');
  aoCtx.fillStyle = rearAO;
  aoCtx.fillRect(0, 0, cw, ch * 0.34);

  // Gentle front edge depth falloff
  const frontAO = aoCtx.createLinearGradient(0, ch * 0.86, 0, ch);
  frontAO.addColorStop(0, 'rgba(52, 42, 34, 0)');
  frontAO.addColorStop(1, 'rgba(52, 42, 34, 0.18)');
  aoCtx.fillStyle = frontAO;
  aoCtx.fillRect(0, ch * 0.86, cw, ch * 0.14);

  // Translucent soft ambient contact shadows under desk objects (NEVER solid black!)
  for (const occ of occluders) {
    const cx = toU(occ.x);
    const cy = toV(occ.z);
    const rw = occ.w * scaleX;
    const rd = occ.d * scaleZ;
    const elev = occ.elevation ?? 0.1;

    // Soft feathered translucent directional penumbra
    aoCtx.save();
    aoCtx.translate(cx - elev * 95, cy + elev * 24);
    aoCtx.rotate(-(occ.rotY || 0));
    aoCtx.filter = `blur(${Math.round(18 + elev * 40)}px)`;
    aoCtx.fillStyle = 'rgba(62, 50, 40, 0.18)';
    if (occ.shape === 'circle') {
      aoCtx.beginPath();
      aoCtx.ellipse(0, 0, rw * 0.56, rd * 0.54, 0, 0, Math.PI * 2);
      aoCtx.fill();
    } else {
      aoCtx.beginPath();
      aoCtx.roundRect(-rw / 2, -rd / 2, rw, rd, 12);
      aoCtx.fill();
    }
    aoCtx.restore();

    // Delicate semi-transparent contact occlusion directly beneath object edge
    aoCtx.save();
    aoCtx.translate(cx - elev * 16, cy + elev * 5);
    aoCtx.rotate(-(occ.rotY || 0));
    aoCtx.filter = 'blur(7px)';
    aoCtx.fillStyle = 'rgba(54, 42, 34, 0.28)';
    if (occ.shape === 'circle') {
      aoCtx.beginPath();
      aoCtx.ellipse(0, 0, rw * 0.49, rd * 0.49, 0, 0, Math.PI * 2);
      aoCtx.fill();
    } else {
      aoCtx.beginPath();
      aoCtx.roundRect(-rw / 2, -rd / 2, rw, rd, 8);
      aoCtx.fill();
    }
    aoCtx.restore();
  }

  const aoMap = new THREE.CanvasTexture(aoCanvas);
  aoMap.channel = 1;
  aoMap.anisotropy = Math.max(1, anisotropy);
  aoMap.needsUpdate = true;

  // --- MAP B: BAKED GLOBAL ILLUMINATION + DIAGONAL BEDROOM WINDOW SUN-SHAFT ---
  const lmCanvas = document.createElement('canvas');
  lmCanvas.width = cw;
  lmCanvas.height = ch;
  const lmCtx = lmCanvas.getContext('2d')!;

  // Rich interior shadow-to-light gradient (even morning has cool bedroom shade on the left!)
  const baseGrad = lmCtx.createLinearGradient(0, 0, cw, ch * 0.65);
  if (isEvening) {
    baseGrad.addColorStop(0, '#090808');
    baseGrad.addColorStop(0.55, '#16110C');
    baseGrad.addColorStop(1, '#3E2A17');
  } else if (isGolden) {
    baseGrad.addColorStop(0, '#1B1613');
    baseGrad.addColorStop(0.48, '#3D2C1D');
    baseGrad.addColorStop(0.82, '#8A5E35');
    baseGrad.addColorStop(1, '#BA844E');
  } else {
    baseGrad.addColorStop(0, '#1C1E23');
    baseGrad.addColorStop(0.45, '#353433');
    baseGrad.addColorStop(0.78, '#7A7062');
    baseGrad.addColorStop(1, '#B3A28A');
  }
  lmCtx.fillStyle = baseGrad;
  lmCtx.fillRect(0, 0, cw, ch);

  // Diagonal Bedroom Window Sunbeam Shafts with Soft Window-Mullion Shadow Bands!
  if (!isEvening) {
    lmCtx.save();
    lmCtx.globalCompositeOperation = 'screen';
    lmCtx.translate(cw * 0.72, ch * 0.48);
    lmCtx.rotate(-0.32);
    lmCtx.filter = 'blur(26px)';

    // Primary diagonal sunbeam pane across right wood, ribbed folio & center-right binder
    const pane1 = lmCtx.createLinearGradient(-220, -240, 260, 240);
    pane1.addColorStop(0, 'rgba(255, 244, 222, 0)');
    pane1.addColorStop(0.28, isGolden ? 'rgba(255, 206, 138, 0.58)' : 'rgba(255, 244, 224, 0.68)');
    pane1.addColorStop(0.62, isGolden ? 'rgba(255, 214, 152, 0.76)' : 'rgba(255, 248, 232, 0.82)');
    pane1.addColorStop(1, 'rgba(255, 244, 222, 0.14)');
    lmCtx.fillStyle = pane1;
    lmCtx.fillRect(-160, -220, 460, 210);

    // Secondary lower window pane separated by soft window-mullion shadow gap!
    lmCtx.fillRect(-110, 42, 430, 195);
    lmCtx.restore();
  }

  // Warm right-side studio window & brass dome lamp focused sunlight pool
  const sunX = toU(2.85);
  const sunY = toV(0.42);
  const sunRad = cw * 0.38;
  const sunBloom = lmCtx.createRadialGradient(sunX, sunY, cw * 0.015, sunX, sunY, sunRad);
  if (isEvening) {
    sunBloom.addColorStop(0, lampOn ? 'rgba(255, 196, 118, 0.96)' : 'rgba(255, 185, 110, 0.22)');
    sunBloom.addColorStop(0.42, lampOn ? 'rgba(255, 162, 78, 0.42)' : 'rgba(255, 165, 85, 0.06)');
    sunBloom.addColorStop(1, 'rgba(255, 160, 80, 0)');
  } else if (isGolden) {
    sunBloom.addColorStop(0, 'rgba(255, 216, 154, 0.88)');
    sunBloom.addColorStop(0.48, 'rgba(255, 190, 120, 0.34)');
    sunBloom.addColorStop(1, 'rgba(255, 185, 115, 0)');
  } else {
    sunBloom.addColorStop(0, 'rgba(255, 246, 226, 0.86)');
    sunBloom.addColorStop(0.46, 'rgba(255, 238, 210, 0.36)');
    sunBloom.addColorStop(1, 'rgba(255, 232, 200, 0)');
  }
  lmCtx.save();
  lmCtx.globalCompositeOperation = 'screen';
  lmCtx.fillStyle = sunBloom;
  lmCtx.fillRect(0, 0, cw, ch);
  lmCtx.restore();

  // Mask out baked sunlight underneath occluders so directional shadows stay dark & crisp even inside the sunbeam!
  for (const occ of occluders) {
    const cx = toU(occ.x);
    const cy = toV(occ.z);
    const rw = occ.w * scaleX;
    const rd = occ.d * scaleZ;
    const elev = occ.elevation ?? 0.1;

    lmCtx.save();
    lmCtx.translate(cx - elev * 88, cy + elev * 22);
    lmCtx.rotate(-(occ.rotY || 0));
    lmCtx.filter = 'blur(13px)';
    lmCtx.fillStyle = 'rgba(0, 0, 0, 0.74)';
    if (occ.shape === 'circle') {
      lmCtx.beginPath();
      lmCtx.ellipse(0, 0, rw * 0.5, rd * 0.5, 0, 0, Math.PI * 2);
      lmCtx.fill();
    } else {
      lmCtx.beginPath();
      lmCtx.roundRect(-rw / 2, -rd / 2, rw, rd, 8);
      lmCtx.fill();
    }
    lmCtx.restore();
  }

  const lightMap = new THREE.CanvasTexture(lmCanvas);
  lightMap.channel = 1;
  lightMap.colorSpace = THREE.SRGBColorSpace;
  lightMap.anisotropy = Math.max(1, anisotropy);
  lightMap.needsUpdate = true;

  return {
    aoMap,
    lightMap,
    dispose() {
      aoMap.dispose();
      lightMap.dispose();
    },
  };
}

// =========================================================================
// 3. BAKED STUDIO PLASTER WALL LIGHTMAP (Casts Soft Corkboard & Walnut Ledge Shadow!)
// =========================================================================
export function bakePlasterWallTexture(
  isEvening: boolean,
  anisotropy: number
): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Clean luminous architectural white plaster wall (soft warm-white studio gradient)
  const wallGrad = ctx.createLinearGradient(0, 0, w, h * 0.72);
  if (isEvening) {
    wallGrad.addColorStop(0, '#2C2A28');
    wallGrad.addColorStop(0.55, '#3E3B38');
    wallGrad.addColorStop(1, '#585046');
  } else {
    wallGrad.addColorStop(0, '#EFEFEF');
    wallGrad.addColorStop(0.35, '#F6F6F4');
    wallGrad.addColorStop(0.72, '#FCFCFA');
    wallGrad.addColorStop(1, '#FFFFFF');
  }
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle soft translucent shadow beneath corkboard & walnut ledge (never dark or muddy!)
  ctx.save();
  ctx.filter = 'blur(24px)';
  ctx.fillStyle = isEvening ? 'rgba(18, 15, 12, 0.42)' : 'rgba(120, 114, 108, 0.14)';
  ctx.fillRect(w * 0.24, h * 0.4, w * 0.47, h * 0.27);
  ctx.restore();

  // Gentle crisp morning daylight wash across the right side of the white wall
  if (!isEvening) {
    ctx.save();
    ctx.translate(w * 0.8, h * 0.36);
    ctx.rotate(-0.34);
    ctx.filter = 'blur(22px)';
    const streak = ctx.createLinearGradient(-140, 0, 180, 0);
    streak.addColorStop(0, 'rgba(255, 255, 255, 0)');
    streak.addColorStop(0.45, 'rgba(255, 254, 250, 0.55)');
    streak.addColorStop(1, 'rgba(255, 253, 246, 0.18)');
    ctx.fillStyle = streak;
    ctx.fillRect(-140, -240, 320, 480);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

// =========================================================================
// 4. BAKED RECESSED CORKBOARD FRAME AO MAP
// =========================================================================
export function bakeCorkboardAOTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);

  // Inner recessed shadow cast by the dark walnut frame & right-side directional light
  const topShadow = ctx.createLinearGradient(0, 0, 0, 42);
  topShadow.addColorStop(0, 'rgba(58, 38, 22, 0.52)');
  topShadow.addColorStop(1, 'rgba(58, 38, 22, 0)');
  ctx.fillStyle = topShadow;
  ctx.fillRect(0, 0, w, 42);

  const botShadow = ctx.createLinearGradient(0, h - 38, 0, h);
  botShadow.addColorStop(0, 'rgba(58, 38, 22, 0)');
  botShadow.addColorStop(1, 'rgba(58, 38, 22, 0.45)');
  ctx.fillStyle = botShadow;
  ctx.fillRect(0, h - 38, w, 38);

  const rightShadow = ctx.createLinearGradient(w - 46, 0, w, 0);
  rightShadow.addColorStop(0, 'rgba(58, 38, 22, 0)');
  rightShadow.addColorStop(1, 'rgba(58, 38, 22, 0.52)');
  ctx.fillStyle = rightShadow;
  ctx.fillRect(w - 46, 0, 46, h);

  const leftShadow = ctx.createLinearGradient(0, 0, 26, 0);
  leftShadow.addColorStop(0, 'rgba(58, 38, 22, 0.3)');
  leftShadow.addColorStop(1, 'rgba(58, 38, 22, 0)');
  ctx.fillStyle = leftShadow;
  ctx.fillRect(0, 0, 26, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

// =========================================================================
// 5. MICRO-STRIATED REAL PAPER PAGE-STACK EDGE TEXTURE (For Books & Notepads)
// =========================================================================
export function createPageStackEdgeTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F3EEE3';
  ctx.fillRect(0, 0, w, h);

  // Fine horizontal layered paper sheet edges with micro-shadows between signatures
  for (let y = 0; y < h; y += 3) {
    const shade = (y % 18 === 0) ? 0.14 : (y % 6 === 0) ? 0.08 : 0.035;
    ctx.fillStyle = `rgba(98, 82, 62, ${shade})`;
    ctx.fillRect(0, y, w, 1);
  }

  // Subtle top & bottom cover overhang shadow on the page block
  const topAO = ctx.createLinearGradient(0, 0, 0, 26);
  topAO.addColorStop(0, 'rgba(42, 30, 18, 0.34)');
  topAO.addColorStop(1, 'rgba(42, 30, 18, 0)');
  ctx.fillStyle = topAO;
  ctx.fillRect(0, 0, w, 26);

  const botAO = ctx.createLinearGradient(0, h - 22, 0, h);
  botAO.addColorStop(0, 'rgba(42, 30, 18, 0)');
  botAO.addColorStop(1, 'rgba(42, 30, 18, 0.28)');
  ctx.fillStyle = botAO;
  ctx.fillRect(0, h - 22, w, 22);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}
