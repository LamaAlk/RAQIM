// What «إضافة» lays on the desk: ملاحظات, ورق, ستكر and صور — Lama's own pictures, cut out of her sheets.
// width: in scene units across the desk (a sticky note is the size of the desk's own sticky notes, 0.42).
// slots (صور): each dark or empty window of the picture, in its pixels: a rectangle turned by angle degrees,
// and the colour it shows when no photo is put in it. Which pixels belong to slot i is in <file>.slots.png (value i+1).
export type AssetCategory = 'notes' | 'paper' | 'sticker' | 'photo';
export interface PhotoSlot { cx: number; cy: number; w: number; h: number; angle: number; fill: string }
export interface NoteAsset { id: string; cat?: AssetCategory; label: string; file: string; width: number; px?: [number, number]; slots?: PhotoSlot[] }
/** photos: one entry per slot of its asset, the key of the photo kept in this browser, or null for an empty slot */
export interface DeskNote { id: string; asset: string; x: number; z: number; rot: number; layer: number; photos?: (string | null)[] }

export const NOTE_ASSETS: NoteAsset[] = [
  { id: 'sticky-yellow', label: 'لاصقة صفراء', file: 'notes/sticky-yellow.webp', width: 0.42 },
  { id: 'sticky-cream', label: 'لاصقة كريمية', file: 'notes/sticky-cream.webp', width: 0.42 },
  { id: 'sticky-pink', label: 'لاصقة وردية', file: 'notes/sticky-pink.webp', width: 0.42 },
  { id: 'sticky-blue', label: 'لاصقة زرقاء', file: 'notes/sticky-blue.webp', width: 0.42 },
  { id: 'sticky-sage', label: 'لاصقة خضراء', file: 'notes/sticky-sage.webp', width: 0.42 },
  { id: 'sticky-lilac', label: 'لاصقة بنفسجية', file: 'notes/sticky-lilac.webp', width: 0.42 },
  { id: 'tape-lilac', label: 'ورقة بشريطين', file: 'notes/tape-lilac.webp', width: 0.5 },
  { id: 'tape-white', label: 'ورقة بيضاء بشريط', file: 'notes/tape-white.webp', width: 0.4 },
  { id: 'tape-blue', label: 'ورقة زرقاء بشريط', file: 'notes/tape-blue.webp', width: 0.42 },
  { id: 'tape-kraft', label: 'ورقة عتيقة بشريط', file: 'notes/tape-kraft.webp', width: 0.44 },
  { id: 'ring-lined', label: 'ورقة مسطرة مثقوبة', file: 'notes/ring-lined.webp', width: 0.62 },
  { id: 'tape-square', label: 'ورقة مربعة بشريط', file: 'notes/tape-square.webp', width: 0.62 },
  { id: 'tape-strip', label: 'قصاصة طويلة', file: 'notes/tape-strip.webp', width: 0.46 },
  { id: 'perforated', label: 'ورقة مخرّمة', file: 'notes/perforated.webp', width: 0.78 },
  { id: 'ticket-kraft', cat: 'paper', label: 'تذكرة عتيقة', file: 'desk/ticket-kraft.webp', width: 0.50, px: [643, 821] },
  { id: 'frame-linen', cat: 'photo', label: 'إطار كتّاني', file: 'desk/frame-linen.webp', width: 0.62, px: [588, 488], slots: [{ cx: 293.5, cy: 203.5, w: 533.0, h: 341.0, angle: 0.00, fill: '#fefefd' }] },
  { id: 'frame-tape-wide', cat: 'photo', label: 'إطار عريض بشريط', file: 'desk/frame-tape-wide.webp', width: 0.62, px: [581, 456], slots: [{ cx: 289.5, cy: 223.5, w: 533.0, h: 313.0, angle: 0.00, fill: '#fefefe' }] },
  { id: 'frame-tape-square', cat: 'photo', label: 'إطار بشريط', file: 'desk/frame-tape-square.webp', width: 0.60, px: [721, 900], slots: [{ cx: 363.1, cy: 421.1, w: 629.9, h: 612.3, angle: 0.00, fill: '#fefefe' }] },
  { id: 'label-kraft', cat: 'paper', label: 'ملصق كرافت', file: 'desk/label-kraft.webp', width: 0.60, px: [900, 528] },
  { id: 'plate-cream', cat: 'paper', label: 'لوحة اسم كريمية', file: 'desk/plate-cream.webp', width: 0.52, px: [404, 110] },
  { id: 'plate-brown', cat: 'paper', label: 'لوحة اسم بنية', file: 'desk/plate-brown.webp', width: 0.52, px: [405, 109] },
  { id: 'label-octagon', cat: 'paper', label: 'ملصق مثمّن', file: 'desk/label-octagon.webp', width: 0.56, px: [669, 379] },
  { id: 'frame-hearts', cat: 'photo', label: 'إطار قلوب ونجوم', file: 'desk/frame-hearts.webp', width: 0.62, px: [675, 899], slots: [{ cx: 335.5, cy: 450.6, w: 548.5, h: 788.6, angle: 0.00, fill: '#fefefe' }] },
  { id: 'frame-scallop', cat: 'photo', label: 'إطار مموّج', file: 'desk/frame-scallop.webp', width: 0.50, px: [365, 486], slots: [{ cx: 182.5, cy: 243.5, w: 281.0, h: 401.0, angle: 0.00, fill: '#fbfbfa' }] },
  { id: 'polaroid-two-tapes', cat: 'photo', label: 'بولارويد بشريطين', file: 'desk/polaroid-two-tapes.webp', width: 0.58, px: [671, 813], slots: [{ cx: 341.9, cy: 347.7, w: 545.2, h: 528.5, angle: 8.15, fill: '#030303' }] },
  { id: 'polaroid-tape-tall', cat: 'photo', label: 'بولارويد طويلة بشريط', file: 'desk/polaroid-tape-tall.webp', width: 0.50, px: [617, 900], slots: [{ cx: 308.9, cy: 396.9, w: 546.1, h: 619.4, angle: 0.00, fill: '#262626' }] },
  { id: 'polaroid-tape', cat: 'photo', label: 'بولارويد بشريط', file: 'desk/polaroid-tape.webp', width: 0.50, px: [616, 900], slots: [{ cx: 307.6, cy: 397.1, w: 545.9, h: 617.8, angle: 0.00, fill: '#262626' }] },
  { id: 'instax-wide', cat: 'photo', label: 'إنستاكس عريضة', file: 'desk/instax-wide.webp', width: 0.62, px: [556, 438], slots: [{ cx: 280.0, cy: 196.5, w: 510.0, h: 323.0, angle: 0.00, fill: '#090604' }] },
  { id: 'polaroid-classic', cat: 'photo', label: 'بولارويد', file: 'desk/polaroid-classic.webp', width: 0.50, px: [455, 540], slots: [{ cx: 219.0, cy: 225.5, w: 386.0, h: 395.0, angle: 0.00, fill: '#050505' }] },
  { id: 'polaroid-pile', cat: 'photo', label: 'كومة بولارويد (٨ صور)', file: 'desk/polaroid-pile.webp', width: 1.25, px: [872, 900], slots: [{ cx: 512.3, cy: 148.4, w: 237.0, h: 243.2, angle: 4.16, fill: '#060606' }, { cx: 232.6, cy: 197.7, w: 221.4, h: 227.3, angle: -7.59, fill: '#060606' }, { cx: 423.1, cy: 464.2, w: 255.2, h: 261.9, angle: 6.34, fill: '#050505' }, { cx: 674.9, cy: 361.1, w: 257.0, h: 263.7, angle: 26.97, fill: '#060606' }, { cx: 140.9, cy: 491.5, w: 214.4, h: 219.9, angle: -10.62, fill: '#060606' }, { cx: 491.2, cy: 711.5, w: 226.5, h: 232.5, angle: -5.71, fill: '#060606' }, { cx: 693.4, cy: 563.5, w: 199.0, h: 204.6, angle: 0.00, fill: '#060606' }, { cx: 235.4, cy: 717.0, w: 199.0, h: 204.6, angle: 0.00, fill: '#050505' }] },
  { id: 'polaroid-trio', cat: 'photo', label: 'ثلاث بولارويد', file: 'desk/polaroid-trio.webp', width: 1.20, px: [640, 239], slots: [{ cx: 113.5, cy: 109.3, w: 188.7, h: 160.3, angle: 3.01, fill: '#141111' }, { cx: 318.0, cy: 99.2, w: 187.8, h: 160.3, angle: -3.08, fill: '#141111' }, { cx: 526.3, cy: 107.1, w: 188.8, h: 160.2, angle: 2.97, fill: '#141111' }] },
  { id: 'wax-heart', cat: 'sticker', label: 'ختم شمع قلب', file: 'desk/wax-heart.webp', width: 0.17, px: [586, 527] },
];

export const noteUrl = (a: NoteAsset) => `${import.meta.env.BASE_URL}assets/${a.file}`;
export const slotsUrl = (a: NoteAsset) => noteUrl(a).replace(/\.webp$/, '.slots.png');
export const assetCategory = (a: NoteAsset): AssetCategory => a.cat ?? 'notes';

// Photos put in the slots: kept in this browser, each under its own key, made at most 900 px on the long side
const PHOTO_PREFIX = 'sahifa-desk-photo-';
export function loadSlotPhoto(key: string): string | null {
  try { return localStorage.getItem(PHOTO_PREFIX + key); } catch { return null; }
}
export function dropSlotPhoto(key: string) {
  try { localStorage.removeItem(PHOTO_PREFIX + key); } catch { /* storage unavailable */ }
}
export async function storeSlotPhoto(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 900 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const key = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  localStorage.setItem(PHOTO_PREFIX + key, c.toDataURL('image/jpeg', 0.86));   // throws when storage is full
  return key;
}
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
  const slots = NOTE_ASSETS.find((a) => a.id === asset)?.slots;
  return {
    id: `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, asset, x, z, rot: (Math.random() - 0.5) * 0.5, layer,
    ...(slots ? { photos: slots.map(() => null) } : {}),
  };
}
