#!/usr/bin/env node
// «الفاحص» — يفحص مشروعك ويحصره ويعدّله، ويطبّق حين تقولين: طبّقي
//
//   node fahes/fahes.mjs افحصي        فحص كامل: ممنوعات، اختلافات عن الإعدادات، نواقص، ملاحظات
//   node fahes/fahes.mjs احصري        حصر: الأسطر، الأضواء والظلال، المكونات، الصور، ملفات glb
//   node fahes/fahes.mjs عدلي         عرض التعديلات الجاهزة (قبل ← بعد) دون تنفيذها
//   node fahes/fahes.mjs طبقي         تنفيذ التعديلات في الملفات (مع نسخة احتياطية)
//   node fahes/fahes.mjs تراجعي       استرجاع الملفات من آخر نسخة احتياطية
//
// خيارات:  --dir=مسار_المشروع  (الافتراضي: المجلد الحالي)
//          --settings=ملف.json (الافتراضي: fahes.settings.json في المشروع أو بجانب الفاحص — من زر JSON في صفحة الفاحص)
//          --only=r.tm,cam.fov  (طبّقي هذه الإعدادات فقط)
//          --no-color
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defaults, FIELD } from './settings-core.js';
import { TEXT_EXT, ASSET_EXT, SKIP_DIR, scanText, inspectGLB, inspectImageHeader, assetFindings, applyFixes } from './inspector.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = Object.fromEntries(args.filter(a => a.startsWith('--')).map(a => { const [k, ...v] = a.slice(2).split('='); return [k, v.join('=') || true]; }));
const cmdRaw = args.find(a => !a.startsWith('--')) || 'افحصي';
const ROOT = path.resolve(opt.dir || process.cwd());
const BACKUP = path.join(ROOT, '.fahes-backup');
const color = !opt['no-color'] && process.stdout.isTTY;
const c = (code, s) => (color ? `\x1b[${code}m${s}\x1b[0m` : s);
const red = s => c('31', s), yel = s => c('33', s), blu = s => c('36', s), gry = s => c('90', s), bold = s => c('1', s), grn = s => c('32', s);

// ---------- الإعدادات ----------
function loadSettings() {
  const S = defaults();
  const cands = [opt.settings && path.resolve(opt.settings), path.join(ROOT, 'fahes.settings.json'), path.join(HERE, 'fahes.settings.json')].filter(Boolean);
  for (const f of cands) if (fs.existsSync(f)) {
    const o = JSON.parse(fs.readFileSync(f, 'utf8')); let n = 0;
    for (const k in o) if (k in FIELD && typeof o[k] === typeof S[k]) { S[k] = o[k]; n++; }
    return { S, from: `${path.relative(ROOT, f) || f} (${n} قيمة)` };
  }
  return { S, from: 'القيم المرجعية الافتراضية' };
}

// ---------- قراءة المشروع ----------
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name), rel = path.relative(ROOT, p).split(path.sep).join('/');
    if (e.name === '.fahes-backup' || p === HERE || SKIP_DIR.test(rel + (e.isDirectory() ? '/' : ''))) continue; // لا يفحص نفسه
    if (e.isDirectory()) walk(p, out); else out.push(rel);
  }
  return out;
}
function imgDims(buf, a) {
  if (a.fmt === 'jpg') {
    for (let i = 2; i < buf.length - 9;) {
      if (buf[i] !== 0xff) { i++; continue; }
      const m = buf[i + 1], len = buf.readUInt16BE(i + 2);
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) { a.h = buf.readUInt16BE(i + 5); a.w = buf.readUInt16BE(i + 7); break; }
      i += 2 + len;
    }
  } else if (a.fmt.startsWith('webp')) {
    const ch = buf.toString('ascii', 12, 16);
    if (ch === 'VP8 ') { a.w = buf.readUInt16LE(26) & 0x3fff; a.h = buf.readUInt16LE(28) & 0x3fff; }
    else if (ch === 'VP8L') { const b = buf.readUInt32LE(21); a.w = (b & 0x3fff) + 1; a.h = ((b >> 14) & 0x3fff) + 1; }
    else if (ch === 'VP8X') { a.w = 1 + buf.readUIntLE(24, 3); a.h = 1 + buf.readUIntLE(27, 3); }
  }
}
function readProject() {
  const files = new Map(), assets = [];
  for (const rel of walk(ROOT)) {
    const abs = path.join(ROOT, rel), st = fs.statSync(abs);
    if (TEXT_EXT.test(rel) && st.size < 2e6) files.set(rel, fs.readFileSync(abs, 'utf8'));
    else if (ASSET_EXT.test(rel)) {
      const fd = fs.openSync(abs, 'r');
      try {
        if (/\.glb$/i.test(rel)) {
          const h = Buffer.alloc(20); fs.readSync(fd, h, 0, 20, 0);
          const len = h.readUInt32LE(12), b = Buffer.alloc(20 + Math.min(len, 5e7)); fs.readSync(fd, b, 0, b.length, 0);
          const a = inspectGLB(rel, b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); a.size = st.size; assets.push(a);
        } else {
          const b = Buffer.alloc(Math.min(st.size, 65536)); fs.readSync(fd, b, 0, b.length, 0);
          const a = inspectImageHeader(rel, b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); a.size = st.size; imgDims(b, a); assets.push(a);
        }
      } finally { fs.closeSync(fd); }
    }
  }
  return { files, assets };
}

// ---------- الفحص ----------
function scan(P, S) {
  const F = [], inv = { lines: 0, lights: 0, cast: [], tags: {} };
  for (const [name, t] of P.files) {
    const r = scanText(name, t, S); F.push(...r.findings);
    inv.lines += t.split('\n').length; inv.lights += r.inv.lights;
    inv.cast.push(...r.inv.lightsCast.map(x => { const [ln, w] = x.split('|'); return `${name}:${ln}  ${w}`; }));
    for (const k in r.inv.tags) inv.tags[k] = (inv.tags[k] || 0) + r.inv.tags[k];
  }
  F.push(...assetFindings(P.assets, S));
  if (inv.cast.length > S['ban.casters']) F.push({ kind: 'ban', key: 'ban.casters', file: '(المشروع)', line: 0, title: `${inv.cast.length} أضواء بظلال حية والحد ${S['ban.casters']}`, before: inv.cast.join(' · '), after: 'أطفئي castShadow في الأضواء الزائدة', fix: null });
  return { F, inv };
}
const TAG = { ban: red('ممنوع  '), diff: yel('مختلف  '), missing: blu('ناقص   '), note: gry('ملاحظة ') };
const where = f => gry(f.file + (f.line ? ':' + f.line : ''));
function printFindings(F, onlyFix = false) {
  const list = onlyFix ? F.filter(f => f.fix) : F;
  if (!list.length) { console.log(grn(onlyFix ? '✓ لا توجد تعديلات تلقائية.' : '✓ لا نتائج — المشروع مطابق للإعدادات.')); return; }
  const byFile = new Map(); for (const f of list) { if (!byFile.has(f.file)) byFile.set(f.file, []); byFile.get(f.file).push(f); }
  for (const [file, fs_] of byFile) {
    console.log('\n' + bold(file));
    for (const f of fs_.sort((a, b) => a.line - b.line)) {
      console.log(`  ${TAG[f.kind]} ${f.title}  ${where(f)}${f.fix ? grn('  [تلقائي]') : ''}`);
      console.log(`         ${red('- ' + String(f.before).replace(/\s+/g, ' ').slice(0, 140))}`);
      console.log(`         ${grn('+ ' + String(f.after).replace(/\s+/g, ' ').slice(0, 140))}`);
    }
  }
}
function summary(F) {
  const n = k => F.filter(f => (Array.isArray(k) ? k.includes(f.kind) : f.kind === k)).length;
  console.log('\n' + bold('الخلاصة: ') + `${red(n('ban') + ' ممنوع')} · ${yel(n(['diff', 'missing']) + ' مختلف/ناقص')} · ${gry(n('note') + ' ملاحظة')} · ${grn(F.filter(f => f.fix).length + ' قابل للتطبيق')}`);
  if (F.some(f => f.fix)) console.log(gry('للتنفيذ: ') + bold('node ' + path.relative(process.cwd(), path.join(HERE, 'fahes.mjs')) + ' طبقي'));
}

// ---------- الأوامر ----------
const norm = s => s.replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').trim().toLowerCase();
const cmd = norm(cmdRaw);
const is = (...w) => w.some(x => cmd.startsWith(x));
const { S, from } = loadSettings();
console.log(bold('الفاحص') + gry(`  ·  المشروع: ${ROOT}  ·  الإعدادات: ${from}`));

if (is('تراجع', 'ارجع', 'undo')) {
  if (!fs.existsSync(BACKUP)) { console.log(yel('لا توجد نسخة احتياطية.')); process.exit(0); }
  const last = fs.readdirSync(BACKUP).sort().pop(); if (!last) { console.log(yel('لا توجد نسخة احتياطية.')); process.exit(0); }
  const dir = path.join(BACKUP, last), list = JSON.parse(fs.readFileSync(path.join(dir, 'files.json'), 'utf8'));
  for (const rel of list) fs.copyFileSync(path.join(dir, 'files', rel), path.join(ROOT, rel));
  fs.rmSync(dir, { recursive: true });
  console.log(grn(`رجّعت ${list.length} ملف من نسخة ${last}.`));
  process.exit(0);
}

const P = readProject();
let { F, inv } = scan(P, S);
console.log(gry(`قرأت ${P.files.size} ملف كود و${P.assets.length} أصل (صور و glb).`));

if (is('احصر', 'حصر', 'count', 'inv')) {
  const fmts = {}; P.assets.filter(a => a.type === 'img').forEach(a => { const k = a.fmt + (a.bits === 16 ? ' 16-bit' : ''); fmts[k] = (fmts[k] || 0) + 1; });
  console.log('\n' + bold('الحصر'));
  console.log(`  الأسطر: ${inv.lines.toLocaleString('en')}   الأضواء: ${inv.lights}   بظل حي: ${inv.cast.length > S['ban.casters'] ? red(inv.cast.length) : inv.cast.length} (الحد ${S['ban.casters']})`);
  inv.cast.forEach(x => console.log('    ' + gry(x)));
  if (Object.keys(inv.tags).length) console.log('  المكونات: ' + Object.entries(inv.tags).map(([k, v]) => `<${k}>×${v}`).join('  '));
  if (Object.keys(fmts).length) console.log('  صيغ الصور: ' + Object.entries(fmts).map(([k, v]) => `${k}×${v}`).join('  '));
  P.assets.filter(a => a.w).sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 8).forEach(a => console.log(`    ${a.w}×${a.h}  ${gry(a.name)}`));
  for (const a of P.assets.filter(a => a.type === 'glb')) console.log(`  ${bold(a.name)}: ${a.err || `${a.meshes} مجسم · ${a.nodes} عقدة · ${a.tris.toLocaleString('en')} مثلث · ${a.images} صورة · ${a.ext.join(', ') || 'بلا ضغط'}`}`);
  console.log(`  حجم الأصول: ${(P.assets.reduce((s, a) => s + a.size, 0) / 1048576).toFixed(1)} MB`);
  process.exit(0);
}

if (is('عدل', 'تعديل', 'diff')) { printFindings(F, true); summary(F); process.exit(0); }

if (is('طبق', 'نفذ', 'تطبيق', 'apply')) {
  const only = typeof opt.only === 'string' ? new Set(opt.only.split(',')) : null;
  const sel = F.filter(f => f.fix && (!only || only.has(f.key)));
  if (!sel.length) { console.log(grn('لا توجد تعديلات تلقائية للتطبيق.')); summary(F); process.exit(0); }
  const by = new Map(); for (const f of sel) { if (!by.has(f.file)) by.set(f.file, []); by.get(f.file).push(f.fix); }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-'), bdir = path.join(BACKUP, stamp);
  for (const rel of by.keys()) { const dst = path.join(bdir, 'files', rel); fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(path.join(ROOT, rel), dst); }
  fs.writeFileSync(path.join(bdir, 'files.json'), JSON.stringify([...by.keys()]));
  let n = 0;
  for (const [rel, fixes] of by) { const r = applyFixes(P.files.get(rel), fixes); fs.writeFileSync(path.join(ROOT, rel), r.text); P.files.set(rel, r.text); n += r.applied; console.log(grn('✓ ') + `${rel}  ${gry(`(${r.applied} تعديل)`)}`); }
  console.log(bold(`\nطبّقت ${n} تعديل في ${by.size} ملف.`) + gry(`  النسخة الاحتياطية: .fahes-backup/${stamp}  ·  للاسترجاع: تراجعي`));
  ({ F } = scan(P, S));
  if (F.length) { console.log(yel(`\nبقي ${F.length} يحتاج قراراً يدوياً:`)); printFindings(F); }
  else console.log(grn('✓ المشروع الآن مطابق للإعدادات.'));
  process.exit(0);
}

// افحصي (الافتراضي)
printFindings(F); summary(F);
process.exit(F.some(f => f.kind === 'ban') ? 1 : 0);
