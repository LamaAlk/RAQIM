/**
 * Ready-made textures for the notebook cover (and other surfaces), from Lama.
 *  - url:   the map fed to the lighting engine (fur normal maps, a grain height map)
 *  - shade: a pre-lit grey relief of the same map, for plain CSS surfaces (desk books, thumbnails)
 */
import fur1 from '../assets/textures/fur-1.webp';
import fur2 from '../assets/textures/fur-2.webp';
import fur3 from '../assets/textures/fur-3.webp';
import fur4 from '../assets/textures/fur-4.webp';
import grain1 from '../assets/textures/grain-1.webp';
import fur1Shade from '../assets/textures/fur-1-shade.webp';
import fur2Shade from '../assets/textures/fur-2-shade.webp';
import fur3Shade from '../assets/textures/fur-3-shade.webp';
import fur4Shade from '../assets/textures/fur-4-shade.webp';
import grain1Shade from '../assets/textures/grain-1-shade.webp';
import felt_dark from '../assets/textures/felt-dark.webp';
import felt_darkShade from '../assets/textures/felt-dark-shade.webp';
import felt_light from '../assets/textures/felt-light.webp';
import felt_lightShade from '../assets/textures/felt-light-shade.webp';
import cork from '../assets/textures/cork.webp';
import corkShade from '../assets/textures/cork-shade.webp';
import fibre_1 from '../assets/textures/fibre-1.webp';
import fibre_1Shade from '../assets/textures/fibre-1-shade.webp';
import fibre_2 from '../assets/textures/fibre-2.webp';
import fibre_2Shade from '../assets/textures/fibre-2-shade.webp';

import cow1 from '../assets/covers/cow-1.jpg';
import zebra from '../assets/covers/zebra.jpg';
import cow2 from '../assets/covers/cow-2.jpg';
import deer from '../assets/covers/deer.jpg';
import cowhide from '../assets/covers/cowhide.jpg';
import tricolor from '../assets/covers/tricolor.jpg';
import mainCowhide from '../assets/covers/main-cowhide.png';

/** Ready-made cover pictures (from Lama). */
export const READY_COVERS: Array<{ id: string; label: string; url: string }> = [
  { id: 'main-cowhide', label: 'جلد بقري أبيض وبني', url: mainCowhide },
  { id: 'cow-1', label: 'بقري بني', url: cow1 },
  { id: 'zebra', label: 'حمار وحشي', url: zebra },
  { id: 'cow-2', label: 'بقري غامق', url: cow2 },
  { id: 'deer', label: 'غزال', url: deer },
  { id: 'cowhide', label: 'جلد بقري', url: cowhide },
  { id: 'tricolor', label: 'بقري ثلاثي', url: tricolor },
];
export const readyCoverById = (id?: string) => READY_COVERS.find((c) => c.id === id);

/** A bundled picture as a data URL (what an upload would store). */
export const urlToDataUrl = async (url: string): Promise<string> => {
  if (url.startsWith('data:')) return url;
  const blob = await fetch(url).then((r) => r.blob());
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result || ''));
    fr.onerror = () => reject(fr.error);
    fr.readAsDataURL(blob);
  });
};

export interface ReadyTexture {
  id: string;
  label: string;
  url: string;
  shade: string;
}

export const READY_TEXTURES: ReadyTexture[] = [
  { id: 'fur-1', label: 'فرو ١', url: fur1, shade: fur1Shade },
  { id: 'fur-2', label: 'فرو ٢', url: fur2, shade: fur2Shade },
  { id: 'fur-3', label: 'فرو ٣', url: fur3, shade: fur3Shade },
  { id: 'fur-4', label: 'فرو ٤', url: fur4, shade: fur4Shade },
  { id: 'grain-1', label: 'جلد محبّب', url: grain1, shade: grain1Shade },
  { id: 'felt-dark', label: 'لباد فحمي', url: felt_dark, shade: felt_darkShade },
  { id: 'felt-light', label: 'لباد رمادي فاتح', url: felt_light, shade: felt_lightShade },
  { id: 'cork', label: 'فلين', url: cork, shade: corkShade },
  { id: 'fibre-1', label: 'ورق ألياف بيج', url: fibre_1, shade: fibre_1Shade },
  { id: 'fibre-2', label: 'ورق ألياف أبيض', url: fibre_2, shade: fibre_2Shade },
];

export const readyTextureById = (id?: string) => READY_TEXTURES.find((t) => t.id === id);

/** The texture as a File, the way an upload would hand it to the lighting engine. */
export const readyTextureFile = async (t: ReadyTexture): Promise<File> => {
  const blob = await fetch(t.url).then((r) => r.blob());
  return new File([blob], `${t.id}.webp`, { type: blob.type || 'image/webp' });
};

/** Window event the material dial sends to the sahifa editor. */
export const MATERIALS_EVENT = 'raqim:materials';
export type MaterialTarget =
  | 'cover'
  | 'paper'
  | 'workspace'
  | 'wall'
  | 'table'
  | 'timeline_frame'
  | 'timeline_paper'
  | 'calendar_frame'
  | 'calendar_paper';
/** A row of the materials panel. */
export type MaterialsPanelRow =
  | 'notebook' | 'timeline' | 'calendar' | 'workspace'
  | 'cover' | 'paper' | 'ribbon' | 'sticker' | 'pin' | 'thread' | 'board' | 'table' | 'pad' | 'wall';
export type MaterialsRequest =
  | { action: 'image' | 'texture' | 'color' | 'clear' | 'more'; target: MaterialTarget }
  | { action: 'ready-texture'; target: MaterialTarget; textureId: string }
  | { action: 'ready-cover'; coverId: string }
  | { action: 'panel'; focus: MaterialsPanelRow; anchor?: { left: number; top: number; right?: number; dialTop?: number } }
  | { action: 'drop'; target: MaterialTarget; item: MaterialItem }
  | { action: 'save-preset'; kind?: 'full' | 'notebook' | 'page' | 'stickers' }
  | { action: 'apply-preset'; presetId: string }
  | { action: 'presets' };
export const requestMaterials = (detail: MaterialsRequest) =>
  window.dispatchEvent(new CustomEvent(MATERIALS_EVENT, { detail }));

/** A swatch from the materials folder: a ready cover picture or a ready texture. */
/** pattern ids: 'lines' | 'dots' | 'grid' | 'none' (takes the layer off). */
export type MaterialItem = { kind: 'cover' | 'texture' | 'pattern'; id: string };
/** A swatch dropped on one of the desk books (handled by the desk books themselves). */
export const DESK_BOOK_MATERIAL_EVENT = 'raqim:desk-book-material';
export type DeskBookMaterialDrop = { bookId: string; item: MaterialItem; /** her own picture */ url?: string };
