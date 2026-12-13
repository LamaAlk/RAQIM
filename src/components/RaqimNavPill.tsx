/**
 * Top bar — Lama's design: the page name (green calligraphy) and the page mark with its green line.
 * This build is صحيفة only; the sahifa's drop-down menus hang in the slot on the left.
 * Everything is placed in the coordinates of her artboard (7370 × 491) so it keeps her proportions.
 */
import React from 'react';
import nameSahifa from '../assets/brand/nav/name-sahifa.svg?raw';
import markSahifa from '../assets/brand/nav/mark-sahifa.svg?raw';

const ART_W = 7370;
const ART_H = 491;
/** Bar height on screen (px); the width follows her proportions. */
const BAR_H = 38;

type Box = [number, number, number, number];
const place = ([x0, y0, x1, y1]: Box): React.CSSProperties => ({
  left: `${(x0 / ART_W) * 100}%`,
  top: `${(y0 / ART_H) * 100}%`,
  width: `${((x1 - x0) / ART_W) * 100}%`,
  height: `${((y1 - y0) / ART_H) * 100}%`,
});
/** A larger, easier tap area around a piece of art. */
const grow = ([x0, y0, x1, y1]: Box, by = 70): Box => [x0 - by, Math.max(0, y0 - by), x1 + by, Math.min(ART_H, y1 + by)];

/** Where `inner` sits inside `outer`, in percent of `outer`. */
const inside = (outer: Box, inner: Box): React.CSSProperties => {
  const w = outer[2] - outer[0];
  const h = outer[3] - outer[1];
  return {
    left: `${((inner[0] - outer[0]) / w) * 100}%`,
    top: `${((inner[1] - outer[1]) / h) * 100}%`,
    width: `${((inner[2] - inner[0]) / w) * 100}%`,
    height: `${((inner[3] - inner[1]) / h) * 100}%`,
  };
};

const Art: React.FC<{ svg: string; className?: string }> = ({ svg, className }) => (
  <span
    aria-hidden="true"
    className={`block w-full h-full [&>svg]:w-full [&>svg]:h-full ${className || ''}`}
    dangerouslySetInnerHTML={{ __html: svg }}
  />
);

// صحيفة only: its name, and its mark with the green line under it
const NAME = { svg: nameSahifa, box: [6327, 148, 7021, 368] as Box, label: 'صحيفة' };
const MARK = { svg: markSahifa, box: [5117, 108, 5261, 339] as Box, line: [5075, 463, 5342, 484] as Box, label: 'الصحيفة' };

interface RaqimNavPillProps {
  onSelectSahifa: () => void;
  isImmersive: boolean;
}

export const RaqimNavPill: React.FC<RaqimNavPillProps> = ({ onSelectSahifa, isImmersive }) => {
  if (isImmersive) return null;

  const itemClass =
    'absolute flex items-center justify-center cursor-pointer rounded-full transition-opacity hover:opacity-70 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#13501B]/40';

  return (
    <div
      dir="ltr"
      className="fixed top-1 left-1/2 -translate-x-1/2 z-50 pointer-events-none flex justify-center"
      style={{ width: `min(${(ART_W / ART_H) * BAR_H}px, calc(100vw - 180px))` }}
    >
      <nav
        aria-label="التنقل الرئيسي"
        className="raqim-topbar frost-dark relative w-full pointer-events-auto rounded-full"
        style={{ aspectRatio: `${ART_W} / ${ART_H}`, containerType: 'inline-size' }}
      >
        {/* 1. Page name */}
        <span
          role="heading"
          aria-level={1}
          aria-label={NAME.label}
          className="absolute text-[#4D553F] dark:text-[#A9B88F]"
          style={place(NAME.box)}
        >
          <Art svg={NAME.svg} />
        </span>

        {/* 2. The page mark, with the green line under it */}
        <button
          type="button"
          onClick={onSelectSahifa}
          aria-label={MARK.label}
          aria-current="page"
          title={MARK.label}
          className={`${itemClass} text-[#3A3A3A] dark:text-[#EAE4DA]`}
          style={place(grow(MARK.box, 60))}
        >
          <span className="absolute" style={inside(grow(MARK.box, 60), MARK.box)}>
            <Art svg={MARK.svg} />
          </span>
        </button>
        <span
          aria-hidden="true"
          className="absolute rounded-[1px] bg-[#13501B] dark:bg-[#8FC79D]"
          style={place(MARK.line)}
        />

        {/* the sahifa's three drop-down menus hang here (the space left of the page mark) */}
        <div
          id="raqim-topbar-slot"
          className="absolute flex items-center justify-start"
          style={{ left: '3.5%', top: 0, bottom: 0, width: '58%' }}
        />
      </nav>
    </div>
  );
};
