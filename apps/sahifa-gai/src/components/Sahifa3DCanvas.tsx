import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type {
  CameraPresetId,
  SahifaBook,
  SahifaState,
  StudioLightingPreset,
} from '../types/sahifa';
import {
  buildSahifaStudioScene,
  type BookEdgeActionResult,
  type ClickZone,
  type InteractiveMeta,
  type SahifaStudioHandles,
} from '../scene/sahifaSceneBuilder';
import { createStudioHDRIEnvironment } from '../scene/sahifaBaker';
import { createLightStudio } from '../scene/light-studio.js';
import { MAX_DESK_BOOKS } from '../data/sahifaData';

// Gentle Subtle Vignette (zero harsh darkening, preserves natural room atmosphere)
const StudioVignetteShader = {
  uniforms: {
    tDiffuse: { value: null },
    offset: { value: 0.14 },
    darkness: { value: 0.16 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float offset;
    uniform float darkness;
    varying vec2 vUv;
    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec2 uv = (vUv - vec2(0.5)) * vec2(1.0 + offset);
      float vig = clamp(1.0 - dot(uv, uv) * darkness, 0.0, 1.0);
      gl_FragColor = vec4(texel.rgb * vig, texel.a);
    }
  `,
};

function detectIPadOrMobile(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return (
    /iPad|iPhone|iPod|Android|Mobile/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export interface PageFlipRequest {
  nonce: number;
  direction: 1 | -1;
  target: 'binder' | string;
}

export interface SheetStatusEvent {
  target: 'binder' | string;
  sheet: number;
  total: number;
  action: BookEdgeActionResult['action'];
}

export interface DeskBookDragState {
  active: boolean;
  bookId: string | null;
  clientX: number;
  clientY: number;
}

/** A paper, note, sticker or photo frame lying on the desk. Frames: slots are the windows of the picture,
 *  slotsUrl the mask that says which pixels belong to each, photos the picture put in each (data URL) or null. */
export interface DeskItemInput {
  id: string; url: string; width: number; x: number; z: number; rot: number; layer: number;
  slotsUrl?: string;
  slots?: { cx: number; cy: number; w: number; h: number; angle: number; fill: string }[];
  photos?: (string | null)[];
}

export interface SahifaCanvasBridge {
  projectClientToDesk: (clientX: number, clientY: number) => { x: number; z: number } | null;
  setPendingBookDropPos: (bookId: string, worldX: number, worldZ: number) => void;
  /** «محرر الإضاءة»: shows or hides Lama's light studio panel; returns whether it is now shown */
  toggleLightEditor?: () => boolean;
  /** «إضافة» › ملاحظات: lays exactly this list of paper notes on the desk (adds the new ones, removes the missing ones) */
  setDeskNotes?: (notes: DeskItemInput[]) => void;
}

interface Sahifa3DCanvasProps {
  state: SahifaState;
  activeBook: SahifaBook;
  viewYear: number;
  viewMonth: number;
  selectedDate: string;
  cameraPreset: CameraPresetId;
  cameraRequestNonce: number;
  folioOpen: boolean;
  binderFolded: boolean;
  stationBookId: string | null;
  pageFlipRequest: PageFlipRequest;
  lensFov: number;
  canvasBridgeRef?: React.MutableRefObject<SahifaCanvasBridge | null>;
  onInteract: (meta: InteractiveMeta, zone: ClickZone) => void;
  onHoverChange: (meta: InteractiveMeta | null) => void;
  onStationBookChange?: (bookId: string | null) => void;
  onSheetStatusChange?: (status: SheetStatusEvent) => void;
  onDeskBookDragChange?: (drag: DeskBookDragState) => void;
  onDeskBookDropReturnCheck?: (bookId: string, clientX: number, clientY: number) => boolean;
  /** a desk item was dragged to a new place */
  onDeskItemMoved?: (id: string, x: number, z: number) => void;
  /** a desk item was clicked (not dragged) */
  onDeskItemSelect?: (id: string) => void;
}

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  // Immersive studio flat-angled perspective filling the viewport edge-to-edge with the knotty wood desk, corkboard ledge & props
  overview: { pos: [0.02, 4.18, 1.92], target: [0.02, 0.06, 0.08] },
  // Crisp overhead flat-lay perspective matching the studio workstation layout
  topdown: { pos: [0.02, 4.86, 0.72], target: [0.02, 0.0, 0.1] },
  // Focused view on the Matte Ribbed Calendar Portfolio
  calendar: { pos: [1.46, 2.15, 1.48], target: [1.48, 0.05, 0.08] },
  // Intimate close-up on the Open Full-Grain Leather Ring-Binder & Curved Pages
  notebook: { pos: [-0.52, 1.72, 1.32], target: [-0.56, 0.06, 0.22] },
  // Architectural eye-level view of the Natural Cork Pinboard, Blueprint & Walnut Ledge
  board: { pos: [-0.04, 1.42, 1.62], target: [-0.04, 1.38, -1.52] },
  // Macro close-up of the Left Dishonored-Style Books with Loose Sheets, Brass Corners & Buckles
  bookshelf: { pos: [-2.18, 1.68, 1.44], target: [-2.68, 0.08, 0.06] },
  // Cinematic macro view of the Spun Satin-Gold Dome Lamp, Ribbed Folio & Morning Sunbeam
  lamp: { pos: [2.15, 1.48, 1.56], target: [2.95, 0.44, 0.04] },
};

const LIGHTING_PRESETS: Record<
  StudioLightingPreset,
  {
    bg: number;
    fogNear: number;
    fogFar: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    keyColor: number;
    keyIntensity: number;
    keyPos: [number, number, number];
    windowWashColor: number;
    windowWashIntensity: number;
    rimColor: number;
    rimIntensity: number;
    exposure: number;
  }
> = {
  // Natural Soft Bedroom Morning Light: gentle translucent shadows with warm wood bounce (NEVER crushed black!)
  morning: {
    bg: 0xf4f4f2,
    fogNear: 14,
    fogFar: 28,
    hemiSky: 0xe6ecf4,
    hemiGround: 0x9e8c78,
    hemiIntensity: 0.72,
    keyColor: 0xfff2dc,
    keyIntensity: 2.35,
    keyPos: [6.0, 4.15, 2.05],
    windowWashColor: 0xffefd4,
    windowWashIntensity: 2.2,
    rimColor: 0xb8cae0,
    rimIntensity: 0.46,
    exposure: 1.0,
  },
  // Warm golden afternoon sunlight with translucent amber shadows
  golden: {
    bg: 0xa6927c,
    fogNear: 10.5,
    fogFar: 23,
    hemiSky: 0xe5ceb0,
    hemiGround: 0x877058,
    hemiIntensity: 0.54,
    keyColor: 0xffc682,
    keyIntensity: 2.65,
    keyPos: [6.5, 2.95, 2.35],
    windowWashColor: 0xffc882,
    windowWashIntensity: 2.5,
    rimColor: 0xb2bdd6,
    rimIntensity: 0.36,
    exposure: 1.01,
  },
  // Cozy nocturnal study: warm glowing brass dome lamp pool with soft velvety ambient shadow
  evening: {
    bg: 0x12100e,
    fogNear: 8.5,
    fogFar: 19,
    hemiSky: 0x4b5873,
    hemiGround: 0x332a22,
    hemiIntensity: 0.24,
    keyColor: 0x9ab0d4,
    keyIntensity: 0.45,
    keyPos: [4.6, 4.4, 2.8],
    windowWashColor: 0xffb968,
    windowWashIntensity: 0.65,
    rimColor: 0x7d92ba,
    rimIntensity: 0.24,
    exposure: 1.01,
  },
};

const _ndc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _goalPos = new THREE.Vector3();
const _goalTarget = new THREE.Vector3();
const _dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.22);
const _dragHit = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = ext
      ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '')
      : String(gl.getParameter(gl.RENDERER) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return false;
  }
}

export const Sahifa3DCanvas: React.FC<Sahifa3DCanvasProps> = ({
  state,
  activeBook,
  viewYear,
  viewMonth,
  selectedDate,
  cameraPreset,
  cameraRequestNonce,
  folioOpen,
  binderFolded,
  stationBookId,
  pageFlipRequest,
  lensFov,
  canvasBridgeRef,
  onInteract,
  onHoverChange,
  onStationBookChange,
  onSheetStatusChange,
  onDeskBookDragChange,
  onDeskBookDropReturnCheck,
  onDeskItemMoved,
  onDeskItemSelect,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const onInteractRef = useRef(onInteract);
  const onHoverRef = useRef(onHoverChange);
  const onStationChangeRef = useRef(onStationBookChange);
  const onSheetStatusRef = useRef(onSheetStatusChange);
  const onDeskBookDragRef = useRef(onDeskBookDragChange);
  const onDeskBookDropReturnRef = useRef(onDeskBookDropReturnCheck);
  onInteractRef.current = onInteract;
  onHoverRef.current = onHoverChange;
  onStationChangeRef.current = onStationBookChange;
  onSheetStatusRef.current = onSheetStatusChange;
  onDeskBookDragRef.current = onDeskBookDragChange;
  onDeskBookDropReturnRef.current = onDeskBookDropReturnCheck;
  const onDeskItemMovedRef = useRef(onDeskItemMoved);
  const onDeskItemSelectRef = useRef(onDeskItemSelect);
  onDeskItemMovedRef.current = onDeskItemMoved;
  onDeskItemSelectRef.current = onDeskItemSelect;

  const latestDeskBooksRef = useRef<SahifaBook[]>([]);
  latestDeskBooksRef.current = (state.deskBookIds || [])
    .map((id) => state.books.find((b) => b.id === id))
    .filter((b): b is SahifaBook => Boolean(b))
    .slice(0, MAX_DESK_BOOKS);

  const studioRef = useRef<SahifaStudioHandles | null>(null);
  const requestRenderRef = useRef<() => void>(() => {});
  const cameraGoalRef = useRef<{
    active: boolean;
    pos: [number, number, number];
    target: [number, number, number];
  }>({
    active: false,
    pos: CAMERA_PRESETS.overview.pos,
    target: CAMERA_PRESETS.overview.target,
  });
  const targetFovRef = useRef<number>(lensFov);
  const folioTargetAngleRef = useRef<number>(folioOpen ? -Math.PI * 0.54 : 0);
  const pageFlipRef = useRef<{
    active: boolean;
    progress: number;
    direction: 1 | -1;
    target: 'binder' | string;
  }>({
    active: false,
    progress: 0,
    direction: 1,
    target: 'binder',
  });
  const lightingApiRef = useRef<((preset: StudioLightingPreset, lampOn: boolean) => void) | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const isIPadOrMobile = detectIPadOrMobile();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    let viewportW = width;
    let viewportH = height;

    // AgX Tone Mapping + sRGB Output + Hardware SMAA (antialias: false when EffectComposer runs!)
    const usePostFX = !isSoftwareGl;
    const renderer = new THREE.WebGLRenderer({
      antialias: !usePostFX,
      stencil: false,
      depth: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const initLightCfg = LIGHTING_PRESETS[state.preferences.lightingPreset];
    scene.background = new THREE.Color(initLightCfg.bg);
    scene.fog = new THREE.Fog(initLightCfg.bg, initLightCfg.fogNear, initLightCfg.fogFar);

    // Custom High-Contrast Studio Softbox HDRI Environment (frames=1 baked PMREM!)
    let activeEnvPreset: StudioLightingPreset = state.preferences.lightingPreset;
    let envRT = createStudioHDRIEnvironment(renderer, activeEnvPreset);
    scene.environment = envRT.texture;

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.05, 50);
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.075;
    controls.minDistance = 0.55;
    controls.maxDistance = 8.2;
    controls.minPolarAngle = 0.08;
    controls.maxPolarAngle = Math.PI / 2.12;
    controls.minAzimuthAngle = -Math.PI * 0.44;
    controls.maxAzimuthAngle = Math.PI * 0.44;
    controls.panSpeed = 0.72;
    controls.rotateSpeed = 0.72;
    controls.update();

    // Multi-Light Bedroom Chiaroscuro Rig (STRICTLY 1 live castShadow light!)
    const hemiLight = new THREE.HemisphereLight(
      initLightCfg.hemiSky,
      initLightCfg.hemiGround,
      initLightCfg.hemiIntensity
    );
    scene.add(hemiLight);

    // Primary Warm Window/Lamp SpotLight (#ffdfb0, penumbra=0.9, 2048px Desktop / 1024px iPad)
    const keySpot = new THREE.SpotLight(
      initLightCfg.keyColor,
      initLightCfg.keyIntensity * 26,
      19,
      0.86,
      0.9,
      1.35
    );
    keySpot.position.set(...initLightCfg.keyPos);
    keySpot.target.position.set(-0.25, 0.0, 0.12);
    keySpot.castShadow = !isSoftwareGl;
    const shadowRes = isIPadOrMobile ? 1024 : 2048;
    keySpot.shadow.mapSize.set(shadowRes, shadowRes);
    keySpot.shadow.camera.near = 0.8;
    keySpot.shadow.camera.far = 16;
    keySpot.shadow.bias = -0.0002;
    keySpot.shadow.normalBias = 0.022;
    keySpot.shadow.radius = 4.2;
    scene.add(keySpot);
    scene.add(keySpot.target);

    // Warm sunlit window rim PointLight (castShadow = false — outlines paper stack thickness & chrome rings!)
    const windowWashLight = new THREE.PointLight(
      initLightCfg.windowWashColor,
      initLightCfg.windowWashIntensity,
      8.5,
      1.6
    );
    windowWashLight.position.set(2.85, 1.45, 0.75);
    windowWashLight.castShadow = false;
    scene.add(windowWashLight);

    // Cool bedroom shadow fill DirectionalLight (#a8c5e5, castShadow = false — breaks pure black shadows!)
    const rimLight = new THREE.DirectionalLight(initLightCfg.rimColor, initLightCfg.rimIntensity);
    rimLight.position.set(-4.8, 3.8, 2.2);
    rimLight.castShadow = false;
    scene.add(rimLight);

    // Post-Processing Composer: SMAA (crisp zero-blur anti-aliasing) + Photographic Vignette + AgX OutputPass
    let composer: EffectComposer | null = null;
    let vignettePass: ShaderPass | null = null;
    if (usePostFX) {
      composer = new EffectComposer(renderer);
      composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      composer.setSize(width, height);
      composer.addPass(new RenderPass(scene, camera));
      composer.addPass(new SMAAPass());
      vignettePass = new ShaderPass(StudioVignetteShader);
      composer.addPass(vignettePass);
      composer.addPass(new OutputPass());
    }

    let triggerRender = () => {};
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const studio = buildSahifaStudioScene(
      state,
      activeBook,
      viewYear,
      viewMonth,
      selectedDate,
      maxAniso,
      isIPadOrMobile,
      () => triggerRender()
    );
    scene.add(studio.root);
    studioRef.current = studio;

    studio.folioPivot.rotation.x = folioTargetAngleRef.current;

    let activeLampOn: boolean = state.preferences.lampOn;
    let hasInitializedLighting = false;

    const applyLighting = (preset: StudioLightingPreset, lampOn: boolean) => {
      const cfg = LIGHTING_PRESETS[preset];
      scene.background = new THREE.Color(cfg.bg);
      scene.fog = new THREE.Fog(cfg.bg, cfg.fogNear, cfg.fogFar);
      hemiLight.color.setHex(cfg.hemiSky);
      hemiLight.groundColor.setHex(cfg.hemiGround);
      hemiLight.intensity = cfg.hemiIntensity;
      keySpot.color.setHex(cfg.keyColor);
      keySpot.intensity = cfg.keyIntensity * 26;
      keySpot.position.set(...cfg.keyPos);
      windowWashLight.color.setHex(cfg.windowWashColor);
      windowWashLight.intensity = cfg.windowWashIntensity;
      rimLight.color.setHex(cfg.rimColor);
      rimLight.intensity = cfg.rimIntensity;
      renderer.toneMappingExposure = cfg.exposure;
      if (vignettePass) {
        vignettePass.uniforms.darkness.value = preset === 'evening' ? 0.3 : 0.16;
      }

      const effectiveLamp = lampOn || preset === 'evening';
      studio.lampLight.intensity = effectiveLamp ? (preset === 'evening' ? 8.6 : 4.2) : 0.45;
      studio.lampBulbMat.emissiveIntensity = effectiveLamp ? 3.1 : 0.28;

      const presetChanged = preset !== activeEnvPreset;
      const lampChanged = lampOn !== activeLampOn;

      if (presetChanged) {
        const nextEnv = createStudioHDRIEnvironment(renderer, preset);
        scene.environment = nextEnv.texture;
        envRT.dispose();
        envRT = nextEnv;
        activeEnvPreset = preset;
      }

      if (hasInitializedLighting && (presetChanged || lampChanged)) {
        studio.updateBakedAtmosphere(preset, lampOn);
      }
      activeLampOn = lampOn;
      hasInitializedLighting = true;
    };
    lightingApiRef.current = applyLighting;
    applyLighting(state.preferences.lightingPreset, state.preferences.lampOn);

    // Coalesced On-Demand Rendering Loop + Software-GL Fence Guard
    let rafId = 0;
    let renderNeeded = true;
    let lastTime = performance.now();
    let lastTexelCheck = 0;
    let destroyed = false;
    let contextLost = false;

    const afterDraw = (): Promise<void> => {
      if (!isSoftwareGl) return Promise.resolve();
      return new Promise((resolve) => {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (gl && typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          if (sync) {
            setTimeout(() => {
              try {
                gl.deleteSync(sync);
              } catch {
                // ignore
              }
              resolve();
            }, 80);
            return;
          }
        }
        setTimeout(resolve, 80);
      });
    };

    const tick = () => {
      rafId = 0;
      if (destroyed || contextLost) return;

      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      let keepAnimating = false;

      if (cameraGoalRef.current.active) {
        _goalPos.set(...cameraGoalRef.current.pos);
        _goalTarget.set(...cameraGoalRef.current.target);

        if (isSoftwareGl) {
          camera.position.copy(_goalPos);
          controls.target.copy(_goalTarget);
          cameraGoalRef.current.active = false;
        } else {
          const lambda = 7.5;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _goalPos.x, lambda, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _goalPos.y, lambda, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _goalPos.z, lambda, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _goalTarget.x, lambda, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _goalTarget.y, lambda, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _goalTarget.z, lambda, dt);

          const posDist = camera.position.distanceTo(_goalPos);
          const tgtDist = controls.target.distanceTo(_goalTarget);
          if (posDist < 0.015 && tgtDist < 0.015) {
            camera.position.copy(_goalPos);
            controls.target.copy(_goalTarget);
            cameraGoalRef.current.active = false;
          } else {
            keepAnimating = true;
          }
        }
      }

      // Smooth Lens Focal-Length (FOV) Transitions
      if (Math.abs(camera.fov - targetFovRef.current) > 0.05) {
        if (isSoftwareGl) {
          camera.fov = targetFovRef.current;
        } else {
          camera.fov = THREE.MathUtils.damp(camera.fov, targetFovRef.current, 7.5, dt);
          keepAnimating = true;
        }
        camera.updateProjectionMatrix();
      }

      // Smooth Hinged Ribbed Calendar Portfolio Cover Open/Close
      const targetAngle = folioTargetAngleRef.current;
      const curAngle = studio.folioPivot.rotation.x;
      if (Math.abs(curAngle - targetAngle) > 0.004) {
        if (isSoftwareGl) {
          studio.folioPivot.rotation.x = targetAngle;
        } else {
          studio.folioPivot.rotation.x = THREE.MathUtils.damp(curAngle, targetAngle, 8.5, dt);
          keepAnimating = true;
        }
      } else if (curAngle !== targetAngle) {
        studio.folioPivot.rotation.x = targetAngle;
      }

      // Smooth Maya/masarat-style Curved 3D Page-Turning Rig on ANY active book (flipDuration = 0.5s!)
      if (pageFlipRef.current.active) {
        const flipTarget = pageFlipRef.current.target;
        if (isSoftwareGl) {
          pageFlipRef.current.active = false;
          studio.setTargetBookPageTurn(flipTarget, 0, 0, false);
        } else {
          pageFlipRef.current.progress = Math.min(1, pageFlipRef.current.progress + dt * 2.0);
          const p = pageFlipRef.current.progress;
          const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
          const theta = pageFlipRef.current.direction === 1 ? ease * Math.PI : (1 - ease) * Math.PI;
          const bend = Math.sin(p * Math.PI) * 0.58 * pageFlipRef.current.direction;
          if (p >= 1) {
            pageFlipRef.current.active = false;
            studio.setTargetBookPageTurn(flipTarget, 0, 0, false);
          } else {
            studio.setTargetBookPageTurn(flipTarget, theta, bend, true);
            keepAnimating = true;
          }
        }
      }

      // Smoothly animate articulated brown binder 2-stage fold, soft-wrap journal covers, and open-desk glides
      const studioMoving = studio.stepAnimations(dt, isSoftwareGl);
      if (studioMoving) {
        keepAnimating = true;
      }

      const controlsMoved = controls.update();
      if (controlsMoved && !isSoftwareGl) {
        keepAnimating = true;
      }

      // Update Geometry LODs & 2x Texel Density Projection Matching (throttled cleanly to 4Hz on zoom/orbit!)
      studio.updateLODs(camera);
      if (now - lastTexelCheck > 240) {
        lastTexelCheck = now;
        const upgraded = studio.syncTexelDensity(camera, viewportW, viewportH, isIPadOrMobile);
        if (upgraded) renderNeeded = true;
      }

      // Subtle floating dust motes drift inside warm sunbeam (active during motion/camera frames)
      studio.updateDust(now * 0.001);

      if (renderNeeded || keepAnimating) {
        renderNeeded = false;
        if (composer) {
          composer.render();
        } else {
          renderer.render(scene, camera);
        }
        afterDraw().then(() => {
          if (!destroyed && !contextLost && (keepAnimating || renderNeeded) && !rafId) {
            rafId = requestAnimationFrame(tick);
          }
        });
      }
    };

    const requestRender = () => {
      if (destroyed || contextLost) return;
      renderNeeded = true;
      if (!rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };
    triggerRender = requestRender;
    requestRenderRef.current = requestRender;

    const handleControlsStart = () => {
      cameraGoalRef.current.active = false;
      requestRender();
    };
    const handleControlsChange = () => {
      requestRender();
    };
    controls.addEventListener('start', handleControlsStart);
    controls.addEventListener('change', handleControlsChange);

    // Lama's light studio (light-studio.js, as she wrote it); the scene draws on demand, so any change in its
    // panel asks for a new frame
    const lightStudio = createLightStudio({ scene, renderer });
    for (const ev of ['input', 'change', 'click']) lightStudio.panel.addEventListener(ev, () => requestAnimationFrame(requestRender));
    lightStudio.panel.style.display = 'none';   // opened by «محرر الإضاءة»

    // Paper notes laid on the desk from «إضافة» › ملاحظات: a flat plane per note, its picture's own alpha cut out,
    // lying just above the desk top and casting its shadow like the desk's own stickies
    const deskNotesGroup = new THREE.Group();
    deskNotesGroup.name = 'deskNotes';
    studio.root.add(deskNotesGroup);
    const noteTexLoader = new THREE.TextureLoader();
    const noteTexCache = new Map<string, Promise<THREE.Texture>>();
    const loadNoteTex = (url: string) => {
      let p = noteTexCache.get(url);
      if (!p) {
        p = noteTexLoader.loadAsync(url).then((t) => {
          t.colorSpace = THREE.SRGBColorSpace;
          t.anisotropy = renderer.capabilities.getMaxAnisotropy();
          return t;
        });
        noteTexCache.set(url, p);
      }
      return p;
    };
    // One mesh per desk item: a 14×14 plane, so its paper can bend at the edge while it is carried
    type DeskItemMesh = THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial> & {
      userData: { deskItem: true; id: string; sig: string; layer: number; bend: number; bendDir: THREE.Vector2; baseZ: Float32Array };
    };
    const noteMeshes = new Map<string, DeskItemMesh>();
    const loadImg = (src: string) =>
      new Promise<HTMLImageElement>((res, rej) => {
        const im = new Image();
        im.crossOrigin = 'anonymous';
        im.onload = () => res(im);
        im.onerror = rej;
        im.src = src;
      });
    const slotMaskCache = new Map<string, Promise<HTMLCanvasElement[]>>();
    // the mask of each slot as its own canvas: white where the slot's pixels are, clear elsewhere
    const loadSlotMasks = (url: string, count: number) => {
      let p = slotMaskCache.get(url);
      if (!p) {
        p = loadImg(url).then((im) => {
          const src = document.createElement('canvas');
          src.width = im.width; src.height = im.height;
          const sctx = src.getContext('2d', { willReadFrequently: true })!;
          sctx.drawImage(im, 0, 0);
          const data = sctx.getImageData(0, 0, im.width, im.height).data;
          return Array.from({ length: count }, (_, i) => {
            const c = document.createElement('canvas');
            c.width = im.width; c.height = im.height;
            const ctx = c.getContext('2d')!;
            const out = ctx.createImageData(im.width, im.height);
            for (let k = 0; k < data.length; k += 4) {
              if (data[k] === i + 1) { out.data[k] = out.data[k + 1] = out.data[k + 2] = 255; out.data[k + 3] = 255; }
            }
            ctx.putImageData(out, 0, 0);
            return c;
          });
        });
        slotMaskCache.set(url, p);
      }
      return p;
    };
    // a frame's picture with its windows filled: each slot gets its photo (cropped to cover the slot, turned
    // with it) or its own colour when empty, cut to the slot's pixels; the frame is drawn over it, so its tape stays on top
    const composeFrame = async (n: DeskItemInput) => {
      const frame = await loadImg(n.url);
      const masks = await loadSlotMasks(n.slotsUrl!, n.slots!.length);
      const c = document.createElement('canvas');
      c.width = frame.width; c.height = frame.height;
      const ctx = c.getContext('2d')!;
      for (let i = 0; i < n.slots!.length; i++) {
        const s = n.slots![i];
        const layer = document.createElement('canvas');
        layer.width = c.width; layer.height = c.height;
        const lctx = layer.getContext('2d')!;
        const photo = n.photos?.[i];
        if (photo) {
          const im = await loadImg(photo);
          const k = Math.max(s.w / im.width, s.h / im.height) * 1.02;
          lctx.translate(s.cx, s.cy);
          lctx.rotate((s.angle * Math.PI) / 180);
          lctx.drawImage(im, (-im.width * k) / 2, (-im.height * k) / 2, im.width * k, im.height * k);
          lctx.setTransform(1, 0, 0, 1, 0, 0);
        } else {
          lctx.fillStyle = s.fill;
          lctx.fillRect(0, 0, layer.width, layer.height);
        }
        lctx.globalCompositeOperation = 'destination-in';
        lctx.drawImage(masks[i], 0, 0);
        ctx.drawImage(layer, 0, 0);
      }
      ctx.drawImage(frame, 0, 0);
      const tex = new THREE.CanvasTexture(c);
      tex.userData.own = true;   // made for this item alone (the plain pictures share one cached texture)
      return tex;
    };
    const placeMesh = (mesh: DeskItemMesh, n: DeskItemInput) => {
      mesh.rotation.set(-Math.PI / 2, 0, n.rot, 'YXZ');
      mesh.position.set(n.x, 0.003 + n.layer * 0.0012, n.z);
      mesh.userData.layer = n.layer;
    };
    const setDeskNotes: NonNullable<SahifaCanvasBridge['setDeskNotes']> = (notes) => {
      const keep = new Set(notes.map((n) => n.id));
      for (const [id, mesh] of noteMeshes) {
        if (keep.has(id)) continue;
        deskNotesGroup.remove(mesh);
        mesh.geometry.dispose();
        if (mesh.material.map?.userData.own) mesh.material.map.dispose();
        mesh.material.dispose();
        noteMeshes.delete(id);
      }
      for (const n of notes) {
        const sig = `${n.url}|${(n.photos ?? []).map((p) => (p ? p.length + p.slice(-24) : '-')).join(',')}`;
        let mesh = noteMeshes.get(n.id);
        if (mesh && dragItem?.mesh === mesh) continue;   // being carried: its place comes from the pointer
        if (mesh) placeMesh(mesh, n);
        if (mesh && mesh.userData.sig === sig) continue;
        if (!mesh) {
          const mat = new THREE.MeshStandardMaterial({ transparent: true, alphaTest: 0.5, roughness: 0.9, side: THREE.DoubleSide });
          const geo = new THREE.PlaneGeometry(1, 1, 14, 14);
          mesh = new THREE.Mesh(geo, mat) as DeskItemMesh;
          mesh.userData = { deskItem: true, id: n.id, sig: '', layer: n.layer, bend: 0, bendDir: new THREE.Vector2(), baseZ: new Float32Array(geo.attributes.position.count) };
          placeMesh(mesh, n);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.visible = false;
          noteMeshes.set(n.id, mesh);
          deskNotesGroup.add(mesh);
        }
        mesh.userData.sig = sig;
        const target = mesh;
        const texPromise = n.slots?.length && n.slotsUrl ? composeFrame(n) : loadNoteTex(n.url);
        texPromise.then((tex) => {
          if (noteMeshes.get(n.id) !== target || target.userData.sig !== sig) { if (n.slots?.length) tex.dispose(); return; }
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
          const img = tex.image as { width: number; height: number };
          target.scale.set(n.width, (n.width * img.height) / img.width, 1);
          const old = target.material.map;
          target.material.map = tex;
          target.material.needsUpdate = true;
          if (old && old.userData.own && old !== tex) old.dispose();
          target.visible = true;
          requestRender();
        });
      }
      requestRender();
    };

    // ---- carrying a desk item: it lifts a little off the desk, its trailing edge bends up with the speed of the
    // hand like a sheet of paper, and it settles back flat where it is dropped
    const _deskPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const _deskHit = new THREE.Vector3();
    let dragItem: { mesh: DeskItemMesh; offX: number; offZ: number; lastX: number; lastZ: number; downX: number; downY: number; moved: boolean } | null = null;
    let bendRaf = 0;
    const pickDeskItem = (clientX: number, clientY: number): DeskItemMesh | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_ndc, camera);
      const hits = _raycaster.intersectObjects(deskNotesGroup.children.filter((m) => m.visible), false);
      for (const h of hits) {
        const m = h.object as DeskItemMesh;
        const uv = h.uv;
        const map = m.material.map?.image as (CanvasImageSource & { width: number; height: number }) | undefined;
        if (!uv || !map) return m;
        if (alphaAt(map, uv.x, uv.y) > 0.5) return m;   // a click on a clear part of the picture falls through
      }
      return null;
    };
    const alphaProbe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    alphaProbe.canvas.width = alphaProbe.canvas.height = 1;
    const alphaAt = (img: CanvasImageSource & { width: number; height: number }, u: number, v: number) => {
      alphaProbe.clearRect(0, 0, 1, 1);
      alphaProbe.drawImage(img, Math.floor(u * img.width), Math.floor((1 - v) * img.height), 1, 1, 0, 0, 1, 1);
      return alphaProbe.getImageData(0, 0, 1, 1).data[3] / 255;
    };
    const deskPoint = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_ndc, camera);
      return _raycaster.ray.intersectPlane(_deskPlane, _deskHit);
    };
    // bends the plane: vertices behind the direction of travel rise with the square of their distance from the middle
    const applyBend = (mesh: DeskItemMesh) => {
      const pos = mesh.geometry.attributes.position as THREE.BufferAttribute;
      const { bend, bendDir } = mesh.userData;
      const sx = mesh.scale.x, sy = mesh.scale.y;
      for (let i = 0; i < pos.count; i++) {
        const lx = pos.getX(i) * sx, ly = pos.getY(i) * sy;
        const back = Math.max(0, -(lx * bendDir.x + ly * bendDir.y));
        pos.setZ(i, (bend * back * back) / Math.max(sx, sy));
      }
      pos.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    };
    const settleBend = () => {
      cancelAnimationFrame(bendRaf);
      const step = () => {
        let busy = false;
        for (const m of noteMeshes.values()) {
          if (m.userData.bend === 0 || dragItem?.mesh === m) continue;
          m.userData.bend *= 0.82;
          if (Math.abs(m.userData.bend) < 0.002) m.userData.bend = 0; else busy = true;
          applyBend(m);
          const restY = 0.003 + m.userData.layer * 0.0012;
          m.position.y = restY + (m.position.y - restY) * 0.75;
          if (m.position.y - restY > 0.0005) busy = true; else m.position.y = restY;
        }
        requestRender();
        if (busy) bendRaf = requestAnimationFrame(step);
      };
      bendRaf = requestAnimationFrame(step);
    };
    const onItemPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const mesh = pickDeskItem(e.clientX, e.clientY);
      if (!mesh) return;
      const pt = deskPoint(e.clientX, e.clientY);
      if (!pt) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      controls.enabled = false;
      dragItem = { mesh, offX: mesh.position.x - pt.x, offZ: mesh.position.z - pt.z, lastX: pt.x, lastZ: pt.z, downX: e.clientX, downY: e.clientY, moved: false };
      window.addEventListener('pointermove', onItemPointerMove);
      window.addEventListener('pointerup', onItemPointerUp);
      window.addEventListener('pointercancel', onItemPointerUp);
    };
    const onItemPointerMove = (e: PointerEvent) => {
      if (!dragItem) return;
      if (!dragItem.moved && Math.hypot(e.clientX - dragItem.downX, e.clientY - dragItem.downY) < 6) return;
      const pt = deskPoint(e.clientX, e.clientY);
      if (!pt) return;
      const m = dragItem.mesh;
      if (!dragItem.moved) {
        dragItem.moved = true;
        renderer.domElement.style.cursor = 'grabbing';
        m.position.y = 0.06 + m.userData.layer * 0.0012;   // lifted while carried
      }
      const nx = THREE.MathUtils.clamp(pt.x + dragItem.offX, -4.1, 4.1);
      const nz = THREE.MathUtils.clamp(pt.z + dragItem.offZ, -1.35, 1.75);
      const dx = nx - m.position.x, dz = nz - m.position.z;
      m.position.x = nx; m.position.z = nz;
      // direction of travel in the item's own plane (local x along the picture, local y up the picture)
      const c = Math.cos(m.rotation.z), sn = Math.sin(m.rotation.z);
      const lx = dx * c - dz * sn, ly = -(dx * sn + dz * c);
      const speed = Math.hypot(lx, ly);
      if (speed > 1e-5) m.userData.bendDir.set(lx / speed, ly / speed);
      m.userData.bend = THREE.MathUtils.lerp(m.userData.bend, Math.min(0.5, speed * 9), 0.35);
      applyBend(m);
      requestRender();
    };
    const onItemPointerUp = () => {
      window.removeEventListener('pointermove', onItemPointerMove);
      window.removeEventListener('pointerup', onItemPointerUp);
      window.removeEventListener('pointercancel', onItemPointerUp);
      controls.enabled = true;
      renderer.domElement.style.cursor = 'grab';
      const d = dragItem;
      dragItem = null;
      if (!d) return;
      if (d.moved) {
        onDeskItemMovedRef.current?.(d.mesh.userData.id, d.mesh.position.x, d.mesh.position.z);
        settleBend();
      } else {
        onDeskItemSelectRef.current?.(d.mesh.userData.id);
      }
    };
    // a release over the canvas while carrying ends the carry here, so the scene's own click handling never sees it
    const onItemPointerUpCapture = (e: PointerEvent) => {
      if (!dragItem) return;
      e.stopImmediatePropagation();
      onItemPointerUp();
    };
    renderer.domElement.addEventListener('pointerdown', onItemPointerDown, { capture: true });
    renderer.domElement.addEventListener('pointerup', onItemPointerUpCapture, { capture: true });

    let downX = 0;
    let downY = 0;
    let lastHoverCheck = 0;
    let lastHoveredKey = '';
    let pendingDragTarget: 'binder' | string | null = null;
    let isDraggingBook = false;
    let dragHoveringBinder = false;

    const pickInteractiveHit = (
      clientX: number,
      clientY: number
    ): { meta: InteractiveMeta; point: THREE.Vector3 } | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_ndc, camera);
      const hits = _raycaster.intersectObjects(studio.interactables, true);
      for (const hit of hits) {
        const meta = hit.object.userData?.interactive as InteractiveMeta | undefined;
        if (meta) return { meta, point: hit.point };
      }
      return null;
    };

    const projectPointerToDesk = (clientX: number, clientY: number): THREE.Vector3 | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_ndc, camera);
      return _raycaster.ray.intersectPlane(_dragPlane, _dragHit);
    };

    if (canvasBridgeRef) {
      canvasBridgeRef.current = {
        projectClientToDesk: (clientX: number, clientY: number) => {
          const hit = projectPointerToDesk(clientX, clientY);
          return hit ? { x: hit.x, z: hit.z } : null;
        },
        setPendingBookDropPos: (bookId: string, worldX: number, worldZ: number) => {
          studio.setPendingBookDropPos(bookId, worldX, worldZ);
        },
        toggleLightEditor: () => {
          const show = lightStudio.panel.style.display === 'none';
          lightStudio.panel.style.display = show ? '' : 'none';
          return show;
        },
        setDeskNotes,
      };
    }

    const onWindowDragMove = (e: PointerEvent) => {
      if (!isDraggingBook) return;
      const pt = projectPointerToDesk(e.clientX, e.clientY);
      if (pt) {
        dragHoveringBinder = studio.updateDragPosition(pt.x, pt.z);
        requestRender();
      }
      if (pendingDragTarget && pendingDragTarget !== 'binder') {
        onDeskBookDragRef.current?.({
          active: true,
          bookId: pendingDragTarget,
          clientX: e.clientX,
          clientY: e.clientY,
        });
      }
    };

    const finishDrag = (clientX?: number, clientY?: number) => {
      window.removeEventListener('pointermove', onWindowDragMove);
      window.removeEventListener('pointerup', onWindowDragUp);
      window.removeEventListener('pointercancel', onWindowDragCancel);

      if (!isDraggingBook) {
        pendingDragTarget = null;
        return false;
      }

      const draggedId = pendingDragTarget;
      let returnedToLibrary = false;
      if (
        draggedId &&
        draggedId !== 'binder' &&
        typeof clientX === 'number' &&
        typeof clientY === 'number' &&
        onDeskBookDropReturnRef.current
      ) {
        returnedToLibrary = onDeskBookDropReturnRef.current(draggedId, clientX, clientY);
      }

      const res = studio.endDragBook(dragHoveringBinder, returnedToLibrary);
      isDraggingBook = false;
      pendingDragTarget = null;
      dragHoveringBinder = false;
      controls.enabled = true;
      renderer.domElement.style.cursor = 'grab';
      onDeskBookDragRef.current?.({ active: false, bookId: null, clientX: 0, clientY: 0 });
      onStationChangeRef.current?.(res.stationBookId);
      requestRender();
      return true;
    };

    const onWindowDragUp = (e: PointerEvent) => {
      finishDrag(e.clientX, e.clientY);
    };

    const onWindowDragCancel = () => {
      finishDrag();
    };

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
      pendingDragTarget = null;
      isDraggingBook = false;
      dragHoveringBinder = false;

      if (e.button !== 0) return;
      const hit = pickInteractiveHit(e.clientX, e.clientY);
      if (hit) {
        if (hit.meta.type === 'book' && hit.meta.bookId) {
          pendingDragTarget = hit.meta.bookId;
        } else if (hit.meta.type === 'notebook') {
          pendingDragTarget = 'binder';
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      // Active or pending 3D book drag across the open desk (and seamlessly over DOM overlays!)
      if (pendingDragTarget && (e.buttons & 1) !== 0) {
        const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
        if (!isDraggingBook && moved > 8) {
          isDraggingBook = true;
          controls.enabled = false;
          studio.beginDragBook(pendingDragTarget);
          renderer.domElement.style.cursor = 'grabbing';
          window.addEventListener('pointermove', onWindowDragMove);
          window.addEventListener('pointerup', onWindowDragUp);
          window.addEventListener('pointercancel', onWindowDragCancel);
          if (pendingDragTarget !== 'binder') {
            onDeskBookDragRef.current?.({
              active: true,
              bookId: pendingDragTarget,
              clientX: e.clientX,
              clientY: e.clientY,
            });
          }
        }
        if (isDraggingBook) {
          return;
        }
      }

      const now = performance.now();
      if (now - lastHoverCheck < 55) return;
      lastHoverCheck = now;
      if (e.buttons !== 0) return;

      const hit = pickInteractiveHit(e.clientX, e.clientY);
      const zone = hit ? studio.classifyClickZone(hit.meta, hit.point) : 'center';
      const key = hit ? `${hit.meta.type}:${hit.meta.bookId || ''}:${zone}` : '';
      if (key !== lastHoveredKey) {
        lastHoveredKey = key;
        renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
        if (hit && (hit.meta.type === 'book' || hit.meta.type === 'notebook')) {
          const hint =
            zone === 'center'
              ? 'الوسط: تقريب الكاميرا · اسحب لنقل الدفتر أو إرجاعه إلى «إضافة»'
              : zone === 'right_edge'
                ? 'الطرف الأيمن: فتح الدفتر / تقليب الورقة التالية'
                : 'الطرف الأيسر: الورقة السابقة / إغلاق الدفتر';
          onHoverRef.current({ ...hit.meta, label: hint });
        } else {
          onHoverRef.current(hit ? hit.meta : null);
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (isDraggingBook) {
        finishDrag(e.clientX, e.clientY);
        return;
      }
      pendingDragTarget = null;

      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 6) return;
      const hit = pickInteractiveHit(e.clientX, e.clientY);
      if (!hit) return;

      const zone = studio.classifyClickZone(hit.meta, hit.point);

      // Center click on ANY element -> smooth camera zoom straight onto its live world position!
      if (zone === 'center') {
        const focus = studio.getElementCameraFocus(hit.meta);
        if (focus) {
          cameraGoalRef.current = { active: true, pos: focus.pos, target: focus.target };
          requestRender();
        }
        onInteractRef.current(hit.meta, 'center');
        return;
      }

      // Edge click on ANY book (soft-wrap leather journal OR brown binder) -> Open / Flip sequentially until book finishes!
      if (hit.meta.type === 'book' && hit.meta.bookId) {
        const res = studio.handleBookEdgeAction(hit.meta.bookId, zone);
        if (res) {
          if (res.action === 'flipped') {
            pageFlipRef.current = {
              active: true,
              progress: 0,
              direction: res.direction,
              target: hit.meta.bookId,
            };
          }
          onSheetStatusRef.current?.({
            target: hit.meta.bookId,
            sheet: res.sheet,
            total: res.total,
            action: res.action,
          });
          requestRender();
        }
        onInteractRef.current(hit.meta, zone);
        return;
      }

      if (hit.meta.type === 'notebook') {
        const res = studio.handleBookEdgeAction('binder', zone);
        if (res) {
          if (res.action === 'flipped') {
            pageFlipRef.current = {
              active: true,
              progress: 0,
              direction: res.direction,
              target: 'binder',
            };
          }
          onSheetStatusRef.current?.({
            target: 'binder',
            sheet: res.sheet,
            total: res.total,
            action: res.action,
          });
          requestRender();
        }
        onInteractRef.current(hit.meta, zone);
        return;
      }

      onInteractRef.current(hit.meta, zone);
    };

    const onPointerLeave = () => {
      // Do NOT cancel active 3D drag on pointerleave so user can drag books straight onto the «إضافة» popup!
      if (!isDraggingBook) {
        pendingDragTarget = null;
      }
      if (lastHoveredKey !== '') {
        lastHoveredKey = '';
        renderer.domElement.style.cursor = isDraggingBook ? 'grabbing' : 'grab';
        onHoverRef.current(null);
      }
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, Math.floor(entry.contentRect.width));
      const h = Math.max(1, Math.floor(entry.contentRect.height));
      viewportW = w;
      viewportH = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer?.setSize(w, h);
      lastTexelCheck = 0;
      requestRender();
    });
    resizeObserver.observe(container);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };
    const onContextRestored = () => {
      contextLost = false;
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored, false);

    requestRender();

    let fontsCancelled = false;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (fontsCancelled || destroyed) return;
        studio.updateCalendar(state, viewYear, viewMonth, selectedDate);
        studio.updateHeroNotebook(activeBook, selectedDate);
        studio.updateBooksStack(latestDeskBooksRef.current, activeBook.id);
        studio.updateWallBoard(state.wallCards, state.wallThreads);
        requestRender();
      });
    }

    return () => {
      fontsCancelled = true;
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlsStart);
      controls.removeEventListener('change', handleControlsChange);
      controls.dispose();

      window.removeEventListener('pointermove', onWindowDragMove);
      window.removeEventListener('pointerup', onWindowDragUp);
      window.removeEventListener('pointercancel', onWindowDragCancel);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      if (canvasBridgeRef) {
        canvasBridgeRef.current = null;
      }
      lightStudio.dispose();
      renderer.domElement.removeEventListener('pointerdown', onItemPointerDown, { capture: true });
      renderer.domElement.removeEventListener('pointerup', onItemPointerUpCapture, { capture: true });
      window.removeEventListener('pointermove', onItemPointerMove);
      window.removeEventListener('pointerup', onItemPointerUp);
      cancelAnimationFrame(bendRaf);
      for (const mesh of noteMeshes.values()) { mesh.geometry.dispose(); if (mesh.material.map?.userData.own) mesh.material.map.dispose(); mesh.material.dispose(); }
      noteTexCache.forEach((p) => p.then((t) => t.dispose()));
      composer?.dispose();
      studio.dispose();
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      studioRef.current = null;
      lightingApiRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const preset = CAMERA_PRESETS[cameraPreset];
    if (!preset) return;
    cameraGoalRef.current = { active: true, pos: preset.pos, target: preset.target };
    requestRenderRef.current();
  }, [cameraPreset, cameraRequestNonce]);

  useEffect(() => {
    folioTargetAngleRef.current = folioOpen ? -Math.PI * 0.54 : 0;
    requestRenderRef.current();
  }, [folioOpen]);

  useEffect(() => {
    targetFovRef.current = lensFov;
    requestRenderRef.current();
  }, [lensFov]);

  useEffect(() => {
    studioRef.current?.setBinderFoldTarget(binderFolded);
    requestRenderRef.current();
  }, [binderFolded]);

  useEffect(() => {
    if (!studioRef.current) return;
    if (studioRef.current.getStationBookId() !== stationBookId) {
      studioRef.current.placeBookInStation(stationBookId);
      requestRenderRef.current();
    }
  }, [stationBookId]);

  useEffect(() => {
    if (pageFlipRequest.nonce === 0 || !studioRef.current) return;
    const edge = pageFlipRequest.direction === 1 ? 'right_edge' : 'left_edge';
    const res = studioRef.current.handleBookEdgeAction(pageFlipRequest.target, edge);
    if (res) {
      if (res.action === 'flipped') {
        pageFlipRef.current = {
          active: true,
          progress: 0,
          direction: res.direction,
          target: pageFlipRequest.target,
        };
      }
      onSheetStatusRef.current?.({
        target: pageFlipRequest.target,
        sheet: res.sheet,
        total: res.total,
        action: res.action,
      });
    }
    requestRenderRef.current();
  }, [pageFlipRequest]);

  useEffect(() => {
    lightingApiRef.current?.(state.preferences.lightingPreset, state.preferences.lampOn);
    requestRenderRef.current();
  }, [state.preferences.lightingPreset, state.preferences.lampOn]);

  useEffect(() => {
    studioRef.current?.updateWoodTone(state.preferences.deskWoodTone);
    requestRenderRef.current();
  }, [state.preferences.deskWoodTone]);

  useEffect(() => {
    studioRef.current?.updateCalendar(state, viewYear, viewMonth, selectedDate);
    requestRenderRef.current();
  }, [state, viewYear, viewMonth, selectedDate]);

  useEffect(() => {
    studioRef.current?.updateHeroNotebook(activeBook, selectedDate);
    requestRenderRef.current();
  }, [activeBook, selectedDate]);

  const activeBookIdRef = useRef(activeBook.id);
  activeBookIdRef.current = activeBook.id;

  useEffect(() => {
    const deskBooks = (state.deskBookIds || [])
      .map((id) => state.books.find((b) => b.id === id))
      .filter((b): b is SahifaBook => Boolean(b))
      .slice(0, MAX_DESK_BOOKS);
    studioRef.current?.updateBooksStack(deskBooks, activeBookIdRef.current);
    requestRenderRef.current();
  }, [state.books, state.deskBookIds]);

  useEffect(() => {
    studioRef.current?.updateWallBoard(state.wallCards, state.wallThreads);
    requestRenderRef.current();
  }, [state.wallCards, state.wallThreads]);

  return <div ref={mountRef} className="w-full h-full select-none touch-none" />;
};
