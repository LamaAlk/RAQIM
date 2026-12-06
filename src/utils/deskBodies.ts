/** The built-in bodies on the 3D desk that can be put away and summoned again from «إضافات».
 *  The scene ids are scene-graph groups, or object names for the lamps. */
export type DeskBodyId = 'notebook' | 'calendar' | 'board' | 'timeline' | 'lamp-notebook' | 'lamp-corner' | 'lamp-board';
export const DESK_BODIES: { id: DeskBodyId; label: string; hint: string }[] = [
  { id: 'notebook', label: 'الدفتر', hint: 'دفتر المكتب: الغلاف والجلدة الجانبية' },
  { id: 'calendar', label: 'التقويم', hint: 'تقويم المكتب وخططه' },
  { id: 'board', label: 'السبورة', hint: 'لوح الدبابيس على الجدار' },
  { id: 'timeline', label: 'الخط الزمني', hint: 'شريط اليوم على الطاولة' },
  { id: 'lamp-notebook', label: 'مصباح الدفتر', hint: 'مصباح المكتب الصغير' },
  { id: 'lamp-corner', label: 'المصباح الجانبي', hint: 'مصباح الزاوية' },
  { id: 'lamp-board', label: 'مصباح السبورة', hint: 'المصباح فوق السبورة' },
];
export const DESK_BODIES_EVENT = 'raqim:desk-bodies';
const KEY = 'raqim.desk.hidden.v1';

export function hiddenBodies(): Set<DeskBodyId> {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    return new Set(Array.isArray(list) ? list.filter((id: unknown) => DESK_BODIES.some(b => b.id === id)) : []);
  } catch { return new Set(); }
}

export function setBodyOnDesk(id: DeskBodyId, onDesk: boolean) {
  const hidden = hiddenBodies();
  if (onDesk) hidden.delete(id); else hidden.add(id);
  try { localStorage.setItem(KEY, JSON.stringify([...hidden])); } catch { /* private mode: lasts for this visit */ }
  window.dispatchEvent(new Event(DESK_BODIES_EVENT));
}
