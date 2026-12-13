/** The room's ambient light: four moods (from her references) and a fifth with no added light. */
import { useEffect, useState } from 'react';

export type AmbientId = 'lamp' | 'window' | 'candle' | 'night' | 'none';
export const AMBIENT_LIGHTS: { id: AmbientId; n: number; label: string; hint: string }[] = [
  { id: 'lamp', n: 1, label: 'مصباح المكتب', hint: 'المصباح الصغير على المكتب فقط' },
  { id: 'window', n: 2, label: 'المصباح الواقف', hint: 'المصباح الطويل بجانب المكتب فقط' },
  { id: 'candle', n: 3, label: 'المصباحان معاً', hint: 'الواقف والمكتبي دافئان' },
  { id: 'night', n: 4, label: 'ليل كحلي', hint: 'المصباحان بضوء بارد وظلال عميقة' },
  { id: 'none', n: 5, label: 'بلا إضاءة', hint: 'الإضاءة الأصلية فقط' },
];
const KEY = 'RAQIM_AMBIENT_V1';
const EVT = 'raqim:ambient';

export const getAmbient = (): AmbientId => {
  try {
    const v = localStorage.getItem(KEY) as AmbientId | null;
    return AMBIENT_LIGHTS.some((a) => a.id === v) ? (v as AmbientId) : 'none';
  } catch {
    return 'none';
  }
};
export const setAmbient = (id: AmbientId) => {
  try {
    localStorage.setItem(KEY, id);
  } catch {
    /* storage may be blocked */
  }
  window.dispatchEvent(new CustomEvent(EVT));
};
export const useAmbient = (): AmbientId => {
  const [a, set] = useState<AmbientId>(getAmbient);
  useEffect(() => {
    const f = () => set(getAmbient());
    window.addEventListener(EVT, f);
    return () => window.removeEventListener(EVT, f);
  }, []);
  return a;
};

/** Under each light: brightness (the glow) and contrast (the shade), 0 = almost transparent … 100 = full. */
export interface AmbientAmt {
  b: number;
  c: number;
  /** edge sharpness of the light: 0 = very soft … 100 = hard edge */
  s: number;
  /** distance of the light: 0 = close (small, strong pool) … 100 = far (wide, soft pool) */
  d: number;
}
