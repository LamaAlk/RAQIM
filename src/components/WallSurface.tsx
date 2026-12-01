/**
 * The wall behind the desk: milky grey plaster, lit by the same window as the rest of the sahifa
 * (the light angle sets where the bright bands fall), a skirting board where it meets the desk, and
 * a soft shade toward its top. Whatever hangs on it goes in as children.
 */
import React, { useMemo } from 'react';
import { generateProcedural } from '../utils/proceduralMaterials';

export const WallSurface: React.FC<{ lightAngleDeg?: number; children?: React.ReactNode }> = ({
  lightAngleDeg = 45,
  children,
}) => {
  const grain = useMemo(() => (typeof document !== 'undefined' ? generateProcedural('paper', '#D9D5CC') : ''), []);
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ backgroundColor: '#D9D5CC' }}>
      {/* plaster grain */}
      <span
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{ backgroundImage: grain ? `url(${grain})` : undefined, backgroundSize: '420px', opacity: 0.55, mixBlendMode: 'multiply' }}
      />
      {/* the window's light on the wall */}
      <span
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `linear-gradient(${lightAngleDeg + 90}deg, rgba(255,250,240,0) 8%, rgba(255,250,240,0.55) 24%, rgba(255,250,240,0) 40%, rgba(255,250,240,0.3) 54%, rgba(255,250,240,0) 70%)`,
        }}
      />
      {/* a shade toward the top and the corners */}
      <span
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'radial-gradient(ellipse 90% 80% at 50% 62%, rgba(0,0,0,0) 55%, rgba(60,50,40,0.22) 100%)' }}
      />
      {/* where the wall meets the desk: a skirting board */}
      <span
        aria-hidden="true"
        className="absolute left-0 right-0 bottom-0 pointer-events-none"
        style={{
          height: '4.5%',
          background: 'linear-gradient(180deg, #ECE8DF 0%, #D2CEC4 55%, #B9B4A9 100%)',
          boxShadow: '0 -1px 0 rgba(0,0,0,0.12), 0 -8px 14px -6px rgba(0,0,0,0.14)',
        }}
      />
      <div className="absolute inset-0">{children}</div>
    </div>
  );
};
