/**
 * Clear vector layers that lie over any picture: ruled lines, dots, or squares.
 * Drawn as SVG (sharp at any size), transparent everywhere except the ink.
 */
import React from 'react';

export type PatternKind = 'lines' | 'dots' | 'grid';
export const PATTERNS: Array<{ id: PatternKind; label: string }> = [
  { id: 'lines', label: 'مخطط' },
  { id: 'dots', label: 'منقّط' },
  { id: 'grid', label: 'مربعات' },
];

const svg = (body: string, size: number) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}' viewBox='0 0 ${size} ${size}'>${body}</svg>`
  )}")`;

const INK = 'rgb(58,48,40)';
export const patternBackground = (kind: PatternKind): React.CSSProperties => {
  switch (kind) {
    case 'lines':
      return { backgroundImage: svg(`<line x1='0' y1='25.5' x2='26' y2='25.5' stroke='${INK}' stroke-opacity='0.28' stroke-width='1'/>`, 26), backgroundSize: '26px 26px' };
    case 'dots':
      return { backgroundImage: svg(`<circle cx='9' cy='9' r='1.15' fill='${INK}' fill-opacity='0.42'/>`, 18), backgroundSize: '18px 18px' };
    case 'grid':
    default:
      return {
        backgroundImage: svg(
          `<path d='M20 0.5 H0.5 V20' fill='none' stroke='${INK}' stroke-opacity='0.24' stroke-width='1'/>`,
          20
        ),
        backgroundSize: '20px 20px',
      };
  }
};

export const PatternLayer: React.FC<{ kind?: PatternKind | null; className?: string; style?: React.CSSProperties }> = ({
  kind,
  className = '',
  style,
}) =>
  kind ? (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-[2] ${className}`}
      style={{ ...patternBackground(kind), ...style }}
    />
  ) : null;
