import type {
  CoverMaterial,
  DailyTimeBlock,
  DeskWoodTone,
  PaperPattern,
  PlanAccentColor,
  SahifaBook,
  SahifaState,
  WallCardColor,
} from '../types/sahifa';

export const COVER_MATERIAL_HEX: Record<
  CoverMaterial,
  { base: string; spine: string; foil: string; text: string; roughness: number }
> = {
  fawn: { base: '#C7AD8B', spine: '#A68A64', foil: '#5E462A', text: '#2D2114', roughness: 0.78 },
  leather: { base: '#7A4B2E', spine: '#5A341D', foil: '#D9B675', text: '#FAF3EA', roughness: 0.56 },
  obsidian: { base: '#252421', spine: '#171614', foil: '#D5B26B', text: '#EFECE4', roughness: 0.64 },
  damask: { base: '#1E4E38', spine: '#133626', foil: '#D8B56C', text: '#F3EFE6', roughness: 0.68 },
  rose: { base: '#B58985', spine: '#956A66', foil: '#4E2F2C', text: '#2B1B1A', roughness: 0.76 },
  linen: { base: '#E2DCCE', spine: '#CBC2B0', foil: '#6E5A3E', text: '#2A2620', roughness: 0.88 },
};

export const PLAN_ACCENT_HEX: Record<PlanAccentColor, string> = {
  emerald: '#1E5631',
  amber: '#9A6B2F',
  terracotta: '#964B32',
  slate: '#3D5266',
  plum: '#6A456B',
  teal: '#266368',
};

export const WALL_CARD_PALETTE: Record<
  WallCardColor,
  { label: string; bg: string; border: string; ink: string; accent: string }
> = {
  cream: { label: 'ورق كريمي', bg: '#FBF7EE', border: '#E2D8C3', ink: '#25211B', accent: '#1E5631' },
  sage: { label: 'أخضر هادئ', bg: '#EAF1EB', border: '#C7D8CA', ink: '#1B2D21', accent: '#1E5631' },
  sand: { label: 'رملي دافئ', bg: '#F4EBD9', border: '#DFCEAF', ink: '#322618', accent: '#9A6B2F' },
  blush: { label: 'وردي خافت', bg: '#F5EAE8', border: '#DFC7C3', ink: '#33201E', accent: '#964B32' },
};

export const DESK_WOOD_PALETTE: Record<
  DeskWoodTone,
  { label: string; base: string; grainDark: string; grainLight: string; edge: string }
> = {
  oak: {
    label: 'صنوبر عسلي',
    base: '#D9BC94',
    grainDark: '#9A7248',
    grainLight: '#EDD8B8',
    edge: '#8C643C',
  },
  walnut: {
    label: 'جوز دافئ',
    base: '#6E4A30',
    grainDark: '#472B18',
    grainLight: '#8E6444',
    edge: '#422817',
  },
  ash: {
    label: 'خشب فاتح',
    base: '#E2D4BE',
    grainDark: '#BA9F7B',
    grainLight: '#F1E8D8',
    edge: '#A98E6B',
  },
};

export const COVER_MATERIALS: Record<
  CoverMaterial,
  { label: string; bg: string; spine: string; text: string; border: string }
> = {
  fawn: {
    label: 'غزال',
    bg: 'bg-[#C7AD8B]',
    spine: 'bg-[#A68A64]',
    text: 'text-[#2D2114]',
    border: 'border-[#B29570]',
  },
  leather: {
    label: 'بقري',
    bg: 'bg-[#7A4B2E]',
    spine: 'bg-[#5B351E]',
    text: 'text-[#FAF3EA]',
    border: 'border-[#653C23]',
  },
  obsidian: {
    label: 'داكن',
    bg: 'bg-[#262522]',
    spine: 'bg-[#171614]',
    text: 'text-[#EFECE4]',
    border: 'border-[#3A3833]',
  },
  damask: {
    label: 'دمشقي',
    bg: 'bg-[#214E3A]',
    spine: 'bg-[#163829]',
    text: 'text-[#F3EFE6]',
    border: 'border-[#2D624A]',
  },
  rose: {
    label: 'وردي',
    bg: 'bg-[#B78B87]',
    spine: 'bg-[#996D69]',
    text: 'text-[#2B1B1A]',
    border: 'border-[#A37672]',
  },
  linen: {
    label: 'كتان',
    bg: 'bg-[#E3DDD0]',
    spine: 'bg-[#CFC6B4]',
    text: 'text-[#2A2620]',
    border: 'border-[#D1C8B7]',
  },
};

export const PAPER_PATTERNS: Record<PaperPattern, { label: string; className: string }> = {
  ruled: { label: 'مسطّر', className: 'paper-ruled' },
  dotted: { label: 'منقّط', className: 'paper-dotted' },
  grid: { label: 'مربع', className: 'paper-grid' },
  parchment: { label: 'رقّ', className: 'paper-parchment' },
  blank: { label: 'سادة', className: '' },
};

export const PLAN_ACCENT_COLORS: Record<
  PlanAccentColor,
  { label: string; bar: string; soft: string; text: string; dot: string }
> = {
  emerald: {
    label: 'زمردي',
    bar: 'bg-[#1E5631] text-white dark:bg-[#4F9D6F] dark:text-[#0F1611]',
    soft: 'bg-[#1E5631]/12 text-[#1E5631] dark:bg-[#4F9D6F]/18 dark:text-[#96DDB2]',
    text: 'text-[#1E5631] dark:text-[#78C79B]',
    dot: 'bg-[#1E5631] dark:bg-[#52A677]',
  },
  amber: {
    label: 'عنبر',
    bar: 'bg-[#9A6B2F] text-white dark:bg-[#CCA05D] dark:text-[#18130B]',
    soft: 'bg-[#9A6B2F]/14 text-[#7D5521] dark:bg-[#CCA05D]/18 dark:text-[#E5C48D]',
    text: 'text-[#8B6027] dark:text-[#D8B276]',
    dot: 'bg-[#9A6B2F] dark:bg-[#CCA05D]',
  },
  terracotta: {
    label: 'طيني',
    bar: 'bg-[#964B32] text-white dark:bg-[#CF7D61] dark:text-[#1A100D]',
    soft: 'bg-[#964B32]/14 text-[#803D27] dark:bg-[#CF7D61]/18 dark:text-[#E8A992]',
    text: 'text-[#964B32] dark:text-[#DF967D]',
    dot: 'bg-[#964B32] dark:bg-[#CF7D61]',
  },
  slate: {
    label: 'رمادي أزرق',
    bar: 'bg-[#3D5266] text-white dark:bg-[#7A9BB8] dark:text-[#0E1419]',
    soft: 'bg-[#3D5266]/14 text-[#304254] dark:bg-[#7A9BB8]/18 dark:text-[#ACC5DC]',
    text: 'text-[#3D5266] dark:text-[#8FB0CD]',
    dot: 'bg-[#3D5266] dark:bg-[#7A9BB8]',
  },
  plum: {
    label: 'برقوقي',
    bar: 'bg-[#6A456B] text-white dark:bg-[#A981AB] dark:text-[#181018]',
    soft: 'bg-[#6A456B]/14 text-[#59385A] dark:bg-[#A981AB]/18 dark:text-[#CEB1CF]',
    text: 'text-[#6A456B] dark:text-[#BA94BC]',
    dot: 'bg-[#6A456B] dark:bg-[#A981AB]',
  },
  teal: {
    label: 'فيروزي داكن',
    bar: 'bg-[#266368] text-white dark:bg-[#5DA7AD] dark:text-[#0C1718]',
    soft: 'bg-[#266368]/14 text-[#1E5054] dark:bg-[#5DA7AD]/18 dark:text-[#98D2D6]',
    text: 'text-[#266368] dark:text-[#7AC0C5]',
    dot: 'bg-[#266368] dark:bg-[#5DA7AD]',
  },
};

export interface PresetStickerDef {
  key: string;
  label: string;
  svg: string;
}

// Bespoke tactile editorial SVG planner stamps & stickers (zero emojis, museum-grade ink/gold/sage aesthetic)
export const PRESET_STICKERS: PresetStickerDef[] = [
  {
    key: 'crescent',
    label: 'هلال',
    svg: `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="40" cy="40" r="34" fill="#F4EDE0" stroke="#C5A572" stroke-width="2"/><path d="M46 21C35.5 23.2 28 32.5 28 43.2C28 54.8 37.4 64 49 64C53.2 64 57.1 62.7 60.3 60.5C50.7 60.8 42.8 53.2 42.8 43.5C42.8 34.4 49.4 26.8 58 25.4C54.5 22.4 50.5 20.6 46 21Z" fill="#1E5631"/><circle cx="52" cy="31" r="2.6" fill="#C5A572"/></svg>`,
  },
  {
    key: 'star_seal',
    label: 'ختم إنجاز',
    svg: `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M40 7L49 20L65 18L63 34L75 44L63 54L65 70L49 68L40 77L31 68L15 70L17 54L5 44L17 34L15 18L31 20L40 7Z" fill="#E8DFCE" stroke="#8B6F47" stroke-width="2"/><path d="M29 43L36.5 50.5L52 34" stroke="#1E5631" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  },
  {
    key: 'olive_branch',
    label: 'غصن سكينة',
    svg: `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M18 64C30 48 44 34 62 18" stroke="#6E5A3E" stroke-width="2.5" stroke-linecap="round"/><ellipse cx="34" cy="42" rx="10" ry="5" transform="rotate(-35 34 42)" fill="#4F8A64"/><ellipse cx="47" cy="48" rx="10" ry="5" transform="rotate(20 47 48)" fill="#2D6A45"/><ellipse cx="49" cy="27" rx="9" ry="4.5" transform="rotate(-40 49 27)" fill="#6FA582"/><ellipse cx="60" cy="34" rx="8" ry="4" transform="rotate(15 60 34)" fill="#4F8A64"/></svg>`,
  },
  {
    key: 'coffee_cup',
    label: 'جلسة تركيز',
    svg: `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="18" y="32" width="36" height="28" rx="8" fill="#8B5A3C" stroke="#5E3A24" stroke-width="2"/><path d="M54 38H59C62.5 38 65 40.5 65 44C65 47.5 62.5 50 59 50H54" stroke="#5E3A24" stroke-width="3" stroke-linecap="round"/><path d="M28 24C28 20 32 19 32 15M39 24C39 20 43 19 43 15" stroke="#B59268" stroke-width="2.5" stroke-linecap="round"/><line x1="14" y1="64" x2="60" y2="64" stroke="#5E3A24" stroke-width="2.5" stroke-linecap="round"/></svg>`,
  },
  {
    key: 'book_mark',
    label: 'قراءة وورد',
    svg: `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M16 20C26 20 34 23 40 28C46 23 54 20 64 20V58C54 58 46 61 40 66C34 61 26 58 16 58V20Z" fill="#FAF6EE" stroke="#1E5631" stroke-width="2.5" stroke-linejoin="round"/><line x1="40" y1="28" x2="40" y2="66" stroke="#1E5631" stroke-width="2"/><path d="M50 21V39L54.5 35.5L59 39V21" fill="#C5A572"/></svg>`,
  },
  {
    key: 'sun_morning',
    label: 'إشراقة',
    svg: `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="40" cy="40" r="15" fill="#D8A754" stroke="#A67628" stroke-width="2"/><path d="M40 12V19M40 61V68M12 40H19M61 40H68M20 20L25 25M55 55L60 60M60 20L55 25M25 55L20 60" stroke="#C5913D" stroke-width="2.8" stroke-linecap="round"/></svg>`,
  },
  {
    key: 'washi_note',
    label: 'شريط ملاحظة',
    svg: `<svg viewBox="0 0 110 44" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M6 6L104 4L100 38L4 40L6 6Z" fill="#E8D8B9" fill-opacity="0.92" stroke="#C4AC82" stroke-width="1.5"/><line x1="20" y1="18" x2="88" y2="17" stroke="#8C734B" stroke-width="1.5" stroke-dasharray="4 4"/><line x1="20" y1="27" x2="72" y2="26.5" stroke="#8C734B" stroke-width="1.5" stroke-dasharray="4 4"/></svg>`,
  },
  {
    key: 'heart_warm',
    label: 'امتنان',
    svg: `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M40 64C40 64 16 49 16 32C16 23.5 22.5 18 29.5 18C34.4 18 38.2 20.8 40 24.5C41.8 20.8 45.6 18 50.5 18C57.5 18 64 23.5 64 32C64 49 40 64 40 64Z" fill="#C27B74" stroke="#8E4E48" stroke-width="2"/></svg>`,
  },
];

export const CITIES_PRAYER_HOURS: Record<
  string,
  { fajr: number; dhuhr: number; asr: number; maghrib: number; isha: number }
> = {
  الرياض: { fajr: 5, dhuhr: 12, asr: 15.25, maghrib: 17.5, isha: 19 },
  مكة: { fajr: 5.5, dhuhr: 12.5, asr: 15.75, maghrib: 18, isha: 19.5 },
  المدينة: { fajr: 5.5, dhuhr: 12.5, asr: 15.75, maghrib: 18, isha: 19.5 },
  جدة: { fajr: 5.5, dhuhr: 12.5, asr: 15.75, maghrib: 18, isha: 19.5 },
  الدمام: { fajr: 4.75, dhuhr: 11.75, asr: 15, maghrib: 17.25, isha: 18.75 },
  القاهرة: { fajr: 5.25, dhuhr: 12, asr: 15, maghrib: 17.25, isha: 18.75 },
};

export function getTodayIso(): string {
  const now = new Date();
  return dateToIso(now);
}

export function dateToIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isoToDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDaysIso(iso: string, delta: number): string {
  const dt = isoToDate(iso);
  dt.setDate(dt.getDate() + delta);
  return dateToIso(dt);
}

export function diffDaysIso(startIso: string, targetIso: string): number {
  const a = isoToDate(startIso);
  const b = isoToDate(targetIso);
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((b.getTime() - a.getTime()) / msPerDay);
}

export function formatSahifaDate(date: Date = new Date()): {
  hijri: string;
  gregorian: string;
  weekday: string;
  iso: string;
  monthKey: string;
} {
  const iso = dateToIso(date);
  let hijri = '';
  try {
    hijri = date.toLocaleDateString('ar-SA-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    hijri = date.toLocaleDateString('ar-SA', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  const gregorian = date.toLocaleDateString('ar-SA', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const weekday = date.toLocaleDateString('ar-SA', { weekday: 'long' });
  return { hijri, gregorian, weekday, iso, monthKey: iso.slice(0, 7) };
}

export function formatHourAr(hourDecimal: number): string {
  const h = Math.floor(hourDecimal) % 24;
  const m = Math.round((hourDecimal - Math.floor(hourDecimal)) * 60);
  const period = h < 12 ? 'ص' : 'م';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function buildDefaultDailyBlocks(city: string): DailyTimeBlock[] {
  const p = CITIES_PRAYER_HOURS[city] || CITIES_PRAYER_HOURS['الرياض'];
  return [
    { id: 'blk_fajr', title: 'صلاة الفجر وأذكار الصباح', startHour: p.fajr, durationHours: 0.75, kind: 'prayer' },
    { id: 'blk_work_am', title: 'العمل الصباحي', startHour: 8.5, durationHours: 3.5, kind: 'busy' },
    { id: 'blk_dhuhr', title: 'صلاة الظهر', startHour: p.dhuhr, durationHours: 0.5, kind: 'prayer' },
    { id: 'blk_avail_1', title: 'فترة متاحة للتوثيق والقراءة', startHour: 13.5, durationHours: 1.5, kind: 'available' },
    { id: 'blk_asr', title: 'صلاة العصر وأذكار المساء', startHour: p.asr, durationHours: 0.75, kind: 'prayer' },
    { id: 'blk_maghrib', title: 'صلاة المغرب', startHour: p.maghrib, durationHours: 0.5, kind: 'prayer' },
    { id: 'blk_isha', title: 'صلاة العشاء والوتر', startHour: p.isha, durationHours: 0.75, kind: 'prayer' },
    { id: 'blk_avail_2', title: 'جلسة مسائية هادئة للدفتر', startHour: 20.5, durationHours: 1.5, kind: 'available' },
  ];
}

export const MAX_DESK_BOOKS = 3;

export function createInitialSahifaState(): SahifaState {
  const today = getTodayIso();
  const monthStart = `${today.slice(0, 7)}-01`;
  const twoDaysAgo = addDaysIso(today, -2);
  const fiveDaysAgo = addDaysIso(today, -5);

  const starterBooks: SahifaBook[] = [
    {
      id: 'book_khatma',
      name: 'دفتر الختمة الشهرية',
      subtitle: 'جزء يومياً بسكينة وتدبّر',
      startDate: monthStart,
      durationDays: 30,
      dailyHours: 1,
      recurrence: 'daily',
      coverMaterial: 'damask',
      paperPattern: 'parchment',
      accentColor: 'emerald',
      hashtags: ['#ختمة', '#تلاوة', '#تدبر'],
      activeOnCalendar: true,
      tasks: [
        { id: 'tk_1', title: 'قراءة الورد اليومي (٢٠ صفحة)', taskType: 'khatma', dailyTarget: '٢٠ ص' },
        { id: 'tk_2', title: 'تدوين آية استوقفتني اليوم', taskType: 'task', dailyTarget: 'آية واحدة' },
        { id: 'tk_3', title: 'مراجعة سورة الملك قبل النوم', taskType: 'surah', dailyTarget: 'سورة الملك' },
      ],
      pages: {
        1: {
          dayIndex: 1,
          dateIso: monthStart,
          note: 'بداية مباركة للختمة هذا الشهر — التركيز على القراءة الهادئة بعد صلاة الفجر.',
          completedTaskIds: ['tk_1', 'tk_2'],
        },
      },
    },
    {
      id: 'book_studio',
      name: 'استوديو التصميم',
      subtitle: 'من الفكرة إلى الأثر',
      startDate: fiveDaysAgo,
      durationDays: 14,
      dailyHours: 3,
      recurrence: 'daily',
      coverMaterial: 'fawn',
      paperPattern: 'dotted',
      accentColor: 'amber',
      hashtags: ['#توثيق', '#تصميم', '#مشروع'],
      activeOnCalendar: true,
      tasks: [
        { id: 'st_1', title: 'توثيق وإنجاز يومي', taskType: 'task', dailyTarget: '٣ ساعات' },
        { id: 'st_2', title: 'مراجعة المسودة وتنسيق التفاصيل', taskType: 'task', dailyTarget: 'مراجعة' },
      ],
      pages: {
        1: {
          dayIndex: 1,
          dateIso: fiveDaysAgo,
          note: 'رسم الهيكل الأولي وتحديد لوحة الألوان الهادئة وتوزيع المساحات.',
          completedTaskIds: ['st_1'],
        },
      },
    },
    {
      id: 'book_tahsin',
      name: 'دفتر التحصين والأوراد',
      subtitle: 'أذكار الصباح والمساء والاستغفار',
      startDate: twoDaysAgo,
      durationDays: 21,
      dailyHours: 0.5,
      recurrence: 'daily',
      coverMaterial: 'linen',
      paperPattern: 'ruled',
      accentColor: 'teal',
      hashtags: ['#تحصين', '#أذكار', '#سكينة'],
      activeOnCalendar: true,
      tasks: [
        { id: 'th_1', title: 'أذكار الصباح كاملة', taskType: 'habit', dailyTarget: 'بعد الفجر' },
        { id: 'th_2', title: 'أذكار المساء كاملة', taskType: 'habit', dailyTarget: 'بعد العصر' },
        { id: 'th_3', title: 'ورد الاستغفار (١٠٠ مرة)', taskType: 'habit', dailyTarget: '١٠٠' },
      ],
      pages: {},
    },
    {
      id: 'book_cowhide',
      name: 'دفتر الفرو البقري',
      subtitle: 'A6 · ١٠٠ ورقة قطنية',
      startDate: today,
      durationDays: 100,
      dailyHours: 1,
      recurrence: 'daily',
      coverMaterial: 'leather',
      paperPattern: 'ruled',
      accentColor: 'amber',
      journalLayout: 'band_wrap',
      journalSize: 'A6',
      leatherSkin: 'pony_cowhide',
      sheetCount: 100,
      hashtags: ['#تأملات', '#فرو'],
      activeOnCalendar: false,
      tasks: [],
      pages: {},
    },
    {
      id: 'book_zebra',
      name: 'دفتر الزيبرا',
      subtitle: 'A6 · ١٠٠ ورقة قطنية',
      startDate: today,
      durationDays: 100,
      dailyHours: 1,
      recurrence: 'daily',
      coverMaterial: 'obsidian',
      paperPattern: 'ruled',
      accentColor: 'slate',
      journalLayout: 'band_wrap',
      journalSize: 'A6',
      leatherSkin: 'pony_zebra',
      sheetCount: 100,
      hashtags: ['#أفكار', '#ملاحظات'],
      activeOnCalendar: false,
      tasks: [],
      pages: {},
    },
    {
      id: 'book_dalmatian',
      name: 'دفتر الفرو المنقط',
      subtitle: 'A6 · ١٠٠ ورقة قطنية',
      startDate: today,
      durationDays: 100,
      dailyHours: 1,
      recurrence: 'daily',
      coverMaterial: 'linen',
      paperPattern: 'ruled',
      accentColor: 'terracotta',
      journalLayout: 'band_wrap',
      journalSize: 'A6',
      leatherSkin: 'pony_dalmatian',
      sheetCount: 100,
      hashtags: ['#يوميات', '#مسودات'],
      activeOnCalendar: false,
      tasks: [],
      pages: {},
    },
  ];

  return {
    books: starterBooks,
    deskBookIds: ['book_khatma', 'book_cowhide', 'book_dalmatian'],
    stickers: [
      {
        id: 'stk_init_1',
        stickerKey: 'olive_branch',
        label: 'غصن سكينة',
        monthKey: today.slice(0, 7),
        xPct: 3,
        yPct: 4,
        sizePx: 64,
        rotationDeg: -8,
        locked: false,
      },
    ],
    customStickerLibrary: [],
    dayNotes: {
      [today]: {
        dateIso: today,
        text: 'يوم هادئ للإنجاز والتوثيق في الصحيفة.',
        completedBlocks: ['blk_fajr'],
        tahsinMorning: true,
        tahsinEvening: false,
      },
    },
    dailyBlocks: {},
    wallCards: [
      {
        id: 'card_niyyah',
        title: 'نية الشهر',
        body: 'الإتقان في القليل الدائم، والسكينة في بداية كل صباح مع ورد التلاوة.',
        color: 'cream',
        x: 0.56,
        y: 0.34,
        rotation: 0.04,
        pinColor: 'emerald',
      },
      {
        id: 'card_focus',
        title: 'أولوية الأسبوع',
        body: 'إنهاء مسودة الاستوديو وتوثيق ٧ أيام متتالية في دفتر الختمة.',
        color: 'sand',
        x: -0.02,
        y: 0.24,
        rotation: -0.03,
        pinColor: 'brass',
      },
      {
        id: 'card_quote',
        title: 'تأمل',
        body: 'ما كُتب بيدٍ هادئة بقي أثره في القلب طويلاً.',
        color: 'sage',
        x: -0.58,
        y: 0.32,
        rotation: 0.05,
        pinColor: 'crimson',
      },
      {
        id: 'card_reminder',
        title: 'مراجعة المساء',
        body: 'أذكار المساء · سورة الملك · تدوين نعمة واحدة قبل النوم.',
        color: 'blush',
        x: 0.28,
        y: -0.34,
        rotation: -0.04,
        pinColor: 'obsidian',
      },
    ],
    wallThreads: [
      {
        id: 'thr_1',
        fromCardId: 'card_niyyah',
        toCardId: 'card_focus',
        color: '#9F3A32',
      },
      {
        id: 'thr_2',
        fromCardId: 'card_focus',
        toCardId: 'card_quote',
        color: '#B68942',
      },
      {
        id: 'thr_3',
        fromCardId: 'card_focus',
        toCardId: 'card_reminder',
        color: '#2B6244',
      },
    ],
    preferences: {
      theme: 'light',
      calendarPaper: 'dotted',
      fontSize: 'md',
      city: 'الرياض',
      showStickers: true,
      showPrayerBlocks: true,
      lightingPreset: 'morning',
      deskWoodTone: 'oak',
      lampOn: false,
    },
  };
}
