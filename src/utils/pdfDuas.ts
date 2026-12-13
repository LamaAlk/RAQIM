import { DuaStylePreferences } from '../types';

export interface DuaFrameSpec {
  id: 'embroidery' | 'watercolor';
  label: string;
  imageUrl: string;
  paperHex: string;
  textColor: string;
  mutedColor: string;
  pillBg: string;
  safeInset: {
    top: string;
    bottom: string;
    left: string;
    right: string;
  };
}



export const DEFAULT_DUA_PREFERENCES: DuaStylePreferences = {
  backgroundMode: 'alternate',
  backgroundColor: '#FFFFFF',
  selectedBackgrounds: ['color:#FFFFFF', 'frame:embroidery'],
  canvasBackgroundColor: 'auto',
  fontColor: 'auto',
  fontFamily: "'Amiri', serif",
  fontSize: 15,
  textDarkness: 0.75,
};

export interface DuaBgSwatch {
  id: string;
  label: string;
  hex: string;
}

export interface DuaFontOption {
  id: string;
  label: string;
  sample: string;
  cssValue: string;
}

export const DUA_FONT_OPTIONS: DuaFontOption[] = [
  {
    id: 'amiri',
    label: 'أميري',
    sample: 'اللَّهُمَّ',
    cssValue: "'Amiri', serif",
  },
  {
    id: 'amiri_quran',
    label: 'خط المصحف',
    sample: 'رَبَّنَا',
    cssValue: "'Amiri Quran', 'Amiri', serif",
  },
  {
    id: 'noto_naskh',
    label: 'النسخ',
    sample: 'يَا حَيُّ',
    cssValue: "'Noto Naskh Arabic', serif",
  },
  {
    id: 'cairo',
    label: 'القاهرة',
    sample: 'يَا قَيُّومُ',
    cssValue: "'Cairo', sans-serif",
  },
  {
    id: 'tajawal',
    label: 'تجول',
    sample: 'يَا وَدُودُ',
    cssValue: "'Tajawal', sans-serif",
  },
  {
    id: 'alexandria',
    label: 'الإسكندرية',
    sample: 'يَا رَزَّاقُ',
    cssValue: "'Alexandria', sans-serif",
  },
  {
    id: 'reem_kufi',
    label: 'ريم كوفي',
    sample: 'سُبْحَانَكَ',
    cssValue: "'Reem Kufi', sans-serif",
  },
];

