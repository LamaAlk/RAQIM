/**
 * Ready name-card shapes for the notebook cover (cut from Lama's pictures).
 * The card is the picture itself; the notebook's name sits on top of it.
 */
import longCream from '../assets/plates/plate-long-cream.webp';
import longBrown from '../assets/plates/plate-long-brown.webp';
import ovalPins from '../assets/plates/plate-oval-pins.webp';
import hex from '../assets/plates/plate-hex.webp';
import star from '../assets/plates/plate-star.webp';
import env1 from '../assets/plates/envelope-1.webp';
import env2 from '../assets/plates/envelope-2.webp';
import env3 from '../assets/plates/envelope-3.webp';
import env4 from '../assets/plates/envelope-4.webp';
import env5 from '../assets/plates/envelope-5.webp';
import env6 from '../assets/plates/envelope-6.webp';
import env7 from '../assets/plates/envelope-7.webp';
import env8 from '../assets/plates/envelope-8.webp';
import env9 from '../assets/plates/envelope-9.webp';


export type PlateTemplateId =
  | 'tpl-long-cream'
  | 'tpl-long-brown'
  | 'tpl-oval-pins'
  | 'tpl-hex'
  | 'tpl-star'
  | `tpl-env-${number}`;

export interface PlateTemplate {
  id: PlateTemplateId;
  label: string;
  url: string;
  /** width ÷ height of the picture */
  ratio: number;
  /** card width on the cover (px) */
  width: number;
  /** default ink for the name */
  ink: string;
  /** where the writing area is, as insets (%) — top, right, bottom, left */
  text: [number, number, number, number];
  /** tilt of the paper (degrees); the name follows it */
  angle?: number;
  /** which set it belongs to in the list */
  group: string;
}

export const PLATE_TEMPLATES: PlateTemplate[] = [
  { id: 'tpl-long-cream', label: 'مستطيل فاتح', url: longCream, ratio: 404 / 110, width: 176, ink: '#4A3826', text: [22, 9, 22, 9], group: 'بطاقات' },
  { id: 'tpl-long-brown', label: 'مستطيل بني', url: longBrown, ratio: 404 / 109, width: 176, ink: '#F6EBD8', text: [22, 9, 22, 9], group: 'بطاقات' },
  { id: 'tpl-oval-pins', label: 'بيضاوي بدبابيس', url: ovalPins, ratio: 504 / 208, width: 164, ink: '#4A3826', text: [24, 22, 24, 22], group: 'بطاقات' },
  { id: 'tpl-hex', label: 'سداسي', url: hex, ratio: 520 / 409, width: 136, ink: '#3B2E22', text: [26, 14, 26, 14], group: 'بطاقات' },
  { id: 'tpl-star', label: 'مُسنّن', url: star, ratio: 520 / 293, width: 160, ink: '#5A4426', text: [22, 16, 26, 16], group: 'بطاقات' },
  // مجموعة ١ — fur envelopes with a card (Lama); the name is written on the card
  { id: 'tpl-env-1', label: 'ظرف وردي منقّط', url: env1, ratio: 449 / 604, width: 150, ink: '#2A2520', text: [37.5, 26.4, 43.8, 25.8], angle: -0.12, group: 'مجموعة ١' },
  { id: 'tpl-env-2', label: 'ظرف دلماسي', url: env2, ratio: 454 / 638, width: 150, ink: '#2A2520', text: [33.1, 27.9, 48.9, 24.8], angle: 0, group: 'مجموعة ١' },
  { id: 'tpl-env-3', label: 'ظرف غزال', url: env3, ratio: 456 / 637, width: 150, ink: '#2A2520', text: [35.4, 29.2, 47.5, 25.0], angle: 0, group: 'مجموعة ١' },
  { id: 'tpl-env-4', label: 'ظرف قلوب', url: env4, ratio: 450 / 642, width: 150, ink: '#2A2520', text: [37.1, 25.0, 46.4, 23.7], angle: 0.14, group: 'مجموعة ١' },
  { id: 'tpl-env-5', label: 'ظرف نمر منقّط', url: env5, ratio: 480 / 597, width: 150, ink: '#2A2520', text: [44.4, 26.2, 47.0, 21.8], angle: 0.26, group: 'مجموعة ١' },
  { id: 'tpl-env-6', label: 'ظرف بني صوف', url: env6, ratio: 480 / 592, width: 150, ink: '#2A2520', text: [43.3, 27.7, 48.4, 27.1], angle: 0, group: 'مجموعة ١' },
  { id: 'tpl-env-7', label: 'ظرف كريمي منقّط', url: env7, ratio: 480 / 673, width: 150, ink: '#2A2520', text: [37.3, 26.1, 44.1, 24.0], angle: 0.06, group: 'مجموعة ١' },
  { id: 'tpl-env-8', label: 'ظرف بقري رمادي', url: env8, ratio: 480 / 553, width: 150, ink: '#2A2520', text: [20.5, 22.1, 53.4, 24.3], angle: 0.07, group: 'مجموعة ١' },
  { id: 'tpl-env-9', label: 'ظرف فهد', url: env9, ratio: 436 / 530, width: 150, ink: '#2A2520', text: [23.8, 22.3, 50.4, 22.6], angle: 0.06, group: 'مجموعة ١' },
];

/** The list grouped for the settings panel, in order. */
export const PLATE_TEMPLATE_GROUPS = Array.from(new Set(PLATE_TEMPLATES.map((t) => t.group))).map((g) => ({
  group: g,
  items: PLATE_TEMPLATES.filter((t) => t.group === g),
}));

/** Font size that fits the writing area of a card of width `cardWidth` (px). */
export const plateFontPx = (t: PlateTemplate, cardWidth: number, title: string) => {
  const H = cardWidth / t.ratio;
  const boxH = ((100 - t.text[0] - t.text[2]) / 100) * H;
  const boxW = ((100 - t.text[1] - t.text[3]) / 100) * cardWidth;
  const byHeight = boxH * 0.42;
  const byWidth = boxW / Math.max(4, title.length * 0.58);
  return Math.max(8, Math.min(24, byHeight, byWidth));
};

export const plateTemplateById = (id?: string) => PLATE_TEMPLATES.find((t) => t.id === id);
