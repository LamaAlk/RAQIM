/**
 * The public library, published by the admin:
 *   - public lists: verses, dhikr and duas
 *   - public notebook styles (saved style presets)
 *   - the sticker library
 *   - the default calendar / notebook look for brand-new accounts
 *
 * Every account receives new public items automatically (existing accounts too).
 * An item is added once: if the user deletes it, it is not added back.
 *
 * A brand-new account also starts with the basic plans (morning and evening adhkar,
 * a Quran khatma sized from the reading pace), all of which the user can edit.
 */
import { AppState, CommunitySticker, ProjectPlan, SavedAtelierPreset } from '../types';
import { createEmptyTemplateState } from '../utils/sampleWeekData';
import { timeStrToDecimalHour } from '../utils/cityPrayerTimes';

export interface SharedLibrary {
  version: 1;
  publishedAt: number;
  customLibraryVerses?: AppState['customLibraryVerses'];
  customLibraryDhikr?: AppState['customLibraryDhikr'];
  customDuas?: AppState['customDuas'];
  libraryDhikrTargets?: AppState['libraryDhikrTargets'];
  duaPreferences?: AppState['duaPreferences'];
  /** Default calendar / notebook look for new accounts. */
  calendarPreferences?: AppState['calendarPreferences'];
  /** Public notebook styles, offered to everyone. */
  notebookStyles?: SavedAtelierPreset[];
  stickers?: CommunitySticker[];
}

export function buildSharedLibrary(state: AppState, stickers: CommunitySticker[]): SharedLibrary {
  const prefs = state.calendarPreferences;
  let calPrefsWithoutPresets: AppState['calendarPreferences'] = undefined;
  if (prefs) {
    const copy = { ...prefs };
    delete copy.savedAtelierPresets;
    calPrefsWithoutPresets = copy;
  }
  return {
    version: 1,
    publishedAt: Date.now(),
    customLibraryVerses: state.customLibraryVerses || [],
    customLibraryDhikr: state.customLibraryDhikr || [],
    customDuas: state.customDuas || [],
    libraryDhikrTargets: state.libraryDhikrTargets,
    duaPreferences: state.duaPreferences,
    calendarPreferences: calPrefsWithoutPresets,
    notebookStyles: prefs?.savedAtelierPresets || [],
    stickers,
  };
}

export function parseSharedLibrary(json: string | null): SharedLibrary | null {
  if (!json) return null;
  try {
    const parsed = JSON.parse(json);
    return parsed && parsed.version === 1 ? (parsed as SharedLibrary) : null;
  } catch {
    return null;
  }
}

const seenKey = (kind: string, id: string) => `${kind}:${id}`;

/**
 * Adds the public lists and notebook styles this account hasn't received yet.
 * Returns null when there is nothing new.
 */
export function mergePublicLibrary(state: AppState, lib: SharedLibrary): AppState | null {
  const seen = new Set(state.publicLibrarySeen || []);
  let changed = false;

  function addNew<T extends { id: string }>(kind: string, mine: T[] | undefined, pub: T[] | undefined): T[] | undefined {
    if (!pub?.length) return mine;
    const have = new Set((mine || []).map((x) => x.id));
    const fresh = pub.filter((x) => !seen.has(seenKey(kind, x.id)) && !have.has(x.id));
    pub.forEach((x) => {
      if (!seen.has(seenKey(kind, x.id))) {
        seen.add(seenKey(kind, x.id));
        changed = true;
      }
    });
    if (!fresh.length) return mine;
    return [...(mine || []), ...fresh];
  }

  const customLibraryVerses = addNew('verse', state.customLibraryVerses, lib.customLibraryVerses);
  const customLibraryDhikr = addNew('dhikr', state.customLibraryDhikr, lib.customLibraryDhikr);
  const customDuas = addNew('dua', state.customDuas, lib.customDuas);
  const presets = addNew('style', state.calendarPreferences?.savedAtelierPresets, lib.notebookStyles);

  if (!changed) return null;
  let calendarPreferences = state.calendarPreferences;
  if (presets && presets !== state.calendarPreferences?.savedAtelierPresets) {
    calendarPreferences = { ...(state.calendarPreferences || {}), savedAtelierPresets: presets } as AppState['calendarPreferences'];
  }
  return {
    ...state,
    customLibraryVerses,
    customLibraryDhikr,
    customDuas,
    calendarPreferences,
    publicLibrarySeen: Array.from(seen),
  };
}

/** Public stickers this account doesn't have yet. */
export function newPublicStickers(mine: CommunitySticker[], lib: SharedLibrary): CommunitySticker[] {
  const have = new Set(mine.map((s) => s.id));
  return (lib.stickers || []).filter((s) => !have.has(s.id));
}

// ─────────────────────────────────────────────────────────────── basic plans

const DEFAULT_SECONDS_PER_PAGE = 60; // until there is reading history (604 pages ≈ 10 hours)
const KHATMA_DAYS = 30;

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * The basic plans every new account starts with. All of them are editable.
 * @param secondsPerPage the reader's average time per page (defaults to one minute)
 */
export function buildBasicPlans(state: AppState, secondsPerPage = DEFAULT_SECONDS_PER_PAGE): ProjectPlan[] {
  const today = new Date().toISOString().slice(0, 10);
  const fajr = state.timeConfig?.prayerWindows?.find((p) => p.name === 'fajr');
  const afterFajr = fajr ? Math.min(23, timeStrToDecimalHour(fajr.startTime) + 0.5) : 5.25;

  const totalHours = Math.round(((604 * secondsPerPage) / 3600) * 10) / 10;
  const khatmaDailyHours = Math.max(0.25, Math.round((totalHours / KHATMA_DAYS) * 4) / 4);

  const nb = (startHour: number, title: string): ProjectPlan['notebook'] => ({
    cover: 'cowhide',
    paperStyle: 'ruled',
    deskBg: 'taupe',
    spreads: [],
    timelineEntriesByDate: {},
    defaultStartHour: startHour,
    coverTitle: title,
  });

  const dhikrPlan = (id: string, name: string, startHour: number, color: ProjectPlan['colorTheme']): ProjectPlan => ({
    id,
    name,
    description: '10 دقائق يوميًا',
    projectCategory: 'daily_dhikr',
    recurrence: 'daily',
    durationDays: 365,
    dailyHours: 10 / 60,
    startDate: today,
    endDate: addDays(today, 364),
    isComplete: false,
    isActivated: true,
    colorTheme: color,
    tasks: [
      {
        id: `${id}_t1`,
        projectId: id,
        title: name,
        taskType: 'text',
        dailyTarget: 1,
        totalProjectTarget: 365,
        completedCount: 0,
        isDone: false,
      },
    ],
    notebook: nb(startHour, name),
  });

  return [
    dhikrPlan('basic_morning_adhkar', 'أذكار الصباح', 6, 'cream'),
    dhikrPlan('basic_evening_adhkar', 'أذكار المساء', 18, 'lavender'),
    {
      id: 'basic_khatma',
      name: 'ختمة القرآن',
      description: `الإجمالي ≈ ${totalHours} ساعات حسب متوسط قراءتك للصفحة (${Math.round(secondsPerPage)} ث)`,
      projectCategory: 'khatma',
      recurrence: 'daily',
      durationDays: KHATMA_DAYS,
      dailyHours: khatmaDailyHours,
      startPage: 1,
      currentPage: 1,
      targetPages: 604,
      startDate: today,
      endDate: addDays(today, KHATMA_DAYS - 1),
      isComplete: false,
      isActivated: true,
      colorTheme: 'mint',
      tasks: [
        {
          id: 'basic_khatma_t1',
          projectId: 'basic_khatma',
          title: 'ختمة القرآن',
          taskType: 'khatma',
          dailyTarget: Math.ceil(604 / KHATMA_DAYS),
          totalProjectTarget: 604,
          completedCount: 0,
          isDone: false,
        },
      ],
      notebook: nb(afterFajr, 'ختمة القرآن'),
    },
  ];
}

/** A clean start for a new account: the basic plans plus the public library. */
export function freshStateWithLibrary(lib: SharedLibrary | null, name: string, code: string): AppState {
  const base = createEmptyTemplateState();
  let fresh: AppState = {
    ...base,
    userName: name,
    userCode: code,
    userPin: null,
    sessions: [],
    logs: {},
    familyMembers: [],
    familyLogs: [],
    familyGroups: [],
    profileSettings: {
      raqimId: code,
      plansPrivacy: 'only_me',
      stickersViewPrivacy: 'only_me',
      stickersPlacePrivacy: 'only_me',
      nowStatus: '',
      hasPassword: false,
    },
    customLibraryVerses: [],
    customLibraryDhikr: [],
    customDuas: [],
    publicLibrarySeen: [],
  };
  fresh = { ...fresh, projects: buildBasicPlans(fresh) };
  if (lib) {
    fresh = {
      ...fresh,
      libraryDhikrTargets: lib.libraryDhikrTargets,
      duaPreferences: lib.duaPreferences || fresh.duaPreferences,
      calendarPreferences: lib.calendarPreferences || fresh.calendarPreferences,
    };
    fresh = mergePublicLibrary(fresh, lib) || fresh;
  }
  return fresh;
}
