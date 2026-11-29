/**
 * The shared library: what every new account starts with.
 * The admin publishes it from her own data; a new account gets a clean state plus this.
 *   - verses and dhikr she added, duas
 *   - notebook / calendar styles (including saved style presets) and dua card style
 *   - the sticker library (stickers people can place or gift)
 */
import { AppState, CommunitySticker } from '../types';
import { createEmptyTemplateState } from '../utils/sampleWeekData';

export interface SharedLibrary {
  version: 1;
  publishedAt: number;
  customLibraryVerses?: AppState['customLibraryVerses'];
  customLibraryDhikr?: AppState['customLibraryDhikr'];
  customDuas?: AppState['customDuas'];
  libraryDhikrTargets?: AppState['libraryDhikrTargets'];
  duaPreferences?: AppState['duaPreferences'];
  calendarPreferences?: AppState['calendarPreferences'];
  stickers?: CommunitySticker[];
}

export function buildSharedLibrary(state: AppState, stickers: CommunitySticker[]): SharedLibrary {
  return {
    version: 1,
    publishedAt: Date.now(),
    customLibraryVerses: state.customLibraryVerses || [],
    customLibraryDhikr: state.customLibraryDhikr || [],
    customDuas: state.customDuas || [],
    libraryDhikrTargets: state.libraryDhikrTargets,
    duaPreferences: state.duaPreferences,
    calendarPreferences: state.calendarPreferences,
    stickers,
  };
}

/** A clean start for a new account, with the shared library already in it. */
export function freshStateWithLibrary(lib: SharedLibrary | null, name: string, code: string): AppState {
  const base = createEmptyTemplateState();
  return {
    ...base,
    userName: name,
    userCode: code,
    userPin: null,
    projects: [],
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
    ...(lib
      ? {
          customLibraryVerses: lib.customLibraryVerses || [],
          customLibraryDhikr: lib.customLibraryDhikr || [],
          customDuas: lib.customDuas || [],
          libraryDhikrTargets: lib.libraryDhikrTargets,
          duaPreferences: lib.duaPreferences || base.duaPreferences,
          calendarPreferences: lib.calendarPreferences || base.calendarPreferences,
        }
      : {}),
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
