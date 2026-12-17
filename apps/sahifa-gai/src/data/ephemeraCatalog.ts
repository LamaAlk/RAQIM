import type { StudioEphemeraItem } from '../types/sahifa';

/** Exact 4 ephemera sections inside «إضافة» alongside «دفتر»: ورق · ملاحظات · ستكر · صور */
export type EphemeraCategory = 'paper' | 'notes' | 'stickers' | 'photos';
export type EphemeraCutoutMode = 'none' | 'white_border' | 'checkerboard_border';
export type EphemeraSlotMode = 'black_screens' | 'open_frame' | 'none';
export type EphemeraStiffness = 'paper' | 'cardstock' | 'rigid';

export type ProceduralNoteVariant =
  | 'folder_manila_open'
  | 'folder_kraft_tab'
  | 'note_square_tape'
  | 'note_tall_curl'
  | 'note_wide_punched'
  | 'note_ruled_punched'
  | 'paper_aged_cotton'
  | 'paper_ivory_bookleaf';

export interface EphemeraAssetDef {
  id: string;
  label: string;
  subtitle: string;
  category: EphemeraCategory;
  /** Local image path under /assets/aistudio/... OR empty when synthesized via proceduralVariant */
  src: string;
  /** High-resolution procedural stationery texture (for the 6 custom notes & folders in «ملاحظات») */
  proceduralVariant?: ProceduralNoteVariant;
  /** Natural width / height ratio */
  aspect: number;
  /** Default physical width in Three.js world meters when placed on the corkboard */
  defaultWorldWidth: number;
  cutoutMode: EphemeraCutoutMode;
  slotMode: EphemeraSlotMode;
  /** Expected number of photo screens (auto-verified pixel-accurately at runtime by connected components!) */
  expectedScreens: number;
  /** Whether the user can write Arabic note text directly onto this piece */
  writable?: boolean;
  stiffness: EphemeraStiffness;
  defaultPin: 'brass' | 'crimson' | 'emerald' | 'none';
  defaultCurl: number;
}

export const EPHEMERA_CATALOG: EphemeraAssetDef[] = [
  // =========================================================================
  // 1. صور (POLAROIDS WITH BLACK SCREENS & OPEN PHOTO FRAMES)
  // =========================================================================
  {
    id: 'eph_polaroid_collage_8',
    label: 'كولاج بولارويد (٨ شاشات)',
    subtitle: '٨ شاشات سوداء مستقلة للصور',
    category: 'photos',
    src: '/assets/aistudio/_______13__bb01e3f9.png',
    aspect: 1152 / 2048,
    defaultWorldWidth: 0.78,
    cutoutMode: 'white_border',
    slotMode: 'black_screens',
    expectedScreens: 8,
    stiffness: 'cardstock',
    defaultPin: 'brass',
    defaultCurl: 0.32,
  },
  {
    id: 'eph_polaroid_strip_3',
    label: 'شريط ٣ صور بولارويد',
    subtitle: '٣ شاشات سوداء متجاورة',
    category: 'photos',
    src: '/assets/aistudio/5ec9bb585de7ca13faa8950fb2887b48_1e0858e7.jpg',
    aspect: 736 / 414,
    defaultWorldWidth: 1.04,
    cutoutMode: 'white_border',
    slotMode: 'black_screens',
    expectedScreens: 3,
    stiffness: 'cardstock',
    defaultPin: 'brass',
    defaultCurl: 0.36,
  },
  {
    id: 'eph_polaroid_tilted_tape',
    label: 'بولارويد مائل بشريطين',
    subtitle: 'شاشة سوداء + شريط لاصق شفاف',
    category: 'photos',
    src: '/assets/aistudio/75e4e9c3a87d847a811207c91bf09fcc_0161ba71.jpg',
    aspect: 750 / 852,
    defaultWorldWidth: 0.56,
    cutoutMode: 'white_border',
    slotMode: 'black_screens',
    expectedScreens: 1,
    stiffness: 'cardstock',
    defaultPin: 'none',
    defaultCurl: 0.42,
  },
  {
    id: 'eph_polaroid_top_tape',
    label: 'بولارويد بشريط علوي',
    subtitle: 'شاشة سوداء واحدة عمودية',
    category: 'photos',
    src: '/assets/aistudio/27d7757cd3331cea577f504182dabdf2_6835c79b.jpg',
    aspect: 900 / 1200,
    defaultWorldWidth: 0.52,
    cutoutMode: 'white_border',
    slotMode: 'black_screens',
    expectedScreens: 1,
    stiffness: 'cardstock',
    defaultPin: 'none',
    defaultCurl: 0.44,
  },
  {
    id: 'eph_polaroid_square_tape',
    label: 'بولارويد مربع بلاصق',
    subtitle: 'شاشة سوداء واحدة متوازنة',
    category: 'photos',
    src: '/assets/aistudio/de009a8f462a363a8dded3f91c0705b1_c103a759.jpg',
    aspect: 1.0,
    defaultWorldWidth: 0.56,
    cutoutMode: 'white_border',
    slotMode: 'black_screens',
    expectedScreens: 1,
    stiffness: 'cardstock',
    defaultPin: 'none',
    defaultCurl: 0.4,
  },
  {
    id: 'eph_polaroid_wide',
    label: 'بولارويد عرضي عريض',
    subtitle: 'شاشة سوداء أفقية عريضة',
    category: 'photos',
    src: '/assets/aistudio/e75cd0cef976aef6cfeb02734891dea2_1bd681d8.jpg',
    aspect: 1.0,
    defaultWorldWidth: 0.62,
    cutoutMode: 'white_border',
    slotMode: 'black_screens',
    expectedScreens: 1,
    stiffness: 'cardstock',
    defaultPin: 'brass',
    defaultCurl: 0.35,
  },
  {
    id: 'eph_polaroid_classic',
    label: 'بولارويد كلاسيكي نقي',
    subtitle: 'ورق فوري محبّب بشاشة سوداء',
    category: 'photos',
    src: '/assets/aistudio/9a70f03b2c400eac57616e9973e89aed_3be8551f.jpg',
    aspect: 515 / 612,
    defaultWorldWidth: 0.5,
    cutoutMode: 'white_border',
    slotMode: 'black_screens',
    expectedScreens: 1,
    stiffness: 'cardstock',
    defaultPin: 'emerald',
    defaultCurl: 0.42,
  },
  {
    id: 'eph_frame_cream_wide',
    label: 'إطار كريمي أفقي',
    subtitle: 'قماش كتان دافئ بفتحة للصور',
    category: 'photos',
    src: '/assets/aistudio/e363b7b58432c0dc7c3e5ed36712eefc_b3ece7ed.jpg',
    aspect: 1.0,
    defaultWorldWidth: 0.58,
    cutoutMode: 'white_border',
    slotMode: 'open_frame',
    expectedScreens: 1,
    stiffness: 'cardstock',
    defaultPin: 'brass',
    defaultCurl: 0.34,
  },
  {
    id: 'eph_frame_kraft_tape',
    label: 'إطار عريض بشريط كرافت',
    subtitle: 'إطار ورق عتيق مع لاصق علوي',
    category: 'photos',
    src: '/assets/aistudio/18d1bafd70bcf716ff54aade82a5b64f_a4cb2792.jpg',
    aspect: 736 / 552,
    defaultWorldWidth: 0.64,
    cutoutMode: 'white_border',
    slotMode: 'open_frame',
    expectedScreens: 1,
    stiffness: 'paper',
    defaultPin: 'none',
    defaultCurl: 0.46,
  },
  {
    id: 'eph_frame_gold_tape',
    label: 'إطار بشريط ذهبي',
    subtitle: 'إطار فوري مفتوح مع لاصق دافئ',
    category: 'photos',
    src: '/assets/aistudio/f02854d06336b0ad0bfaa436624e42fd_3d5f699d.jpg',
    aspect: 1080 / 1440,
    defaultWorldWidth: 0.52,
    cutoutMode: 'white_border',
    slotMode: 'open_frame',
    expectedScreens: 1,
    stiffness: 'cardstock',
    defaultPin: 'none',
    defaultCurl: 0.42,
  },

  // =========================================================================
  // 2. ملاحظات (THE 6 CUSTOM FOLDERS & TAPED/PUNCHED NOTE SHEETS — WRITABLE!)
  // =========================================================================
  {
    id: 'eph_note_folder_manila',
    label: 'ملف مانيلا مفتوح',
    subtitle: 'ملف أرشيفي مفتوح بلسان جانبي',
    category: 'notes',
    src: '',
    proceduralVariant: 'folder_manila_open',
    aspect: 1.48,
    defaultWorldWidth: 0.96,
    cutoutMode: 'none',
    slotMode: 'none',
    expectedScreens: 0,
    writable: true,
    stiffness: 'cardstock',
    defaultPin: 'brass',
    defaultCurl: 0.28,
  },
  {
    id: 'eph_note_folder_kraft',
    label: 'ملف كرافت بلسان علوي',
    subtitle: 'ملف كرتون دافئ للتنظيم والتعليق',
    category: 'notes',
    src: '',
    proceduralVariant: 'folder_kraft_tab',
    aspect: 0.82,
    defaultWorldWidth: 0.68,
    cutoutMode: 'none',
    slotMode: 'none',
    expectedScreens: 0,
    writable: true,
    stiffness: 'cardstock',
    defaultPin: 'brass',
    defaultCurl: 0.24,
  },
  {
    id: 'eph_note_square_tape',
    label: 'ورقة ملاحظة بشريط علوي',
    subtitle: 'ورقة كريمية مربعة مع لاصق كرافت',
    category: 'notes',
    src: '',
    proceduralVariant: 'note_square_tape',
    aspect: 0.96,
    defaultWorldWidth: 0.54,
    cutoutMode: 'none',
    slotMode: 'none',
    expectedScreens: 0,
    writable: true,
    stiffness: 'paper',
    defaultPin: 'none',
    defaultCurl: 0.46,
  },
  {
    id: 'eph_note_tall_curl',
    label: 'ملاحظة طولية بطرف مثني',
    subtitle: 'ورقة عمودية ممزقة الطرف بشريط مائل',
    category: 'notes',
    src: '',
    proceduralVariant: 'note_tall_curl',
    aspect: 0.56,
    defaultWorldWidth: 0.44,
    cutoutMode: 'none',
    slotMode: 'none',
    expectedScreens: 0,
    writable: true,
    stiffness: 'paper',
    defaultPin: 'none',
    defaultCurl: 0.62,
  },
  {
    id: 'eph_note_wide_punched',
    label: 'مذكرة مثقّبة بشريطين',
    subtitle: 'ورقة عرضية بثقوب سلكية ولاصقين',
    category: 'notes',
    src: '',
    proceduralVariant: 'note_wide_punched',
    aspect: 1.42,
    defaultWorldWidth: 0.72,
    cutoutMode: 'none',
    slotMode: 'none',
    expectedScreens: 0,
    writable: true,
    stiffness: 'paper',
    defaultPin: 'none',
    defaultCurl: 0.52,
  },
  {
    id: 'eph_note_ruled_punched',
    label: 'ملاحظة مسطّرة مثقّبة',
    subtitle: 'ورقة مسطّرة بثقوب جانبية ولاصق مائل',
    category: 'notes',
    src: '',
    proceduralVariant: 'note_ruled_punched',
    aspect: 0.94,
    defaultWorldWidth: 0.58,
    cutoutMode: 'none',
    slotMode: 'none',
    expectedScreens: 0,
    writable: true,
    stiffness: 'paper',
    defaultPin: 'none',
    defaultCurl: 0.44,
  },

  // =========================================================================
  // 3. ورق (HANDMADE & ARCHIVAL PAPER SHEETS)
  // =========================================================================
  {
    id: 'eph_paper_handmade',
    label: 'ورقة ألياف يدوية',
    subtitle: 'ورق قطني طبيعي بألياف نباتية',
    category: 'paper',
    src: '/assets/aistudio/98cf52da8dcc0f7a0d77d1716a27ae93_b3222ea5.jpg',
    aspect: 735 / 1054,
    defaultWorldWidth: 0.58,
    cutoutMode: 'none',
    slotMode: 'none',
    expectedScreens: 0,
    writable: true,
    stiffness: 'paper',
    defaultPin: 'brass',
    defaultCurl: 0.58,
  },
  {
    id: 'eph_paper_creased',
    label: 'ورقة عتيقة بطيّة وسطية',
    subtitle: 'ورق أرشيفي بطية أفقية واقعية',
    category: 'paper',
    src: '/assets/aistudio/f151834a276aa401fd44ad78c9b0dffa_61010e48.jpg',
    aspect: 728 / 971,
    defaultWorldWidth: 0.58,
    cutoutMode: 'none',
    slotMode: 'none',
    expectedScreens: 0,
    writable: true,
    stiffness: 'paper',
    defaultPin: 'brass',
    defaultCurl: 0.55,
  },
  {
    id: 'eph_stamp_card',
    label: 'بطاقة طابع كرافت',
    subtitle: 'ورق مسنن الحواف بإطار عنابي',
    category: 'paper',
    src: '/assets/aistudio/65a5108d40ddbee29a74d3af2f9dd55c_e025a292.jpg',
    aspect: 735 / 841,
    defaultWorldWidth: 0.5,
    cutoutMode: 'white_border',
    slotMode: 'none',
    expectedScreens: 0,
    writable: true,
    stiffness: 'paper',
    defaultPin: 'crimson',
    defaultCurl: 0.5,
  },
  {
    id: 'eph_paper_aged_cotton',
    label: 'ورق قطني بحواف معتّقة',
    subtitle: 'ورق أرشيفي محبّب بحواف رمادية دافئة',
    category: 'paper',
    src: '',
    proceduralVariant: 'paper_aged_cotton',
    aspect: 0.72,
    defaultWorldWidth: 0.58,
    cutoutMode: 'none',
    slotMode: 'none',
    expectedScreens: 0,
    writable: true,
    stiffness: 'paper',
    defaultPin: 'brass',
    defaultCurl: 0.56,
  },
  {
    id: 'eph_paper_ivory_bookleaf',
    label: 'ورق كتاب كريمي دافئ',
    subtitle: 'ورقة كتاب قديم بملمس قطني ناعم',
    category: 'paper',
    src: '',
    proceduralVariant: 'paper_ivory_bookleaf',
    aspect: 0.92,
    defaultWorldWidth: 0.62,
    cutoutMode: 'none',
    slotMode: 'none',
    expectedScreens: 0,
    writable: true,
    stiffness: 'paper',
    defaultPin: 'brass',
    defaultCurl: 0.52,
  },

  // =========================================================================
  // 4. ستكر (WAX SEALS, ORNATE LABELS & DECORATIVE FRAMES)
  // =========================================================================
  {
    id: 'eph_wax_heart',
    label: 'ختم شمعي قلب وردي',
    subtitle: 'ختم ثلاثي الأبعاد لامع للتثبيت',
    category: 'stickers',
    src: '/assets/aistudio/4918ec2f0029f7115e90f50b81b49a1d_70c40bf6.jpg',
    aspect: 1.0,
    defaultWorldWidth: 0.24,
    cutoutMode: 'white_border',
    slotMode: 'none',
    expectedScreens: 0,
    stiffness: 'rigid',
    defaultPin: 'none',
    defaultCurl: 0,
  },
  {
    id: 'eph_label_royal_cream',
    label: 'ملصق ملكي مذهب',
    subtitle: 'بطاقة زخرفية كريمية للغلاف',
    category: 'stickers',
    src: '/assets/aistudio/4100330f958a75f3b94ee3503f6b3e2b_223bb905.jpg',
    aspect: 1.0,
    defaultWorldWidth: 0.46,
    cutoutMode: 'checkerboard_border',
    slotMode: 'none',
    expectedScreens: 0,
    writable: true,
    stiffness: 'paper',
    defaultPin: 'none',
    defaultCurl: 0.2,
  },
  {
    id: 'eph_label_kraft_ornate',
    label: 'ملصق عنوان كرافت',
    subtitle: 'مثالي لأغلفة الدفاتر والصفحات',
    category: 'stickers',
    src: '/assets/aistudio/d249b776f1c5e9914ef4322da0199b44_2977106f.jpg',
    aspect: 1199 / 695,
    defaultWorldWidth: 0.48,
    cutoutMode: 'white_border',
    slotMode: 'none',
    expectedScreens: 0,
    writable: true,
    stiffness: 'paper',
    defaultPin: 'none',
    defaultCurl: 0.22,
  },
  {
    id: 'eph_label_duo_banners',
    label: 'شريطان عنونة عتيقان',
    subtitle: 'ملصقان مستطيلان للأغلفة',
    category: 'stickers',
    src: '/assets/aistudio/1956b61c7e8b64cafcea1c14c6d74e1e_c33f58d3.jpg',
    aspect: 454 / 340,
    defaultWorldWidth: 0.48,
    cutoutMode: 'white_border',
    slotMode: 'none',
    expectedScreens: 0,
    stiffness: 'paper',
    defaultPin: 'none',
    defaultCurl: 0.25,
  },
  {
    id: 'eph_frame_pink_hearts',
    label: 'إطار قلوب ونجوم وردي',
    subtitle: 'إطار مرسوم بفتحة للصور أو الكتابة',
    category: 'stickers',
    src: '/assets/aistudio/8b3c19a057c0b1c89622293c636689ef_6d524d26.jpg',
    aspect: 1200 / 1598,
    defaultWorldWidth: 0.56,
    cutoutMode: 'none',
    slotMode: 'open_frame',
    expectedScreens: 1,
    stiffness: 'paper',
    defaultPin: 'crimson',
    defaultCurl: 0.48,
  },
  {
    id: 'eph_frame_starburst',
    label: 'إطار نجوم كريمي',
    subtitle: 'حواف مزخرفة بفتحة وسطية',
    category: 'stickers',
    src: '/assets/aistudio/281712607ea323fe9833b0354034b042_e8c1b26f.jpg',
    aspect: 574 / 764,
    defaultWorldWidth: 0.54,
    cutoutMode: 'white_border',
    slotMode: 'open_frame',
    expectedScreens: 1,
    stiffness: 'paper',
    defaultPin: 'brass',
    defaultCurl: 0.46,
  },
];

export function getEphemeraAsset(assetId: string): EphemeraAssetDef | undefined {
  return EPHEMERA_CATALOG.find((a) => a.id === assetId) ?? INK_ASSETS.get(assetId);
}

/**
 * Ink layers: what is drawn and written in edit mode (القلم، الفرشاة، النص) is kept as a picture of its own and
 * stuck on the page or cover like any other ephemera, so it lies on the paper in 3D. Each one is a dynamic asset kept
 * in this browser; they are not listed in «إضافة».
 */
const INK_KEY = 'sahifa-ink-assets-v1';
const INK_ASSETS = new Map<string, EphemeraAssetDef>();
try {
  const saved = JSON.parse(localStorage.getItem(INK_KEY) || '[]') as EphemeraAssetDef[];
  saved.forEach((d) => INK_ASSETS.set(d.id, d));
} catch {
  /* storage unavailable */
}
export function registerInkAsset(src: string, aspect: number, worldWidth: number, label: string): EphemeraAssetDef {
  const def: EphemeraAssetDef = {
    id: `ink_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    label,
    subtitle: 'رسم ونص من وضع التحرير',
    category: 'paper',
    src,
    aspect,
    defaultWorldWidth: worldWidth,
    cutoutMode: 'none',
    slotMode: 'none',
    expectedScreens: 0,
    stiffness: 'paper',
    defaultPin: 'none',
    defaultCurl: 0,
  };
  INK_ASSETS.set(def.id, def);
  localStorage.setItem(INK_KEY, JSON.stringify([...INK_ASSETS.values()]));   // throws when storage is full
  return def;
}

/**
 * Curated initial studio placement:
 * - On the corkboard («على السبورة»): Triple Polaroid strip, tilted dual-tape Polaroid, ruled punched note, vintage stamp card, vertical taped Polaroid & pink wax heart seal!
 * - On the notebooks & paper («وشوي على الدفاتر والورق»): Royal label on Khatma journal cover, pink wax heart seal on Cowhide cover, classic Polaroid anchored on Brown Binder paper, and kraft label on Binder interior cover!
 */
export function createStarterEphemeraItems(): StudioEphemeraItem[] {
  return [
    // --- ON THE CORKBOARD («على السبورة») ---
    {
      id: 'eph_init_board_strip3',
      assetId: 'eph_polaroid_strip_3',
      label: 'شريط ٣ صور بولارويد',
      hostType: 'board',
      u: 0.64,
      v: 0.56,
      scale: 0.94,
      rotation: -0.045,
      curlStrength: 0.42,
      pinStyle: 'brass',
      slotPhotos: {},
    },
    {
      id: 'eph_init_board_tilted',
      assetId: 'eph_polaroid_tilted_tape',
      label: 'بولارويد مائل بشريطين',
      hostType: 'board',
      u: -0.78,
      v: 0.24,
      scale: 0.98,
      rotation: 0.06,
      curlStrength: 0.48,
      pinStyle: 'none',
      slotPhotos: {},
    },
    {
      id: 'eph_init_board_ruled_note',
      assetId: 'eph_note_ruled_punched',
      label: 'ملاحظة مسطّرة مثقّبة',
      hostType: 'board',
      u: -0.74,
      v: -0.46,
      scale: 0.96,
      rotation: -0.05,
      curlStrength: 0.46,
      pinStyle: 'none',
      noteText: 'خطة الأسبوع\n· مراجعة الورد\n· تدوين الأفكار',
      slotPhotos: {},
    },
    {
      id: 'eph_init_board_stamp',
      assetId: 'eph_stamp_card',
      label: 'بطاقة طابع كرافت',
      hostType: 'board',
      u: 0.78,
      v: -0.44,
      scale: 0.9,
      rotation: 0.05,
      curlStrength: 0.52,
      pinStyle: 'crimson',
      slotPhotos: {},
    },
    {
      id: 'eph_init_board_seal',
      assetId: 'eph_wax_heart',
      label: 'ختم شمعي قلب وردي',
      hostType: 'board',
      u: 0.58,
      v: -0.18,
      scale: 0.85,
      rotation: -0.12,
      curlStrength: 0,
      pinStyle: 'none',
      slotPhotos: {},
    },

    // --- ON THE NOTEBOOKS & PAPER («وشوي على الدفاتر والورق») ---
    {
      id: 'eph_init_book_label',
      assetId: 'eph_label_royal_cream',
      label: 'ملصق ملكي مذهب',
      hostType: 'book_cover',
      hostBookId: 'book_khatma',
      u: 0.0,
      v: -0.14,
      scale: 0.92,
      rotation: 0.0,
      curlStrength: 0.18,
      pinStyle: 'none',
      noteText: 'ختمة الشهر',
      slotPhotos: {},
    },
    {
      id: 'eph_init_cowhide_seal',
      assetId: 'eph_wax_heart',
      label: 'ختم شمعي قلب وردي',
      hostType: 'book_cover',
      hostBookId: 'book_cowhide',
      u: 0.36,
      v: 0.42,
      scale: 0.86,
      rotation: 0.16,
      curlStrength: 0,
      pinStyle: 'none',
      slotPhotos: {},
    },
    {
      id: 'eph_init_binder_polaroid',
      assetId: 'eph_polaroid_classic',
      label: 'بولارويد كلاسيكي نقي',
      hostType: 'binder_page',
      sheetNumber: 1,
      u: 0.46,
      v: 0.36,
      scale: 0.62,
      rotation: -0.09,
      curlStrength: 0.44,
      pinStyle: 'none',
      slotPhotos: {},
    },
    {
      id: 'eph_init_binder_kraft',
      assetId: 'eph_label_kraft_ornate',
      label: 'ملصق عنوان كرافت',
      hostType: 'binder_cover',
      u: 0.04,
      v: 0.44,
      scale: 0.72,
      rotation: 0.03,
      curlStrength: 0.2,
      pinStyle: 'none',
      slotPhotos: {},
    },
  ];
}
