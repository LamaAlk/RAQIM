/** Raqim brand art (logo, marks, pattern), drawn in the current text colour so it follows the theme. */
import React from 'react';
import logoRaw from '../../assets/brand/raqim-logo.svg?raw';
import marksRaw from '../../assets/brand/raqim-marks.svg?raw';
import patternRaw from '../../assets/brand/raqim-pattern.svg?raw';

/** Makes an SVG scale to its box and use the current text colour. */
function prepare(svg: string): string {
  return svg
    .replace(/#000000/g, 'currentColor')
    .replace(/<path(?![^>]*fill=)/g, '<path fill="currentColor"')
    .replace(/<svg([^>]*?)\swidth="[^"]*"/, '<svg$1')
    .replace(/<svg([^>]*?)\sheight="[^"]*"/, '<svg$1')
    .replace(/<svg /, '<svg width="100%" height="100%" preserveAspectRatio="xMidYMid meet" ');
}

/** Adds a viewBox to an SVG exported without one (keeps its drawing area). */
function withViewBox(svg: string, box: string): string {
  return /viewBox=/.test(svg) ? svg : svg.replace('<svg ', `<svg viewBox="${box}" `);
}

const LOGO = prepare(logoRaw);
const MARKS = prepare(withViewBox(marksRaw, '0 0 909 234'));
// The pattern is drawn with strokes only, so its paths must stay unfilled.
const PATTERN = prepare(withViewBox(patternRaw, '0 0 1056 597')).replace(/<path fill="currentColor"/g, '<path');

const Art: React.FC<{ svg: string; className?: string; label?: string }> = ({ svg, className = '', label }) => (
  <div
    role={label ? 'img' : undefined}
    aria-label={label}
    aria-hidden={label ? undefined : true}
    className={className}
    dangerouslySetInnerHTML={{ __html: svg }}
  />
);

export const RaqimLogo: React.FC<{ className?: string }> = ({ className }) => (
  <Art svg={LOGO} className={className} label="رقيم" />
);
export const RaqimMarks: React.FC<{ className?: string }> = ({ className }) => <Art svg={MARKS} className={className} />;
export const RaqimPattern: React.FC<{ className?: string }> = ({ className }) => <Art svg={PATTERN} className={className} />;
