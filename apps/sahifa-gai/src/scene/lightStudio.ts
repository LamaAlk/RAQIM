/**
 * إدارة الضوء — a small lighting studio over the scene's lights, after set.a.light 3D: every light in the room is
 * listed, can be selected, moved on a top view, aimed, dimmed, coloured by Kelvin, given a cone, softness, size and
 * shadow; new lights can be added from a library (spot, softbox, bulb, sun, window); a light meter reads the light
 * falling on the desk; whole setups are saved and brought back.
 *
 * It only changes what the person changes: the room's own lights start exactly as the scene builds them, and
 * «إرجاع الأصل» returns every one of them to that state and removes the added lights.
 */
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';

export type StudioLightKind = 'spot' | 'softbox' | 'bulb' | 'sun' | 'window' | 'hemi';

export interface StudioLightState {
  id: string;
  label: string;
  kind: StudioLightKind;
  builtIn: boolean;
  on: boolean;
  kelvin: number | null;      // null: the light keeps its own colour
  color: string;              // #rrggbb as rendered
  intensity: number;
  position: [number, number, number];
  target: [number, number, number];
  angle: number;              // spot: cone half-angle in degrees
  softness: number;           // spot: penumbra 0..1
  width: number;              // softbox/window: size
  height: number;
  shadow: boolean;
  shadowSoftness: number;     // shadow.radius
}

export interface StudioGlobals {
  exposure: number;
  toneMapping: 'agx' | 'aces' | 'neutral';
  environment: number;
}

export interface LightSetup {
  name: string;
  savedAt: number;
  globals: StudioGlobals;
  lights: StudioLightState[];
}

type AnyLight = THREE.SpotLight | THREE.PointLight | THREE.DirectionalLight | THREE.RectAreaLight | THREE.HemisphereLight;

interface Entry {
  state: StudioLightState;
  light: AnyLight;
  original: StudioLightState | null;   // built-in lights: how the scene made them
}

const SETUPS_KEY = 'sahifa-light-setups';
const CURRENT_KEY = 'sahifa-light-current';

/** Black-body colour of a temperature in Kelvin (Tanner Helland's fit), as sRGB hex. */
export function kelvinToHex(k: number): string {
  const t = k / 100;
  let r: number, g: number, b: number;
  if (t <= 66) { r = 255; g = 99.4708025861 * Math.log(t) - 161.1195681661; }
  else { r = 329.698727446 * Math.pow(t - 60, -0.1332047592); g = 288.1221695283 * Math.pow(t - 60, -0.0755148492); }
  if (t >= 66) b = 255; else if (t <= 19) b = 0; else b = 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  const c = (v: number) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

const v3 = (v: THREE.Vector3): [number, number, number] => [+v.x.toFixed(3), +v.y.toFixed(3), +v.z.toFixed(3)];
const deg = THREE.MathUtils.radToDeg, rad = THREE.MathUtils.degToRad;

export class LightStudio {
  private entries = new Map<string, Entry>();
  private seq = 0;
  private listeners = new Set<() => void>();
  private originalGlobals: StudioGlobals;
  globals: StudioGlobals;

  constructor(
    private scene: THREE.Scene,
    private renderer: THREE.WebGLRenderer,
    private requestRender: () => void,
    private shadowRes: number,
  ) {
    RectAreaLightUniformsLib.init();
    const tm = renderer.toneMapping === THREE.ACESFilmicToneMapping ? 'aces' : renderer.toneMapping === THREE.NeutralToneMapping ? 'neutral' : 'agx';
    this.globals = { exposure: renderer.toneMappingExposure, toneMapping: tm, environment: scene.environmentIntensity ?? 1 };
    this.originalGlobals = { ...this.globals };
  }

  /** Lists one of the scene's own lights. Called once per light after the scene has made it. */
  register(id: string, label: string, light: AnyLight) {
    const state = this.read(id, label, light, true);
    this.entries.set(id, { state, light, original: { ...state, position: [...state.position], target: [...state.target] } });
  }

  /** Re-reads the scene's own lights after the scene itself changed them (a mood preset), then re-applies the
   *  person's own changes on top. */
  afterSceneLighting() {
    const saved = this.loadCurrent();
    for (const e of this.entries.values()) {
      if (!e.state.builtIn) continue;
      const fresh = this.read(e.state.id, e.state.label, e.light, true);
      e.original = { ...fresh, position: [...fresh.position], target: [...fresh.target] };
      const mine = saved?.lights.find((l) => l.id === e.state.id);
      if (mine) this.apply(e, mine); else e.state = fresh;
    }
    if (saved) this.applyGlobals(saved.globals);
    this.emit();
  }

  /** Brings back the person's last setup on this device, if any. */
  restore() {
    const saved = this.loadCurrent();
    if (saved) this.load(saved, false);
  }

  list(): StudioLightState[] { return [...this.entries.values()].map((e) => e.state); }
  get(id: string) { return this.entries.get(id)?.state ?? null; }
  subscribe(fn: () => void): () => void { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }

  add(kind: Exclude<StudioLightKind, 'hemi'>): string {
    const id = `added-${Date.now().toString(36)}-${this.seq++}`;
    const names: Record<string, string> = { spot: 'كشّاف', softbox: 'صندوق ناعم', bulb: 'لمبة', sun: 'شمس', window: 'ضوء نافذة' };
    const count = this.list().filter((l) => l.kind === kind).length + 1;
    const base: StudioLightState = {
      id, label: `${names[kind]} ${count}`, kind, builtIn: false, on: true, kelvin: kind === 'sun' ? 5600 : kind === 'window' ? 6500 : 4300,
      color: '#ffffff', intensity: kind === 'sun' ? 1.6 : kind === 'window' ? 4 : kind === 'softbox' ? 6 : kind === 'bulb' ? 6 : 30,
      position: kind === 'sun' ? [6, 9, 4] : kind === 'window' ? [4.6, 2.6, -1.2] : [1.8, 3.4, 2.2],
      target: [0, 0, 0.1], angle: 32, softness: 0.6, width: kind === 'window' ? 2.6 : 1.4, height: kind === 'window' ? 2.2 : 1.0,
      shadow: kind === 'spot' || kind === 'sun', shadowSoftness: 4,
    };
    base.color = kelvinToHex(base.kelvin!);
    const light = this.make(kind);
    this.scene.add(light);
    if ('target' in light && light.target) this.scene.add(light.target);
    const e: Entry = { state: base, light, original: null };
    this.entries.set(id, e);
    this.apply(e, base);
    this.changed();
    return id;
  }

  remove(id: string) {
    const e = this.entries.get(id);
    if (!e || e.state.builtIn) return;
    this.scene.remove(e.light);
    if ('target' in e.light && e.light.target) this.scene.remove(e.light.target);
    e.light.dispose?.();
    this.entries.delete(id);
    this.changed();
  }

  update(id: string, patch: Partial<StudioLightState>) {
    const e = this.entries.get(id);
    if (!e) return;
    const next = { ...e.state, ...patch };
    if (patch.kelvin !== undefined && patch.kelvin !== null) next.color = kelvinToHex(patch.kelvin);
    if (patch.color !== undefined) next.kelvin = null;
    this.apply(e, next);
    this.changed();
  }

  setGlobals(patch: Partial<StudioGlobals>) {
    this.applyGlobals({ ...this.globals, ...patch });
    this.changed();
  }

  /** Back to the scene exactly as it was made: every built-in light as built, added lights removed. */
  resetAll() {
    for (const e of [...this.entries.values()]) {
      if (e.state.builtIn && e.original) this.apply(e, { ...e.original, position: [...e.original.position], target: [...e.original.target] });
      else this.remove(e.state.id);
    }
    this.applyGlobals(this.originalGlobals);
    try { localStorage.removeItem(CURRENT_KEY); } catch { /* storage unavailable */ }
    this.requestRender(); this.emit();
  }

  // ── setups
  snapshot(name: string): LightSetup {
    return { name, savedAt: Date.now(), globals: { ...this.globals }, lights: this.list().map((l) => ({ ...l, position: [...l.position], target: [...l.target] })) };
  }
  setups(): LightSetup[] {
    try { return JSON.parse(localStorage.getItem(SETUPS_KEY) || '[]'); } catch { return []; }
  }
  saveSetup(name: string) {
    const all = this.setups().filter((s) => s.name !== name);
    all.unshift(this.snapshot(name));
    try { localStorage.setItem(SETUPS_KEY, JSON.stringify(all.slice(0, 30))); } catch { /* storage unavailable */ }
    this.emit();
  }
  deleteSetup(name: string) {
    try { localStorage.setItem(SETUPS_KEY, JSON.stringify(this.setups().filter((s) => s.name !== name))); } catch { /* storage unavailable */ }
    this.emit();
  }
  load(setup: LightSetup, persist = true) {
    for (const e of [...this.entries.values()]) if (!e.state.builtIn) this.remove(e.state.id);
    for (const l of setup.lights) {
      if (l.builtIn) { const e = this.entries.get(l.id); if (e) this.apply(e, l); continue; }
      if (l.kind === 'hemi') continue;
      const light = this.make(l.kind);
      this.scene.add(light);
      if ('target' in light && light.target) this.scene.add(light.target);
      const e: Entry = { state: l, light, original: null };
      this.entries.set(l.id, e);
      this.apply(e, l);
    }
    this.applyGlobals(setup.globals);
    if (persist) this.saveCurrent();
    this.requestRender(); this.emit();
  }

  /** Light falling on a point of the desk (facing up), from each light that is on: illuminance in the scene's own
   *  units (intensity ÷ distance² × cos for spots and bulbs, intensity × cos for the sun; a softbox or window counts
   *  as its whole surface at its centre). It ignores shadows and the reflected room light. */
  meter(point = new THREE.Vector3(0, 0.001, 0.1)) {
    const up = new THREE.Vector3(0, 1, 0), parts: { id: string; label: string; value: number }[] = [];
    for (const { state: s, light } of this.entries.values()) {
      if (!s.on || s.intensity <= 0) continue;
      const p = new THREE.Vector3(...s.position), toLight = p.clone().sub(point), d2 = Math.max(1e-4, toLight.lengthSq());
      const dir = toLight.normalize(), cosI = Math.max(0, dir.dot(up));
      let v = 0;
      if (s.kind === 'sun') v = s.intensity * Math.max(0, new THREE.Vector3(...s.position).sub(new THREE.Vector3(...s.target)).normalize().dot(up));
      else if (s.kind === 'hemi') v = s.intensity * Math.PI;
      else if (s.kind === 'bulb') v = (s.intensity / d2) * cosI;
      else if (s.kind === 'spot') {
        const axis = new THREE.Vector3(...s.target).sub(p).normalize(), cosA = axis.dot(dir.clone().negate());
        const outer = Math.cos(rad(s.angle)), inner = Math.cos(rad(s.angle) * (1 - s.softness));
        const cone = THREE.MathUtils.smoothstep(cosA, outer, inner);
        v = (s.intensity / d2) * cosI * cone;
      } else {
        const axis = new THREE.Vector3(...s.target).sub(p).normalize(), cosE = Math.max(0, axis.dot(dir.clone().negate()));
        v = (s.intensity * s.width * s.height / d2) * cosI * cosE;
      }
      if (v > 0) parts.push({ id: s.id, label: s.label, value: v });
    }
    parts.sort((a, b) => b.value - a.value);
    return { total: parts.reduce((a, b) => a + b.value, 0), parts };
  }

  dispose() {
    for (const e of this.entries.values()) if (!e.state.builtIn) { this.scene.remove(e.light); e.light.dispose?.(); }
    this.entries.clear(); this.listeners.clear();
  }

  // ── inside
  private make(kind: StudioLightKind): AnyLight {
    if (kind === 'spot') {
      const l = new THREE.SpotLight(0xffffff, 1, 0, rad(32), .6, 2);
      l.shadow.mapSize.set(this.shadowRes, this.shadowRes); l.shadow.bias = -0.0002; l.shadow.normalBias = 0.02;
      return l;
    }
    if (kind === 'bulb') {
      const l = new THREE.PointLight(0xffffff, 1, 0, 2);
      l.shadow.mapSize.set(this.shadowRes / 2, this.shadowRes / 2); l.shadow.bias = -0.0005;
      return l;
    }
    if (kind === 'sun') {
      const l = new THREE.DirectionalLight(0xffffff, 1);
      l.shadow.mapSize.set(this.shadowRes, this.shadowRes); l.shadow.bias = -0.0002; l.shadow.normalBias = 0.02;
      Object.assign(l.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: .5, far: 40 });
      return l;
    }
    return new THREE.RectAreaLight(0xffffff, 1, 1, 1);   // softbox, window
  }

  private read(id: string, label: string, light: AnyLight, builtIn: boolean): StudioLightState {
    const kind: StudioLightKind = (light as THREE.HemisphereLight).isHemisphereLight ? 'hemi'
      : (light as THREE.SpotLight).isSpotLight ? 'spot' : (light as THREE.PointLight).isPointLight ? 'bulb'
      : (light as THREE.DirectionalLight).isDirectionalLight ? 'sun' : 'softbox';
    const wp = light.getWorldPosition(new THREE.Vector3());
    const tgt = 'target' in light && light.target ? light.target.getWorldPosition(new THREE.Vector3()) : wp.clone().add(new THREE.Vector3(0, -1, 0));
    const spot = light as THREE.SpotLight, rect = light as THREE.RectAreaLight;
    return {
      id, label, kind, builtIn, on: light.visible, kelvin: null, color: `#${light.color.getHexString()}`, intensity: light.intensity,
      position: v3(wp), target: v3(tgt),
      angle: spot.isSpotLight ? +deg(spot.angle).toFixed(1) : 32, softness: spot.isSpotLight ? spot.penumbra : .6,
      width: (rect as THREE.RectAreaLight).isRectAreaLight ? rect.width : 1.4, height: (rect as THREE.RectAreaLight).isRectAreaLight ? rect.height : 1,
      shadow: light.castShadow, shadowSoftness: 'shadow' in light && light.shadow ? light.shadow.radius : 4,
    };
  }

  private apply(e: Entry, s: StudioLightState) {
    const l = e.light;
    e.state = { ...s, position: [...s.position], target: [...s.target] };
    l.visible = s.on;
    l.color.set(s.color);
    l.intensity = s.intensity;
    if ((l as THREE.HemisphereLight).isHemisphereLight) return;
    // a light inside a group (the desk lamp) is moved in world space
    const parent = l.parent;
    const wp = new THREE.Vector3(...s.position);
    if (parent) { parent.updateMatrixWorld(true); l.position.copy(parent.worldToLocal(wp.clone())); } else l.position.copy(wp);
    if ('target' in l && l.target) {
      const t = l.target, tp = new THREE.Vector3(...s.target);
      if (t.parent) { t.parent.updateMatrixWorld(true); t.position.copy(t.parent.worldToLocal(tp)); } else t.position.copy(tp);
      t.updateMatrixWorld();
    }
    const spot = l as THREE.SpotLight;
    if (spot.isSpotLight) { spot.angle = rad(Math.min(89, Math.max(1, s.angle))); spot.penumbra = s.softness; }
    const rect = l as THREE.RectAreaLight;
    if (rect.isRectAreaLight) { rect.width = s.width; rect.height = s.height; rect.position.copy(wp); rect.lookAt(new THREE.Vector3(...s.target)); }
    if (!rect.isRectAreaLight) {
      l.castShadow = s.shadow;
      if ('shadow' in l && l.shadow) l.shadow.radius = s.shadowSoftness;
    }
  }

  private applyGlobals(g: StudioGlobals) {
    this.globals = { ...g };
    this.renderer.toneMappingExposure = g.exposure;
    const tm = g.toneMapping === 'aces' ? THREE.ACESFilmicToneMapping : g.toneMapping === 'neutral' ? THREE.NeutralToneMapping : THREE.AgXToneMapping;
    if (tm !== this.renderer.toneMapping) {   // a new curve means new shaders
      this.renderer.toneMapping = tm;
      this.scene.traverse((o) => {
        const m = (o as THREE.Mesh).material;
        for (const mm of ([] as THREE.Material[]).concat(m || [])) mm.needsUpdate = true;
      });
    }
    this.scene.environmentIntensity = g.environment;
  }

  private changed() { this.saveCurrent(); this.requestRender(); this.emit(); }
  private saveCurrent() { try { localStorage.setItem(CURRENT_KEY, JSON.stringify(this.snapshot('current'))); } catch { /* storage unavailable */ } }
  private loadCurrent(): LightSetup | null { try { return JSON.parse(localStorage.getItem(CURRENT_KEY) || 'null'); } catch { return null; } }
  private emit() { for (const fn of this.listeners) fn(); }
}
