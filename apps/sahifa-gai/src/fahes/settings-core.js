// settings-core.js — إعدادات تهيئة المشروع: المخطط، القيم المرجعية، مولّد الكود، والفحص
// القيم الافتراضية منقولة حرفياً من «حلول وممنوعات لتهيئة مثالية للمشروع».

const TM = ['AgXToneMapping', 'ACESFilmicToneMapping', 'NeutralToneMapping', 'ReinhardToneMapping', 'CineonToneMapping', 'LinearToneMapping', 'NoToneMapping'];

// f(key, type, label, default, extra)
// الأنواع: num, bool, sel, col, vec (مصفوفة نصوص), expr (تعبير JS), text, ban (true = ممنوع)
// dev: true ⇒ القيمة { pc, ipad }
const f = (k, t, l, d, x = {}) => ({ k, t, l, d, ...x });

export const CARDS = [
  // ===== ١. البكسل والخامات =====
  { tab: 1, title: 'تدرج الدقة حسب مساحة الشاشة', sub: 'Texel Density 2x Matching', fields: [
    f('tx.mult', 'num', 'معامل كثافة البكسل ×', 2, { step: 0.5, min: 1, h: 'مساحة 500×500 بكسل ← خامة 1000×1000' }),
    f('tx.project', 'bool', 'حساب المساحة كل إطار (Box3.project في useFrame)', true)] },
  { tab: 1, title: 'توليد المستويات النقية', fields: [
    f('tx.bitmap', 'bool', 'createImageBitmap', true),
    f('tx.resizeQuality', 'sel', 'resizeQuality', 'high', { o: ['high', 'medium', 'low', 'pixelated'] }),
    f('tx.canvas', 'bool', 'THREE.CanvasTexture بألوان خام', true),
    f('tx.format', 'sel', 'الصيغة', 'RGBA8 / sRGB', { o: ['RGBA8 / sRGB', 'RGBA8 / Linear'] }),
    f('tx.aspect', 'bool', 'نفس نسبة الطول والعرض الأصلية', true)] },
  { tab: 1, title: 'الدمج والنعومة', fields: [
    f('tx.mipmaps', 'bool', 'generateMipmaps', true),
    f('tx.minFilter', 'sel', 'المرشح', 'LinearMipmapLinearFilter', { o: ['LinearMipmapLinearFilter', 'LinearMipmapNearestFilter', 'LinearFilter'] }),
    f('tx.aniso', 'sel', 'Anisotropy', 'max', { o: [['max', 'الأقصى getMaxAnisotropy()'], '16', '8', '4', '1'], h: 'يمنع تموّج الحروف عند النظر للمكتب بزاوية مائلة' })] },
  { tab: 1, title: 'التخزين وذاكرة الآيباد', fields: [
    f('tx.idb', 'bool', 'IndexedDB عبر idb-keyval', true),
    f('tx.store', 'sel', 'صيغة الحفظ', 'WebP Lossless / PNG', { o: ['WebP Lossless / PNG', 'WebP Lossless', 'PNG'] }),
    f('tx.worker', 'bool', 'Web Worker (comlink)', true),
    f('tx.dispose', 'bool', 'texture.dispose() فور تغيّر مستوى الزوم', true)] },
  { tab: 1, title: 'الممنوعات', ban: true, fields: [
    f('ban.basis', 'ban', 'Basis Universal بكل مكوناته (basis_encoder.wasm, UASTC, ETC1S, toktx)', true),
    f('ban.pica', 'ban', 'مكتبات تغيير الأبعاد وفرض مضاعفات 2 (pica, Power-of-Two)', true),
    f('ban.adaptive', 'ban', 'خفض الدقة التلقائي (<AdaptiveDpr />, <PerformanceMonitor />)', true),
    f('ban.fxaa', 'ban', 'مرشحات التنعيم الضبابية (FXAA)', true)] },

  // ===== ٢. البوليجونز والتضاريس =====
  { tab: 2, title: 'ضغط الهندسة النقي', fields: [
    f('geo.meshopt', 'bool', 'MeshoptDecoder من three-stdlib لملفات .glb', true, { h: 'يحافظ على إحداثيات النقاط بدقتها الأصلية 100%' })] },
  { tab: 2, title: 'التدرج الهندسي حسب الزوم', sub: 'Geometry LOD', fields: [
    f('geo.lod', 'bool', '<Detailed /> — High-Poly قريباً، Mid-Poly بعيداً', true),
    f('geo.lodDist', 'text', 'مسافات التبديل', '', { ph: 'غير محددة في المرجع' })] },
  { tab: 2, title: 'نعومة الحواف والتضاريس', fields: [
    f('geo.bevel', 'sel', 'تقسيمات الشطفة Bevel', '2–3', { o: [['2–3', '2 إلى 3'], '2', '3'] }),
    f('geo.weighted', 'bool', 'معدّل Weighted Normal في بليندر', true),
    f('geo.nmDepth', 'sel', 'خرائط التضاريس (Normal Map)', '8-bit / JPG', { o: [['8-bit / JPG', '8-bit أو JPG — المفضّل'], '8-bit PNG', 'JPG', '16-bit PNG'], h: 'مسموح ومفضّل بقرارك (كان ممنوعاً في المرجع)' }),
    f('geo.nmSpace', 'sel', 'فضاء ألوانها', 'NoColorSpace', { o: ['NoColorSpace', 'SRGBColorSpace'] })] },
  { tab: 2, title: 'التكرار وإخفاء غير المرئي', fields: [
    f('geo.separate', 'bool', 'كل قطعة كائن مستقل (Frustum Culling)', true),
    f('geo.instances', 'bool', '<Instances /> — نداء رسم واحد', true),
    f('geo.instList', 'text', 'العناصر المكررة', 'حلقات السلك الحلزوني، الدبابيس، الأقلام')] },
  { tab: 2, title: 'الممنوعات', ban: true, fields: [
    f('ban.merge', 'ban', 'دمج المكتب والمجسمات والدفتر في كتلة واحدة', true),
    f('ban.decimate', 'ban', 'أداة Decimate العشوائية', true),
    f('ban.draco', 'ban', 'ضغط Draco بقيم تقريب منخفضة', true)] },

  // ===== ٣. الدفتر التفاعلي =====
  { tab: 3, title: 'مكتبة تقليب الصفحات', sub: 'quick_flipbook', fields: [
    f('fb.flipDuration', 'num', 'flipDuration', 0.5, { step: 0.05 }),
    f('fb.yBetween', 'num', 'yBetweenPages', 0.001, { step: 0.0001 }),
    f('fb.subdiv', 'num', 'pageSubdivisions', 20, { step: 1 }),
    f('fb.scaleX', 'text', 'book.scale.x — نسبة الورق الحقيقي', '', { ph: 'حسب مقاس الورق' })] },
  { tab: 3, title: 'الربط مع الذاكرة النقية', fields: [
    f('fb.active', 'bool', 'الصفحات النشطة فقط في book.setPages()', true),
    f('fb.texel', 'bool', 'مرتبطة بـ CanvasTexture (Texel Density 2x)', true),
    f('fb.far', 'bool', 'الصفحات البعيدة عناصر فارغة ("")', true)] },
  { tab: 3, title: 'الممنوعات', ban: true, fields: [
    f('ban.allPages', 'ban', 'تحميل كل الصفحات بدقتها الكاملة دفعة واحدة على الآيباد', true),
    f('ban.physics', 'ban', 'محاكاة فيزيائية ثقيلة مستمرة للأجسام الساكنة', true)] },

  // ===== ٤. الكاميرا والإضاءة =====
  { tab: 4, title: 'الجهاز والعارض', sub: 'Canvas', fields: [
    f('dev.tier', 'num', 'جهاز ضعيف إذا الفئة أقل من', 3, { step: 1, h: 'getGPUTier()' }),
    f('dev.apple', 'bool', 'iPad / iPhone = جهاز محمول', true),
    f('r.bg', 'col', 'الخلفية', '#0e0d0c'),
    f('r.dpr', 'vec', 'dpr', ['1', '2']),
    f('r.shadows', 'sel', 'shadows', 'soft', { o: ['soft', 'true', 'basic', 'percentage', 'variance'] }),
    f('r.power', 'sel', 'powerPreference', 'high-performance', { o: ['high-performance', 'default', 'low-power'] }),
    f('r.antialias', 'bool', 'antialias', false), f('r.stencil', 'bool', 'stencil', false), f('r.depth', 'bool', 'depth', true),
    f('r.tm', 'sel', 'toneMapping', 'AgXToneMapping', { o: TM }),
    f('r.exposure', 'num', 'toneMappingExposure', 1.05, { step: 0.01 }),
    f('r.ocs', 'sel', 'outputColorSpace', 'SRGBColorSpace', { o: ['SRGBColorSpace', 'LinearSRGBColorSpace'] })] },
  { tab: 4, title: 'الكاميرا والتحكم', sub: 'CameraControls', fields: [
    f('cam.pos', 'vec', 'الموقع', ['0', '1.4', '1.1']),
    f('cam.fov', 'num', 'fov', 38), f('cam.near', 'num', 'near', 0.05, { step: 0.01 }), f('cam.far', 'num', 'far', 50),
    f('cc.smooth', 'num', 'smoothTime', 0.6, { step: 0.05 }),
    f('cc.min', 'num', 'minDistance', 0.35, { step: 0.05 }), f('cc.max', 'num', 'maxDistance', 2.8, { step: 0.05 }),
    f('cc.polar', 'expr', 'maxPolarAngle', 'Math.PI / 2.15', { deg: true })] },
  { tab: 4, title: 'الإضاءة المحيطية IBL', sub: 'Environment + Lightformer ١', fields: [
    f('env.res', 'num', 'resolution', 512, { step: 64 }),
    f('env.frames', 'expr', 'frames', { pc: 'Infinity', ipad: '1' }, { dev: true }),
    f('lf1.form', 'sel', 'form', 'rect', { o: ['rect', 'circle', 'ring'] }),
    f('lf1.int', 'num', 'intensity', 0.8, { step: 0.05 }), f('lf1.col', 'col', 'color', '#fff4e0'),
    f('lf1.scale', 'vec', 'scale', ['4', '4', '1']), f('lf1.pos', 'vec', 'position', ['0', '3', '0']),
    f('lf1.rot', 'vec', 'rotation', ['Math.PI / 2', '0', '0'])] },
  { tab: 4, title: 'Lightformer ٢', sub: 'إضاءة جانبية باردة', fields: [
    f('lf2.form', 'sel', 'form', 'rect', { o: ['rect', 'circle', 'ring'] }),
    f('lf2.int', 'num', 'intensity', 0.5, { step: 0.05 }), f('lf2.col', 'col', 'color', '#c4d9f2'),
    f('lf2.scale', 'vec', 'scale', ['3', '2', '1']), f('lf2.pos', 'vec', 'position', ['-2.5', '1.5', '1']),
    f('lf2.rot', 'vec', 'rotation', ['0', 'Math.PI / 2', '0'])] },
  { tab: 4, title: 'المصباح الرئيسي', sub: 'SpotLight دافئ', fields: [
    f('sp.pos', 'vec', 'position', ['-0.9', '1.6', '0.5']), f('sp.target', 'vec', 'target-position', ['0', '0', '0']),
    f('sp.angle', 'num', 'angle', 0.5, { step: 0.05 }), f('sp.pen', 'num', 'penumbra', 0.9, { step: 0.05 }),
    f('sp.int', 'num', 'intensity', 3.5, { step: 0.1 }), f('sp.dist', 'num', 'distance', 4, { step: 0.1 }),
    f('sp.att', 'num', 'attenuation', 2.5, { step: 0.1 }), f('sp.ap', 'num', 'anglePower', 5, { step: 0.5 }),
    f('sp.op', 'num', 'opacity (حزمة الضوء)', { pc: 0.14, ipad: 0.08 }, { dev: true, step: 0.01 }),
    f('sp.col', 'col', 'color', '#ffdfb0'), f('sp.cast', 'bool', 'castShadow', true),
    f('sp.map', 'num', 'shadow-mapSize', { pc: 2048, ipad: 1024 }, { dev: true, step: 256 }),
    f('sp.bias', 'num', 'shadow-bias', -0.0001, { step: 0.0001 }), f('sp.nbias', 'num', 'shadow-normalBias', 0.015, { step: 0.001 })] },
  { tab: 4, title: 'غبار عائم', sub: 'Sparkles', fields: [
    f('sk.on', 'bool', 'تفعيل', true),
    f('sk.pos', 'vec', 'position', ['-0.4', '0.85', '0.2']), f('sk.scale', 'vec', 'scale', ['1.1', '1.2', '1.1']),
    f('sk.count', 'num', 'count', { pc: 65, ipad: 35 }, { dev: true, step: 1 }),
    f('sk.size', 'num', 'size', 1.2, { step: 0.1 }), f('sk.speed', 'num', 'speed', 0.15, { step: 0.01 }),
    f('sk.op', 'num', 'opacity', 0.45, { step: 0.01 }), f('sk.col', 'col', 'color', '#ffe8c2'), f('sk.noise', 'num', 'noise', 0.5, { step: 0.05 })] },
  { tab: 4, title: 'ضوء الملء والحواف', sub: 'بدون ظلال حية', fields: [
    f('fl.pos', 'vec', 'ملء: position', ['1.5', '1.2', '1.0']), f('fl.int', 'num', 'ملء: intensity', 0.45, { step: 0.05 }),
    f('fl.col', 'col', 'ملء: color', '#a8c5e5'), f('fl.cast', 'bool', 'ملء: castShadow', false),
    f('rm.pos', 'vec', 'حواف: position', ['0.2', '0.8', '-1.2']), f('rm.int', 'num', 'حواف: intensity', 0.9, { step: 0.05 }),
    f('rm.col', 'col', 'حواف: color', '#ffe8c2'), f('rm.cast', 'bool', 'حواف: castShadow', false)] },
  { tab: 4, title: 'المعالجة اللاحقة', sub: 'EffectComposer', fields: [
    f('pp.ms', 'num', 'multisampling', 0, { step: 1 }),
    f('ao.on', 'bool', 'N8AO تظليل التلامس', { pc: true, ipad: false }, { dev: true }),
    f('ao.radius', 'num', 'aoRadius', 0.4, { step: 0.05 }), f('ao.int', 'num', 'intensity', 1.2, { step: 0.05 }), f('ao.fall', 'num', 'distanceFalloff', 0.8, { step: 0.05 }),
    f('dof.target', 'vec', 'DepthOfField target', ['0', '0', '0']), f('dof.fl', 'num', 'focalLength', 0.035, { step: 0.001 }),
    f('dof.bokeh', 'num', 'bokehScale', { pc: 2.5, ipad: 1.5 }, { dev: true, step: 0.1 }), f('dof.h', 'num', 'height', 480, { step: 16 }),
    f('smaa.on', 'bool', 'SMAA', true),
    f('vg.eskil', 'bool', 'Vignette eskil', false), f('vg.off', 'num', 'offset', 0.2, { step: 0.05 }), f('vg.dark', 'num', 'darkness', 0.4, { step: 0.05 })] },
  { tab: 4, title: 'الممنوعات', ban: true, fields: [
    f('ban.casters', 'num', 'أقصى عدد أضواء بظلال حية', 2, { step: 1, min: 0 }),
    f('ban.volFog', 'ban', 'الضباب الحجمي الحي على الآيباد', true),
    f('ban.line', 'ban', 'THREE.Line للخيوط الحمراء', true),
    f('thr.alt', 'sel', 'البديل للخيوط', 'Line2', { o: [['Line2', 'Line2'], ['cyl6', 'أسطوانات 6-sided']] })] },
];

export const TABS = [[1, 'البكسل والخامات'], [2, 'البوليجونز والتضاريس'], [3, 'الدفتر التفاعلي'], [4, 'الكاميرا والإضاءة'], [5, 'الفحص والكود']];
export const FIELDS = CARDS.flatMap(c => c.fields.map(x => ({ ...x, card: c })));
export const FIELD = Object.fromEntries(FIELDS.map(x => [x.k, x]));

const clone = v => JSON.parse(JSON.stringify(v));
export function defaults() { return Object.fromEntries(FIELDS.map(x => [x.k, clone(x.d)])); }
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export function changed(S) { return FIELDS.filter(x => !same(S[x.k], x.d)).map(x => x.k); }

// تقييم آمن لتعبير رقمي (أرقام، Math.PI، + - * / وأقواس، Infinity)
export function evalExpr(s) {
  const t = String(s).trim();
  if (!/^[\d\s.+\-*/()]*$/.test(t.replace(/Math\.PI/g, '').replace(/Infinity/g, ''))) return NaN;
  try { return Function('"use strict";return (' + (t || 'NaN') + ')')(); } catch (e) { return NaN; }
}

// ---------- الفحص ----------
export function checks(S) {
  const out = [];
  for (const x of FIELDS) if (x.t === 'ban' && !S[x.k]) out.push({ k: x.k, bad: true, t: `مسموح الآن: ${x.l}` });
  const cast = [['sp.cast', 'المصباح الرئيسي'], ['fl.cast', 'ضوء الملء'], ['rm.cast', 'ضوء الحواف']].filter(([k]) => S[k]);
  if (cast.length > S['ban.casters']) out.push({ k: 'ban.casters', bad: true, t: `${cast.length} أضواء بظلال حية (${cast.map(c => c[1]).join('، ')}) والحد ${S['ban.casters']}` });
  if (S['ban.fxaa'] && S['smaa.on'] === false) out.push({ k: 'smaa.on', bad: false, t: 'SMAA مطفأ — المرجع يعتمده لتنعيم الحواف مع حفظ حدة النصوص' });
  if (S['ban.adaptive'] && (S['tx.resizeQuality'] !== 'high')) out.push({ k: 'tx.resizeQuality', bad: false, t: `resizeQuality = ${S['tx.resizeQuality']} والمرجع high` });
  for (const k of ['geo.lodDist', 'fb.scaleX']) if (!String(S[k]).trim()) out.push({ k, bad: false, t: `${FIELD[k].l}: لم تُحدَّد بعد (غير موجودة في المرجع)` });
  for (const x of FIELDS) {
    const vals = x.t === 'vec' ? S[x.k] : x.t === 'expr' ? (x.dev ? [S[x.k].pc, S[x.k].ipad] : [S[x.k]]) : [];
    if (vals.some(v => Number.isNaN(evalExpr(v)))) out.push({ k: x.k, bad: true, t: `${x.card.title} › ${x.l}: قيمة غير صالحة` });
  }
  return out;
}

// ---------- مولّد الكود ----------
export const num = v => (typeof v === 'number' ? String(v) : String(v).trim());
export const vec = a => `[${a.map(num).join(', ')}]`;
export const dv = (S, k) => { const v = S[k]; return v.pc === v.ipad ? num(v.pc) : `isIPadOrMobile ? ${num(v.ipad)} : ${num(v.pc)}`; };
const cast = b => (b ? 'castShadow' : 'castShadow={false}');

export function genJSX(S) {
  const ao = S['ao.on'];
  const aoOpen = ao.pc && ao.ipad ? '' : !ao.pc && !ao.ipad ? null : ao.pc ? '!isIPadOrMobile' : 'isIPadOrMobile';
  const n8 = `<N8AO aoRadius={${num(S['ao.radius'])}} intensity={${num(S['ao.int'])}} distanceFalloff={${num(S['ao.fall'])}} />`;
  const imports = ['EffectComposer', 'DepthOfField', 'Vignette', S['smaa.on'] ? 'SMAA' : null, aoOpen === null ? null : 'N8AO'].filter(Boolean).join(', ');
  const drei = ['CameraControls', 'Environment', 'Lightformer', S['sk.on'] ? 'Sparkles' : null, 'SpotLight'].filter(Boolean).join(', ');
  const map = dv(S, 'sp.map');
  const detect = S['dev.apple']
    ? `      const isAppleMobile = /iPad|iPhone|iPod/.test(navigator.userAgent) ||${' '}
                            (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      setIsIPadOrMobile(isAppleMobile || gpu.tier < ${num(S['dev.tier'])});`
    : `      setIsIPadOrMobile(gpu.tier < ${num(S['dev.tier'])});`;
  const shadows = S['r.shadows'] === 'true' ? 'shadows' : `shadows="${S['r.shadows']}"`;
  const lf = p => `          <Lightformer
            form="${S[p + '.form']}"
            intensity={${num(S[p + '.int'])}}
            color="${S[p + '.col']}"
            scale={${vec(S[p + '.scale'])}}
            position={${vec(S[p + '.pos'])}}
            rotation={${vec(S[p + '.rot'])}}
          />`;
  const sparkles = S['sk.on'] ? `
        <Sparkles
          position={${vec(S['sk.pos'])}}
          scale={${vec(S['sk.scale'])}}
          count={${dv(S, 'sk.count')}}
          size={${num(S['sk.size'])}}
          speed={${num(S['sk.speed'])}}
          opacity={${num(S['sk.op'])}}
          color="${S['sk.col']}"
          noise={${num(S['sk.noise'])}}
        />
` : '';
  const aoBlock = aoOpen === null ? '' : aoOpen === '' ? `          ${n8}\n` : `          {${aoOpen} && (
            ${n8}
          )}\n`;
  return `import React, { useEffect, useState, useRef } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { ${drei} } from '@react-three/drei';
import { ${imports} } from '@react-three/postprocessing';
import { getGPUTier } from 'detect-gpu';

export default function StudioEnvironment({ children }) {
  const [isIPadOrMobile, setIsIPadOrMobile] = useState(false);
  const cameraControlsRef = useRef();

  useEffect(() => {
    getGPUTier().then((gpu) => {
${detect}
    });
  }, []);

  return (
    <div style={{ width: '100vw', height: '100vh', background: '${S['r.bg']}' }}>
      <Canvas
        dpr={${vec(S['r.dpr'])}}
        ${shadows}
        camera={{ position: ${vec(S['cam.pos'])}, fov: ${num(S['cam.fov'])}, near: ${num(S['cam.near'])}, far: ${num(S['cam.far'])} }}
        gl={{
          powerPreference: '${S['r.power']}',
          antialias: ${S['r.antialias']},
          stencil: ${S['r.stencil']},
          depth: ${S['r.depth']},
          toneMapping: THREE.${S['r.tm']},
          toneMappingExposure: ${num(S['r.exposure'])},
          outputColorSpace: THREE.${S['r.ocs']},
        }}
      >
        <CameraControls
          ref={cameraControlsRef}
          makeDefault
          smoothTime={${num(S['cc.smooth'])}}
          minDistance={${num(S['cc.min'])}}
          maxDistance={${num(S['cc.max'])}}
          maxPolarAngle={${num(S['cc.polar'])}}
        />

        <Environment resolution={${num(S['env.res'])}} frames={${dv(S, 'env.frames')}}>
${lf('lf1')}
${lf('lf2')}
        </Environment>

        <SpotLight
          position={${vec(S['sp.pos'])}}
          target-position={${vec(S['sp.target'])}}
          angle={${num(S['sp.angle'])}}
          penumbra={${num(S['sp.pen'])}}
          intensity={${num(S['sp.int'])}}
          distance={${num(S['sp.dist'])}}
          attenuation={${num(S['sp.att'])}}
          anglePower={${num(S['sp.ap'])}}
          opacity={${dv(S, 'sp.op')}}
          color="${S['sp.col']}"
          ${cast(S['sp.cast'])}
          shadow-mapSize={[${map}, ${map}]}
          shadow-bias={${num(S['sp.bias'])}}
          shadow-normalBias={${num(S['sp.nbias'])}}
        />
${sparkles}
        <directionalLight
          position={${vec(S['fl.pos'])}}
          intensity={${num(S['fl.int'])}}
          color="${S['fl.col']}"
          ${cast(S['fl.cast'])}
        />

        <pointLight
          position={${vec(S['rm.pos'])}}
          intensity={${num(S['rm.int'])}}
          color="${S['rm.col']}"
          ${cast(S['rm.cast'])}
        />

        <group name="SceneContentRoot">
          {children}
        </group>

        <EffectComposer multisampling={${num(S['pp.ms'])}}>
${aoBlock}          <DepthOfField
            target={${vec(S['dof.target'])}}
            focalLength={${num(S['dof.fl'])}}
            bokehScale={${dv(S, 'dof.bokeh')}}
            height={${num(S['dof.h'])}}
          />
${S['smaa.on'] ? '          <SMAA />\n' : ''}          <Vignette eskil={${S['vg.eskil']}} offset={${num(S['vg.off'])}} darkness={${num(S['vg.dark'])}} />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
`;
}

// إعدادات المحاور ١–٣ كملف JS يستورده المشروع (usePureTexelTexture، الدفتر…)
export function genConfig(S) {
  const g = k => JSON.stringify(S[k]);
  return `// projectSettings.js — من لوحة إعدادات التهيئة
import * as THREE from 'three';

export const TEXTURE = {
  texelMultiplier: ${g('tx.mult')},            // مساحة الشاشة × المعامل = دقة الخامة
  projectEveryFrame: ${g('tx.project')},        // Box3.project(camera) داخل useFrame
  useImageBitmap: ${g('tx.bitmap')},
  resizeQuality: ${g('tx.resizeQuality')},
  canvasTexture: ${g('tx.canvas')},
  format: ${g('tx.format')},
  keepAspect: ${g('tx.aspect')},
  generateMipmaps: ${g('tx.mipmaps')},
  minFilter: THREE.${S['tx.minFilter']},
  anisotropy: ${S['tx.aniso'] === 'max' ? "'max' // renderer.capabilities.getMaxAnisotropy()" : S['tx.aniso']},
  storage: ${S['tx.idb'] ? "'idb-keyval'" : 'null'},
  storageFormat: ${g('tx.store')},
  useWorker: ${g('tx.worker')},                 // comlink
  disposeOnZoomChange: ${g('tx.dispose')},
};

export const GEOMETRY = {
  meshoptDecoder: ${g('geo.meshopt')},
  lod: ${g('geo.lod')},                        // <Detailed /> High-Poly / Mid-Poly
  lodDistances: ${g('geo.lodDist')},
  bevelSegments: ${g('geo.bevel')},
  weightedNormals: ${g('geo.weighted')},
  normalMaps: ${g('geo.nmDepth')},
  normalMapColorSpace: THREE.${S['geo.nmSpace']},
  separateObjects: ${g('geo.separate')},       // Frustum Culling
  instancing: ${g('geo.instances')},
  instancedItems: ${g('geo.instList')},
};

export const FLIPBOOK = {
  flipDuration: ${g('fb.flipDuration')},
  yBetweenPages: ${g('fb.yBetween')},
  pageSubdivisions: ${g('fb.subdiv')},
  bookScaleX: ${g('fb.scaleX')},               // نسبة الورق الحقيقي
  activePagesOnly: ${g('fb.active')},
  texelDensityPages: ${g('fb.texel')},
  farPagesEmpty: ${g('fb.far')},
};

export const THREADS = { renderer: ${g('thr.alt')} };   // ممنوع THREE.Line

export const BANS = {
${FIELDS.filter(x => x.t === 'ban').map(x => `  ${JSON.stringify(x.k.slice(4))}: ${S[x.k]},   // ${x.l}`).join('\n')}
  maxShadowCasters: ${g('ban.casters')},
};
`;
}
