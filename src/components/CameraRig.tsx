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
  /** How far the head is lifted, in degrees (0 = straight down at the desk, 90 = straight at the wall). */
  p: number;
}
interface Sample extends CamPose {
  t: number;
}

const REC_KEY = 'RAQIM_CAM_RECORDING_V1';

const fmt = (n: number) => (Math.round(n * 10) / 10).toFixed(1);
const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * One round stick (like the PS5 controller's). Each gesture fires once and the stick must come back to the middle
 * before it fires again:
 *   up / down        — the front view (X 0, H) / the view from above (X -90, H 0)
 *   left / right     — one stop along Y toward the books / back toward the calendar
 *   a corner         — upper corners zoom in, lower corners zoom out (Z 0, -6, -14)
 *   pulled far out   — up zooms in, down zooms out
 */
const ViewStick: React.FC<{
  onJump: (up: boolean) => void;
  onStep: (dir: 1 | -1) => void;
  onZoom: (dir: 1 | -1) => void;
}> = ({ onJump, onStep, onZoom }) => {
  const R = 40;
  const base = useRef<HTMLDivElement>(null);
  const held = useRef<number | null>(null);
  const armed = useRef(true);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [hint, setHint] = useState('');

  const read = (e: React.PointerEvent) => {
    const r = base.current!.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy) || 1;
    const k = Math.min(1, R / len);
    setKnob({ x: dx * k, y: dy * k });
    const nx = dx / R;
    const ny = dy / R;
    const mag = Math.hypot(nx, ny);
    if (mag < 0.35) {
      armed.current = true;
      setHint('');
      return;
    }
    if (!armed.current) return;
    let fired = '';
    if (mag > 2.3 && Math.abs(ny) > 0.6) {
      onZoom(ny < 0 ? 1 : -1);
      fired = ny < 0 ? 'تقريب' : 'تبعيد';
    } else if (Math.abs(nx) > 0.6 && Math.abs(ny) > 0.6) {
      onZoom(ny < 0 ? 1 : -1);
      fired = ny < 0 ? 'تقريب' : 'تبعيد';
    } else if (Math.abs(nx) > 0.7 && Math.abs(ny) < 0.5) {
      onStep(nx < 0 ? 1 : -1);
      fired = nx < 0 ? 'نحو الكتب' : 'نحو التقويم';
    } else if (Math.abs(ny) > 0.7 && Math.abs(nx) < 0.5) {
      onJump(ny < 0);
      fired = ny < 0 ? 'منظور أمامي' : 'منظور من فوق';
    }
    if (fired) {
      armed.current = false;
      setHint(fired);
    }
  };
  const down = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    held.current = e.pointerId;
    armed.current = true;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      /* not a live pointer */
    }
    read(e);
  };
  const up = (e: React.PointerEvent) => {
    if (held.current !== e.pointerId) return;
    held.current = null;
    armed.current = true;
    setKnob({ x: 0, y: 0 });
    setHint('');
  };

  const tick = 'absolute text-[9px] text-white/45 leading-none pointer-events-none';
  return (
    <div className="flex flex-col items-center gap-1">
      <div
        ref={base}
        role="slider"
        aria-label="عصا المنظور: فوق وتحت للمنظور، يمين ويسار على الطاولة، الزوايا للتقريب والتبعيد"
        onPointerDown={down}
        onPointerMove={(e) => held.current === e.pointerId && read(e)}
        onPointerUp={up}
        onPointerCancel={up}
        className="relative rounded-full cursor-grab active:cursor-grabbing"
        style={{
          width: 104,
          height: 104,
          background: 'radial-gradient(circle at 50% 38%, #2A2724 0%, #141311 78%)',
          boxShadow: '0 14px 26px -10px rgba(0,0,0,0.6), inset 0 0 0 1px rgba(255,255,255,0.08)',
          touchAction: 'none',
        }}
      >
        <span className={tick} style={{ top: 6, left: '50%', transform: 'translateX(-50%)' }}>▲</span>
        <span className={tick} style={{ bottom: 6, left: '50%', transform: 'translateX(-50%)' }}>▼</span>
        <span className={tick} style={{ left: 7, top: '50%', transform: 'translateY(-50%)' }}>◀</span>
        <span className={tick} style={{ right: 7, top: '50%', transform: 'translateY(-50%)' }}>▶</span>
        <span className={tick} style={{ top: 12, left: 14 }}>+</span>
        <span className={tick} style={{ top: 12, right: 14 }}>+</span>
        <span className={tick} style={{ bottom: 12, left: 14 }}>−</span>
        <span className={tick} style={{ bottom: 12, right: 14 }}>−</span>
        <div
          className="absolute rounded-full"
          style={{
            width: 44,
            height: 44,
            left: 52 - 22 + knob.x,
            top: 52 - 22 + knob.y,
            transition: held.current === null ? 'left 160ms ease-out, top 160ms ease-out' : 'none',
            background: 'radial-gradient(circle at 40% 32%, #6A5646 0%, #3A2C22 70%)',
            boxShadow: '0 6px 12px -4px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.18)',
          }}
        />
      </div>
      <div className="h-3 text-[10px] text-white/70 font-alexandria drop-shadow">{hint}</div>
    </div>
  );
};

export const CameraRig: React.FC<{
  pose: CamPose;
  /** The green arrows: jump to the end pose (true) or back to the start pose (false). */
  onJump: (up: boolean) => void;
  /** The magnifier: +1 steps in (نحو Z 0), −1 steps out (Z −6°); three levels in all. */
  onZoom: (dir: 1 | -1) => void;
  /** Left/right: step to the previous (-1) or next (+1) stop along Y (0, 10, 24, 34, 44). */
  onStep: (dir: 1 | -1) => void;
  className?: string;
}> = ({ pose, onJump, onZoom, onStep, className = '' }) => {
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
            // Y = side slide, 0 to 44 across the desk (pose.x already holds degrees), Z = forward/back lean; H = height
            ['X°', fmt(pose.p - 90)],
            ['Y°', fmt(pose.x)],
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

      {/* the one stick, like a game controller's: drag it to a side or into a corner (or pull it far out) */}
      <ViewStick onJump={onJump} onStep={onStep} onZoom={onZoom} />
    </div>
  );
};
