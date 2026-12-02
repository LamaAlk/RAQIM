/** How she dressed the wall board (from the element dial's «الصبورة» tab): colour, picture, picture size, board size. */
import { useEffect, useState } from 'react';

export interface BoardStyle {
  hex?: string;
  url?: string;
  /** size of the felt/picture texture, % of the default 1100px */
  scalePct: number;
  /** size of the whole board, % of the biggest 6:4 board that fits the wall */
  sizePct: number;
  /** her own size in px (wins over sizePct); the lock keeps the 6:4 ratio between the two */
  wPx?: number;
  hPx?: number;
  lock: boolean;
}
const KEY = 'RAQIM_BOARD_STYLE_V1';
const EVT = 'raqim:board-style';
const DEFAULT: BoardStyle = { scalePct: 100, sizePct: 100, lock: true };

export const getBoardStyle = (): BoardStyle => {
  try {
    return { ...DEFAULT, ...(JSON.parse(localStorage.getItem(KEY) || '{}') as Partial<BoardStyle>) };
  } catch {
    return DEFAULT;
  }
};
export const setBoardStyle = (patch: Partial<BoardStyle>) => {
  const next = { ...getBoardStyle(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage may be full or blocked */
  }
  window.dispatchEvent(new CustomEvent(EVT));
};
export const useBoardStyle = (): BoardStyle => {
  const [s, set] = useState<BoardStyle>(getBoardStyle);
  useEffect(() => {
    const f = () => set(getBoardStyle());
    window.addEventListener(EVT, f);
    return () => window.removeEventListener(EVT, f);
  }, []);
  return s;
};
