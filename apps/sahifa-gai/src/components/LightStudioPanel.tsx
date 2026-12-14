/**
 * لوحة إدارة الضوء — a set.a.light-style lighting panel over the scene: the room's lights and a library to add more
 * (right), a top view to move and aim them (middle), the selected light's inspector, the room's exposure and a light
 * meter (left). Everything sits on one screen, without scrolling.
 */
import React, { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { X, Plus, Trash2, Save, RotateCcw, Sun, Lightbulb, Square, AppWindow, Flashlight, Gauge, Eye, EyeOff } from 'lucide-react';
import type { LightStudio, StudioLightKind, StudioLightState } from '../scene/lightStudio';

interface Props {
  studio: LightStudio | undefined;
  onClose: () => void;
}

const KIND_ICON: Record<StudioLightKind, React.ComponentType<{ className?: string }>> = {
  spot: Flashlight, softbox: Square, bulb: Lightbulb, sun: Sun, window: AppWindow, hemi: Sun,
};
const KIND_NAME: Record<StudioLightKind, string> = {
  spot: 'كشّاف', softbox: 'صندوق ناعم', bulb: 'لمبة', sun: 'شمس', window: 'ضوء نافذة', hemi: 'سماء وأرض',
};
const LIBRARY: Exclude<StudioLightKind, 'hemi'>[] = ['spot', 'softbox', 'bulb', 'sun', 'window'];

// the top view: the desk is 8.4 × 3.35 centred at z 0.12, the board stands at z −1.52
const VIEW = { x0: -7.5, x1: 7.5, z0: -4.5, z1: 6.5, w: 330, h: 242 };
const toSvg = (x: number, z: number) => [((x - VIEW.x0) / (VIEW.x1 - VIEW.x0)) * VIEW.w, ((z - VIEW.z0) / (VIEW.z1 - VIEW.z0)) * VIEW.h] as const;
const fromSvg = (px: number, py: number) => [VIEW.x0 + (px / VIEW.w) * (VIEW.x1 - VIEW.x0), VIEW.z0 + (py / VIEW.h) * (VIEW.z1 - VIEW.z0)] as const;

const btn = 'h-7 px-2 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-[11px] text-[#F3E7D3] flex items-center gap-1 cursor-pointer transition-colors';

function Slider({ label, value, min, max, step, onChange, unit }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; unit?: string }) {
  return (
    <label className="flex items-center gap-2 text-[11px] text-[#D8CBB8]">
      <span className="w-20 shrink-0">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} className="flex-1 accent-[#C9A356] h-1" />
      <input type="number" min={min} step={step} value={+value.toFixed(3)} onChange={(e) => onChange(+e.target.value)}
        className="w-16 h-6 rounded-md bg-black/30 border border-white/10 px-1 text-[11px] text-[#F3E7D3] text-left" dir="ltr" />
      {unit && <span className="w-6 text-[10px] opacity-60">{unit}</span>}
    </label>
  );
}

export const LightStudioPanel: React.FC<Props> = ({ studio, onClose }) => {
  const [, force] = useReducer((n: number) => n + 1, 0);
  const [selected, setSelected] = useState<string>('key');
  const [setupName, setSetupName] = useState('');
  const svgRef = useRef<SVGSVGElement | null>(null);
  const drag = useRef<{ id: string; what: 'light' | 'target' } | null>(null);

  useEffect(() => (studio ? studio.subscribe(force) : undefined), [studio]);

  const lights = studio?.list() ?? [];
  const sel = lights.find((l) => l.id === selected) ?? lights[0];
  const meter = useMemo(() => studio?.meter(), [studio, lights]);   // re-read whenever the list changes
  const maxIntensity = (l: StudioLightState) => Math.max(l.kind === 'spot' ? 200 : l.kind === 'hemi' || l.kind === 'sun' ? 6 : 40, l.intensity * 2);

  if (!studio) {
    return (
      <div dir="rtl" className="absolute left-4 bottom-28 z-30 rounded-2xl bg-[#1E1915]/95 border border-[#4A3F35] p-4 text-sm text-[#F3E7D3]">
        المشهد يتجهّز… <button className={btn} onClick={onClose}>إغلاق</button>
      </div>
    );
  }

  const set = (patch: Partial<StudioLightState>) => sel && studio.update(sel.id, patch);

  const onPointer = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drag.current || !svgRef.current) return;
    const r = svgRef.current.getBoundingClientRect();
    const [x, z] = fromSvg(((e.clientX - r.left) / r.width) * VIEW.w, ((e.clientY - r.top) / r.height) * VIEW.h);
    const l = studio.get(drag.current.id);
    if (!l) return;
    if (drag.current.what === 'light') {
      const dx = x - l.position[0], dz = z - l.position[2];
      // moving a light carries its aim along, so a spot keeps pointing the same way
      studio.update(l.id, { position: [x, l.position[1], z], target: e.shiftKey ? l.target : [l.target[0] + dx, l.target[1], l.target[2] + dz] });   // with Shift: the aim stays put
    } else studio.update(l.id, { target: [x, l.target[1], z] });
  };

  return (
    <div dir="rtl" className="absolute left-3 right-3 bottom-[118px] z-30 mx-auto max-w-[1180px] rounded-2xl bg-[#1E1915]/95 backdrop-blur border border-[#4A3F35] shadow-[0_18px_40px_rgba(0,0,0,.45)] p-3 text-[#F3E7D3]">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2 text-sm font-bold"><Gauge className="w-4 h-4 text-[#E5BD7E]" /> إدارة الضوء</div>
        <div className="flex items-center gap-1">
          <button className={btn} onClick={() => studio.resetAll()} title="كل الأضواء كما بناها المشهد، وتُحذف المضافة"><RotateCcw className="w-3.5 h-3.5" /> إرجاع الأصل</button>
          <button className={btn} onClick={onClose}><X className="w-3.5 h-3.5" /></button>
        </div>
      </div>

      <div className="grid grid-cols-[230px_330px_1fr] gap-3 items-start">
        {/* lights, library, setups */}
        <div className="flex flex-col gap-2">
          <div className="text-[11px] text-[#C9A356] font-bold">أضواء الغرفة</div>
          <div className="flex flex-col gap-1 max-h-[150px] overflow-hidden">
            {lights.map((l) => {
              const Icon = KIND_ICON[l.kind];
              return (
                <div key={l.id} onClick={() => setSelected(l.id)}
                  className={`h-7 rounded-lg px-2 flex items-center gap-1.5 text-[11px] cursor-pointer ${sel?.id === l.id ? 'bg-[#C9A356]/25 border border-[#C9A356]' : 'bg-white/5 border border-transparent'}`}>
                  <span className="w-2.5 h-2.5 rounded-full border border-white/30" style={{ background: l.color }} />
                  <Icon className="w-3.5 h-3.5 opacity-80" />
                  <span className="flex-1 truncate">{l.label}</span>
                  <button className="opacity-70 hover:opacity-100" onClick={(e) => { e.stopPropagation(); studio.update(l.id, { on: !l.on }); }}>
                    {l.on ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                </div>
              );
            })}
          </div>
          <div className="text-[11px] text-[#C9A356] font-bold mt-1">مكتبة الأضواء</div>
          <div className="flex flex-wrap gap-1">
            {LIBRARY.map((k) => { const Icon = KIND_ICON[k]; return (
              <button key={k} className={btn} onClick={() => setSelected(studio.add(k))}><Plus className="w-3 h-3" /><Icon className="w-3.5 h-3.5" />{KIND_NAME[k]}</button>
            ); })}
          </div>
          <div className="text-[11px] text-[#C9A356] font-bold mt-1">الإعدادات المحفوظة</div>
          <div className="flex gap-1">
            <input value={setupName} onChange={(e) => setSetupName(e.target.value)} placeholder="اسم الإعداد"
              className="flex-1 h-7 rounded-lg bg-black/30 border border-white/10 px-2 text-[11px]" />
            <button className={btn} disabled={!setupName.trim()} onClick={() => { studio.saveSetup(setupName.trim()); setSetupName(''); }}><Save className="w-3.5 h-3.5" /> حفظ</button>
          </div>
          <div className="flex flex-wrap gap-1 max-h-[54px] overflow-hidden">
            {studio.setups().map((s) => (
              <span key={s.name} className="h-6 rounded-md bg-white/5 border border-white/10 flex items-center text-[11px]">
                <button className="px-2" onClick={() => studio.load(s)}>{s.name}</button>
                <button className="px-1 opacity-60 hover:opacity-100" onClick={() => studio.deleteSetup(s.name)}><X className="w-3 h-3" /></button>
              </span>
            ))}
          </div>
        </div>

        {/* top view */}
        <div>
          <div className="text-[11px] text-[#C9A356] font-bold mb-1">المنظر العلوي <span className="text-[#D8CBB8] font-normal">— اسحبي الضوء لتحريكه، والحلقة لتوجيهه (مع Shift يبقى الهدف مكانه)</span></div>
          <svg ref={svgRef} viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} className="w-[330px] h-[242px] rounded-xl bg-[#14110E] border border-white/10 touch-none select-none"
            onPointerMove={onPointer} onPointerUp={() => (drag.current = null)} onPointerLeave={() => (drag.current = null)}>
            {(() => { const [x0, z0] = toSvg(-4.2, 0.12 - 1.675), [x1, z1] = toSvg(4.2, 0.12 + 1.675); return <rect x={x0} y={z0} width={x1 - x0} height={z1 - z0} rx={4} fill="#3A2A1C" stroke="#7A5A3A" />; })()}
            {(() => { const [x0, z] = toSvg(-4.2, -1.52), [x1] = toSvg(4.2, -1.52); return <line x1={x0} y1={z} x2={x1} y2={z} stroke="#8A7A62" strokeWidth={3} />; })()}
            <text x={VIEW.w / 2} y={toSvg(0, -1.52)[1] - 5} fill="#8A7A62" fontSize={9} textAnchor="middle">اللوح</text>
            <text x={VIEW.w / 2} y={toSvg(0, 0.12)[1] + 3} fill="#7A5A3A" fontSize={9} textAnchor="middle">المكتب</text>
            {lights.filter((l) => l.kind !== 'hemi').map((l) => {
              const [px, pz] = toSvg(l.position[0], l.position[2]), [tx, tz] = toSvg(l.target[0], l.target[2]);
              const on = l.on, isSel = sel?.id === l.id;
              // a spot's cone on the floor plan: two lines at ± its angle around the aim
              const a = Math.atan2(tz - pz, tx - px), len = Math.hypot(tx - px, tz - pz) + 18, half = (l.angle * Math.PI) / 180;
              return (
                <g key={l.id} opacity={on ? 1 : 0.35}>
                  {l.kind === 'spot' && <path d={`M${px},${pz} L${px + Math.cos(a - half) * len},${pz + Math.sin(a - half) * len} L${px + Math.cos(a + half) * len},${pz + Math.sin(a + half) * len} Z`} fill={l.color} fillOpacity={0.12} stroke={l.color} strokeOpacity={0.4} />}
                  {l.kind !== 'bulb' && <line x1={px} y1={pz} x2={tx} y2={tz} stroke={l.color} strokeOpacity={0.6} strokeDasharray="3 3" />}
                  {l.kind !== 'bulb' && <circle cx={tx} cy={tz} r={5} fill="none" stroke={isSel ? '#C9A356' : l.color} strokeWidth={1.5} style={{ cursor: 'crosshair' }}
                    onPointerDown={(e) => { e.stopPropagation(); setSelected(l.id); drag.current = { id: l.id, what: 'target' }; (e.target as Element).setPointerCapture?.(e.pointerId); }} />}
                  <circle cx={px} cy={pz} r={isSel ? 8 : 6.5} fill={l.color} stroke={isSel ? '#C9A356' : '#000'} strokeWidth={isSel ? 2.5 : 1} style={{ cursor: 'grab' }}
                    onPointerDown={(e) => { setSelected(l.id); drag.current = { id: l.id, what: 'light' }; (e.target as Element).setPointerCapture?.(e.pointerId); }} />
                  <text x={px} y={pz - 10} fill="#F3E7D3" fontSize={8.5} textAnchor="middle">{l.label}</text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* inspector, room, meter */}
        <div className="grid grid-cols-2 gap-x-4 gap-y-1">
          {sel && (
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2 text-[11px] text-[#C9A356] font-bold">
                <span>{sel.label}</span><span className="text-[#D8CBB8] font-normal">· {KIND_NAME[sel.kind]}</span>
                {!sel.builtIn && <button className="mr-auto opacity-70 hover:opacity-100" onClick={() => { studio.remove(sel.id); setSelected('key'); }} title="حذف الضوء"><Trash2 className="w-3.5 h-3.5" /></button>}
              </div>
              <label className="flex items-center gap-2 text-[11px] text-[#D8CBB8]">
                <span className="w-20 shrink-0">اللون</span>
                <input type="color" value={sel.color} onChange={(e) => set({ color: e.target.value })} className="w-8 h-6 bg-transparent" />
                <span className="opacity-70">{sel.kelvin ? `${sel.kelvin}K` : 'لون حر'}</span>
              </label>
              <Slider label="الحرارة" value={sel.kelvin ?? 5600} min={1800} max={10000} step={50} unit="K" onChange={(v) => set({ kelvin: v })} />
              <Slider label="الشدّة" value={sel.intensity} min={0} max={maxIntensity(sel)} step={0.01} onChange={(v) => set({ intensity: v })} />
              {sel.kind !== 'hemi' && <Slider label="الارتفاع" value={sel.position[1]} min={0.1} max={sel.kind === 'sun' ? 20 : 8} step={0.05} onChange={(v) => set({ position: [sel.position[0], v, sel.position[2]] })} />}
              {(sel.kind === 'spot' || sel.kind === 'softbox' || sel.kind === 'window' || sel.kind === 'sun') &&
                <Slider label="ارتفاع الهدف" value={sel.target[1]} min={-1} max={4} step={0.05} onChange={(v) => set({ target: [sel.target[0], v, sel.target[2]] })} />}
              {sel.kind === 'spot' && <>
                <Slider label="زاوية المخروط" value={sel.angle} min={2} max={89} step={0.5} unit="°" onChange={(v) => set({ angle: v })} />
                <Slider label="نعومة الحافة" value={sel.softness} min={0} max={1} step={0.01} onChange={(v) => set({ softness: v })} />
              </>}
              {(sel.kind === 'softbox' || sel.kind === 'window') && <>
                <Slider label="العرض" value={sel.width} min={0.1} max={8} step={0.05} onChange={(v) => set({ width: v })} />
                <Slider label="الطول" value={sel.height} min={0.1} max={8} step={0.05} onChange={(v) => set({ height: v })} />
              </>}
              {(sel.kind === 'spot' || sel.kind === 'bulb' || sel.kind === 'sun') && <>
                <label className="flex items-center gap-2 text-[11px] text-[#D8CBB8]">
                  <span className="w-20 shrink-0">يرمي ظلاً</span>
                  <input type="checkbox" checked={sel.shadow} onChange={(e) => set({ shadow: e.target.checked })} className="accent-[#C9A356]" />
                </label>
                {sel.shadow && <Slider label="نعومة الظل" value={sel.shadowSoftness} min={0} max={16} step={0.5} onChange={(v) => set({ shadowSoftness: v })} />}
              </>}
            </div>
          )}
          <div className="flex flex-col gap-1">
            <div className="text-[11px] text-[#C9A356] font-bold">الغرفة</div>
            <Slider label="التعريض" value={studio.globals.exposure} min={0.2} max={3} step={0.01} onChange={(v) => studio.setGlobals({ exposure: v })} />
            <Slider label="ضوء البيئة" value={studio.globals.environment} min={0} max={3} step={0.01} onChange={(v) => studio.setGlobals({ environment: v })} />
            <label className="flex items-center gap-2 text-[11px] text-[#D8CBB8]">
              <span className="w-20 shrink-0">منحنى الألوان</span>
              {(['agx', 'aces', 'neutral'] as const).map((t) => (
                <button key={t} className={`${btn} ${studio.globals.toneMapping === t ? '!bg-[#C9A356] !text-[#1D160B]' : ''}`} onClick={() => studio.setGlobals({ toneMapping: t })}>
                  {t === 'agx' ? 'AgX' : t === 'aces' ? 'ACES' : 'Neutral'}
                </button>
              ))}
            </label>
            <div className="text-[11px] text-[#C9A356] font-bold mt-1">مقياس الضوء على المكتب</div>
            <div className="text-[18px] font-bold text-[#F8E7C2]" dir="ltr">{meter ? meter.total.toFixed(2) : '–'}</div>
            <div className="flex flex-col gap-0.5 max-h-[64px] overflow-hidden">
              {meter?.parts.slice(0, 4).map((p) => (
                <div key={p.id} className="flex items-center gap-2 text-[10px] text-[#D8CBB8]">
                  <span className="w-24 truncate">{p.label}</span>
                  <span className="flex-1 h-1.5 rounded bg-white/10 overflow-hidden"><span className="block h-full bg-[#C9A356]" style={{ width: `${(p.value / (meter.total || 1)) * 100}%` }} /></span>
                  <span dir="ltr" className="w-10 text-left">{p.value.toFixed(2)}</span>
                </div>
              ))}
            </div>
            <div className="text-[9.5px] text-[#8A7A62] leading-tight">الضوء الساقط مباشرة على وسط المكتب بوحدات المشهد، بلا الظلال ولا الضوء المنعكس.</div>
          </div>
        </div>
      </div>
    </div>
  );
};
