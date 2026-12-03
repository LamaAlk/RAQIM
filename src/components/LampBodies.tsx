/**
 * The lamps themselves, seen from above on the desk (the scene's camera looks down on it): they sit at the heart of
 * their pools of light (SceneLight). Sizes are in vmin, the scene's one scale unit, so they keep proportion on any screen.
 *  - desk lamp: a turned brass base with a bare filament bulb in its middle and its brass rod running off toward the wall
 *  - floor lamp: a round linen drum shade seen from above, the bulb glowing through its open top
 * An unlit lamp still stands there; only its bulb goes dark.
 */
import React from 'react';

const BRASS =
  'conic-gradient(from 200deg, #7a5a22, #e8cf8c, #a07c34, #f5e2a6, #84632a, #d9bc74, #6f511d, #ecd595, #7a5a22)';

const bulbStyle = (lit: boolean, cool: boolean): React.CSSProperties =>
  lit
    ? {
        background: cool
          ? 'radial-gradient(circle at 50% 48%, #ffffff 0%, #eaf2ff 26%, #a9c4f2 58%, rgba(60,80,130,0.9) 100%)'
          : 'radial-gradient(circle at 50% 48%, #fffdf0 0%, #ffe6a8 24%, #f4b25a 56%, rgba(120,62,14,0.92) 100%)',
        boxShadow: cool
          ? '0 0 2.4vmin 0.8vmin rgba(190,215,255,0.75), 0 0 7vmin 2vmin rgba(150,185,250,0.35)'
          : '0 0 2.4vmin 0.8vmin rgba(255,214,140,0.8), 0 0 7vmin 2vmin rgba(255,180,90,0.38)',
      }
    : {
        background: 'radial-gradient(circle at 40% 38%, #f4efe4 0%, #cfc6b4 40%, #8e826c 100%)',
        boxShadow: 'inset 0 0 0.6vmin rgba(0,0,0,0.35)',
      };

/** The bulb's filament: two thin glowing loops. */
const Filament: React.FC<{ lit: boolean }> = ({ lit }) => (
  <svg viewBox="0 0 20 20" className="absolute inset-[22%]" aria-hidden="true">
    <g fill="none" stroke={lit ? '#fff7d6' : '#6d6250'} strokeWidth="1.1" strokeLinecap="round" opacity={lit ? 0.95 : 0.6}>
      <path d="M7 15 V7 Q7 4 10 4 Q13 4 13 7 V15" />
      <path d="M9 15 V8.5 Q10 7 11 8.5 V15" />
    </g>
  </svg>
);

export const DeskLampBody: React.FC<{ x: number; y: number; lit: boolean; cool: boolean }> = ({ x, y, lit, cool }) => {
  const D = 12; // base diameter, vmin
  return (
    <div
      aria-hidden="true"
      data-lamp="desk"
      className="absolute pointer-events-none"
      style={{ left: `${x}%`, top: `${y}%`, width: `${D}vmin`, height: `${D}vmin`, transform: 'translate(-50%,-50%)', zIndex: 42 }}
    >
      {/* the rod, off toward the wall */}
      <div
        className="absolute left-1/2 -translate-x-1/2"
        style={{
          bottom: '62%',
          width: '1.1vmin',
          height: '40vmin',
          borderRadius: '0.6vmin',
          background: 'linear-gradient(90deg, #6b4d1c, #f3dc9c 38%, #b48c40 62%, #5e4318)',
          boxShadow: '0.8vmin 0.6vmin 1.2vmin rgba(0,0,0,0.35)',
        }}
      />
      {/* the base: turned brass, shadow on the desk */}
      <div
        className="absolute inset-0 rounded-full"
        style={{
          background: BRASS,
          boxShadow: '1.2vmin 1.4vmin 2.2vmin rgba(0,0,0,0.45), 0 0 0 0.18vmin rgba(60,40,10,0.6), inset 0 0 0.8vmin rgba(0,0,0,0.35)',
        }}
      />
      {/* the turned steps */}
      {[0.12, 0.24].map((k) => (
        <div
          key={k}
          className="absolute rounded-full"
          style={{
            inset: `${k * 100}%`,
            background: BRASS,
            transform: `rotate(${k * 300}deg)`,
            boxShadow: '0 0 0 0.14vmin rgba(70,48,14,0.55), 0.3vmin 0.4vmin 0.8vmin rgba(0,0,0,0.35), inset 0 0.2vmin 0.3vmin rgba(255,240,200,0.5)',
          }}
        />
      ))}
      {/* two screws */}
      {[18, 82].map((sx) => (
        <div
          key={sx}
          className="absolute rounded-full"
          style={{
            left: `${sx}%`,
            top: '50%',
            width: '0.9vmin',
            height: '0.9vmin',
            transform: 'translate(-50%,-50%)',
            background: 'radial-gradient(circle at 35% 35%, #fff2c4, #b08a3c 60%, #5a3f12)',
            boxShadow: '0.1vmin 0.15vmin 0.25vmin rgba(0,0,0,0.5)',
          }}
        />
      ))}
      {/* the bulb's collar and the bulb */}
      <div className="absolute rounded-full" style={{ inset: '34%', background: 'radial-gradient(circle, #3a2a10 0%, #8a6a2c 70%, #e5c985 100%)' }} />
      <div className="absolute rounded-full overflow-hidden" style={{ inset: '37.5%', ...bulbStyle(lit, cool) }}>
        <Filament lit={lit} />
      </div>
    </div>
  );
};

export const FloorLampBody: React.FC<{ x: number; y: number; lit: boolean; cool: boolean }> = ({ x, y, lit, cool }) => {
  const D = 19; // shade diameter, vmin
  return (
    <div
      aria-hidden="true"
      data-lamp="floor"
      className="absolute pointer-events-none"
      style={{ left: `${x}%`, top: `${y}%`, width: `${D}vmin`, height: `${D}vmin`, transform: 'translate(-50%,-50%)', zIndex: 42 }}
    >
      {/* the linen drum, from above: lit from inside it glows warm through the cloth */}
      <div
        className="absolute inset-0 rounded-full"
        style={{
          background: lit
            ? cool
              ? 'radial-gradient(circle, #f2f6ff 0%, #dfe7f6 52%, #b9c6dd 86%, #8e9bb4 100%)'
              : 'radial-gradient(circle, #fff6e2 0%, #f6e6c6 52%, #e2c99c 86%, #b89a68 100%)'
            : 'radial-gradient(circle, #ebe3d3 0%, #d9cdb6 60%, #b3a486 100%)',
          boxShadow: '1.6vmin 2vmin 3vmin rgba(0,0,0,0.42), inset 0 0 1.4vmin rgba(90,60,20,0.25)',
        }}
      />
      {/* the weave of the linen */}
      <div
        className="absolute inset-0 rounded-full opacity-25"
        style={{
          background:
            'repeating-radial-gradient(circle at 50% 50%, rgba(120,90,50,0.35) 0 0.12vmin, transparent 0.12vmin 0.45vmin)',
        }}
      />
      {/* the brass rim of the open top, the spider and the bulb */}
      <div
        className="absolute rounded-full"
        style={{ inset: '27%', background: lit ? (cool ? '#cfdcf5' : '#ffe9bf') : '#cdbfa5', boxShadow: '0 0 0 0.35vmin #a8853c, inset 0 0 1.2vmin rgba(0,0,0,0.25)' }}
      />
      {[0, 120, 240].map((r) => (
        <div
          key={r}
          className="absolute left-1/2 top-1/2"
          style={{ width: '23%', height: '0.35vmin', background: '#9c7a34', transformOrigin: '0 50%', transform: `rotate(${r + 30}deg)` }}
        />
      ))}
      <div className="absolute rounded-full overflow-hidden" style={{ inset: '40%', ...bulbStyle(lit, cool) }}>
        <Filament lit={lit} />
      </div>
    </div>
  );
};
