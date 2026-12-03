/**
 * The wall behind the desk: milky grey plaster, lit by a desk lamp over the board
 * (warm in the middle, a little darker at the edges), layered moulding (crown, dado rail, panelled wainscot, skirting) and
 * a soft shade toward its top. Whatever hangs on it goes in as children.
 */
import React from 'react';
import { WallLamp } from './WallLamp';

export const WallSurface: React.FC<{ lightAngleDeg?: number; continued?: boolean; children?: React.ReactNode }> = ({
  lightAngleDeg = 45,
  continued = false,
  children,
}) => (
  <div className="absolute inset-0">
    {/* الجدار: قطعة واحدة ممتدة، لون واحد (--part-wall)، بلا خامة ولا تظليل فوقه */}
    {!continued && (
      <div data-part="wall" data-material-surface="wall" className="absolute pointer-events-none" style={{ inset: '-80% -260% 0 -260%', backgroundColor: 'var(--part-wall)' }} />
    )}
    <WallLamp lightAngleDeg={lightAngleDeg} />
    <div className="absolute inset-0">{children}</div>
  </div>
);
