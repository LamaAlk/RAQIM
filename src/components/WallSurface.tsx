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
    <div className="absolute inset-0 overflow-hidden" style={{ backgroundColor: fx.hex || '#B7A98A', ...(fx.url ? { backgroundImage: `url(${fx.url})`, backgroundSize: `${Math.round(fx.scalePct * 8)}px` } : undefined) }}>
      {/* plaster grain */}
      <span
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{ backgroundImage: grain ? `url(${grain})` : undefined, backgroundSize: '420px', opacity: 0.55, mixBlendMode: 'multiply' }}
      />
      {/* the room: a little dim and leaning yellow */}
      <span aria-hidden="true" className="absolute inset-0 pointer-events-none" style={{ background: 'rgba(196,150,60,0.22)', mixBlendMode: 'multiply' }} />
      {/* a desk lamp above the board: a warm pool of light on the middle, the edges a little darker */}
      <span
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 62% 52% at 50% 46%, rgba(255,236,196,0.62) 0%, rgba(255,236,196,0.3) 38%, rgba(255,236,196,0) 74%)',
          mixBlendMode: 'soft-light',
        }}
      />
      <span
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{ background: `radial-gradient(ellipse 78% 70% at 50% 46%, rgba(0,0,0,0) 38%, rgba(28,20,12,${(0.34 * e).toFixed(3)}) 78%, rgba(20,14,8,${(0.5 * e).toFixed(3)}) 100%)` }}
      />
      {/* the wall in layers, top to bottom: crown moulding, plaster, dado rail, panelled wainscot, skirting board */}
      <span aria-hidden="true" data-wall-layer="crown" className="absolute left-0 right-0 top-0 pointer-events-none"
        style={{ height: '2.6%', background: 'linear-gradient(180deg, #F4F0E6 0%, #DCD6C8 60%, #BFB8A8 100%)', boxShadow: '0 3px 6px -2px rgba(0,0,0,0.25)' }} />
      <span aria-hidden="true" data-wall-layer="upper-shade" className="absolute left-0 right-0 pointer-events-none"
        style={{ top: '2.6%', height: '9%', background: 'linear-gradient(180deg, rgba(40,28,12,0.22), rgba(40,28,12,0))' }} />
      <span aria-hidden="true" data-wall-layer="dado-rail" className="absolute left-0 right-0 pointer-events-none"
        style={{ top: '79%', height: '1.8%', background: 'linear-gradient(180deg, #F6F2E8 0%, #D8D2C4 70%, #B7B0A0 100%)', boxShadow: '0 2px 5px rgba(0,0,0,0.25)' }} />
      <span aria-hidden="true" data-wall-layer="wainscot" className="absolute left-0 right-0 pointer-events-none"
        style={{
          top: '80.8%',
          height: '14.7%',
          background:
            'linear-gradient(90deg, rgba(255,255,255,0.18) 0 1.2%, rgba(0,0,0,0) 1.2% 98.8%, rgba(0,0,0,0.12) 98.8% 100%), repeating-linear-gradient(90deg, rgba(0,0,0,0) 0 11%, rgba(60,44,22,0.22) 11% 11.4%, rgba(255,255,255,0.35) 11.4% 11.8%, rgba(0,0,0,0) 11.8% 12.5%), rgba(255,250,238,0.34)',
          boxShadow: 'inset 0 6px 8px -4px rgba(0,0,0,0.22)',
        }} />
      <span aria-hidden="true" data-wall-layer="skirting" className="absolute left-0 right-0 bottom-0 pointer-events-none"
        style={{
          height: '4.5%',
          background: 'linear-gradient(180deg, #ECE8DF 0%, #D2CEC4 55%, #B9B4A9 100%)',
          boxShadow: '0 -1px 0 rgba(0,0,0,0.12), 0 -8px 14px -6px rgba(0,0,0,0.14)',
        }} />
      <WallLamp />
      <div className="absolute inset-0">{children}</div>
    </div>
  );
};
