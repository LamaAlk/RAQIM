/** A light-only wall effect. It has no fixture, tube or plate and belongs to the wall itself. */
import React, { useMemo } from 'react';

export const WallLamp: React.FC<{ lightAngleDeg?: number }> = ({ lightAngleDeg = 45 }) => {
  const light = useMemo(() => {
    const rad = (lightAngleDeg * Math.PI) / 180;
    return {
      x: 50 + Math.cos(rad) * 34,
      y: 26 + Math.sin(rad) * 8,
      side: Math.cos(rad),
    };
  }, [lightAngleDeg]);

  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none overflow-hidden"
      style={{ zIndex: 6, mixBlendMode: 'screen' }}
    >
      <div
        className="absolute"
        style={{
          left: `${light.x}%`,
          top: `${light.y}%`,
          width: '72%',
          height: '58%',
          transform: 'translate(-50%, -42%)',
          borderRadius: '50%',
          background:
            'radial-gradient(ellipse at 50% 42%, rgba(255,239,194,0.46) 0%, rgba(255,218,158,0.22) 34%, rgba(255,201,126,0.08) 58%, rgba(255,201,126,0) 78%)',
          filter: 'blur(14px)',
        }}
      />
      <div
        className="absolute"
        style={{
          left: `${50 + light.side * 15}%`,
          top: '4%',
          width: '62%',
          height: '48%',
          transform: 'translateX(-50%)',
          background:
            'linear-gradient(180deg, rgba(255,242,205,0.24) 0%, rgba(255,219,165,0.13) 52%, rgba(255,219,165,0) 100%)',
          clipPath: 'ellipse(55% 72% at 50% 0%)',
          filter: 'blur(18px)',
        }}
      />
    </div>
  );
};
