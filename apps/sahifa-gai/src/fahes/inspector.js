// inspector.js — «الفاحص»: يفحص ملفات المشروع مقابل الإعدادات، يحصر محتواها، ويجهّز التعديلات ويطبّقها
import { FIELD, evalExpr, num, vec } from './settings-core.js';

export const TEXT_EXT = /\.(jsx?|tsx?|mjs|cjs|html?|vue|svelte)$/i;
export const ASSET_EXT = /\.(png|jpe?g|webp|avif|gif|ktx2|basis|hdr|exr|glb|gltf)$/i;
export const SKIP_DIR = /(^|\/)(node_modules|dist|build|\.git|\.next|\.cache|coverage)(\/|$)/;

const lineOf = (t, i) => t.slice(0, i).split('\n').length;

// ---------- قراءة وسوم JSX وخصائصها ----------
function skipBalanced(t, i, e, open = '{', close = '}') {
  let d = 0, q = null;
  for (; i < e; i++) {
    const c = t[i];
    if (q) { if (c === q && t[i - 1] !== '\\') q = null; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === open) d++; else if (c === close && --d === 0) return i;
  }
  return e;
}
export function findTags(t, tag) {
  const re = new RegExp('<' + tag + '(?=[\\s/>])', 'g'), out = []; let m;
  while ((m = re.exec(t))) {
    let i = m.index + m[0].length, d = 0, q = null;
    for (; i < t.length; i++) {
      const c = t[i];
      if (q) { if (c === q && t[i - 1] !== '\\') q = null; continue; }
      if (c === '"' || c === "'" || c === '`') { q = c; continue; }
      if (c === '{') d++; else if (c === '}') d--; else if (c === '>' && d === 0) break;
    }
    const self = t[i - 1] === '/';
    out.push({ start: m.index, bodyStart: m.index + m[0].length, bodyEnd: self ? i - 1 : i, end: i + 1, self });
  }
  return out;
}
export function tagProps(t, s, e) {
  const out = {}; let i = s;
  while (i < e) {
    while (i < e && /\s/.test(t[i])) i++;
    if (i >= e) break;
    if (t[i] === '{') { i = skipBalanced(t, i, e) + 1; continue; }
    const m = /^([A-Za-z_$][\w\-:.$]*)/.exec(t.slice(i, e)); if (!m) { i++; continue; }
    const name = m[1], nameStart = i; i += name.length;
    const eq = /^\s*=\s*/.exec(t.slice(i, e));
    if (!eq) { out[name] = { bare: true, nameStart, vStart: i, vEnd: i, raw: 'true', end: i }; continue; }
    i += eq[0].length;
    const c = t[i];
    if (c === '"' || c === "'") { const j = t.indexOf(c, i + 1); out[name] = { str: true, nameStart, vStart: i + 1, vEnd: j, raw: t.slice(i + 1, j), end: j + 1 }; i = j + 1; }
    else if (c === '{') { const j = skipBalanced(t, i, e); out[name] = { nameStart, vStart: i + 1, vEnd: j, raw: t.slice(i + 1, j), end: j + 1 }; i = j + 1; }
    else i++;
  }
  return out;
}
// مفاتيح كائن مثل camera={{ position: [..], fov: 38 }}
export function objProps(t, s, e) {
  const out = {}; let i = s;
  while (i < e && t[i] !== '{') i++;
  i++;
  while (i < e) {
    const m = /^\s*([A-Za-z_$][\w$]*)\s*:\s*/.exec(t.slice(i, e)); if (!m) { i++; continue; }
    const k = m[1]; i += m[0].length; const vs = i; let d = 0, q = null;
    for (; i < e; i++) {
      const c = t[i];
      if (q) { if (c === q && t[i - 1] !== '\\') q = null; continue; }
      if (c === '"' || c === "'" || c === '`') { q = c; continue; }
      if ('[{('.includes(c)) d++; else if (']})'.includes(c)) { if (d === 0) break; d--; } else if (c === ',' && d === 0) break;
    }
    let ve = i; while (ve > vs && /\s/.test(t[ve - 1])) ve--;
    out[k] = { vStart: vs, vEnd: ve, raw: t.slice(vs, ve) };
    i++;
  }
  return out;
}

// ---------- مقارنة القيم ----------
const splitTop = s => { const out = []; let d = 0, cur = ''; for (const c of s) { if ('[{('.includes(c)) d++; if (']})'.includes(c)) d--; if (c === ',' && d === 0) { out.push(cur); cur = ''; } else cur += c; } if (cur.trim()) out.push(cur); return out.map(x => x.trim()); };
const unbr = s => s.trim().replace(/^\[/, '').replace(/\]$/, '');
const eqNum = (a, b) => { const x = evalExpr(a), y = evalExpr(b); return x === y || Math.abs(x - y) < 1e-9; };
function parseDev(raw) {
  const m = /^\s*isIPadOrMobile\s*\?\s*([\s\S]+?)\s*:\s*([\s\S]+?)\s*$/.exec(raw);
  return m ? { ipad: m[1], pc: m[2] } : { ipad: raw.trim(), pc: raw.trim() };
}
const fmtDev = v => (num(v.pc) === num(v.ipad) ? num(v.pc) : `isIPadOrMobile ? ${num(v.ipad)} : ${num(v.pc)}`);
const FMT = {
  num: v => num(v), expr: v => num(v), vec: v => vec(v), str: v => v, col: v => v, enum: v => 'THREE.' + v, bool: v => String(v), qstr: v => `'${v}'`,
  dev: v => fmtDev(v), devVec: v => `[${fmtDev(v)}, ${fmtDev(v)}]`,
};
function same(kind, raw, v) {
  if (kind === 'num' || kind === 'expr') return eqNum(raw, v);
  if (kind === 'vec') { const a = splitTop(unbr(raw)); return a.length === v.length && a.every((x, i) => eqNum(x, v[i])); }
  if (kind === 'str' || kind === 'col' || kind === 'qstr') return raw.replace(/^['"]|['"]$/g, '').trim().toLowerCase() === String(v).toLowerCase();
  if (kind === 'enum') return raw.replace(/^THREE\./, '').trim() === v;
  if (kind === 'bool') return String(raw).trim() === String(v);
  if (kind === 'dev') { const d = parseDev(raw); return eqNum(d.pc, v.pc) && eqNum(d.ipad, v.ipad); }
  if (kind === 'devVec') { const a = splitTop(unbr(raw)); return a.length === 2 && a.every(x => { const d = parseDev(x); return eqNum(d.pc, v.pc) && eqNum(d.ipad, v.ipad); }); }
  return true;
}
const show = (kind, raw) => (kind === 'str' || kind === 'col' ? `"${raw}"` : raw.replace(/\s+/g, ' ').trim());

// ---------- خريطة الإعدادات في JSX ----------
// [وسم، ترتيبه، الخاصية، مفتاح الإعداد، النوع] — obj: خاصية داخل كائن
const JSX_MAP = [
  ['Canvas', 0, 'dpr', 'r.dpr', 'vec'], ['Canvas', 0, 'shadows', 'r.shadows', 'shadows'],
  ['Canvas', 0, 'camera.position', 'cam.pos', 'vec'], ['Canvas', 0, 'camera.fov', 'cam.fov', 'num'], ['Canvas', 0, 'camera.near', 'cam.near', 'num'], ['Canvas', 0, 'camera.far', 'cam.far', 'num'],
  ['Canvas', 0, 'gl.powerPreference', 'r.power', 'qstr'], ['Canvas', 0, 'gl.antialias', 'r.antialias', 'bool'], ['Canvas', 0, 'gl.stencil', 'r.stencil', 'bool'], ['Canvas', 0, 'gl.depth', 'r.depth', 'bool'],
  ['Canvas', 0, 'gl.toneMapping', 'r.tm', 'enum'], ['Canvas', 0, 'gl.toneMappingExposure', 'r.exposure', 'num'], ['Canvas', 0, 'gl.outputColorSpace', 'r.ocs', 'enum'],
  ['CameraControls', 0, 'smoothTime', 'cc.smooth', 'num'], ['CameraControls', 0, 'minDistance', 'cc.min', 'num'], ['CameraControls', 0, 'maxDistance', 'cc.max', 'num'], ['CameraControls', 0, 'maxPolarAngle', 'cc.polar', 'expr'],
  ['Environment', 0, 'resolution', 'env.res', 'num'], ['Environment', 0, 'frames', 'env.frames', 'dev'],
  ...['lf1', 'lf2'].flatMap((p, n) => [['Lightformer', n, 'form', p + '.form', 'str'], ['Lightformer', n, 'intensity', p + '.int', 'num'], ['Lightformer', n, 'color', p + '.col', 'col'],
    ['Lightformer', n, 'scale', p + '.scale', 'vec'], ['Lightformer', n, 'position', p + '.pos', 'vec'], ['Lightformer', n, 'rotation', p + '.rot', 'vec']]),
  ['SpotLight', 0, 'position', 'sp.pos', 'vec'], ['SpotLight', 0, 'target-position', 'sp.target', 'vec'], ['SpotLight', 0, 'angle', 'sp.angle', 'num'], ['SpotLight', 0, 'penumbra', 'sp.pen', 'num'],
  ['SpotLight', 0, 'intensity', 'sp.int', 'num'], ['SpotLight', 0, 'distance', 'sp.dist', 'num'], ['SpotLight', 0, 'attenuation', 'sp.att', 'num'], ['SpotLight', 0, 'anglePower', 'sp.ap', 'num'],
  ['SpotLight', 0, 'opacity', 'sp.op', 'dev'], ['SpotLight', 0, 'color', 'sp.col', 'col'], ['SpotLight', 0, 'castShadow', 'sp.cast', 'cast'], ['SpotLight', 0, 'shadow-mapSize', 'sp.map', 'devVec'],
  ['SpotLight', 0, 'shadow-bias', 'sp.bias', 'num'], ['SpotLight', 0, 'shadow-normalBias', 'sp.nbias', 'num'],
  ['Sparkles', 0, 'position', 'sk.pos', 'vec'], ['Sparkles', 0, 'scale', 'sk.scale', 'vec'], ['Sparkles', 0, 'count', 'sk.count', 'dev'], ['Sparkles', 0, 'size', 'sk.size', 'num'],
  ['Sparkles', 0, 'speed', 'sk.speed', 'num'], ['Sparkles', 0, 'opacity', 'sk.op', 'num'], ['Sparkles', 0, 'color', 'sk.col', 'col'], ['Sparkles', 0, 'noise', 'sk.noise', 'num'],
  ['directionalLight', 0, 'position', 'fl.pos', 'vec'], ['directionalLight', 0, 'intensity', 'fl.int', 'num'], ['directionalLight', 0, 'color', 'fl.col', 'col'], ['directionalLight', 0, 'castShadow', 'fl.cast', 'cast'],
  ['pointLight', 0, 'position', 'rm.pos', 'vec'], ['pointLight', 0, 'intensity', 'rm.int', 'num'], ['pointLight', 0, 'color', 'rm.col', 'col'], ['pointLight', 0, 'castShadow', 'rm.cast', 'cast'],
  ['EffectComposer', 0, 'multisampling', 'pp.ms', 'num'],
  ['N8AO', 0, 'aoRadius', 'ao.radius', 'num'], ['N8AO', 0, 'intensity', 'ao.int', 'num'], ['N8AO', 0, 'distanceFalloff', 'ao.fall', 'num'],
  ['DepthOfField', 0, 'target', 'dof.target', 'vec'], ['DepthOfField', 0, 'focalLength', 'dof.fl', 'num'], ['DepthOfField', 0, 'bokehScale', 'dof.bokeh', 'dev'], ['DepthOfField', 0, 'height', 'dof.h', 'num'],
  ['Vignette', 0, 'eskil', 'vg.eskil', 'bool'], ['Vignette', 0, 'offset', 'vg.off', 'num'], ['Vignette', 0, 'darkness', 'vg.dark', 'num'],
];
// أنماط نصية لكود Three.js العادي وإعدادات الدفتر: [regex بمجموعة واحدة، المفتاح، النوع]
const TEXT_MAP = [
  [/renderer\.toneMapping\s*=\s*(THREE\.\w+)/g, 'r.tm', 'enum'], [/renderer\.toneMappingExposure\s*=\s*([-\d.]+)/g, 'r.exposure', 'num'],
  [/new\s+THREE\.WebGLRenderer\(\s*\{[^}]*?antialias\s*:\s*(true|false)/g, 'r.antialias', 'bool'],
  [/renderer\.outputColorSpace\s*=\s*(THREE\.\w+)/g, 'r.ocs', 'enum'],
  [/\.generateMipmaps\s*=\s*(true|false)/g, 'tx.mipmaps', 'bool'], [/\.minFilter\s*=\s*(THREE\.\w+)/g, 'tx.minFilter', 'enum'],
  [/normalMap\.colorSpace\s*=\s*(THREE\.\w+)/g, 'geo.nmSpace', 'enum'],
  [/flipDuration\s*:\s*([-\d.]+)/g, 'fb.flipDuration', 'num'], [/yBetweenPages\s*:\s*([-\d.]+)/g, 'fb.yBetween', 'num'], [/pageSubdivisions\s*:\s*([-\d.]+)/g, 'fb.subdiv', 'num'],
];
// الممنوعات: [المفتاح، النمط، الوصف، إصلاح تلقائي اختياري (match) => نص بديل]
const BAN_MAP = [
  ['ban.fxaa', /<FXAA\b[^>]*\/>|\bFXAAShader\b|\bFXAAPass\b|\bFXAAEffect\b/g, 'مرشح FXAA', m => (/^<FXAA/.test(m) ? '<SMAA />' : null)],
  ['ban.adaptive', /<AdaptiveDpr\b[^>]*\/>|<PerformanceMonitor\b|\bAdaptiveDpr\b|\bPerformanceMonitor\b/g, 'خفض الدقة التلقائي', m => (/^<AdaptiveDpr/.test(m) ? '' : null)],
  ['ban.basis', /\bKTX2Loader\b|\bBasisTextureLoader\b|basis_encoder|\btoktx\b|\bUASTC\b|\bETC1S\b|['"][^'"]+\.(?:ktx2|basis)['"]/g, 'Basis Universal / KTX2', null],
  ['ban.pica', /from\s+['"]pica['"]|require\(\s*['"]pica['"]\)|\b(?:floor|ceil)PowerOfTwo\b|\bisPowerOfTwo\b/g, 'تغيير الأبعاد أو فرض مضاعفات 2', null],
  ['ban.decimate', /\bSimplifyModifier\b|\bDecimate\b/g, 'تقليل المضلعات Decimate', null],
  ['ban.merge', /\bmergeGeometries\b|\bmergeBufferGeometries\b/g, 'دمج الهندسات في كتلة واحدة', null],
  ['ban.draco', /\bDRACOLoader\b|\bsetDecoderPath\b|useDraco|draco/gi, 'Draco — تحققي من قيم التقريب', null],
  ['ban.line', /new\s+THREE\.Line\s*\(|<line\b/g, 'THREE.Line للخيوط (البديل Line2)', null],
  ['ban.volFog', /Volumetric\w*|volumetric\w*/g, 'ضباب حجمي حي', null],
  ['ban.physics', /\buseCannon\b|@react-three\/(?:cannon|rapier)\b|\bnew\s+CANNON\.World\b|<Physics\b/g, 'محاكاة فيزيائية مستمرة — تأكدي أنها ليست للأجسام الساكنة', null],
];

// إدراج خاصية جديدة في وسم بنفس تنسيقه (سطر جديد بنفس المسافة إن كان متعدد الأسطر)
function insertProp(t, tag, txt) {
  let e = tag.bodyEnd; while (e > tag.bodyStart && /\s/.test(t[e - 1])) e--;
  const body = t.slice(tag.bodyStart, tag.bodyEnd);
  if (body.includes('\n')) {
    const ls = t.lastIndexOf('\n', e - 1), ind = /^[ \t]*/.exec(t.slice(ls + 1))[0];
    return { start: e, end: e, text: '\n' + ind + txt };
  }
  return { start: e, end: e, text: ' ' + txt };
}

// ---------- الفحص ----------
export function scanText(name, t, S) {
  const F = [], inv = { tags: {}, lightsCast: [], lights: 0 };
  const add = (o) => F.push({ id: name + ':' + F.length, file: name, ...o });
  // JSX
  const tagCache = {};
  const tags = tg => (tagCache[tg] ||= findTags(t, tg));
  for (const tg of ['Canvas', 'CameraControls', 'Environment', 'Lightformer', 'SpotLight', 'Sparkles', 'directionalLight', 'pointLight', 'spotLight', 'ambientLight', 'hemisphereLight', 'EffectComposer', 'N8AO', 'DepthOfField', 'SMAA', 'Vignette', 'Detailed', 'Instances', 'Bvh'])
    if (tags(tg).length) inv.tags[tg] = tags(tg).length;
  for (const [tg, n, prop, key, kind] of JSX_MAP) {
    const tag = tags(tg)[n]; if (!tag) continue;
    const v = S[key], fld = FIELD[key], label = `${fld.card.title} › ${fld.l}`;
    const P = tagProps(t, tag.bodyStart, tag.bodyEnd);
    let p, valKind = kind;
    if (prop.includes('.')) { const [o, k] = prop.split('.'); if (!P[o]) continue; p = objProps(t, P[o].vStart, P[o].vEnd)[k]; }
    else p = P[prop];
    if (kind === 'cast') {
      const cur = p ? (p.bare ? true : p.raw.trim() === 'true') : false;
      if (cur === v) continue;
      let fix;
      if (!p) fix = insertProp(t, tag, 'castShadow');
      else fix = { start: p.nameStart, end: p.end, text: v ? 'castShadow' : 'castShadow={false}' };
      add({ kind: 'diff', key, line: lineOf(t, tag.start), title: label, before: cur ? 'castShadow' : 'castShadow={false}', after: v ? 'castShadow' : 'castShadow={false}', fix });
      continue;
    }
    if (kind === 'shadows') {
      const cur = !p ? 'false' : p.bare ? 'true' : p.raw.trim();
      if (cur === v) continue;
      const txt = v === 'true' ? 'shadows' : `shadows="${v}"`;
      add({ kind: 'diff', key, line: lineOf(t, tag.start), title: label, before: p ? t.slice(p.nameStart, p.end) : '(غير موجود)', after: txt, fix: p ? { start: p.nameStart, end: p.end, text: txt } : insertProp(t, tag, txt) });
      continue;
    }
    if (!p) {
      if (prop.includes('.')) continue;
      const txt = kind === 'str' || kind === 'col' ? `${prop}="${FMT[kind](v)}"` : `${prop}={${FMT[kind](v)}}`;
      add({ kind: 'missing', key, line: lineOf(t, tag.start), title: label, before: '(غير موجود)', after: txt, fix: insertProp(t, tag, txt) });
      continue;
    }
    if (same(valKind, p.raw, v)) continue;
    add({ kind: 'diff', key, line: lineOf(t, p.vStart), title: label, before: show(valKind, p.raw), after: show(valKind, FMT[valKind](v)), fix: { start: p.vStart, end: p.vEnd, text: FMT[valKind](v) } });
  }
  // N8AO حسب الجهاز
  const ao = S['ao.on'], n8 = tags('N8AO')[0];
  if (n8) {
    const before = t.slice(Math.max(0, n8.start - 40), n8.start);
    const cond = /\{\s*!\s*isIPadOrMobile\s*&&\s*\(\s*$/.test(before) ? 'pc' : /\{\s*isIPadOrMobile\s*&&\s*\(\s*$/.test(before) ? 'ipad' : 'both';
    const want = ao.pc && ao.ipad ? 'both' : ao.pc ? 'pc' : ao.ipad ? 'ipad' : 'none';
    if (cond !== want) add({ kind: 'diff', key: 'ao.on', line: lineOf(t, n8.start), title: 'المعالجة اللاحقة › N8AO', before: { pc: 'كمبيوتر فقط', ipad: 'آيباد فقط', both: 'كل الأجهزة' }[cond], after: { pc: 'كمبيوتر فقط', ipad: 'آيباد فقط', both: 'كل الأجهزة', none: 'إيقاف' }[want], fix: null });
  }
  // أنماط نصية
  for (const [re, key, kind] of TEXT_MAP) {
    const r = new RegExp(re.source, re.flags.includes('d') ? re.flags : re.flags + 'd'); let m;
    while ((m = r.exec(t))) {
      const [s0, e0] = m.indices[1], raw = m[1], v = S[key];
      if (same(kind, raw, v)) continue;
      const fld = FIELD[key];
      add({ kind: 'diff', key, line: lineOf(t, s0), title: `${fld.card.title} › ${fld.l}`, before: raw, after: FMT[kind](v), fix: { start: s0, end: e0, text: FMT[kind](v) } });
    }
  }
  // الممنوعات
  for (const [key, re, label, fixer] of BAN_MAP) {
    if (key in S && !S[key]) continue;
    const r = new RegExp(re.source, re.flags); let m;
    while ((m = r.exec(t))) {
      const rep = fixer ? fixer(m[0]) : null;
      let fix = null;
      if (rep !== null && rep !== undefined) {
        let s0 = m.index, e0 = m.index + m[0].length;
        if (rep === '') { while (s0 > 0 && /[ \t]/.test(t[s0 - 1])) s0--; if (t[e0] === '\n') e0++; }
        if (rep === '<SMAA />' && (!S['smaa.on'] || /<SMAA\b/.test(t))) fix = { start: s0, end: e0 + (t[e0] === '\n' ? 1 : 0), text: '' }; else fix = { start: s0, end: e0, text: rep };
      }
      add({ kind: key === 'ban.draco' || key === 'ban.physics' ? 'note' : 'ban', key, line: lineOf(t, m.index), title: label, before: m[0].slice(0, 80), after: fix ? (fix.text || '(حذف)') : 'يحتاج تعديلاً يدوياً', fix });
    }
  }
  // حصر الأضواء ذات الظل الحي
  for (const tg of ['SpotLight', 'spotLight', 'directionalLight', 'pointLight']) for (const tag of tags(tg)) {
    inv.lights++; const P = tagProps(t, tag.bodyStart, tag.bodyEnd), c = P.castShadow;
    if (c && (c.bare || c.raw.trim() === 'true')) inv.lightsCast.push(`${lineOf(t, tag.start)}|<${tg}>`);
  }
  const lv = [...t.matchAll(/(?:const|let|var)\s+(\w+)\s*=\s*new\s+THREE\.(\w*Light)\b/g)];
  for (const [, v, type] of lv) {
    inv.lights++;
    const m = new RegExp('\\b' + v + '\\.castShadow\\s*=\\s*true').exec(t);
    if (m && !/Ambient|Hemisphere|RectArea/.test(type)) inv.lightsCast.push(`${lineOf(t, m.index)}|${v} (${type})`);
  }
  return { findings: F, inv };
}

// ---------- فحص الملفات الثنائية ----------
export function inspectGLB(name, buf) {
  const dv = new DataView(buf), out = { name, type: 'glb', size: buf.byteLength };
  try {
    if (dv.getUint32(0, true) !== 0x46546c67) { out.err = 'ليس ملف glb صالحاً'; return out; }
    const len = dv.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, len)));
    out.ext = json.extensionsUsed || []; out.meshes = (json.meshes || []).length; out.nodes = (json.nodes || []).length;
    out.materials = (json.materials || []).length; out.images = (json.images || []).length;
    let tris = 0;
    for (const m of json.meshes || []) for (const p of m.primitives || []) { const a = json.accessors && json.accessors[p.indices !== undefined ? p.indices : p.attributes.POSITION]; if (a) tris += a.count / 3; }
    out.tris = Math.round(tris);
  } catch (e) { out.err = 'تعذّرت قراءة الملف'; }
  return out;
}
export function inspectImageHeader(name, buf) {
  const b = new Uint8Array(buf.slice(0, 64)), out = { name, type: 'img', size: buf.byteLength, fmt: (name.split('.').pop() || '').toLowerCase() };
  if (b[0] === 0x89 && b[1] === 0x50) { out.fmt = 'png'; out.bits = b[24]; out.w = (b[16] << 24 | b[17] << 16 | b[18] << 8 | b[19]) >>> 0; out.h = (b[20] << 24 | b[21] << 16 | b[22] << 8 | b[23]) >>> 0; }
  else if (b[0] === 0xff && b[1] === 0xd8) { out.fmt = 'jpg'; out.bits = 8; }
  else if (String.fromCharCode(...b.slice(8, 12)) === 'WEBP') { out.fmt = String.fromCharCode(...b.slice(12, 16)) === 'VP8L' ? 'webp-lossless' : 'webp'; out.bits = 8; }
  return out;
}
export function assetFindings(assets, S) {
  const F = [];
  const add = o => F.push({ id: o.file + ':a' + F.length, line: 0, fix: null, ...o });
  for (const a of assets) {
    if (/\.(ktx2|basis)$/i.test(a.name) && S['ban.basis']) add({ kind: 'ban', key: 'ban.basis', file: a.name, title: 'ملف Basis / KTX2', before: a.name, after: 'استبدليه بصورة PNG أو WebP Lossless' });
    if (a.type === 'glb' && a.ext) {
      if (a.ext.includes('KHR_texture_basisu') && S['ban.basis']) add({ kind: 'ban', key: 'ban.basis', file: a.name, title: 'خامات Basis داخل glb', before: 'KHR_texture_basisu', after: 'صدّري الخامات بصيغة PNG/WebP' });
      if (a.ext.includes('KHR_draco_mesh_compression') && S['ban.draco']) add({ kind: 'note', key: 'ban.draco', file: a.name, title: 'مضغوط بـ Draco', before: 'KHR_draco_mesh_compression', after: 'تحققي من قيم التقريب، أو أعيدي الضغط بـ Meshopt' });
      if (S['geo.meshopt'] && !a.ext.includes('EXT_meshopt_compression')) add({ kind: 'diff', key: 'geo.meshopt', file: a.name, title: 'غير مضغوط بـ Meshopt', before: a.ext.join('، ') || 'بلا ضغط', after: 'gltfpack -cc أو gltf-transform meshopt' });
      if (S['ban.merge'] && a.meshes === 1 && a.tris > 20000) add({ kind: 'note', key: 'ban.merge', file: a.name, title: 'كتلة هندسية واحدة', before: `مجسم واحد · ${a.tris.toLocaleString('en')} مثلث`, after: 'افصلي القطع لتعمل Frustum Culling' });
    }
    if (a.type === 'img' && /normal|nrm|_n\b|_nor\b/i.test(a.name)) {
      const pref = S['geo.nmDepth'];
      const is16 = a.fmt === 'png' && a.bits === 16, isJpg = a.fmt === 'jpg';
      const ok = pref === '16-bit PNG' ? is16 : pref === 'JPG' ? isJpg : pref === '8-bit PNG' ? a.fmt === 'png' && a.bits === 8 : !is16;
      if (!ok) add({ kind: 'diff', key: 'geo.nmDepth', file: a.name, title: 'صيغة خريطة النورمال', before: `${a.fmt}${a.bits ? ' ' + a.bits + '-bit' : ''}`, after: pref });
    }
  }
  return F;
}

// ---------- التطبيق ----------
export function applyFixes(text, fixes) {
  const fs = [...fixes].sort((a, b) => b.start - a.start);
  let out = text, lastStart = Infinity, n = 0;
  for (const f of fs) { if (f.end > lastStart) continue; out = out.slice(0, f.start) + f.text + out.slice(f.end); lastStart = f.start; n++; }
  return { text: out, applied: n };
}
