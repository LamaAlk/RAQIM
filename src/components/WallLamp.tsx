/**
 * A brass picture-light over the board (like her references): a plate on the wall, two short arms and a long brass tube
 * whose underside glows, throwing a warm fan of light down over the board. It never takes a click.
 */
import React from 'react';

export const WallLamp: React.FC = () => (
  <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden" style={{ zIndex: 6 }}>
    {/* the fan of light on the board, and a soft pool on the wall above the lamp */}
    <div
      className="absolute left-1/2 -translate-x-1/2"
      style={{
        top: '5.5%',
        width: 'min(70%, 900px)',
        height: '44%',
        background: 'linear-gradient(180deg, rgba(255,214,150,0.55) 0%, rgba(255,200,130,0.22) 38%, rgba(255,190,110,0) 100%)',
        clipPath: 'polygon(6% 0, 94% 0, 100% 100%, 0 100%)',
        mixBlendMode: 'screen',
        filter: 'blur(6px)',
      }}
    />
    <div
      className="absolute left-1/2 -translate-x-1/2"
      style={{ top: 0, width: 'min(66%, 860px)', height: '6%', background: 'radial-gradient(ellipse at 50% 100%, rgba(255,214,150,0.45), rgba(255,214,150,0) 70%)', mixBlendMode: 'screen' }}
    />
    <svg
      className="absolute left-1/2 -translate-x-1/2"
      style={{ top: '1.6%', width: 'min(60%, 780px)', minWidth: 220, height: 40, overflow: 'visible', filter: 'drop-shadow(0 6px 8px rgba(0,0,0,0.45))' }}
      viewBox="0 0 400 40"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id="wl-brass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F3DFA2" />
          <stop offset="0.28" stopColor="#C9A24E" />
          <stop offset="0.62" stopColor="#8A6A28" />
          <stop offset="1" stopColor="#5C4418" />
        </linearGradient>
        <linearGradient id="wl-glow" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#FFE7B0" stopOpacity="0" />
          <stop offset="0.1" stopColor="#FFF1CC" />
          <stop offset="0.9" stopColor="#FFF1CC" />
          <stop offset="1" stopColor="#FFE7B0" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* wall plate */}
      <rect x="186" y="2" width="28" height="22" rx="2" fill="url(#wl-brass)" />
      {/* two arms */}
      <rect x="160" y="14" width="5" height="12" rx="1.5" fill="url(#wl-brass)" />
      <rect x="235" y="14" width="5" height="12" rx="1.5" fill="url(#wl-brass)" />
      {/* the tube */}
      <rect x="2" y="22" width="396" height="12" rx="6" fill="url(#wl-brass)" />
      <rect x="10" y="24" width="380" height="2" rx="1" fill="#FFF3C8" opacity="0.55" />
      {/* the glowing underside */}
      <rect x="14" y="33" width="372" height="3.5" rx="1.7" fill="url(#wl-glow)" />
    </svg>
  </div>
);
