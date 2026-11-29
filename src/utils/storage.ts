import { AppState, ProfileSettings } from '../types';
import { createEmptyTemplateState } from './sampleWeekData';
import { DEFAULT_DUA_PREFERENCES } from './pdfDuas';
import { generateRandomUserCode } from './userCodeAuth';

export const STORAGE_KEY = 'RAQIM_APP_STATE_V2';

export const INITIAL_STATE: AppState = createEmptyTemplateState();

function sanitizeStateEmails(raw: any): any {
  if (!raw || typeof raw !== 'object') return raw;
  const cleaned = { ...raw };
  if ('userEmail' in cleaned) {
    delete cleaned.userEmail;
  }
  if (cleaned.questionnaire && typeof cleaned.questionnaire === 'object' && 'email' in cleaned.questionnaire) {
    const qCopy = { ...cleaned.questionnaire };
    delete qCopy.email;
    cleaned.questionnaire = qCopy;
  }
  return cleaned;
}

function ensureRaqimProfileDefaults(st: AppState): AppState {
  const existingCode = (st.userCode || '').trim();
  const raqimId =
    existingCode && existingCode.toUpperCase().startsWith('RAQIM')
      ? existingCode.toUpperCase()
      : st.profileSettings?.raqimId?.toUpperCase().startsWith('RAQIM')
      ? st.profileSettings.raqimId.toUpperCase()
      : generateRandomUserCode();
  const profileSettings: ProfileSettings = {
    raqimId,
    plansPrivacy: st.profileSettings?.plansPrivacy || 'friends',
    stickersViewPrivacy: st.profileSettings?.stickersViewPrivacy || 'friends',
    stickersPlacePrivacy: st.profileSettings?.stickersPlacePrivacy || 'friends',
    nowStatus: st.profileSettings?.nowStatus || 'متواجد في رقيم',
    hasPassword: false,
  };
  return {
    ...st,
    userCode: raqimId,
    userName: st.userName || 'رقيم',
    profileSettings,
  };
}

export function loadSavedState(): AppState {
  try {
    let raw = localStorage.getItem(STORAGE_KEY);
    if (!raw && typeof document !== 'undefined') {
      const embeddedEl = document.getElementById('raqim-boot-state');
      if (embeddedEl?.textContent?.trim()) {
        raw = embeddedEl.textContent.trim();
      }
    }
    if (!raw) {
      const freshState = ensureRaqimProfileDefaults(createEmptyTemplateState());
      saveState(freshState);
      return freshState;
    }
    const parsed = sanitizeStateEmails(JSON.parse(raw));
    const todayIso = new Date().toISOString().split('T')[0];

    const sanitized: AppState = {
      ...INITIAL_STATE,
      ...parsed,
      misbahas:
        Array.isArray(parsed.misbahas) && parsed.misbahas.length > 0
          ? parsed.misbahas
          : INITIAL_STATE.misbahas,
      ribbon: Array.isArray(parsed.ribbon) ? parsed.ribbon : [],
      logs: parsed.logs && typeof parsed.logs === 'object' ? parsed.logs : {},
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      khatmaPlan: parsed.khatmaPlan || INITIAL_STATE.khatmaPlan,
      dhikrPlan: parsed.dhikrPlan || INITIAL_STATE.dhikrPlan,
      independentTasks: Array.isArray(parsed.independentTasks) ? parsed.independentTasks : [],
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      timeConfig: parsed.timeConfig?.city ? parsed.timeConfig : INITIAL_STATE.timeConfig,
      page: typeof parsed.page === 'number' && parsed.page >= 1 ? parsed.page : 1,
      savedBookmark: typeof parsed.savedBookmark === 'number' ? parsed.savedBookmark : undefined,
      activeMisId: parsed.activeMisId || 1,
      favoriteSurahs: Array.isArray(parsed.favoriteSurahs) ? parsed.favoriteSurahs : [],
      familyMembers: Array.isArray(parsed.familyMembers) ? parsed.familyMembers : [],
      familyLogs: Array.isArray(parsed.familyLogs) ? parsed.familyLogs : [],
      familyGroups: Array.isArray(parsed.familyGroups) ? parsed.familyGroups : [],
      favoriteVerses: Array.isArray(parsed.favoriteVerses) ? parsed.favoriteVerses : [],
      customDuas: Array.isArray(parsed.customDuas) ? parsed.customDuas : [],
      customLibraryDhikr: Array.isArray(parsed.customLibraryDhikr)
        ? parsed.customLibraryDhikr
        : [],
      customLibraryVerses: Array.isArray(parsed.customLibraryVerses)
        ? parsed.customLibraryVerses
        : [],
      libraryDhikrTargets:
        parsed.libraryDhikrTargets && typeof parsed.libraryDhikrTargets === 'object'
          ? parsed.libraryDhikrTargets
          : {},
      libraryDhikrDate: todayIso,
      libraryDhikrCounts:
        parsed.libraryDhikrDate === todayIso &&
        parsed.libraryDhikrCounts &&
        typeof parsed.libraryDhikrCounts === 'object'
          ? parsed.libraryDhikrCounts
          : {},
      libraryFavoriteIds: Array.isArray(parsed.libraryFavoriteIds)
        ? parsed.libraryFavoriteIds
        : [],
      dailyLoggedVersesDate:
        parsed.dailyLoggedVersesDate === todayIso ? todayIso : todayIso,
      dailyLoggedVerseIds:
        parsed.dailyLoggedVersesDate === todayIso &&
        Array.isArray(parsed.dailyLoggedVerseIds)
          ? parsed.dailyLoggedVerseIds
          : [],
      recentMisbahaIds: Array.isArray(parsed.recentMisbahaIds)
        ? parsed.recentMisbahaIds.filter((n: unknown) => typeof n === 'number')
        : [],
      duaPreferences: {
        ...DEFAULT_DUA_PREFERENCES,
        ...(parsed.duaPreferences || {}),
        backgroundMode: parsed.duaPreferences?.backgroundMode || 'alternate',
        textDarkness:
          typeof parsed.duaPreferences?.textDarkness === 'number'
            ? parsed.duaPreferences.textDarkness
            : 0.7,
      },
      calendarPreferences: {
        fontFamily: "'Alexandria', sans-serif",
        fontSize: 12,
        textDarkness: 0.7,
        ...(parsed.calendarPreferences || {}),
      },
      theme: parsed.theme || 'light',
    };

    const finalState = ensureRaqimProfileDefaults(sanitized);
    saveState(finalState);
    return finalState;
  } catch (err) {
    console.error('Error loading state from localStorage:', err);
    return ensureRaqimProfileDefaults(createEmptyTemplateState());
  }
}

export function resetToTemplateState(): AppState {
  const fresh = ensureRaqimProfileDefaults(createEmptyTemplateState());
  saveState(fresh);
  return fresh;
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitizeStateEmails(state)));
  } catch (err) {
    console.error('Error saving state to localStorage:', err);
  }
}

export function exportStateAsJson(state: AppState): void {
  const jsonStr = JSON.stringify(sanitizeStateEmails(state), null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'RAQIM_DATA_BACKUP.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function importStateFromJson(file: File): Promise<AppState> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const parsed = sanitizeStateEmails(JSON.parse(text));
        const merged: AppState = {
          ...INITIAL_STATE,
          ...parsed,
          page: typeof parsed.page === 'number' ? parsed.page : 1,
          logs: parsed.logs || {},
          misbahas: parsed.misbahas?.length ? parsed.misbahas : INITIAL_STATE.misbahas,
          activeMisId: parsed.activeMisId || 1,
          ribbon: parsed.ribbon || [],
        };
        saveState(merged);
        resolve(merged);
      } catch {
        reject(new Error('ملف البيانات غير صالح'));
      }
    };
    reader.onerror = () => reject(new Error('تعذر قراءة الملف'));
    reader.readAsText(file);
  });
}

function triggerJsonDownload(payload: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportStylesJson(state: AppState): void {
  const stylesPayload = {
    raqimFileType: 'styles',
    exportedAt: new Date().toISOString(),
    theme: state.theme || 'light',
    appFontScale: state.appFontScale ?? 1,
    appFontFamily: state.appFontFamily || "'Tajawal', sans-serif",
    duaPreferences: state.duaPreferences,
    calendarPreferences: state.calendarPreferences,
    projectNotebooks: (state.projects || []).map((p) => ({
      projectId: p.id,
      colorTheme: p.colorTheme,
      notebook: p.notebook,
    })),
  };
  triggerJsonDownload(stylesPayload, 'RAQIM_STYLES.json');
}

export function importStylesFromJson(file: File, currentState: AppState): Promise<AppState> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(String(e.target?.result || '{}'));
        if (!parsed || typeof parsed !== 'object') {
          reject(new Error('ملف التنسيقات غير صالح'));
          return;
        }
        const notebookMap = new Map<string, { colorTheme?: unknown; notebook?: unknown }>();
        if (Array.isArray(parsed.projectNotebooks)) {
          parsed.projectNotebooks.forEach((entry: { projectId?: string; colorTheme?: unknown; notebook?: unknown }) => {
            if (entry?.projectId) notebookMap.set(entry.projectId, entry);
          });
        }
        const updated: AppState = {
          ...currentState,
          ...(parsed.theme === 'dark' || parsed.theme === 'light' ? { theme: parsed.theme } : {}),
          ...(typeof parsed.appFontScale === 'number' ? { appFontScale: parsed.appFontScale } : {}),
          ...(typeof parsed.appFontFamily === 'string' && parsed.appFontFamily
            ? { appFontFamily: parsed.appFontFamily }
            : {}),
          ...(parsed.duaPreferences && typeof parsed.duaPreferences === 'object'
            ? {
                duaPreferences: {
                  ...currentState.duaPreferences,
                  ...parsed.duaPreferences,
                },
              }
            : {}),
          ...(parsed.calendarPreferences && typeof parsed.calendarPreferences === 'object'
            ? {
                calendarPreferences: {
                  ...currentState.calendarPreferences,
                  ...parsed.calendarPreferences,
                },
              }
            : {}),
          projects: (currentState.projects || []).map((proj) => {
            const match = notebookMap.get(proj.id);
            if (!match) return proj;
            return {
              ...proj,
              ...(match.colorTheme ? { colorTheme: match.colorTheme as typeof proj.colorTheme } : {}),
              ...(match.notebook ? { notebook: match.notebook as typeof proj.notebook } : {}),
            };
          }),
        };
        saveState(updated);
        resolve(updated);
      } catch {
        reject(new Error('ملف التنسيقات غير صالح'));
      }
    };
    reader.onerror = () => reject(new Error('تعذر قراءة الملف'));
    reader.readAsText(file);
  });
}

export function exportUserDataJson(state: AppState): void {
  const cleaned = sanitizeStateEmails(state);
  const dataPayload = {
    raqimFileType: 'data',
    exportedAt: new Date().toISOString(),
    userName: cleaned.userName,
    userCode: cleaned.userCode,
    profileSettings: cleaned.profileSettings,
    page: cleaned.page,
    savedBookmark: cleaned.savedBookmark,
    logs: cleaned.logs,
    misbahas: cleaned.misbahas,
    activeMisId: cleaned.activeMisId,
    ribbon: cleaned.ribbon,
    sessions: cleaned.sessions,
    khatmaPlan: cleaned.khatmaPlan,
    dhikrPlan: cleaned.dhikrPlan,
    independentTasks: cleaned.independentTasks,
    projects: cleaned.projects,
    timeConfig: cleaned.timeConfig,
    favoriteSurahs: cleaned.favoriteSurahs,
    favoriteVerses: cleaned.favoriteVerses,
    familyMembers: cleaned.familyMembers,
    familyLogs: cleaned.familyLogs,
    familyGroups: cleaned.familyGroups,
    customDuas: cleaned.customDuas,
    customLibraryDhikr: cleaned.customLibraryDhikr,
    customLibraryVerses: cleaned.customLibraryVerses,
    libraryDhikrTargets: cleaned.libraryDhikrTargets,
    libraryDhikrCounts: cleaned.libraryDhikrCounts,
    libraryDhikrDate: cleaned.libraryDhikrDate,
    libraryFavoriteIds: cleaned.libraryFavoriteIds,
  };
  triggerJsonDownload(dataPayload, 'RAQIM_USER_DATA.json');
}

export function importUserDataFromJson(file: File, currentState: AppState): Promise<AppState> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = sanitizeStateEmails(JSON.parse(String(e.target?.result || '{}')));
        if (!parsed || typeof parsed !== 'object') {
          reject(new Error('ملف البيانات غير صالح'));
          return;
        }
        const updated: AppState = {
          ...currentState,
          ...parsed,
          theme: currentState.theme,
          appFontScale: currentState.appFontScale,
          appFontFamily: currentState.appFontFamily,
          duaPreferences: currentState.duaPreferences,
          calendarPreferences: currentState.calendarPreferences,
          page: typeof parsed.page === 'number' ? parsed.page : currentState.page,
          logs: parsed.logs && typeof parsed.logs === 'object' ? parsed.logs : currentState.logs,
          misbahas:
            Array.isArray(parsed.misbahas) && parsed.misbahas.length > 0
              ? parsed.misbahas
              : currentState.misbahas,
          ribbon: Array.isArray(parsed.ribbon) ? parsed.ribbon : currentState.ribbon,
          sessions: Array.isArray(parsed.sessions) ? parsed.sessions : currentState.sessions,
        };
        saveState(updated);
        resolve(updated);
      } catch {
        reject(new Error('ملف البيانات غير صالح'));
      }
    };
    reader.onerror = () => reject(new Error('تعذر قراءة الملف'));
    reader.readAsText(file);
  });
}

// Lightweight Web Audio tactile bead click synthesizer
class SoundPlayer {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private ensureContext(): AudioContext | null {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    if (!this.noiseBuffer) {
      const sampleRate = this.ctx.sampleRate;
      const len = Math.floor(sampleRate * 0.03);
      const buf = this.ctx.createBuffer(1, len, sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleRate * 0.004));
      }
      this.noiseBuffer = buf;
    }
    return this.ctx;
  }

  playBeadClick() {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const jitter = 0.96 + Math.random() * 0.08;

      if (this.noiseBuffer) {
        const noiseSrc = ctx.createBufferSource();
        noiseSrc.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2900 * jitter, now);
        bp.Q.setValueAtTime(3.0, now);

        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.28, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.016);

        noiseSrc.connect(bp);
        bp.connect(nGain);
        nGain.connect(ctx.destination);
        noiseSrc.start(now);
        noiseSrc.stop(now + 0.02);
      }

      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(1480 * jitter, now);
      osc1.frequency.exponentialRampToValueAtTime(1390 * jitter, now + 0.036);
      gain1.gain.setValueAtTime(0.2, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.04);
    } catch {
      // Audio not permitted or not supported
    }
  }

  playGoalChime() {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.1);
        gain.gain.setValueAtTime(0.24, now + idx * 0.1);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.1 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.1);
        osc.stop(now + idx * 0.1 + 0.35);
      });
    } catch {
      // ignore
    }
  }
}

export const soundPlayer = new SoundPlayer();
