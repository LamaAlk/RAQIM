/**
 * «فاحص» — Lama's inspector (src/fahes: settings-core.js, inspector.js and fahes.settings.json, as she wrote them)
 * run inside the app on its own rendering code: every source file of the app is read as text, the pictures and
 * glb files the code points to are read from the site, and the findings and the inventory are shown the way her
 * command line shows them (افحصي / احصري). Applying the fixes stays with her command line on the project
 * (node src/fahes/fahes.mjs طبقي), since a page cannot write the source files.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { X, ScanSearch, RefreshCw } from 'lucide-react';
// @ts-ignore her modules are plain JavaScript
import { defaults, FIELD } from '../fahes/settings-core.js';
// @ts-ignore
import { TEXT_EXT, ASSET_EXT, scanText, inspectGLB, inspectImageHeader, assetFindings } from '../fahes/inspector.js';
import fahesSettings from '../fahes/fahes.settings.json';

type Finding = { id: string; kind: 'ban' | 'diff' | 'missing' | 'note'; key: string; file: string; line: number; title: string; before: unknown; after: unknown; fix: unknown };
type Asset = { name: string; type: 'glb' | 'img'; size: number; fmt?: string; bits?: number; w?: number; h?: number; err?: string; ext?: string[]; meshes?: number; nodes?: number; tris?: number; images?: number };
interface Inv { lines: number; lights: number; cast: string[]; tags: Record<string, number> }

// the app's own code, read as text only when the inspector runs (her inspector does not read itself)
const SOURCES = import.meta.glob(['/src/**/*.{ts,tsx,js,jsx,mjs,html}', '/index.html', '!/src/fahes/**'], { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>;

function loadSettings() {
  const S = defaults() as Record<string, unknown>;
  let n = 0;
  for (const k in fahesSettings as Record<string, unknown>) {
    const v = (fahesSettings as Record<string, unknown>)[k];
    if (k in FIELD && typeof v === typeof S[k]) { S[k] = v; n++; }
  }
  return { S, from: `fahes.settings.json (${n} قيمة)` };
}

const KIND: Record<Finding['kind'], { label: string; cls: string }> = {
  ban: { label: 'ممنوع', cls: 'bg-[#7A1F1F] text-[#FFD9D9]' },
  diff: { label: 'مختلف', cls: 'bg-[#6B5414] text-[#FFF0C2]' },
  missing: { label: 'ناقص', cls: 'bg-[#174B66] text-[#D4F0FF]' },
  note: { label: 'ملاحظة', cls: 'bg-[#3A3631] text-[#D8D2C8]' },
};

export const FahesPanel: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [busy, setBusy] = useState(true);
  const [tab, setTab] = useState<'scan' | 'inv'>('scan');
  const [run, setRun] = useState(0);
  const [res, setRes] = useState<{ F: Finding[]; inv: Inv; assets: Asset[]; files: number; from: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setBusy(true);
      const { S, from } = loadSettings();
      const files = new Map<string, string>();
      await Promise.all(Object.entries(SOURCES).map(async ([p, load]) => { const name = p.replace(/^\//, ''); if (TEXT_EXT.test(name)) files.set(name, await load()); }));
      // the pictures and glb files the code points to, read from the site
      const paths = new Set<string>();
      for (const t of files.values()) for (const m of t.matchAll(/['"`](\/?assets\/[^'"`\s]+?\.(?:png|jpe?g|webp|avif|gif|ktx2|basis|hdr|exr|glb|gltf))['"`]/gi)) paths.add(m[1].replace(/^\//, ''));
      const assets: Asset[] = [];
      await Promise.all([...paths].filter((p) => ASSET_EXT.test(p)).map(async (p) => {
        try {
          const r = await fetch(import.meta.env.BASE_URL + p); if (!r.ok) return;
          const buf = await r.arrayBuffer();
          const a: Asset = /\.glb$/i.test(p) ? inspectGLB(p, buf) : inspectImageHeader(p, buf);
          a.size = buf.byteLength;
          if (a.type === 'img' && !a.w) {   // the sizes her command line reads from file headers
            try { const bmp = await createImageBitmap(new Blob([buf])); a.w = bmp.width; a.h = bmp.height; bmp.close(); } catch { /* not decodable */ }
          }
          assets.push(a);
        } catch { /* not reachable */ }
      }));
      // her scan, as in fahes.mjs
      const F: Finding[] = [], inv: Inv = { lines: 0, lights: 0, cast: [], tags: {} };
      for (const [name, t] of files) {
        const r = scanText(name, t, S); F.push(...r.findings);
        inv.lines += t.split('\n').length; inv.lights += r.inv.lights;
        inv.cast.push(...r.inv.lightsCast.map((x: string) => { const [ln, w] = x.split('|'); return `${name}:${ln}  ${w}`; }));
        for (const k in r.inv.tags) inv.tags[k] = (inv.tags[k] || 0) + r.inv.tags[k];
      }
      F.push(...assetFindings(assets, S));
      const casters = S['ban.casters'] as number;
      if (inv.cast.length > casters) F.push({ id: 'casters', kind: 'ban', key: 'ban.casters', file: '(المشروع)', line: 0, title: `${inv.cast.length} أضواء بظلال حية والحد ${casters}`, before: inv.cast.join(' · '), after: 'أطفئي castShadow في الأضواء الزائدة', fix: null });
      if (!cancelled) { setRes({ F, inv, assets, files: files.size, from }); setBusy(false); }
    })();
    return () => { cancelled = true; };
  }, [run]);

  const byFile = useMemo(() => {
    const m = new Map<string, Finding[]>();
    for (const f of res?.F ?? []) { if (!m.has(f.file)) m.set(f.file, []); m.get(f.file)!.push(f); }
    for (const l of m.values()) l.sort((a, b) => a.line - b.line);
    return m;
  }, [res]);
  const n = (k: Finding['kind'] | Finding['kind'][]) => (res?.F ?? []).filter((f) => (Array.isArray(k) ? k.includes(f.kind) : f.kind === k)).length;
  const fmts = useMemo(() => {
    const o: Record<string, number> = {};
    for (const a of res?.assets ?? []) if (a.type === 'img') { const k = (a.fmt || '?') + (a.bits === 16 ? ' 16-bit' : ''); o[k] = (o[k] || 0) + 1; }
    return o;
  }, [res]);
  const txt = (v: unknown) => String(v).replace(/\s+/g, ' ').slice(0, 160);

  return (
    <div dir="rtl" className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onClick={onClose}>
      <div className="w-full max-w-[1000px] h-[min(640px,94vh)] rounded-2xl bg-[#1E1915] border border-[#4A3F35] text-[#F3E7D3] shadow-2xl flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="h-12 px-4 flex items-center gap-3 border-b border-white/10 shrink-0">
          <ScanSearch className="w-4 h-4 text-[#E5BD7E]" />
          <h2 className="font-display text-sm font-bold">الفاحص</h2>
          <span className="text-[11px] text-[#A99C8A] truncate">{res ? `الإعدادات: ${res.from} · قرأت ${res.files} ملف كود و${res.assets.length} أصل` : 'يقرأ كود التصيير…'}</span>
          <div className="mr-auto flex items-center gap-1">
            {(['scan', 'inv'] as const).map((t) => (
              <button key={t} onClick={() => setTab(t)} className={`h-7 px-3 rounded-lg text-[11.5px] font-semibold ${tab === t ? 'bg-[#C9A356] text-[#1D160B]' : 'border border-white/10 hover:bg-white/5'}`}>{t === 'scan' ? 'افحصي' : 'احصري'}</button>
            ))}
            <button onClick={() => setRun((x) => x + 1)} className="h-7 w-7 rounded-lg border border-white/10 hover:bg-white/5 flex items-center justify-center" title="إعادة الفحص"><RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} /></button>
            <button onClick={onClose} className="h-7 w-7 rounded-lg border border-white/10 hover:bg-white/5 flex items-center justify-center"><X className="w-3.5 h-3.5" /></button>
          </div>
        </div>

        {res && (
          <div className="px-4 py-2 flex flex-wrap items-center gap-2 text-[12px] border-b border-white/10 shrink-0">
            <b>الخلاصة:</b>
            <span className="text-[#FF9C9C]">{n('ban')} ممنوع</span>·
            <span className="text-[#F4D47C]">{n(['diff', 'missing'])} مختلف/ناقص</span>·
            <span className="text-[#BDB5A9]">{n('note')} ملاحظة</span>·
            <span className="text-[#9BE0A8]">{res.F.filter((f) => f.fix).length} قابل للتطبيق</span>
            {res.F.some((f) => f.fix) && <span className="mr-auto text-[11px] text-[#A99C8A]">التطبيق من الطرفية على المشروع: <code dir="ltr" className="text-[#E5BD7E]">node src/fahes/fahes.mjs طبقي</code></span>}
          </div>
        )}

        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 text-[12px]">
          {busy && !res && <div className="text-[#A99C8A]">يقرأ الملفات…</div>}
          {res && tab === 'scan' && (res.F.length === 0
            ? <div className="text-[#9BE0A8]">✓ لا نتائج — المشروع مطابق للإعدادات.</div>
            : [...byFile].map(([file, list]) => (
              <div key={file} className="mb-3">
                <div className="font-bold text-[#F5E6CE] mb-1" dir="ltr" style={{ textAlign: 'right' }}>{file}</div>
                {list.map((f) => (
                  <div key={f.id} className="mb-1.5 pr-2 border-r border-white/10">
                    <div className="flex items-center gap-2">
                      <span className={`px-1.5 py-0.5 rounded text-[10.5px] font-bold ${KIND[f.kind].cls}`}>{KIND[f.kind].label}</span>
                      <span>{f.title}</span>
                      <span className="text-[#8A7F70]" dir="ltr">{f.file}{f.line ? ':' + f.line : ''}</span>
                      {f.fix ? <span className="text-[#9BE0A8] text-[10.5px]">[تلقائي]</span> : null}
                    </div>
                    <div dir="ltr" className="text-left font-mono text-[11px] text-[#FF9C9C]">- {txt(f.before)}</div>
                    <div dir="ltr" className="text-left font-mono text-[11px] text-[#9BE0A8]">+ {txt(f.after)}</div>
                  </div>
                ))}
              </div>
            )))}
          {res && tab === 'inv' && (
            <div className="flex flex-col gap-2">
              <div><b>الحصر</b></div>
              <div>الأسطر: {res.inv.lines.toLocaleString('en')} · الأضواء: {res.inv.lights} · بظل حي: <span className={res.inv.cast.length > (loadSettings().S['ban.casters'] as number) ? 'text-[#FF9C9C] font-bold' : ''}>{res.inv.cast.length}</span> (الحد {String(loadSettings().S['ban.casters'])})</div>
              {res.inv.cast.map((x) => <div key={x} dir="ltr" className="text-left font-mono text-[11px] text-[#A99C8A]">{x}</div>)}
              {Object.keys(res.inv.tags).length > 0 && <div>المكونات: <span dir="ltr">{Object.entries(res.inv.tags).map(([k, v]) => `<${k}>×${v}`).join('  ')}</span></div>}
              {Object.keys(fmts).length > 0 && <div>صيغ الصور: <span dir="ltr">{Object.entries(fmts).map(([k, v]) => `${k}×${v}`).join('  ')}</span></div>}
              {res.assets.filter((a) => a.w).sort((a, b) => (b.w! * b.h!) - (a.w! * a.h!)).slice(0, 8).map((a) => (
                <div key={a.name} dir="ltr" className="text-left font-mono text-[11px]">{a.w}×{a.h}  <span className="text-[#8A7F70]">{a.name}</span></div>
              ))}
              {res.assets.filter((a) => a.type === 'glb').map((a) => (
                <div key={a.name}><b dir="ltr">{a.name}</b>: {a.err || `${a.meshes} مجسم · ${a.nodes} عقدة · ${a.tris?.toLocaleString('en')} مثلث · ${a.images} صورة · ${(a.ext || []).join(', ') || 'بلا ضغط'}`}</div>
              ))}
              <div>حجم الأصول: {(res.assets.reduce((s, a) => s + a.size, 0) / 1048576).toFixed(1)} MB</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
