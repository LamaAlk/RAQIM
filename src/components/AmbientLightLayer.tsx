/**
 * The room's light over the work area, in two flat layers that never take a click:
 * a "shade" (multiply) that darkens the edges and a "glow" (screen) that lights the pool, the shafts or the flame.
 */
import React from 'react';
import { useAmbient, useAmt, type AmbientId } from '../utils/ambientLight';

// Plain alpha layers (no blend modes: those fail against the tilted 3D desk and wall and paint a flat colour).
const SHADE: Record<Exclude<AmbientId, 'none'>, string> = {
  lamp: 'radial-gradient(ellipse 62% 66% at 50% 40%, rgba(40,22,8,0) 0%, rgba(40,22,8,0.10) 40%, rgba(24,12,4,0.62) 100%)',
  window: 'linear-gradient(118deg, rgba(60,36,14,0) 0%, rgba(60,36,14,0.16) 38%, rgba(30,16,6,0.58) 100%)',
  candle: 'radial-gradient(ellipse 52% 56% at 80% 76%, rgba(20,10,4,0) 0%, rgba(20,10,4,0.30) 42%, rgba(10,5,2,0.74) 100%)',
  night: 'radial-gradient(ellipse 68% 72% at 50% 46%, rgba(12,20,52,0.08) 0%, rgba(12,20,52,0.34) 52%, rgba(6,10,30,0.7) 100%)',
};
const GLOW: Record<Exclude<AmbientId, 'none'>, string> = {
  lamp: 'radial-gradient(ellipse 46% 50% at 50% 36%, rgba(255,196,110,0.46) 0%, rgba(255,168,80,0.16) 48%, rgba(255,150,60,0) 74%)',
  window:
    'linear-gradient(112deg, rgba(255,212,140,0.0) 4%, rgba(255,214,150,0.30) 14%, rgba(255,214,150,0.04) 24%, rgba(255,214,150,0.24) 33%, rgba(255,214,150,0) 46%), radial-gradient(ellipse 60% 70% at 10% 0%, rgba(255,222,170,0.42) 0%, rgba(255,222,170,0) 70%)',
  candle: 'radial-gradient(ellipse 34% 40% at 80% 76%, rgba(255,176,78,0.55) 0%, rgba(255,140,50,0.18) 52%, rgba(255,120,40,0) 78%)',
  night: 'radial-gradient(ellipse 40% 44% at 50% 40%, rgba(176,196,240,0.26) 0%, rgba(120,148,214,0.08) 55%, rgba(100,130,200,0) 78%)',
};

export const AmbientLightLayer: React.FC = () => {
  const a = useAmbient();
  const amt = useAmt(a);
  if (a === 'none') return null;
  // two sibling layers (no wrapper with its own stacking context, or the blend would only see an empty backdrop)
  return (
    <>
      <style>{`@keyframes raqimFlame{0%,100%{opacity:.92}30%{opacity:1}55%{opacity:.8}75%{opacity:.97}}`}</style>
      <div
        aria-hidden="true"
        data-ambient={a}
        className="absolute inset-0 pointer-events-none"
        style={{ zIndex: 30, background: SHADE[a], opacity: amt.c / 100 }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{ zIndex: 31, background: GLOW[a], opacity: amt.b / 100, animation: a === 'candle' ? 'raqimFlame 3.2s ease-in-out infinite' : undefined }}
      />
    </>
  );
};
