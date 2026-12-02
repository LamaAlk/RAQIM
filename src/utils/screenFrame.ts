import type { CSSProperties } from 'react';

/** Relative margins, in percent of the full screen. Width = 100 − left − right, height = 100 − top − bottom. */
export interface ScreenMargins {
  t: number;
  r: number;
  b: number;
  l: number;
}

/** The full screen is the reference; the element fills what the margins leave (so it fits any screen, same proportions). */
export const frameStyle = (m: ScreenMargins): CSSProperties => ({
  position: 'absolute',
  top: `${m.t}vh`,
  right: `${m.r}vw`,
  left: 'auto',
  bottom: 'auto',
  width: `${Math.max(5, 100 - m.l - m.r)}vw`,
  height: `${Math.max(5, 100 - m.t - m.b)}vh`,
  maxWidth: 'none',
});

export const MARGIN_LABELS: Array<[keyof ScreenMargins, string]> = [
  ['t', 'أعلى'],
  ['b', 'أسفل'],
  ['r', 'يمين'],
  ['l', 'يسار'],
];
