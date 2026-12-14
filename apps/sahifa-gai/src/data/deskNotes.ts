// الملاحظات الورقية في «إضافة» › ملاحظات: Lama's own note pictures (cut out of her sheets), laid on the desk.
// width: in scene units across the desk (a sticky note is the size of the desk's own sticky notes, 0.42).
export interface NoteAsset { id: string; label: string; file: string; width: number }
export interface DeskNote { id: string; asset: string; x: number; z: number; rot: number; layer: number }

export const NOTE_ASSETS: NoteAsset[] = [
  { id: 'sticky-yellow', label: 'لاصقة صفراء', file: 'sticky-yellow.webp', width: 0.42 },
  { id: 'sticky-cream', label: 'لاصقة كريمية', file: 'sticky-cream.webp', width: 0.42 },
  { id: 'sticky-pink', label: 'لاصقة وردية', file: 'sticky-pink.webp', width: 0.42 },
  { id: 'sticky-blue', label: 'لاصقة زرقاء', file: 'sticky-blue.webp', width: 0.42 },
  { id: 'sticky-sage', label: 'لاصقة خضراء', file: 'sticky-sage.webp', width: 0.42 },
  { id: 'sticky-lilac', label: 'لاصقة بنفسجية', file: 'sticky-lilac.webp', width: 0.42 },
  { id: 'tape-lilac', label: 'ورقة بشريطين', file: 'tape-lilac.webp', width: 0.5 },
  { id: 'tape-white', label: 'ورقة بيضاء بشريط', file: 'tape-white.webp', width: 0.4 },
  { id: 'tape-blue', label: 'ورقة زرقاء بشريط', file: 'tape-blue.webp', width: 0.42 },
  { id: 'tape-kraft', label: 'ورقة عتيقة بشريط', file: 'tape-kraft.webp', width: 0.44 },
  { id: 'ring-lined', label: 'ورقة مسطرة مثقوبة', file: 'ring-lined.webp', width: 0.62 },
  { id: 'tape-square', label: 'ورقة مربعة بشريط', file: 'tape-square.webp', width: 0.62 },
  { id: 'tape-strip', label: 'قصاصة طويلة', file: 'tape-strip.webp', width: 0.46 },
  { id: 'perforated', label: 'ورقة مخرّمة', file: 'perforated.webp', width: 0.78 },
];

export const noteUrl = (a: NoteAsset) => `${import.meta.env.BASE_URL}assets/notes/${a.file}`;
export const DESK_NOTES_KEY = 'sahifa-desk-notes';

export function loadDeskNotes(): DeskNote[] {
  try { return JSON.parse(localStorage.getItem(DESK_NOTES_KEY) || '[]'); } catch { return []; }
}
export function saveDeskNotes(list: DeskNote[]) {
  try { localStorage.setItem(DESK_NOTES_KEY, JSON.stringify(list)); } catch { /* storage unavailable */ }
}

/** A free place on the front strip of the desk, in front of the binder, books and calendar: slots left to right;
 *  after the row is full, the next note lies a little over an earlier one, one paper layer higher. */
export function placeNewNote(asset: string, existing: DeskNote[]): DeskNote {
  const n = existing.length, slot = n % 7, row = Math.floor(n / 7);
  const x = -1.85 + slot * 0.66 + row * 0.2, z = 1.16 + (slot % 2 ? 0.05 : -0.03) - row * 0.05;
  const layer = existing.reduce((m, d) => Math.max(m, d.layer), -1) + 1;
  return { id: `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, asset, x, z, rot: (Math.random() - 0.5) * 0.5, layer };
}
