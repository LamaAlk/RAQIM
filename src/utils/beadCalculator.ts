// Quran & Wird Bead Calculation Engine based on total character count with repetition

export interface BeadCalculationResult {
  id: string;
  name: string;
  text: string;
  repeatCount: number;
  baseCharacters: number;
  totalCharacters: number;
  beadCount: 1 | 2 | 3;
  tierName: 'كبير' | 'وسط' | 'صغير';
  tierDescription: string;
  formulaText: string;
  isBaqarahEquivalent: boolean;
}

// Clean Arabic text by removing tashkeel, spaces, digits, and punctuation to count pure Arabic letters
export function countArabicLetters(text: string): number {
  if (!text) return 0;
  // Arabic tashkeel unicode range: \u064B to \u065F and \u0670 (dagger alif)
  const cleaned = text
    .replace(/[\u064B-\u065F\u0670]/g, '') // remove harakat/tashkeel
    .replace(/[^\u0621-\u064A\u0671-\u06D3]/g, ''); // keep only Arabic letters
  return cleaned.length;
}

// Known baseline letter counts for standard Adhkar
export const KNOWN_DHIKR_BASE_LETTERS: Record<string, { text: string; letters: number }> = {
  'الاستغفار': { text: 'أستغفر الله', letters: 10 },
  'الإخلاص': { text: 'قل هو الله أحد الله الصمد لم يلد ولم يولد ولم يكن له كفوا أحد', letters: 47 },
  'الفاتحة': { text: 'الحمد لله رب العالمين الرحمن الرحيم مالك يوم الدين إياك نعبد وإياك نستعين اهدنا الصراط المستقيم صراط الذين أنعمت عليهم غير المغضوب عليهم ولا الضالين', letters: 124 },
  'البقرة': { text: 'سورة البقرة كاملة', letters: 25613 },
  'التسبيح': { text: 'سبحان الله وبحمده سبحان الله العظيم', letters: 30 },
  'الحوقلة': { text: 'لا حول ولا قوة إلا بالله العلي العظيم', letters: 30 },
  'الصلاة على النبي': { text: 'اللهم صل وسلم على نبينا محمد', letters: 26 },
  'التهليل': { text: 'لا إله إلا الله وحده لا شريك له له الملك وله الحمد وهو على كل شيء قدير', letters: 55 },
  'سبحان الله': { text: 'سبحان الله', letters: 8 },
  'الحمد لله': { text: 'الحمد لله', letters: 8 },
  'الله أكبر': { text: 'الله أكبر', letters: 7 },
};

export interface WirdRowConfig {
  id: string;
  name: string;
  text?: string;
  group?: string;
  defaultRepeat: number;
  defaultBeads: 1 | 2 | 3;
  rowSpan: number;
  surahNumber?: number;
  description: string;
  baseCharacters?: number;
  totalCharacters?: number;
  inRosary?: boolean;
}

export type XAxisViewMode = 'weekly' | 'monthly' | 'custom';

export interface RosaryDayColumn {
  id: string; // date string or unique day id
  label: string; // e.g. "الأحد" or "١٥ ربيع" or "أسبوع ١"
  subLabel?: string; // e.g. "25/9" or "١ - ٧"
  index: number;
  hasTassel?: boolean;
}

