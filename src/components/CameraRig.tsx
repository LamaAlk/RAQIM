/**
 * The camera's two sticks, in the desk's lower-right corner — like a game controller's:
 *  - the left one MOVES: sideways it slides along the desk (x), up/down it goes forward/back (z);
 *  - the right one LOOKS: up lifts the head toward the wall, down bows it back over the desk (pitch);
 *  - two small buttons between them raise and lower the camera (y). Y and z have no limit.
 * The movement is free: the view stays exactly where you let go of it.
 * Above them, a small readout shows x / y / z / pitch live, and a record button writes down every move
 * (x, y, z over time) so it can be copied or saved and looked at later.
 */
import React, { useEffect, useRef, useState } from 'react';

export interface CamPose {
  /** Slide along the desk, in px (0 = the calendar part, the desk's width = the books part). */
  x: number;
  /** The camera's height, in px — open: up or down as far as you like. */
  y: number;
  /** Forward (+) or back (−), in px — open too. */
  z: number;
  /** How far the head is lifted, in degrees (0 = straight down at the desk, 68 = at the wall). */
  p: number;
}
interface Sample extends CamPose {
  t: number;
}

const REC_KEY = 'RAQIM_CAM_RECORDING_V1';

const Stick: React.FC<{ label: string; onStick: (v: { x: number; y: number }) => void }> = ({ label, onStick }) => {
  const R = 22;
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const base = useRef<HTMLDivElement>(null);
  const held = useRef<number | null>(null);
  const move = (e: React.PointerEvent) => {
    const r = base.current!.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > R) {
      dx = (dx / len) * R;
      dy = (dy / len) * R;
    }
    setKnob({ x: dx, y: dy });
    onStick({ x: dx / R, y: dy / R });
  };
  const down = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    held.current = e.pointerId;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    move(e);
  };
  const up = (e: React.PointerEvent) => {
    if (held.current !== e.pointerId) return;
    held.current = null;
    setKnob({ x: 0, y: 0 });
    onStick({ x: 0, y: 0 });
  };
  return (
    <div
      ref={base}
      role="slider"
      aria-label={label}
      title={label}
      onPointerDown={down}
      onPointerMove={(e) => held.current === e.pointerId && move(e)}
      onPointerUp={up}
      onPointerCancel={up}
      className="relative w-[70px] h-[70px] rounded-full cursor-grab active:cursor-grabbing"
      style={{
        background: 'radial-gradient(circle at 50% 40%, #241D17 0%, #141311 70%)',
        boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.7), 0 10px 22px -8px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.06)',
      }}
    >
      <span
        className="absolute rounded-full"
        style={{
          left: 35 - 16 + knob.x,
          top: 35 - 16 + knob.y,
          width: 32,
          height: 32,
          background: 'radial-gradient(circle at 38% 32%, #5A4234 0%, #3E2D22 55%, #2C1F17 100%)',
          boxShadow: '0 4px 8px rgba(0,0,0,0.55), inset 0 1px 1px rgba(255,255,255,0.18)',
          transition: held.current === null ? 'left 160ms ease-out, top 160ms ease-out' : 'none',
        }}
      />
    </div>
  );
};

const fmt = (n: number) => (Math.round(n * 10) / 10).toFixed(1);
const r1 = (n: number) => Math.round(n * 10) / 10;

export const CameraRig: React.FC<{
  pose: CamPose;
  onMoveStick: (v: { x: number; y: number }) => void;
  onLookStick: (v: { x: number; y: number }) => void;
  /** Raise (-1) or lower (+1) the camera while held; 0 when let go. */
  onElevate: (dir: -1 | 0 | 1) => void;
  /** The green arrows: jump to the end pose (true) or back to the start pose (false). */
  onJump: (up: boolean) => void;
  /** The magnifier: +1 steps in (Z 14°), −1 steps out (Z −6°); three levels in all. */
  onZoom: (dir: 1 | -1) => void;
  className?: string;
}> = ({ pose, onMoveStick, onLookStick, onElevate, onJump, onZoom, className = '' }) => {
  const poseRef = useRef(pose);
  poseRef.current = pose;
  const [rec, setRec] = useState<{ on: boolean; samples: Sample[]; startedAt: number }>({ on: false, samples: [], startedAt: 0 });
  const [done, setDone] = useState<Sample[] | null>(null);
  const [copied, setCopied] = useState(false);
  const recRef = useRef(rec);
  recRef.current = rec;

  // while recording, write the pose down every 50 ms (only when it moved)
  useEffect(() => {
    if (!rec.on) return;
    const id = window.setInterval(() => {
      const r = recRef.current;
      const p = poseRef.current;
      const last = r.samples[r.samples.length - 1];
      if (last && last.x === r1(p.x) && last.y === r1(p.y) && last.z === r1(p.z) && last.p === r1(p.p)) return;
      setRec({ ...r, samples: [...r.samples, { t: Math.round(performance.now() - r.startedAt), x: r1(p.x), y: r1(p.y), z: r1(p.z), p: r1(p.p) }] });
    }, 50);
    return () => window.clearInterval(id);
  }, [rec.on]);

  const start = () => {
    setDone(null);
    setCopied(false);
    const p = poseRef.current;
    setRec({ on: true, startedAt: performance.now(), samples: [{ t: 0, x: r1(p.x), y: r1(p.y), z: r1(p.z), p: r1(p.p) }] });
  };
  const stop = () => {
    const r = recRef.current;
    const p = poseRef.current;
    const all = [...r.samples, { t: Math.round(performance.now() - r.startedAt), x: r1(p.x), y: r1(p.y), z: r1(p.z), p: r1(p.p) }];
    setRec({ on: false, samples: [], startedAt: 0 });
    setDone(all);
    try {
      localStorage.setItem(REC_KEY, JSON.stringify(all));
      (window as unknown as { __raqimCamRec?: Sample[] }).__raqimCamRec = all;
    } catch {
      /* storage may be unavailable */
    }
  };
  const asJson = () =>
    JSON.stringify({ note: 'RAQIM camera recording — x: px along the desk, y: camera height px, z: px forward, p: head lift degrees', samples: done }, null, 1);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(asJson());
      setCopied(true);
    } catch {
      /* clipboard may be blocked */
    }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([asJson()], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'raqim-camera.json';
    a.click();
    URL.revokeObjectURL(url);
  };
  const range = (k: 'x' | 'y' | 'z' | 'p') => {
    const v = (done || []).map((s) => s[k]);
    return v.length ? `${fmt(Math.min(...v))}→${fmt(Math.max(...v))}` : '';
  };

  return (
    <div dir="ltr" data-sahifa-dial="" className={`flex flex-col items-end gap-2 select-none ${className}`} style={{ touchAction: 'none' }}>
      {/* four boxes with the camera's coordinates, and the record button beside them */}
      <div className="rounded-xl bg-black/75 backdrop-blur-md text-[#F3EFE6] p-1.5 font-mono shadow-[0_12px_24px_-10px_rgba(0,0,0,0.55)] ring-1 ring-white/10">
        <div className="flex items-stretch gap-1.5">
          {([
            // degrees, open: X = head tilt (0 = straight ahead, minus = bowed over the desk),
            // Y = turn to the side (0 = the front position), Z = forward/back lean; H = height
            ['X°', fmt(pose.p - 68)],
            ['Y°', fmt((Math.atan2(pose.x, 1500) * 180) / Math.PI)],
            ['Z°', fmt((Math.atan2(pose.z, 1500) * 180) / Math.PI)],
            ['H', fmt(pose.y)],
          ] as const).map(([k, v]) => (
            <div key={k} className="w-[54px] rounded-lg bg-white/10 ring-1 ring-white/10 px-1 py-1 text-center">
              <div className="text-[9px] tracking-widest text-white/55">{k}</div>
              <div className="text-[13px] leading-tight tabular-nums">{v}</div>
            </div>
          ))}
          {!rec.on ? (
            <button type="button" onClick={start} title="ابدأ التسجيل" className="w-[54px] rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer font-sans text-[11px] flex flex-col items-center justify-center gap-0.5">
              <span className="text-[#E5484D] text-[14px] leading-none">●</span>
              <span>سجّلي</span>
            </button>
          ) : (
            <button type="button" onClick={stop} title="إيقاف التسجيل" className="w-[54px] rounded-lg bg-[#8A2432] hover:bg-[#9d2a3a] cursor-pointer font-sans text-[11px] flex flex-col items-center justify-center gap-0.5">
              <span className="text-[14px] leading-none">■</span>
              <span>{rec.samples.length}</span>
            </button>
          )}
        </div>
        {done && !rec.on && (
          <div className="mt-1 space-y-0.5 font-sans">
            <div className="text-white/70">
              {done.length} · {(done[done.length - 1].t / 1000).toFixed(1)}s
            </div>
            <div className="text-white/70 font-mono">
              x {range('x')} · y {range('y')} · z {range('z')} · p {range('p')}
            </div>
            <div className="flex gap-1.5">
              <button type="button" onClick={copy} className="flex-1 rounded-md bg-white/10 hover:bg-white/15 px-2 py-0.5 cursor-pointer text-[11px]">
                {copied ? 'تم النسخ ✓' : 'نسخ'}
              </button>
              <button type="button" onClick={download} className="flex-1 rounded-md bg-white/10 hover:bg-white/15 px-2 py-0.5 cursor-pointer text-[11px]">
                تنزيل
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center gap-3">
        <Stick label="عصا الحركة: يمين ويسار على الطاولة" onStick={onMoveStick} />
        {/* raise and lower the camera (y), no limit */}
        <div className="flex flex-col gap-1.5">
          {([-1, 1] as const).map((dir) => (
            <button
              key={dir}
              type="button"
              aria-label={dir === -1 ? 'ارفعي الكاميرا' : 'نزّلي الكاميرا'}
              title={dir === -1 ? 'ارفعي الكاميرا (y)' : 'نزّلي الكاميرا (y)'}
              onPointerDown={(e) => {
                (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                onElevate(dir);
              }}
              onPointerUp={() => onElevate(0)}
              onPointerCancel={() => onElevate(0)}
              className="w-8 h-8 rounded-full text-[#F3EFE6] text-[13px] flex items-center justify-center cursor-pointer active:scale-95"
              style={{ background: 'radial-gradient(circle at 50% 35%, #463226 0%, #2C1F17 80%)', boxShadow: '0 6px 14px -6px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.08)' }}
            >
              {dir === -1 ? '▲' : '▼'}
            </button>
          ))}
        </div>
        {/* green: one press = the whole move to the end pose (X 0, H 170) or back to the start (X -68, H 0) */}
        <div className="flex flex-col gap-1.5">
          {([true, false] as const).map((up) => (
            <button
              key={String(up)}
              type="button"
              aria-label={up ? 'إلى نقطة النهاية' : 'إلى نقطة البداية'}
              title={up ? 'نقطة النهاية: X 0 · H 170' : 'نقطة البداية: X -68 · H 0'}
              onClick={() => onJump(up)}
              className="w-8 h-8 rounded-full text-white text-[13px] flex items-center justify-center cursor-pointer active:scale-95"
              style={{ background: 'radial-gradient(circle at 50% 35%, #3FBF73 0%, #1E7A45 80%)', boxShadow: '0 6px 14px -6px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.18)' }}
            >
              {up ? '▲' : '▼'}
            </button>
          ))}
        </div>
        {/* the magnifier: three zoom levels only (normal, in 14°, out −6°) */}
        <div className="flex flex-col gap-1.5">
          {([1, -1] as const).map((d) => (
            <button
              key={d}
              type="button"
              aria-label={d === 1 ? 'تقريب' : 'تبعيد'}
              title={d === 1 ? 'تقريب (Z 14°)' : 'تبعيد (Z -6°)'}
              onClick={() => onZoom(d)}
              className="w-8 h-8 rounded-full text-[#F3EFE6] text-[16px] leading-none flex items-center justify-center cursor-pointer active:scale-95"
              style={{ background: 'radial-gradient(circle at 50% 35%, #5A5047 0%, #2B2622 80%)', boxShadow: '0 6px 14px -6px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.12)' }}
            >
              {d === 1 ? '+' : '−'}
            </button>
          ))}
        </div>
        <Stick label="عصا النظر: فوق ترفع نظرك للجدار، تحت تنزله للطاولة" onStick={onLookStick} />
      </div>
    </div>
  );
};
