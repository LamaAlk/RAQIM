/**
 * Room light, fixed in the scene (never in the camera): a tall floor lamp standing beside the desk and a small desk lamp on it.
 * <SceneLight plane="desk"|"wall"> is placed INSIDE the tilted desk / wall so it travels and tips with them.
 * It paints a shade (a dark veil with soft holes around each lit lamp) and a warm pool under each lit lamp, and, on the desk,
 * draws the two lamps standing upright (they counter-rotate with the pitch so they always stand on the desk).
 */
import React from 'react';
import { useAmbient, useAmt, type AmbientId } from '../utils/ambientLight';

type On = { desk: boolean; floor: boolean; cool: boolean };
const ON: Record<Exclude<AmbientId, 'none'>, On> = {
  lamp: { desk: true, floor: false, cool: false },
  window: { desk: false, floor: true, cool: false },
  candle: { desk: true, floor: true, cool: false },
  night: { desk: true, floor: true, cool: true },
};
// lamp positions (percent of the plane) on the desk and on the wall behind it
const POS = {
  desk: { desk: [82, 24], floor: [3, 70] },
  wall: { desk: [82, 84], floor: [4, 46] },
} as const;

const hole = (x: number, y: number, rx: number, ry: number) =>
  `radial-gradient(ellipse ${rx}% ${ry}% at ${x}% ${y}%, rgba(0,0,0,0) 0%, rgba(0,0,0,0.28) 42%, rgba(0,0,0,1) 100%)`;
const pool = (x: number, y: number, rx: number, ry: number, rgb: string, a: number) =>
  `radial-gradient(ellipse ${rx}% ${ry}% at ${x}% ${y}%, rgba(${rgb},${a}) 0%, rgba(${rgb},${a * 0.36}) 46%, rgba(${rgb},0) 100%)`;

const Lamp: React.FC<{ kind: 'desk' | 'floor'; lit: boolean; cool: boolean }> = ({ kind, lit, cool }) => {
  const g = cool ? '#BFD2FF' : '#FFE2A0';
  const floor = kind === 'floor';
  return (
    <svg viewBox={floor ? '0 0 120 400' : '0 0 150 150'} width="100%" height="100%" style={{ overflow: 'visible', filter: 'drop-shadow(0 8px 8px rgba(0,0,0,0.4))' }}>
      <defs>
        <linearGradient id={`lb-${kind}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6B5120" />
          <stop offset="0.45" stopColor="#E3C778" />
          <stop offset="1" stopColor="#5A4318" />
        </linearGradient>
        <linearGradient id={`ls-${kind}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={lit ? '#E9D2A0' : '#B9A98A'} />
          <stop offset="0.5" stopColor={lit ? '#FFF2CF' : '#D9CBAE'} />
          <stop offset="1" stopColor={lit ? '#D2B880' : '#A39375'} />
        </linearGradient>
      </defs>
      {floor ? (
        <>
          <ellipse cx="60" cy="388" rx="40" ry="8" fill="url(#lb-floor)" />
          <rect x="56" y="110" width="8" height="280" rx="3" fill="url(#lb-floor)" />
          <path d="M14 96 L26 26 H94 L106 96 Z" fill="url(#ls-floor)" stroke="#8A6A28" strokeWidth="2" />
          {lit && <ellipse cx="60" cy="98" rx="46" ry="9" fill={g} opacity="0.9" />}
        </>
      ) : (
        <>
          <ellipse cx="42" cy="140" rx="30" ry="6" fill="url(#lb-desk)" />
          <path d="M42 138 L60 70 L98 34" stroke="url(#lb-desk)" strokeWidth="6" strokeLinecap="round" fill="none" />
          <path d="M78 22 L130 44 L116 74 L66 52 Z" fill="url(#ls-desk)" stroke="#8A6A28" strokeWidth="2" />
          {lit && <ellipse cx="94" cy="64" rx="26" ry="6" transform="rotate(25 94 64)" fill={g} opacity="0.95" />}
        </>
      )}
    </svg>
  );
};

export const SceneLight: React.FC<{ plane: 'desk' | 'wall'; pitch?: number }> = ({ plane, pitch = 0 }) => {
  const a = useAmbient();
  const amt = useAmt(a);
  if (a === 'none') return null;
  const on = ON[a];
  const P = POS[plane];
  const rgb = on.cool ? '150,178,238' : '255,196,110';
  const veil = on.cool ? 'rgba(6,12,40,0.66)' : 'rgba(26,12,4,0.58)';
  const holes: string[] = [];
  const pools: string[] = [];
  const dsz = plane === 'desk' ? [34, 44] : [30, 40];
  const fsz = plane === 'desk' ? [40, 50] : [40, 64];
  if (on.desk) {
    holes.push(hole(P.desk[0], P.desk[1], dsz[0], dsz[1]));
    pools.push(pool(P.desk[0], P.desk[1], dsz[0] * 0.8, dsz[1] * 0.8, rgb, 0.5));
  }
  if (on.floor) {
    holes.push(hole(P.floor[0], P.floor[1], fsz[0], fsz[1]));
    pools.push(pool(P.floor[0], P.floor[1], fsz[0] * 0.8, fsz[1] * 0.8, rgb, 0.5));
  }
  const comp = { WebkitMaskComposite: 'source-in', maskComposite: 'intersect' } as React.CSSProperties;
  const common = 'absolute inset-0 pointer-events-none';
  return (
    <>
      <div
        aria-hidden="true"
        data-ambient={a}
        data-scene-light={plane}
        className={common}
        style={{ zIndex: 40, background: veil, opacity: amt.c / 100, WebkitMaskImage: holes.join(','), maskImage: holes.join(','), ...comp }}
      />
      <div aria-hidden="true" className={common} style={{ zIndex: 41, background: pools.join(','), opacity: amt.b / 100 }} />
      {plane === 'desk' && (
        <>
          {/* the lamps stand upright on the desk: they counter-rotate with the pitch so they never lie flat like a sticker */}
          <div
            aria-hidden="true"
            data-scene-lamp="floor"
            className="absolute pointer-events-none"
            style={{ left: `${P.floor[0] - 4}%`, bottom: `${100 - P.floor[1] - 14}%`, width: 'min(10vh, 84px)', height: 'min(34vh, 280px)', transformOrigin: '50% 100%', transform: `rotateX(${-pitch * 90}deg)`, zIndex: 45 }}
          >
            <Lamp kind="floor" lit={on.floor} cool={on.cool} />
          </div>
          <div
            aria-hidden="true"
            data-scene-lamp="desk"
            className="absolute pointer-events-none"
            style={{ left: `${P.desk[0] - 5}%`, bottom: `${100 - P.desk[1] - 8}%`, width: 'min(13vh, 112px)', height: 'min(13vh, 112px)', transformOrigin: '50% 100%', transform: `rotateX(${-pitch * 90}deg)`, zIndex: 45 }}
          >
            <Lamp kind="desk" lit={on.desk} cool={on.cool} />
          </div>
        </>
      )}
    </>
  );
};
export const AmbientLightLayer = SceneLight;
