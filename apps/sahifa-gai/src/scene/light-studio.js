// light-studio.js — أداة إدارة إضاءة Three.js (لمى)
// الاستخدام:
//   import { createLightStudio } from './light-studio.js';
//   const studio = createLightStudio({ scene, renderer });            // لوحة عائمة
//   const studio = createLightStudio({ scene, renderer, mount: el });  // لوحة داخل عنصر
// يحتاج importmap يعرّف 'three' و 'three/addons/'.
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { RectAreaLightHelper } from 'three/addons/helpers/RectAreaLightHelper.js';

const TM = [
  ['NoToneMapping', 'بدون'], ['LinearToneMapping', 'خطي'], ['ReinhardToneMapping', 'Reinhard'],
  ['CineonToneMapping', 'Cineon'], ['ACESFilmicToneMapping', 'ACES سينمائي'], ['AgXToneMapping', 'AgX'],
  ['NeutralToneMapping', 'محايد'],
].filter(([k]) => THREE[k] !== undefined);
const SHADOW_TYPES = ['BasicShadowMap', 'PCFShadowMap', 'PCFSoftShadowMap', 'VSMShadowMap'];
const LIGHTS = ['amb', 'hemi', 'dir', 'pt', 'spot', 'rect'];

export const DEFAULTS = {
  env: { toneMapping: 'ACESFilmicToneMapping', exposure: 1, bg: '#1d2230', shadows: true, shadowType: '2', fog: false, fogColor: '#1d2230', fogDensity: 0.02 },
  amb: { on: true, color: '#ffffff', intensity: 0.3 },
  hemi: { on: true, helper: false, sky: '#bcd8ff', ground: '#5a4a3a', intensity: 0.8 },
  dir: { on: true, helper: false, color: '#fff2dd', intensity: 2.5, az: 35, el: 50, dist: 20, cast: true, mapSize: '2048', bias: -0.0005, normalBias: 0.02, radius: 3, extent: 15 },
  pt: { on: false, helper: true, color: '#ffb35c', intensity: 80, x: 0, y: 3, z: 0, distance: 0, decay: 2, cast: false },
  spot: { on: false, helper: true, color: '#ffffff', intensity: 300, x: 6, y: 8, z: 6, tx: 0, tz: 0, angle: 30, penumbra: 0.4, distance: 0, decay: 2, cast: true },
  rect: { on: false, helper: true, color: '#ffffff', intensity: 6, width: 6, height: 3, x: 0, y: 4, z: -6, aim: true, rotY: 0, tilt: 0 },
};

export const PRESETS = {
  'نهار': { env: { exposure: 1, bg: '#cfe4f5', fog: false }, amb: { on: true, intensity: 0.25 }, hemi: { on: true, sky: '#cfe8ff', ground: '#8b7b62', intensity: 1.1 }, dir: { on: true, color: '#fff3e0', intensity: 3, az: 40, el: 55, cast: true } },
  'غروب': { env: { exposure: 1.15, bg: '#e9926a', fog: true, fogColor: '#e9926a', fogDensity: 0.018 }, amb: { on: true, color: '#ffd2b8', intensity: 0.15 }, hemi: { on: true, sky: '#ffb38a', ground: '#3b2840', intensity: 0.6 }, dir: { on: true, color: '#ff8a3d', intensity: 2.6, az: -65, el: 8, cast: true, radius: 4 } },
  'ليل': { env: { exposure: 1.2, bg: '#070b16', fog: true, fogColor: '#070b16', fogDensity: 0.03 }, amb: { on: true, color: '#3550a0', intensity: 0.12 }, hemi: { on: true, sky: '#1c2c5a', ground: '#050508', intensity: 0.35 }, dir: { on: true, color: '#9fb6ff', intensity: 0.35, az: 120, el: 35, cast: true }, pt: { on: true, color: '#ffc46b', intensity: 120, x: 0, y: 2.5, z: 0, cast: true }, spot: { on: true, color: '#e6efff', intensity: 500, x: -6, y: 9, z: 5, angle: 22, penumbra: 0.5, cast: true } },
  'استوديو': { env: { exposure: 1, bg: '#26272b', fog: false }, amb: { on: true, intensity: 0.2 }, dir: { on: true, color: '#ffffff', intensity: 1.8, az: 45, el: 40, cast: true, radius: 5 }, rect: { on: true, color: '#ffffff', intensity: 8, width: 8, height: 4, x: -7, y: 6, z: 4, aim: true }, spot: { on: true, color: '#cfe0ff', intensity: 350, x: 0, y: 7, z: -9, angle: 35, penumbra: 0.8, cast: false } },
  'داخلي': { env: { exposure: 1.1, bg: '#18181c', fog: false }, amb: { on: true, color: '#ffe9d6', intensity: 0.08 }, rect: { on: true, color: '#dff0ff', intensity: 14, width: 5, height: 3.5, x: 0, y: 3, z: -8, aim: true }, pt: { on: true, color: '#ffb35c', intensity: 90, x: 3, y: 2.2, z: 2, cast: true } },
  'مدينة بيضاء': { env: { toneMapping: 'ACESFilmicToneMapping', exposure: 1.05, bg: '#f3f3f1', fog: true, fogColor: '#f3f3f1', fogDensity: 0.012, shadows: true, shadowType: '1' }, amb: { on: true, intensity: 0.45 }, hemi: { on: true, sky: '#ffffff', ground: '#d6d6d2', intensity: 1.5 }, dir: { on: true, color: '#ffffff', intensity: 1.7, az: 30, el: 58, cast: true, radius: 4, extent: 18 } },
};

const ON = ['on', 'chk', 'تشغيل'], HELP = ['helper', 'chk', 'إظهار المساعد'];
function schema(P) {
  return [
    { id: 'env', name: 'البيئة', f: [
      ['toneMapping', 'sel', 'تحويل الألوان', TM], ['exposure', 'rng', 'التعريض', 0, 3, 0.01], ['bg', 'col', 'لون الخلفية'],
      ['shadows', 'chk', 'تفعيل الظلال'], ['shadowType', 'sel', 'نوع الظل', [['0', 'حاد'], ['1', 'PCF'], ['2', 'PCF ناعم'], ['3', 'VSM']]],
      ['fog', 'chk', 'ضباب'], ['fogColor', 'col', 'لون الضباب'], ['fogDensity', 'rng', 'كثافة الضباب', 0, 0.1, 0.001]] },
    { id: 'amb', name: 'محيطي', en: 'AmbientLight', tip: 'يضيء كل شيء بالتساوي من كل الاتجاهات، بلا ظلال ولا تجسيم.', f: [ON, ['color', 'col', 'اللون'], ['intensity', 'rng', 'الشدة', 0, 5, 0.01]] },
    { id: 'hemi', name: 'سماء/أرض', en: 'HemisphereLight', tip: 'لون من السماء ولون من الأرض يمتزجان حسب اتجاه السطح؛ أنسب إضاءة محيط للخارج.', f: [ON, HELP, ['sky', 'col', 'لون السماء'], ['ground', 'col', 'لون الأرض'], ['intensity', 'rng', 'الشدة', 0, 5, 0.01]] },
    { id: 'dir', name: 'شمس', en: 'DirectionalLight', tip: 'أشعة متوازية من مصدر بعيد كالشمس. الظل يُحسب داخل صندوق «امتداد الظل».', f: [ON, HELP, ['color', 'col', 'اللون'], ['intensity', 'rng', 'الشدة', 0, 10, 0.01],
      ['az', 'rng', 'الاتجاه°', -180, 180, 1], ['el', 'rng', 'الارتفاع°', 0, 90, 1], ['dist', 'rng', 'المسافة', 1, P * 3, 0.1],
      ['cast', 'chk', 'يلقي ظلاً'], ['mapSize', 'sel', 'دقة الظل', ['512', '1024', '2048', '4096'].map(v => [v, v])],
      ['extent', 'rng', 'امتداد الظل', 1, P * 3, 0.5], ['bias', 'rng', 'انحياز bias', -0.005, 0.005, 0.0001], ['normalBias', 'rng', 'normalBias', 0, 0.1, 0.001], ['radius', 'rng', 'نعومة الحافة', 0, 10, 0.1]] },
    { id: 'pt', name: 'نقطي', en: 'PointLight', tip: 'مصباح يشع في كل الاتجاهات من نقطة. المسافة 0 = بلا حد.', f: [ON, HELP, ['color', 'col', 'اللون'], ['intensity', 'rng', 'الشدة', 0, 500, 0.5],
      ['x', 'rng', 'X', -P, P, 0.1], ['y', 'rng', 'Y', 0, P, 0.1], ['z', 'rng', 'Z', -P, P, 0.1], ['distance', 'rng', 'المسافة', 0, P * 3, 0.1], ['decay', 'rng', 'التلاشي', 0, 3, 0.01], ['cast', 'chk', 'يلقي ظلاً']] },
    { id: 'spot', name: 'كشّاف', en: 'SpotLight', tip: 'مخروط ضوء موجّه نحو هدف. الحافة الناعمة penumbra تليّن طرف الدائرة.', f: [ON, HELP, ['color', 'col', 'اللون'], ['intensity', 'rng', 'الشدة', 0, 1000, 1],
      ['x', 'rng', 'X', -P, P, 0.1], ['y', 'rng', 'Y', 0, P, 0.1], ['z', 'rng', 'Z', -P, P, 0.1], ['tx', 'rng', 'هدف X', -P, P, 0.1], ['tz', 'rng', 'هدف Z', -P, P, 0.1],
      ['angle', 'rng', 'زاوية المخروط°', 1, 90, 0.5], ['penumbra', 'rng', 'نعومة الحافة', 0, 1, 0.01], ['distance', 'rng', 'المسافة', 0, P * 3, 0.1], ['decay', 'rng', 'التلاشي', 0, 3, 0.01], ['cast', 'chk', 'يلقي ظلاً']] },
    { id: 'rect', name: 'مساحي', en: 'RectAreaLight', tip: 'لوح مضيء كالنافذة أو الشاشة. يعمل مع MeshStandard/Physical فقط، ولا يلقي ظلاً.', f: [ON, HELP, ['color', 'col', 'اللون'], ['intensity', 'rng', 'الشدة', 0, 30, 0.1],
      ['width', 'rng', 'العرض', 0.1, P, 0.1], ['height', 'rng', 'الارتفاع', 0.1, P, 0.1], ['x', 'rng', 'X', -P, P, 0.1], ['y', 'rng', 'Y', 0, P, 0.1], ['z', 'rng', 'Z', -P, P, 0.1],
      ['aim', 'chk', 'موجّه نحو المركز'], ['rotY', 'rng', 'الدوران°', -180, 180, 1], ['tilt', 'rng', 'الميل°', -90, 90, 1]] },
  ];
}

const CSS = `
.ls{--p:light-dark(#fff,#16171a);--i:light-dark(#18191c,#eceef2);--m:light-dark(#6b6f78,#9a9fa9);--l:light-dark(#e6e7ea,#2a2c31);--a:#ff5a36;
 color-scheme:light dark;background:var(--p);color:var(--i);font:13px/1.35 'IBM Plex Sans Arabic',system-ui,sans-serif;direction:rtl;display:flex;flex-direction:column;overflow:hidden;position:relative}
.ls *{box-sizing:border-box;min-width:0}
.ls.float{position:fixed;top:12px;inset-inline-end:12px;width:340px;max-height:calc(100dvh - 24px);border-radius:12px;box-shadow:0 12px 40px #0006;z-index:9999}
.ls.dock{height:100%}
.ls.min .ls-tabs,.ls.min .ls-body,.ls.min .ls-foot,.ls.min .ls-pre{display:none}
.ls-head{display:flex;align-items:center;gap:8px;padding:10px 12px 6px}
.ls-head b{font-size:15px;flex:1}
.ls-pre{display:flex;flex-wrap:wrap;gap:4px;padding:0 12px 8px}
.ls button,.ls select{font:inherit;color:inherit;background:transparent;border:1px solid var(--l);border-radius:7px;padding:4px 9px;cursor:pointer;min-height:28px}
.ls button:hover{border-color:var(--a)}
.ls :focus-visible{outline:2px solid var(--a);outline-offset:1px}
.ls-pre button{border-radius:20px;font-size:12px}
.ls-tabs{display:grid;grid-template-columns:repeat(4,1fr);gap:3px;padding:0 12px 8px;border-bottom:1px solid var(--l)}
.ls-tabs button{padding:5px 2px;display:flex;align-items:center;justify-content:center;gap:5px;font-size:12px}
.ls-tabs button[aria-selected=true]{background:var(--i);color:var(--p);border-color:var(--i)}
.ls-dot{width:7px;height:7px;border-radius:50%;background:var(--l)}.ls-dot.on{background:var(--a)}
.ls-body{flex:1;overflow:auto;padding:8px 12px}
.ls-sec[hidden]{display:none}
.ls-tip{color:var(--m);font-size:12px;margin:0 0 6px}.ls-en{color:var(--m);font:11px ui-monospace,monospace;direction:ltr;display:inline-block}
.ls-r{display:grid;grid-template-columns:96px 1fr 64px;align-items:center;gap:8px;min-height:30px}
.ls-r>span{color:var(--m);font-size:12px}
.ls-r input[type=range]{width:100%;accent-color:var(--a);direction:ltr}
.ls-r input[type=number]{width:100%;font:12px ui-monospace,monospace;color:inherit;background:transparent;border:1px solid var(--l);border-radius:6px;padding:3px 4px;direction:ltr}
.ls-r input[type=color]{width:100%;height:26px;border:1px solid var(--l);border-radius:6px;background:none;padding:1px;cursor:pointer}
.ls-r code{font:11px ui-monospace,monospace;color:var(--m);direction:ltr}
.ls-r select{width:100%;grid-column:2/4}
.ls-sw{grid-column:2/4;justify-self:start;appearance:none;width:36px;height:20px;border-radius:20px;background:var(--l);position:relative;cursor:pointer;margin:0}
.ls-sw::after{content:'';position:absolute;top:2px;right:2px;width:16px;height:16px;border-radius:50%;background:#fff;transition:.15s}
.ls-sw:checked{background:var(--a)}.ls-sw:checked::after{right:18px}
.ls-foot{display:flex;flex-wrap:wrap;gap:4px;padding:8px 12px;border-top:1px solid var(--l)}
.ls-foot .pri{background:var(--a);border-color:var(--a);color:#fff}
.ls-dlg{position:absolute;inset:0;background:var(--p);display:flex;flex-direction:column;gap:8px;padding:12px;z-index:2}
.ls-dlg[hidden]{display:none}
.ls-dlg textarea{flex:1;width:100%;font:11.5px/1.5 ui-monospace,monospace;direction:ltr;text-align:left;color:inherit;background:light-dark(#f6f6f7,#0e0f11);border:1px solid var(--l);border-radius:8px;padding:8px;resize:none}
.ls-dlg div{display:flex;gap:6px;flex-wrap:wrap}.ls-msg{color:var(--a);font-size:12px;align-self:center}
.ls-save{display:flex;gap:4px;padding:0 12px 8px}.ls-save[hidden]{display:none}
.ls-save input{flex:1;font:inherit;color:inherit;background:transparent;border:1px solid var(--l);border-radius:7px;padding:4px 8px;min-height:28px}
.ls-pre button.named{border-style:dashed}
@media (prefers-reduced-motion:reduce){.ls *{transition:none!important}}
`;

const clone = o => JSON.parse(JSON.stringify(o));
function merge(base, over) {
  for (const t in over) if (base[t] && over[t] && typeof over[t] === 'object') Object.assign(base[t], over[t]);
  return base;
}
const rad = THREE.MathUtils.degToRad;
const r4 = v => +(+v).toFixed(4);
export function sunPosition(d, c = new THREE.Vector3()) {
  const a = rad(d.az), e = rad(d.el);
  return new THREE.Vector3(c.x + d.dist * Math.cos(e) * Math.sin(a), c.y + d.dist * Math.sin(e), c.z + d.dist * Math.cos(e) * Math.cos(a));
}

export function createLightStudio(opts) {
  const { scene, renderer } = opts;
  const P = opts.range || 30;
  const center = opts.center || new THREE.Vector3();
  const KEY = opts.storageKey === undefined ? 'lama-light-studio-v1' : opts.storageKey;
  const TABS = schema(P);

  // ---------- الحالة ----------
  let S = clone(DEFAULTS);
  let saved = null;
  if (opts.settings) saved = opts.settings;
  else if (KEY) { try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {} }
  if (saved) merge(S, saved);
  let hist = [JSON.stringify(S)], hi = 0;

  // ---------- الأضواء ----------
  RectAreaLightUniformsLib.init();
  const L = {
    amb: new THREE.AmbientLight(), hemi: new THREE.HemisphereLight(), dir: new THREE.DirectionalLight(),
    pt: new THREE.PointLight(), spot: new THREE.SpotLight(), rect: new THREE.RectAreaLight(),
  };
  const group = new THREE.Group(); group.name = 'LightStudio';
  for (const k in L) { L[k].name = 'LightStudio:' + k; group.add(L[k]); }
  group.add(L.dir.target, L.spot.target);
  L.hemi.position.set(center.x, center.y + 10, center.z);
  L.pt.shadow.mapSize.set(1024, 1024); L.spot.shadow.mapSize.set(1024, 1024);
  L.pt.shadow.bias = -0.0005; L.spot.shadow.bias = -0.0005;
  scene.add(group);
  const H = {
    hemi: new THREE.HemisphereLightHelper(L.hemi, 1.5), dir: new THREE.DirectionalLightHelper(L.dir, 2),
    pt: new THREE.PointLightHelper(L.pt, 0.5), spot: new THREE.SpotLightHelper(L.spot), rect: new RectAreaLightHelper(L.rect),
  };
  group.add(H.hemi, H.dir, H.pt, H.spot); L.rect.add(H.rect);

  let lastTM = null, fog = null;
  function dirty() {
    scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); });
  }
  function resetShadow(l) { if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; } }

  function apply() {
    const s = S, e = s.env;
    // البيئة
    renderer.toneMapping = THREE[e.toneMapping] ?? THREE.NoToneMapping;
    renderer.toneMappingExposure = e.exposure;
    if (!opts.keepBackground) {
      if (scene.background && scene.background.isColor) scene.background.set(e.bg); else scene.background = new THREE.Color(e.bg);
    }
    if (!opts.keepFog) {
      if (e.fog) { if (!fog) fog = new THREE.FogExp2(e.fogColor, e.fogDensity); fog.color.set(e.fogColor); fog.density = e.fogDensity; scene.fog = fog; }
      else if (scene.fog === fog) scene.fog = null;
    }
    const st = THREE[SHADOW_TYPES[+e.shadowType]];
    let needDirty = false;
    if (renderer.shadowMap.enabled !== e.shadows || renderer.shadowMap.type !== st) {
      renderer.shadowMap.enabled = e.shadows; renderer.shadowMap.type = st;
      [L.dir, L.pt, L.spot].forEach(resetShadow); needDirty = true;
    }
    if (lastTM !== renderer.toneMapping) { lastTM = renderer.toneMapping; needDirty = true; }
    if (needDirty) dirty();

    // محيطي
    L.amb.visible = s.amb.on; L.amb.color.set(s.amb.color); L.amb.intensity = s.amb.intensity;
    // سماء/أرض
    L.hemi.visible = s.hemi.on; L.hemi.color.set(s.hemi.sky); L.hemi.groundColor.set(s.hemi.ground); L.hemi.intensity = s.hemi.intensity;
    // شمس
    const d = s.dir, dl = L.dir;
    dl.visible = d.on; dl.color.set(d.color); dl.intensity = d.intensity;
    dl.position.copy(sunPosition(d, center)); dl.target.position.copy(center);
    dl.castShadow = d.cast;
    const cam = dl.shadow.camera, x = d.extent;
    cam.left = -x; cam.right = x; cam.top = x; cam.bottom = -x; cam.near = 0.5; cam.far = d.dist + x * 2; cam.updateProjectionMatrix();
    dl.shadow.bias = d.bias; dl.shadow.normalBias = d.normalBias; dl.shadow.radius = d.radius;
    const ms = +d.mapSize;
    if (dl.shadow.mapSize.x !== ms) { dl.shadow.mapSize.set(ms, ms); resetShadow(dl); }
    // نقطي
    const p = s.pt;
    L.pt.visible = p.on; L.pt.color.set(p.color); L.pt.intensity = p.intensity; L.pt.position.set(p.x, p.y, p.z);
    L.pt.distance = p.distance; L.pt.decay = p.decay; L.pt.castShadow = p.cast;
    // كشاف
    const k = s.spot, sl = L.spot;
    sl.visible = k.on; sl.color.set(k.color); sl.intensity = k.intensity; sl.position.set(k.x, k.y, k.z);
    sl.target.position.set(k.tx, center.y, k.tz); sl.angle = rad(k.angle); sl.penumbra = k.penumbra;
    sl.distance = k.distance; sl.decay = k.decay; sl.castShadow = k.cast;
    // مساحي
    const r = s.rect, rl = L.rect;
    rl.visible = r.on; rl.color.set(r.color); rl.intensity = r.intensity; rl.width = r.width; rl.height = r.height;
    rl.position.set(r.x, r.y, r.z);
    if (r.aim) rl.lookAt(center); else rl.rotation.set(rad(r.tilt), rad(r.rotY), 0, 'YXZ');

    // المساعدات
    group.updateMatrixWorld(true);
    for (const t in H) {
      H[t].visible = !!(s[t].on && s[t].helper);
      if (H[t].visible && H[t].update) H[t].update();
    }
    updateDots();
  }

  // ---------- الكود الناتج ----------
  function toCode() {
    const s = S, c = v => '0x' + v.slice(1), o = [], v3 = v => `${r4(v.x)}, ${r4(v.y)}, ${r4(v.z)}`;
    o.push('// ===== إعدادات الإضاءة — من أداة إدارة الإضاءة =====');
    o.push(`renderer.toneMapping = THREE.${s.env.toneMapping};`);
    o.push(`renderer.toneMappingExposure = ${r4(s.env.exposure)};`);
    o.push(`renderer.shadowMap.enabled = ${s.env.shadows};`);
    o.push(`renderer.shadowMap.type = THREE.${SHADOW_TYPES[+s.env.shadowType]};`);
    o.push(`scene.background = new THREE.Color(${c(s.env.bg)});`);
    if (s.env.fog) o.push(`scene.fog = new THREE.FogExp2(${c(s.env.fogColor)}, ${r4(s.env.fogDensity)});`);
    if (s.amb.on) o.push('', `const ambient = new THREE.AmbientLight(${c(s.amb.color)}, ${r4(s.amb.intensity)});`, 'scene.add(ambient);');
    if (s.hemi.on) o.push('', `const hemi = new THREE.HemisphereLight(${c(s.hemi.sky)}, ${c(s.hemi.ground)}, ${r4(s.hemi.intensity)});`, `hemi.position.set(${v3(L.hemi.position)});`, 'scene.add(hemi);');
    if (s.dir.on) {
      const d = s.dir;
      o.push('', `const sun = new THREE.DirectionalLight(${c(d.color)}, ${r4(d.intensity)});`, `sun.position.set(${v3(L.dir.position)});`,
        `sun.target.position.set(${v3(center)});`, 'scene.add(sun, sun.target);');
      if (d.cast) o.push('sun.castShadow = true;', `sun.shadow.mapSize.set(${d.mapSize}, ${d.mapSize});`,
        `Object.assign(sun.shadow.camera, { left: -${d.extent}, right: ${d.extent}, top: ${d.extent}, bottom: -${d.extent}, near: 0.5, far: ${r4(d.dist + d.extent * 2)} });`,
        'sun.shadow.camera.updateProjectionMatrix();', `sun.shadow.bias = ${r4(d.bias)};`, `sun.shadow.normalBias = ${r4(d.normalBias)};`, `sun.shadow.radius = ${r4(d.radius)};`);
    }
    if (s.pt.on) {
      const p = s.pt;
      o.push('', `const bulb = new THREE.PointLight(${c(p.color)}, ${r4(p.intensity)}, ${r4(p.distance)}, ${r4(p.decay)});`, `bulb.position.set(${p.x}, ${p.y}, ${p.z});`, 'scene.add(bulb);');
      if (p.cast) o.push('bulb.castShadow = true;', 'bulb.shadow.mapSize.set(1024, 1024);', 'bulb.shadow.bias = -0.0005;');
    }
    if (s.spot.on) {
      const k = s.spot;
      o.push('', `const spot = new THREE.SpotLight(${c(k.color)}, ${r4(k.intensity)}, ${r4(k.distance)}, THREE.MathUtils.degToRad(${k.angle}), ${r4(k.penumbra)}, ${r4(k.decay)});`,
        `spot.position.set(${k.x}, ${k.y}, ${k.z});`, `spot.target.position.set(${k.tx}, ${r4(center.y)}, ${k.tz});`, 'scene.add(spot, spot.target);');
      if (k.cast) o.push('spot.castShadow = true;', 'spot.shadow.mapSize.set(1024, 1024);', 'spot.shadow.bias = -0.0005;');
    }
    if (s.rect.on) {
      const r = s.rect;
      o.push('', "// يحتاج: import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';",
        'RectAreaLightUniformsLib.init();', `const panel = new THREE.RectAreaLight(${c(r.color)}, ${r4(r.intensity)}, ${r.width}, ${r.height});`,
        `panel.position.set(${r.x}, ${r.y}, ${r.z});`,
        r.aim ? `panel.lookAt(${v3(center)});` : `panel.rotation.set(THREE.MathUtils.degToRad(${r.tilt}), THREE.MathUtils.degToRad(${r.rotY}), 0, 'YXZ');`,
        'scene.add(panel);');
    }
    o.push('', '// تذكير: فعّلي mesh.castShadow و mesh.receiveShadow على المجسمات التي تحتاج ظلالاً.');
    return o.join('\n');
  }

  // ---------- اللوحة ----------
  if (!document.getElementById('ls-css')) {
    const st = document.createElement('style'); st.id = 'ls-css'; st.textContent = CSS; document.head.appendChild(st);
  }
  const root = document.createElement('div');
  root.className = 'ls ' + (opts.mount ? 'dock' : 'float');
  const field = (t, [k, type, lab, a, b, c]) => {
    const id = `ls-${t}-${k}`, data = `data-t="${t}" data-k="${k}"`;
    if (type === 'rng') return `<label class="ls-r" for="${id}"><span>${lab}</span><input type="range" id="${id}" ${data} min="${a}" max="${b}" step="${c}"><input type="number" ${data} min="${a}" max="${b}" step="${c}" aria-label="${lab}"></label>`;
    if (type === 'col') return `<label class="ls-r" for="${id}"><span>${lab}</span><input type="color" id="${id}" ${data}><code data-hex="${t}.${k}"></code></label>`;
    if (type === 'chk') return `<label class="ls-r" for="${id}"><span>${lab}</span><input type="checkbox" class="ls-sw" id="${id}" ${data}></label>`;
    return `<label class="ls-r" for="${id}"><span>${lab}</span><select id="${id}" ${data}>${a.map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></label>`;
  };
  root.innerHTML = `
    <div class="ls-head"><b>إدارة الإضاءة</b>${opts.mount ? '' : '<button data-a="min" aria-label="تصغير اللوحة">–</button>'}</div>
    <div class="ls-pre">${Object.keys(PRESETS).map(n => `<button data-pre="${n}">${n}</button>`).join('')}</div>
    <div class="ls-tabs" role="tablist">${TABS.map((t, i) => `<button role="tab" data-tab="${t.id}" aria-selected="${i === 0}">${t.id === 'env' ? '' : `<i class="ls-dot" data-dot="${t.id}"></i>`}${t.name}</button>`).join('')}</div>
    <div class="ls-body">${TABS.map((t, i) => `<section class="ls-sec" data-sec="${t.id}" ${i ? 'hidden' : ''}>
      ${t.tip ? `<p class="ls-tip">${t.tip} <span class="ls-en">${t.en}</span></p>` : ''}${t.f.map(f => field(t.id, f)).join('')}</section>`).join('')}</div>
    <div class="ls-foot">
      <button data-a="undo" aria-label="تراجع">↶ تراجع</button><button data-a="redo" aria-label="إعادة">↷ إعادة</button>
      <button data-a="reset">افتراضي</button><button data-a="json">JSON</button><button data-a="saveas">حفظ الإعدادات باسم</button><button data-a="code" class="pri">الكود</button>
    </div>
    <div class="ls-save" hidden><input placeholder="اسم الإعدادات" aria-label="اسم الإعدادات"><button data-a="dosave" class="pri">حفظ</button><button data-a="nosave">إلغاء</button></div>
    <div class="ls-dlg" hidden><b class="ls-dt"></b><textarea spellcheck="false"></textarea>
      <div><button data-a="copy" class="pri">نسخ</button><button data-a="load" hidden>تطبيق الإعدادات الملصقة</button><button data-a="close">إغلاق</button><span class="ls-msg"></span></div></div>`;
  (opts.mount || document.body).appendChild(root);

  const $ = s => root.querySelector(s), $$ = s => root.querySelectorAll(s);
  const dlg = $('.ls-dlg'), ta = dlg.querySelector('textarea'), msg = $('.ls-msg');

  function sync() {
    $$('[data-t]').forEach(el => {
      const v = S[el.dataset.t][el.dataset.k];
      if (el.type === 'checkbox') el.checked = !!v; else if (el.type === 'number') el.value = r4(v); else el.value = v;
    });
    $$('[data-hex]').forEach(el => { const [t, k] = el.dataset.hex.split('.'); el.textContent = S[t][k]; });
  }
  function updateDots() { root.querySelectorAll('[data-dot]').forEach(el => el.classList.toggle('on', !!S[el.dataset.dot].on)); }
  function save() { if (KEY) try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  // الإعدادات المحفوظة بأسماء: تظهر بجانب القوالب، والنقر عليها يطبّقها
  const NAMED = (KEY || 'lama-light-studio-v1') + ':named';
  function named() { try { return JSON.parse(localStorage.getItem(NAMED) || '{}'); } catch (e) { return {}; } }
  function renderNamed() {
    const pre = $('.ls-pre');
    pre.querySelectorAll('.named').forEach(b => b.remove());
    for (const n of Object.keys(named())) {
      const b = document.createElement('button'); b.className = 'named'; b.dataset.named = n; b.textContent = n; pre.appendChild(b);
    }
  }
  function push() {
    const j = JSON.stringify(S); if (j === hist[hi]) return;
    hist = hist.slice(0, hi + 1); hist.push(j); if (hist.length > 80) hist.shift(); hi = hist.length - 1;
  }
  function setAll(obj, record = true) { S = merge(clone(DEFAULTS), obj); apply(); sync(); save(); if (record) push(); }

  root.addEventListener('input', e => {
    const el = e.target, t = el.dataset.t, k = el.dataset.k; if (!t) return;
    let v = el.type === 'checkbox' ? el.checked : (el.type === 'range' || el.type === 'number') ? parseFloat(el.value) : el.value;
    if (typeof v === 'number' && isNaN(v)) return;
    S[t][k] = v; apply();
    $$(`[data-t="${t}"][data-k="${k}"]`).forEach(o => { if (o !== el) { if (o.type === 'number') o.value = r4(v); else if (o.type !== 'checkbox') o.value = v; } });
    const hx = root.querySelector(`[data-hex="${t}.${k}"]`); if (hx) hx.textContent = v;
    save();
  });
  root.addEventListener('change', e => { if (e.target.dataset.t) push(); });

  function openDlg(title, text, canLoad) {
    $('.ls-dt').textContent = title; ta.value = text; ta.readOnly = !canLoad;
    $('[data-a="load"]').hidden = !canLoad; msg.textContent = ''; dlg.hidden = false; ta.focus();
  }
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tab) {
      $$('[data-tab]').forEach(x => x.setAttribute('aria-selected', x === b));
      $$('[data-sec]').forEach(s => { s.hidden = s.dataset.sec !== b.dataset.tab; });
      return;
    }
    if (b.dataset.named) { const v = named()[b.dataset.named]; if (v) setAll(clone(v)); return; }
    if (b.dataset.pre) {
      const base = clone(DEFAULTS); LIGHTS.forEach(l => { base[l].on = false; });
      setAll(merge(base, clone(PRESETS[b.dataset.pre]))); return;
    }
    const a = b.dataset.a;
    if (a === 'min') { root.classList.toggle('min'); b.textContent = root.classList.contains('min') ? '+' : '–'; }
    if (a === 'undo' && hi > 0) { hi--; setAll(JSON.parse(hist[hi]), false); }
    if (a === 'redo' && hi < hist.length - 1) { hi++; setAll(JSON.parse(hist[hi]), false); }
    if (a === 'reset') setAll(clone(DEFAULTS));
    if (a === 'code') openDlg('كود الإضاءة — الصقيه في مشهد موقعك', toCode(), false);
    if (a === 'json') openDlg('إعدادات JSON — انسخيها للحفظ، أو الصقي إعدادات سابقة ثم «تطبيق»', JSON.stringify(S, null, 1), true);
    if (a === 'close') dlg.hidden = true;
    if (a === 'saveas') { const f = $('.ls-save'); f.hidden = !f.hidden; if (!f.hidden) f.querySelector('input').focus(); }
    if (a === 'nosave') { $('.ls-save').hidden = true; }
    if (a === 'dosave') {
      const inp = $('.ls-save input'), n = inp.value.trim();
      if (!n) { inp.focus(); return; }
      const all = named(); all[n] = clone(S);
      try { localStorage.setItem(NAMED, JSON.stringify(all)); } catch (e) {}
      inp.value = ''; $('.ls-save').hidden = true; renderNamed();
    }
    if (a === 'copy') {
      ta.select();
      (navigator.clipboard ? navigator.clipboard.writeText(ta.value) : Promise.reject())
        .then(() => { msg.textContent = 'تم النسخ'; })
        .catch(() => { try { document.execCommand('copy'); msg.textContent = 'تم النسخ'; } catch (er) { msg.textContent = 'النص محدد — انسخيه يدوياً'; } });
    }
    if (a === 'load') {
      try { setAll(JSON.parse(ta.value)); dlg.hidden = true; } catch (er) { msg.textContent = 'النص ليس JSON صالحاً'; }
    }
  });

  apply(); sync(); renderNamed();
  root.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.closest('.ls-save')) $('[data-a="dosave"]').click(); });

  return {
    lights: L, helpers: H, group, apply, toCode, panel: root,
    getSettings: () => clone(S),
    setSettings: obj => setAll(obj),
    showHelpers(v) { for (const t in H) S[t].helper = v; apply(); sync(); },
    dispose() {
      root.remove(); scene.remove(group);
      Object.values(H).forEach(h => h.dispose && h.dispose());
      Object.values(L).forEach(l => l.dispose && l.dispose());
    },
  };
}
