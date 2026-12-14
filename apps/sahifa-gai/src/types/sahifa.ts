export type SahifaViewMode = 'monthly' | 'weekly' | 'daily' | 'yearly' | 'books';

export type CoverMaterial = 'fawn' | 'leather' | 'obsidian' | 'damask' | 'rose' | 'linen';
export type PaperPattern = 'ruled' | 'dotted' | 'grid' | 'parchment' | 'blank';
export type PlanAccentColor = 'emerald' | 'amber' | 'terracotta' | 'slate' | 'plum' | 'teal';
export type JournalLayoutType = 'band_wrap' | 'trifold_wrap' | 'tab_buckle';
export type JournalSizeCode = 'A5' | 'A6' | 'A7' | 'M5';
export type JournalLeatherSkin =
  | 'croc_oxblood'
  | 'espresso_supple'
  | 'hornback_cognac'
  | 'croc_forest'
  | 'obsidian_wrinkled'
  | 'pony_cowhide'
  | 'pony_zebra'
  | 'pony_dalmatian'
  | 'croc_cowhide_split';

export interface BookTask {
  id: string;
  title: string;
  taskType: 'task' | 'khatma' | 'surah' | 'habit';
  dailyTarget?: string;
}

export interface BookPageEntry {
  dayIndex: number; // 1..durationDays
  dateIso: string;
  note: string;
  completedTaskIds: string[];
  mood?: string;
  photoDataUrl?: string;
}

// مولد الكتب اللايت: a visitor's redesign of one of our book models
export type PaperBase = 'cream' | 'white' | 'cotton' | 'kraft' | 'parchment';
export interface BookSection {
  id: string;
  name: string;
  color: string;
  fromSheet: number; // the section starts on this sheet
}
export interface LiteBookDesign {
  coverColor?: string;   // a dye over the chosen hide
  coverImage?: string;   // an uploaded picture laid over the whole cover (back · spine · front), data URL
  coverRelief?: string;  // an uploaded relief (height) picture, data URL
  reliefTile?: number;   // how many times the relief repeats across the cover
  paperBase: PaperBase;  // layer 1 of the paper
  paperPattern: PaperPattern; // layer 2: the vector layer
  font: string;          // the notebook's typeface
  fontScale: number;     // 0.8 … 1.4
  sections: BookSection[];
}

export interface SahifaBook {
  id: string;
  name: string;
  subtitle: string;
  startDate: string; // YYYY-MM-DD
  durationDays: number;
  dailyHours: number;
  recurrence: 'daily' | 'weekly';
  coverMaterial: CoverMaterial;
  paperPattern: PaperPattern;
  accentColor: PlanAccentColor;
  journalLayout?: JournalLayoutType;
  journalSize?: JournalSizeCode;
  leatherSkin?: JournalLeatherSkin;
  sheetCount?: number;
  liteDesign?: LiteBookDesign;
  hashtags: string[];
  activeOnCalendar: boolean;
  tasks: BookTask[];
  pages: Record<number, BookPageEntry>; // keyed by dayIndex (1-based)
}

export interface PlacedSticker {
  id: string;
  stickerKey: string; // preset key or 'custom'
  label: string;
  customImageUrl?: string;
  monthKey: string; // YYYY-MM so stickers stick cleanly to their monthly spread (or 'global')
  xPct: number; // 0..90
  yPct: number; // 0..85
  sizePx: number; // 44..140
  rotationDeg: number; // -45..45
  locked: boolean;
}

export interface DailyTimeBlock {
  id: string;
  title: string;
  startHour: number; // 0..23.5
  durationHours: number; // 0.5..8
  kind: 'prayer' | 'busy' | 'available' | 'plan';
  bookId?: string;
  note?: string;
}

export interface DayQuickNote {
  dateIso: string;
  text: string;
  completedBlocks: string[];
  tahsinMorning?: boolean;
  tahsinEvening?: boolean;
}

export type StudioLightingPreset = 'morning' | 'golden' | 'evening';
export type DeskWoodTone = 'walnut' | 'oak' | 'ash';
export type CameraPresetId =
  | 'overview'
  | 'topdown'
  | 'calendar'
  | 'notebook'
  | 'board'
  | 'bookshelf'
  | 'lamp';
export type WallCardColor = 'cream' | 'sage' | 'sand' | 'blush';

export interface WallBoardCard {
  id: string;
  title: string;
  body: string;
  color: WallCardColor;
  x: number; // -1..1 normalized board X
  y: number; // -1..1 normalized board Y
  rotation: number; // radians, subtle tilt (-0.12..0.12)
  pinColor: 'brass' | 'crimson' | 'emerald' | 'obsidian';
}

export interface WallBoardThread {
  id: string;
  fromCardId: string;
  toCardId: string;
  color: string;
}

export interface SahifaPreferences {
  theme: 'light' | 'dark';
  calendarPaper: PaperPattern;
  fontSize: 'sm' | 'md' | 'lg';
  city: string;
  showStickers: boolean;
  showPrayerBlocks: boolean;
  lightingPreset: StudioLightingPreset;
  deskWoodTone: DeskWoodTone;
  lampOn: boolean;
}

export interface SahifaState {
  books: SahifaBook[];
  deskBookIds: string[];
  stickers: PlacedSticker[];
  customStickerLibrary: { id: string; label: string; imageUrl: string }[];
  dayNotes: Record<string, DayQuickNote>;
  dailyBlocks: Record<string, DailyTimeBlock[]>; // dateIso -> custom blocks (or 'default')
  wallCards: WallBoardCard[];
  wallThreads: WallBoardThread[];
  preferences: SahifaPreferences;
}
