/**
 * The camera: two round controls in the desk's lower-right corner.
 *  - the head: bowed over the desk (looking down) or lifted to look straight ahead at the wall —
 *    one press turns the view between the two;
 *  - the stick, like a controller's: hold it to the side and the view slides along the desk (it
 *    never goes past the desk's two ends); let go and it springs back to the middle.
 */
import React, { useRef, useState } from 'react';

export type CameraView = 'down' | 'front';

const Cone: React.FC<{ id: string; d: string; x1: number; y1: number; x2: number; y2: number }> = ({ id, d, x1, y1, x2, y2 }) => (
  <>
    <defs>
      <linearGradient id={id} x1={x1} y1={y1} x2={x2} y2={y2} gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#FFF6A8" stopOpacity="0.95" />
        <stop offset="1" stopColor="#FFF6A8" stopOpacity="0" />
      </linearGradient>
    </defs>
    <path d={d} fill={`url(#${id})`} />
  </>
);

/** The little person: looking straight ahead, or with the head bowed. */
const Head: React.FC<{ bowed: boolean }> = ({ bowed }) => (
  <svg viewBox="0 0 48 48" width="34" height="34" aria-hidden="true">
    {/* shoulders */}
    <path d="M20 48 C20 40 23 36 30 36 C37 36 40 40 40 48 Z" fill="#5CC6C0" />
    {bowed ? (
      <>
        <Cone id="coneDown" d="M10 22 L28 22 L33 46 L5 46 Z" x1={19} y1={22} x2={19} y2={46} />
        <g transform="rotate(38 31 27)">
          <ellipse cx="29" cy="23" rx="7.4" ry="8.4" fill="#F8C9BC" />
          <path d="M21.5 21 C21 12 30 10 36 14 C37 18 36 21 34 22 C31 18 26 18 21.5 21 Z" fill="#2F3A3A" />
        </g>
      </>
    ) : (
      <>
        <Cone id="coneFwd" d="M25 21 L4 11 L4 34 Z" x1={25} y1={22} x2={4} y2={22} />
        <ellipse cx="30" cy="22" rx="7.4" ry="8.6" fill="#F8C9BC" />
        <path d="M22.5 20 C22 11 31 9 37 13 C38.5 17 38 20 36 21 C33 17 27 17 22.5 20 Z" fill="#2F3A3A" />
      </>
    )}
  </svg>
);

export const CameraRig: React.FC<{
  view: CameraView;
  onToggleView: () => void;
  onStick: (v: { x: number; y: number }) => void;
  className?: string;
}> = ({ view, onToggleView, onStick, className = '' }) => {
  const R = 18; // how far the knob may travel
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
      dir="ltr"
      data-sahifa-dial=""
      className={`flex items-center gap-2.5 select-none ${className}`}
      style={{ touchAction: 'none' }}
    >
      {/* the stick */}
      <div
        ref={base}
        role="slider"
        aria-label="عصا الكاميرا: اسحبيها يمين أو يسار لتتحرك على الطاولة"
        title="عصا الكاميرا"
        onPointerDown={down}
        onPointerMove={(e) => held.current === e.pointerId && move(e)}
        onPointerUp={up}
        onPointerCancel={up}
        className="relative w-[58px] h-[58px] rounded-full cursor-grab active:cursor-grabbing"
        style={{
          background: 'radial-gradient(circle at 50% 40%, #241D17 0%, #141311 70%)',
          boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.7), 0 10px 22px -8px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.06)',
        }}
      >
        <span
          className="absolute rounded-full"
          style={{
            left: 29 - 13 + knob.x,
            top: 29 - 13 + knob.y,
            width: 26,
            height: 26,
            background: 'radial-gradient(circle at 38% 32%, #5A4234 0%, #3E2D22 55%, #2C1F17 100%)',
            boxShadow: '0 4px 8px rgba(0,0,0,0.55), inset 0 1px 1px rgba(255,255,255,0.18)',
            transition: held.current === null ? 'left 160ms ease-out, top 160ms ease-out' : 'none',
          }}
        />
      </div>

      {/* the head: bowed over the desk, or lifted to the wall */}
      <button
        type="button"
        onClick={onToggleView}
        aria-pressed={view === 'front'}
        aria-label={view === 'front' ? 'انزلي بنظرك للطاولة' : 'ارفعي نظرك للجدار'}
        title={view === 'front' ? 'انزلي بنظرك للطاولة' : 'ارفعي نظرك للجدار'}
        className="w-[52px] h-[52px] rounded-full flex items-center justify-center cursor-pointer overflow-hidden transition-transform hover:scale-105"
        style={{
          background: 'radial-gradient(circle at 50% 35%, #463226 0%, #2C1F17 80%)',
          boxShadow: '0 10px 22px -8px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.08)',
        }}
      >
        <Head bowed={view === 'down'} />
      </button>
    </div>
  );
};
