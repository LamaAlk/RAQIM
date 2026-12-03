import { generateProcedural, type ProceduralKind } from './proceduralMaterials';

/**
 * «مكتبة الخامات»: every material the scene can wear, drawn by code (free, nothing downloaded, no licence),
 * in high resolution. Each one has its REAL size in the scene (`tileVmin`: one tile in vmin), so the same
 * leather or wood shows the same grain on every element and every screen — the material belongs to the
 * world, not to the size of the box it is laid on.
 */

export type MaterialCategory = 'leather' | 'wood' | 'frame' | 'paper' | 'wall';

export const MATERIAL_CATEGORY_LABEL: Record<MaterialCategory, string> = {
  leather: 'جلود وفرو',
  wood: 'أخشاب',
  frame: 'إطار السبورة',
  paper: 'أوراق',
  wall: 'جدار',
};

export interface LibraryMaterial {
  id: string;
  label: string;
  category: MaterialCategory;
  kind: ProceduralKind;
  hex: string;
  /** one tile's size in the scene, in vmin */
  tileVmin: number;
}

const m = (id: string, label: string, category: MaterialCategory, kind: ProceduralKind, hex: string, tileVmin: number): LibraryMaterial => ({
  id,
  label,
  category,
  kind,
  hex,
  tileVmin,
});

export const MATERIAL_LIBRARY: LibraryMaterial[] = [
  // leathers, furs and hides
  m('leather-brown', 'جلد بني', 'leather', 'leather', '#6B3E22', 22),
  m('leather-black', 'جلد أسود', 'leather', 'leather', '#1E1B19', 22),
  m('leather-tan', 'جلد عسلي', 'leather', 'leather', '#A8703F', 22),
  m('fur-natural', 'فرو طبيعي', 'leather', 'fur', '#7A5536', 26),
  m('fur-cream', 'فرو كريمي', 'leather', 'fur', '#E9DFCB', 26),
  m('cowhide', 'جلد بقري', 'leather', 'cowhide', '#3A2416', 48),
  m('zebra', 'حمار وحشي', 'leather', 'zebra', '#151311', 44),
  m('tiger', 'نمر', 'leather', 'tiger', '#C8742A', 46),
  // woods
  m('wood-natural', 'خشب طبيعي', 'wood', 'wood', '#9A6B43', 64),
  m('wood-light', 'خشب فاتح', 'wood', 'wood', '#C9A27A', 64),
  m('wood-walnut', 'خشب جوز غامق', 'wood', 'wood', '#4E3322', 64),
  m('mdf-brown', 'MDF بني', 'wood', 'mdf', '#8C6A4E', 30),
  m('mdf-white', 'MDF أبيض', 'wood', 'mdf', '#ECEAE5', 30),
  m('mdf-gray', 'MDF رمادي', 'wood', 'mdf', '#8E8E8C', 30),
  m('mdf-black', 'MDF أسود', 'wood', 'mdf', '#262524', 30),
  // the board's frame
  m('carved-dark', 'خشب عربي محفور غامق', 'frame', 'carved', '#4A2E1C', 36),
  m('carved-honey', 'خشب عربي محفور عسلي', 'frame', 'carved', '#8A5A32', 36),
  // papers (notebook pages and sticky notes)
  m('paper-smooth', 'ورق ناعم', 'paper', 'paper_smooth', '#FBF8F1', 20),
  m('paper-fine', 'ورق قطني', 'paper', 'paper', '#F7F2E6', 20),
  m('paper-textured', 'ورق محبّب', 'paper', 'paper_textured', '#F6F1E6', 18),
  m('paper-kraft', 'ورق كرافت', 'paper', 'paper_kraft', '#C29A6A', 22),
  m('paper-vintage', 'ورق عتيق', 'paper', 'paper_vintage', '#EBDDBE', 24),
  m('paper-gray', 'ورق رمادي', 'paper', 'paper_smooth', '#D9D8D4', 20),
  m('paper-dark', 'ورق داكن', 'paper', 'paper_smooth', '#3A3836', 20),
  // walls
  m('plaster-warm', 'جبس دافئ', 'wall', 'plaster', '#D9CFC0', 70),
  m('plaster-white', 'جبس أبيض', 'wall', 'plaster', '#EEEBE5', 70),
  m('plaster-gray', 'جبس رمادي', 'wall', 'plaster', '#A9A7A2', 70),
  m('plaster-dark', 'جبس فحمي', 'wall', 'plaster', '#3E3C3A', 70),
];

export const materialById = (id?: string) => MATERIAL_LIBRARY.find((x) => x.id === id);

/** Tile pixels for the screen: sharp on high-density screens, kept within reason. */
const HI_RES = 1024;

/** The material's tile, high resolution (drawn once, then cached). */
export const materialTile = (mat: LibraryMaterial, size = HI_RES) => generateProcedural(mat.kind, mat.hex, size);
export const materialThumb = (mat: LibraryMaterial) => generateProcedural(mat.kind, mat.hex, 160);
