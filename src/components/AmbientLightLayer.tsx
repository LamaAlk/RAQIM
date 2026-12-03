/**
 * Room light, fixed in the scene (never in the camera): a tall floor lamp standing beside the desk and a small desk lamp on it.
 * <SceneLight plane="desk"|"wall"> is placed INSIDE the tilted desk / wall so it travels and tips with them.
 * It paints a shade (a dark veil with soft holes around each lit lamp) and a warm pool under each lit lamp, and, on the desk,
 * On the desk the lamps themselves stand at the heart of their pools (LampBodies), lit or not.
 */
import React from 'react';
import { useAmbient, useAmt, type AmbientId } from '../utils/ambientLight';
import { DeskLampBody, FloorLampBody } from './LampBodies';

type On = { desk: boolean; floor: boolean; cool: boolean };
const ON: Record<Exclude<AmbientId, 'none'>, On> = {
  lamp: { desk: true, floor: false, cool: false },
  window: { desk: false, floor: true, cool: false },
  candle: { desk: true, floor: true, cool: false },
  night: { desk: true, floor: true, cool: true },
};
// lamp positions (percent of the plane) on the desk and on the wall behind it.
// The desk plane is twice the screen wide and its right half is what shows (screen x% = (plane x − 50) × 2):
// both lamps stand on the bare wood to the left, so neither covers the calendar or the notebook, and their light falls on the work.
const POS = {
  desk: { desk: [60, 14], floor: [56, 86] },
  wall: { desk: [80, 84], floor: [18, 46] },
} as const;

// `s` = sharpness 0..100: how abruptly the light turns into shade (a soft, wide fall-off … a hard edge)
const band = (s: number) => {
  const w = 64 * (1 - s / 100) + 5;
  return [Math.max(2, 74 - w / 2), Math.min(100, 74 + w / 2)];
};
const hole = (x: number, y: number, rx: number, ry: number, s: number) => {
  const [i, o] = band(s);
  const at = (k: number) => (i + (o - i) * k).toFixed(1);
  return `radial-gradient(ellipse ${rx}% ${ry}% at ${x}% ${y}%, rgba(0,0,0,0) 0%, rgba(0,0,0,0) ${i.toFixed(1)}%, rgba(0,0,0,0.1) ${at(0.3)}%, rgba(0,0,0,0.42) ${at(0.62)}%, rgba(0,0,0,0.82) ${at(0.88)}%, rgba(0,0,0,1) ${o.toFixed(1)}%)`;
};
// the light itself, like a real lamp: a warm white core easing out through amber (inverse-square-like fall-off); the night one is cool
const pool = (x: number, y: number, rx: number, ry: number, cool: boolean, a: number, s: number) => {
  const [i, o] = band(s);
  const core = cool ? '236,243,255' : '255,246,226';
  const mid = cool ? '176,200,248' : '255,214,152';
  const rim = cool ? '110,142,222' : '255,176,96';
  const at = (k: number) => (i * k).toFixed(1);
  const end = Math.min(100, o + 6).toFixed(1);
  return `radial-gradient(ellipse ${rx}% ${ry}% at ${x}% ${y}%, rgba(${core},${a}) 0%, rgba(${core},${a * 0.8}) ${at(0.12)}%, rgba(${mid},${a * 0.55}) ${at(0.4)}%, rgba(${mid},${a * 0.28}) ${at(0.68)}%, rgba(${rim},${a * 0.12}) ${i.toFixed(1)}%, rgba(${rim},0) ${end}%)`;
};

export const SceneLight: React.FC<{ plane: 'desk' | 'wall'; pitch?: number }> = ({ plane }) => {
  const a = useAmbient();
  const amt = useAmt(a);
  if (a === 'none') return null;
  const on = ON[a];
  const P = POS[plane];
  const veil = on.cool ? 'rgba(6,12,40,0.66)' : 'rgba(26,12,4,0.58)';
  const holes: string[] = [];
  const pools: string[] = [];
  // distance: close = a small strong pool, far = a wide soft one
  const k = 0.6 + (amt.d / 100) * 0.9;
  const strength = 0.58 * (1.3 - (amt.d / 100) * 0.55);
  const dsz = plane === 'desk' ? [17, 44] : [11, 40];
  const fsz = plane === 'desk' ? [20, 50] : [12, 64];
  if (on.desk) {
    holes.push(hole(P.desk[0], P.desk[1], dsz[0] * k, dsz[1] * k, amt.s));
    pools.push(pool(P.desk[0], P.desk[1], dsz[0] * k, dsz[1] * k, on.cool, strength, amt.s));
  }
  if (on.floor) {
    holes.push(hole(P.floor[0], P.floor[1], fsz[0] * k, fsz[1] * k, amt.s));
    pools.push(pool(P.floor[0], P.floor[1], fsz[0] * k, fsz[1] * k, on.cool, strength, amt.s));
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
      {plane === 'wall' && (
        <>
          {/* the shade carries on sideways in one plain colour, so the wall stays one continuous piece */}
          <div aria-hidden="true" className="absolute pointer-events-none" style={{ zIndex: 40, left: '100%', width: '260%', top: 0, bottom: 0, background: veil, opacity: amt.c / 100 }} />
          <div aria-hidden="true" className="absolute pointer-events-none" style={{ zIndex: 40, right: '100%', width: '260%', top: 0, bottom: 0, background: veil, opacity: amt.c / 100 }} />
        </>
      )}
      <div aria-hidden="true" className={common} style={{ zIndex: 41, background: pools.join(','), opacity: amt.b / 100 }} />
      {plane === 'desk' && (
        <>
          <DeskLampBody x={P.desk[0]} y={P.desk[1]} lit={on.desk} cool={on.cool} />
          <FloorLampBody x={P.floor[0]} y={P.floor[1]} lit={on.floor} cool={on.cool} />
        </>
      )}
    </>
  );
};
export const AmbientLightLayer = SceneLight;
