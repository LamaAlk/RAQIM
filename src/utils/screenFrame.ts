import type { CSSProperties } from 'react';

/** Relative margins, in percent of the element's own full area. Width = 100 − left − right, height = 100 − top − bottom. */
export interface ScreenMargins {
  t: number;
  r: number;
  b: number;
  l: number;
}

/** The element's own full area (its frame) is the reference: margins are percentages taken off it from the outside, and the element fills what is left. */
export const frameStyle = (m: ScreenMargins): CSSProperties => ({
  position: 'absolute',
  top: `${m.t}%`,
  right: `${m.r}%`,
  left: 'auto',
  bottom: 'auto',
  width: `${Math.max(5, 100 - m.l - m.r)}%`,
  height: `${Math.max(5, 100 - m.t - m.b)}%`,
  maxWidth: 'none',
});

export const MARGIN_LABELS: Array<[keyof ScreenMargins, string]> = [
  ['t', 'أعلى'],
  ['b', 'أسفل'],
  ['r', 'يمين'],
  ['l', 'يسار'],
];
