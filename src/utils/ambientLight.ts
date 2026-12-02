/** The room's ambient light: four moods (from her references) and a fifth with no added light. */
import { useEffect, useState } from 'react';

export type AmbientId = 'lamp' | 'window' | 'candle' | 'night' | 'none';
export const AMBIENT_LIGHTS: { id: AmbientId; n: number; label: string; hint: string }[] = [
  { id: 'lamp', n: 1, label: 'مصباح المكتب', hint: 'بقعة دافئة في الوسط والأطراف معتمة' },
  { id: 'window', n: 2, label: 'نافذة الغروب', hint: 'أشعة ذهبية مائلة من الزاوية' },
  { id: 'candle', n: 3, label: 'ضوء الشمعة', hint: 'وهج خافت متراقص من الأسفل' },
  { id: 'night', n: 4, label: 'ليل كحلي', hint: 'إضاءة باردة هادئة بظلال عميقة' },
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
