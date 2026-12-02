/**
 * The wall behind the desk: milky grey plaster, lit by a desk lamp over the board
 * (warm in the middle, a little darker at the edges), layered moulding (crown, dado rail, panelled wainscot, skirting) and
 * a soft shade toward its top. Whatever hangs on it goes in as children.
 */
import React, { useMemo } from 'react';
import { generateProcedural } from '../utils/proceduralMaterials';
import { useFx } from '../utils/surfaceFx';
import { WallLamp } from './WallLamp';

export const WallSurface: React.FC<{ lightAngleDeg?: number; children?: React.ReactNode }> = ({
    children,
}) => {
  const fx = useFx('wall');
  const e = fx.edge / 100;
  const grain = useMemo(() => (typeof document !== 'undefined' ? generateProcedural('paper', '#B7A98A') : ''), []);
  return (
    <div className="absolute inset-0">
      {/* one plain wall, drawn taller and wider than the view so no other colour ever shows at its top or sides */}
      <div className="absolute overflow-hidden pointer-events-none" style={{ inset: '-80% -60% 0 -60%', backgroundColor: fx.hex || '#B7A98A', ...(fx.url ? { backgroundImage: `url(${fx.url})`, backgroundSize: `${Math.round(fx.scalePct * 8)}px` } : undefined) }}>
        <span aria-hidden="true" className="absolute inset-0" style={{ backgroundImage: grain ? `url(${grain})` : undefined, backgroundSize: '420px', opacity: 0.55, mixBlendMode: 'multiply' }} />
        <span aria-hidden="true" className="absolute inset-0" style={{ background: 'rgba(196,150,60,0.22)', mixBlendMode: 'multiply' }} />
      </div>
      <span
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{ background: `radial-gradient(ellipse 78% 70% at 50% 46%, rgba(0,0,0,0) 38%, rgba(28,20,12,${(0.34 * e).toFixed(3)}) 78%, rgba(20,14,8,${(0.5 * e).toFixed(3)}) 100%)` }}
      />
      <WallLamp />
      <div className="absolute inset-0">{children}</div>
    </div>
  );
};
