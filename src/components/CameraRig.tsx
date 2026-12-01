/**
 * The camera's look stick, in the desk's lower-right corner — like a game controller's right stick.
 * Hold it up and the head lifts from the desk toward the wall; hold it down and the head bows back
 * over the desk; to the sides it slides the view along the desk (never past its two ends). Let go
 * and the knob springs back to the middle while the view stays where you looked.
 */
import React, { useRef, useState } from 'react';

export const CameraRig: React.FC<{
  onStick: (v: { x: number; y: number }) => void;
  className?: string;
}> = ({ onStick, className = '' }) => {
  const R = 26; // how far the knob may travel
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
        aria-label="عصا النظر: فوق ترفع نظرك للجدار، تحت تنزله للطاولة، ويمين ويسار تتحرك على الطاولة"
        title="عصا النظر"
        onPointerDown={down}
        onPointerMove={(e) => held.current === e.pointerId && move(e)}
        onPointerUp={up}
        onPointerCancel={up}
        className="relative w-[82px] h-[82px] rounded-full cursor-grab active:cursor-grabbing"
        style={{
          background: 'radial-gradient(circle at 50% 40%, #241D17 0%, #141311 70%)',
          boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.7), 0 10px 22px -8px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.06)',
        }}
      >
        <span
          className="absolute rounded-full"
          style={{
            left: 41 - 19 + knob.x,
            top: 41 - 19 + knob.y,
            width: 38,
            height: 38,
            background: 'radial-gradient(circle at 38% 32%, #5A4234 0%, #3E2D22 55%, #2C1F17 100%)',
            boxShadow: '0 4px 8px rgba(0,0,0,0.55), inset 0 1px 1px rgba(255,255,255,0.18)',
            transition: held.current === null ? 'left 160ms ease-out, top 160ms ease-out' : 'none',
          }}
        />
      </div>

    </div>
  );
};
