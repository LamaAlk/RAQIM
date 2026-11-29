import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { ActiveTab, AppState, CommunitySticker, GanttMode, InputsSubTab, OutputsSubTab } from './types';
import { loadSavedState, saveState } from './utils/storage';
import { createEmptyTemplateState } from './utils/sampleWeekData';
import {
  CalendarSticker,
  loadLocalStickerLibrary,
  saveLocalStickerLibrary,
} from './utils/stickerStorage';
import { RemoteFriendRecord, RemoteProfileDoc } from './firebase';
import type { ViewPerspective } from './components/Header';
import { RaqimNavPill } from './components/RaqimNavPill';
import { DesktopSideRail } from './components/DesktopSideRail';
import { InputsPage } from './components/InputsPage';
import { OutputsPage } from './components/OutputsPage';
import type { StatsViewSection } from './components/StatsView';
import { SyncModal } from './components/SyncModal';
import { ProfileModal } from './components/ProfileModal';
import { ArchiveTableModal } from './components/ArchiveTableModal';
import { ManualEntryModal } from './components/ManualEntryModal';
import { OwnerDataSyncModal } from './components/OwnerDataSyncModal';
import { SvgFilterDefs } from './components/SvgEffects';
import { loadSavedUploadedFonts } from './utils/deviceFonts';
import {
  loadRaqimSyncedData,
  RaqimSyncedDatasetBundle,
} from './utils/raqimIndexedDb';
import {
  exportEditableMainHtml,
  MinimalDirectoryHandle,
  prepareForGitHubZip,
} from './utils/exportTools';

const EMPTY_SYNCED_BUNDLE: RaqimSyncedDatasetBundle = {
  duas: [],
  dhikr: [],
  verses: [],
  projects: [],
  photos: [],
  customState: null,
};

function mergeUniqueById<T extends { id: string }>(existing: T[] | undefined, incoming: T[]): T[] {
  const map = new Map<string, T>();
  (existing || []).forEach((item) => map.set(item.id, item));
  incoming.forEach((item) => {
    if (!map.has(item.id)) map.set(item.id, item);
  });
  return Array.from(map.values());
}

const PERSPECTIVE_STORAGE_KEY = 'RAQIM_VIEW_PERSPECTIVE_V1';

export default function App() {
  const [state, setState] = useState<AppState>(() => loadSavedState());
  const [perspective, setPerspective] = useState<ViewPerspective>(() => {
    try {
      return localStorage.getItem(PERSPECTIVE_STORAGE_KEY) === 'new_user' ? 'new_user' : 'lama';
    } catch {
      return 'lama';
    }
  });
  const [newUserPreviewState, setNewUserPreviewState] = useState<AppState>(() =>
    createEmptyTemplateState()
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>(() =>
    typeof window !== 'undefined' && window.innerWidth >= 768 ? 'outputs' : 'inputs'
  );
  const [inputsSubTab, setInputsSubTab] = useState<InputsSubTab>('duas');
  const [outputsSubTab, setOutputsSubTab] = useState<OutputsSubTab>('calendar');
  const [statsSection, setStatsSection] = useState<StatsViewSection>('charts');
  const [sahifaMode, setSahifaMode] = useState<GanttMode>('monthly');
  const [highlightedVerseKey, setHighlightedVerseKey] = useState<string | null>(null);
  const [isImmersive, setIsImmersive] = useState<boolean>(false);
  const [showSyncModal, setShowSyncModal] = useState<boolean>(false);
  const [showProfileModal, setShowProfileModal] = useState<boolean>(false);
  const [showArchiveModal, setShowArchiveModal] = useState<boolean>(false);
  const [showManualModal, setShowManualModal] = useState<boolean>(false);
  const [manualModalDate, setManualModalDate] = useState<string | null>(null);
  const [showOwnerSyncModal, setShowOwnerSyncModal] = useState<boolean>(false);
  const [ownerNotice, setOwnerNotice] = useState<string | null>(null);
  const [syncedBundle, setSyncedBundle] = useState<RaqimSyncedDatasetBundle>(EMPTY_SYNCED_BUNDLE);
  const [connectedRaqimDir, setConnectedRaqimDir] = useState<MinimalDirectoryHandle | null>(null);

  const [localLibraryStickers, setLocalLibraryStickers] = useState<CommunitySticker[]>(() =>
    loadLocalStickerLibrary()
  );
  const remoteFriends: RemoteFriendRecord[] = useMemo(() => [], []);
  const communityProfiles: RemoteProfileDoc[] = useMemo(() => [], []);
  const communityCalendarStickers: CalendarSticker[] = useMemo(() => [], []);

  const isNewUserPreview = perspective === 'new_user';
  const perspectiveRef = useRef<boolean>(isNewUserPreview);
  perspectiveRef.current = isNewUserPreview;

  const displayedState = isNewUserPreview ? newUserPreviewState : state;
  const isDarkMode = displayedState.theme === 'dark';

  const hasLamaData = useMemo(
    () =>
      (state.customDuas?.length || 0) > 0 ||
      (state.customLibraryDhikr?.length || 0) > 0 ||
      (state.customLibraryVerses?.length || 0) > 0 ||
      (state.projects?.length || 0) > 0 ||
      syncedBundle.photos.length > 0 ||
      localLibraryStickers.length > 0,
    [state, syncedBundle.photos.length, localLibraryStickers.length]
  );

  const handleChangePerspective = useCallback((next: ViewPerspective) => {
    setPerspective(next);
    try {
      localStorage.setItem(PERSPECTIVE_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    if (next === 'new_user') {
      setNewUserPreviewState(createEmptyTemplateState());
      setOwnerNotice('وضع المعاينة: منظور المستخدم الجديد (ملف لمى محفوظ بأمان)');
      setTimeout(() => {
        setOwnerNotice((cur) =>
          cur === 'وضع المعاينة: منظور المستخدم الجديد (ملف لمى محفوظ بأمان)' ? null : cur
        );
      }, 3000);
    } else {
      setOwnerNotice('تم الرجوع إلى ملف لمى');
      setTimeout(() => {
        setOwnerNotice((cur) => (cur === 'تم الرجوع إلى ملف لمى' ? null : cur));
      }, 2500);
    }
  }, []);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  useEffect(() => {
    const scale = Math.max(0.85, Math.min(1.3, displayedState.appFontScale ?? 1));
    document.documentElement.style.fontSize = `${Math.round(scale * 16 * 100) / 100}px`;
  }, [displayedState.appFontScale]);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    loadSavedUploadedFonts();
  }, []);

  const applySyncedBundleToApp = useCallback(
    (bundle: RaqimSyncedDatasetBundle, newStickers?: CommunitySticker[]) => {
      setSyncedBundle(bundle);

      const bgPhotoTokens = bundle.photos
        .filter((p) => p.category === 'background' || p.category === 'frame')
        .map((p) => `image:${p.dataUrl}`);

      const stickerAssets: CommunitySticker[] = bundle.photos
        .filter((p) => p.category === 'sticker')
        .map((p) => ({
          id: `stk_idb_${p.id}`,
          title: p.name,
          category: p.stickerCategory || ('reminders' as const),
          imageDataUrl: p.dataUrl,
          createdAt: p.addedAt,
        }));

      setLocalLibraryStickers((prev) => {
        const nonIdbStickers = prev.filter((s) => !s.id.startsWith('stk_idb_'));
        const next = mergeUniqueById(stickerAssets, mergeUniqueById(newStickers, nonIdbStickers));
        saveLocalStickerLibrary(next);
        return next;
      });

      const hasDatasetUpdates =
        bundle.duas.length > 0 ||
        bundle.dhikr.length > 0 ||
        bundle.verses.length > 0 ||
        bundle.projects.length > 0 ||
        bgPhotoTokens.length > 0 ||
        Boolean(bundle.customState);

      if (!hasDatasetUpdates) return;

      const syncedAwradRibbon = bundle.dhikr.map((d) => ({
        id: `wird_idb_${d.id}`,
        title: d.shortTitle,
        text: d.text,
        group: 'مكتبة الأوراد',
        target: d.defaultRepeat,
        repeatCount: d.defaultRepeat,
        inRosary: true,
      }));

      setState((prev) => {
        const mergedCustomState = bundle.customState || {};
        const currentSelectedBgs = prev.duaPreferences?.selectedBackgrounds || [
          'frame:embroidery',
          'frame:watercolor',
        ];
        const combinedBgs = Array.from(new Set([...currentSelectedBgs, ...bgPhotoTokens]));

        const nextState: AppState = {
          ...prev,
          ...mergedCustomState,
          customDuas: mergeUniqueById(
            mergedCustomState.customDuas || prev.customDuas,
            bundle.duas
          ),
          customLibraryDhikr: mergeUniqueById(
            mergedCustomState.customLibraryDhikr || prev.customLibraryDhikr,
            bundle.dhikr
          ),
          customLibraryVerses: mergeUniqueById(
            mergedCustomState.customLibraryVerses || prev.customLibraryVerses,
            bundle.verses
          ),
          ribbon: mergeUniqueById(
            mergedCustomState.ribbon || prev.ribbon,
            syncedAwradRibbon
          ),
          projects: mergeUniqueById(
            mergedCustomState.projects || prev.projects,
            bundle.projects
          ),
          duaPreferences: {
            backgroundColor: '#FAF7F0',
            fontFamily: "'Amiri', serif",
            fontSize: 15,
            ...(prev.duaPreferences || {}),
            selectedBackgrounds: combinedBgs,
          },
        };
        saveState(nextState);
        return nextState;
      });
    },
    []
  );

  // Hydrate decoupled IndexedDB data & photos on startup
  useEffect(() => {
    let active = true;
    loadRaqimSyncedData()
      .then((bundle) => {
        if (!active) return;
        applySyncedBundleToApp(bundle);
      })
      .catch(console.error);
    return () => {
      active = false;
    };
  }, [applySyncedBundleToApp]);

  const showNotice = useCallback((msg: string) => {
    setOwnerNotice(msg);
    setTimeout(() => {
      setOwnerNotice((cur) => (cur === msg ? null : cur));
    }, 3500);
  }, []);

  const handlePrepareForGitHub = async () => {
    try {
      const { fileCount, mediaCount } = await prepareForGitHubZip(
        state,
        syncedBundle,
        localLibraryStickers
      );
      showNotice(
        `تم تجهيز حزمة GitHub النظيفة (${fileCount} ملف نشط و ${mediaCount} صورة مستخدمة)`
      );
    } catch {
      showNotice('تعذر تجهيز حزمة GitHub');
    }
  };

  const handleExportAsHtml = async () => {
    try {
      const { wroteToDirectory } = await exportEditableMainHtml(
        state,
        syncedBundle,
        localLibraryStickers,
        connectedRaqimDir
      );
      showNotice(
        wroteToDirectory
          ? 'تم تحديث ملف index.html النظيف وملفات الأقسام المنفصلة في مجلد RAQIM'
          : 'تم تصدير ملف index.html النظيف (الصحيفة والقرآن مع ربط ملفات الأقسام المنفصلة)'
      );
    } catch {
      showNotice('تعذر تصدير ملف HTML');
    }
  };

  const mergedLibraryStickers = useMemo(
    () => [...localLibraryStickers].sort((a, b) => b.createdAt - a.createdAt),
    [localLibraryStickers]
  );

  const handleAddLocalLibraryStickers = useCallback((items: CommunitySticker[]) => {
    setLocalLibraryStickers((prev) => {
      const next = [...items, ...prev];
      saveLocalStickerLibrary(next);
      return next;
    });
  }, []);

  const handleUpdateState = useCallback((updater: (prev: AppState) => AppState) => {
    if (perspectiveRef.current) {
      setNewUserPreviewState((prev) => updater(prev));
      return;
    }

    setState((prev) => {
      const updated = updater(prev);
      saveState(updated);
      return updated;
    });
  }, []);

  const handleToggleTheme = useCallback(() => {
    handleUpdateState((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  }, [handleUpdateState]);

  const handleAddRibbonItem = useCallback(
    (text: string, group: string) => {
      const newItem = {
        id: 'wird_' + Date.now(),
        text,
        group: group || 'أذكار',
        createdAt: new Date().toLocaleDateString('ar-SA'),
      };
      handleUpdateState((prev) => ({
        ...prev,
        ribbon: [...prev.ribbon, newItem],
      }));
    },
    [handleUpdateState]
  );

  const handleJumpToPage = useCallback(
    (pageNum: number, verseKey?: string) => {
      handleUpdateState((prev) => ({
        ...prev,
        page: Math.max(1, Math.min(604, pageNum)),
      }));
      setHighlightedVerseKey(verseKey || null);
      setIsImmersive(false);
      setActiveTab('inputs');
      setInputsSubTab('quran');
    },
    [handleUpdateState]
  );

  const handleOpenDhikrInMisbaha = useCallback(
    (title: string, goal = 100) => {
      const cleanTitle = title.trim() || 'أستغفر الله';
      handleUpdateState((prev) => {
        const list = prev.misbahas || [];
        const existing = list.find(
          (m) => m.title.trim() === cleanTitle || m.title.includes(cleanTitle)
        );
        if (existing) {
          const nextRecent = [
            existing.id,
            ...(prev.recentMisbahaIds || []).filter((id) => id !== existing.id),
          ].slice(0, 8);
          return {
            ...prev,
            activeMisId: existing.id,
            recentMisbahaIds: nextRecent,
          };
        }
        const newId = Date.now();
        const created = {
          id: newId,
          title: cleanTitle,
          count: 0,
          goal: Math.max(1, goal || 100),
          period: 'يومي',
          planRef: 'المحفوظات',
          dur: 0,
        };
        const nextRecent = [newId, ...(prev.recentMisbahaIds || [])].slice(0, 8);
        return {
          ...prev,
          misbahas: [...list, created],
          activeMisId: newId,
          recentMisbahaIds: nextRecent,
        };
      });
      setIsImmersive(false);
      setActiveTab('inputs');
      setInputsSubTab('misbaha');
    },
    [handleUpdateState]
  );

  const handleJumpToBookmark = useCallback(() => {
    if (displayedState.savedBookmark) {
      handleJumpToPage(displayedState.savedBookmark);
    }
  }, [displayedState.savedBookmark, handleJumpToPage]);

  const openManualEntry = useCallback((dateStr?: string) => {
    setManualModalDate(dateStr || null);
    setShowManualModal(true);
  }, []);

  const handleChangeSahifaMode = useCallback((mode: GanttMode) => {
    setSahifaMode(mode);
    setOutputsSubTab(mode === 'plans_tool' ? 'goals' : 'calendar');
    setActiveTab('outputs');
    setIsImmersive(false);
  }, []);

  return (
    <div
      dir="rtl"
      data-theme={isDarkMode ? 'dark' : 'light'}
      style={
        displayedState.appFontFamily
          ? { fontFamily: displayedState.appFontFamily }
          : undefined
      }
      className={`relative flex flex-col h-screen w-screen overflow-hidden font-tajawal transition-colors duration-200 ${
        isDarkMode ? 'dark bg-[#141311] text-[#F3EFE6]' : 'bg-[#F6F4EF] text-[#1A1917]'
      }`}
    >
      <SvgFilterDefs />

      {ownerNotice && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-[#1A1917] dark:bg-[#FAF9F6] text-[#FAF9F6] dark:text-[#1A1917] text-xs font-alexandria shadow-lg pointer-events-none border border-[#8B6F47]/40">
          {ownerNotice}
        </div>
      )}

      <div className="flex-1 min-h-0 flex overflow-hidden">
        <DesktopSideRail
          state={displayedState}
          activeTab={activeTab}
          inputsSubTab={inputsSubTab}
          outputsSubTab={outputsSubTab}
          sahifaMode={sahifaMode}
          onChangeSahifaMode={handleChangeSahifaMode}
          statsSection={statsSection}
          onChangeStatsSection={setStatsSection}
          onJumpToPage={handleJumpToPage}
          hasLamaData={hasLamaData}
          perspective={perspective}
          onChangePerspective={handleChangePerspective}
          onOpenOwnerSync={() => setShowOwnerSyncModal(true)}
          onPrepareForGitHub={() => void handlePrepareForGitHub()}
          onExportAsHtml={() => void handleExportAsHtml()}
          onJumpToBookmark={handleJumpToBookmark}
          onNavigateInputs={() => {
            setIsImmersive(false);
            setActiveTab('inputs');
            setInputsSubTab('quran');
          }}
          onToggleTheme={handleToggleTheme}
          onSelectInputs={(sub) => {
            setIsImmersive(false);
            setInputsSubTab(sub);
            setActiveTab('inputs');
          }}
          onSelectOutputs={(sub) => {
            setIsImmersive(false);
            if (sub === 'goals') {
              setSahifaMode('plans_tool');
            } else if (sub === 'calendar' && sahifaMode === 'plans_tool') {
              setSahifaMode('monthly');
            }
            setOutputsSubTab(sub);
            setActiveTab('outputs');
          }}
          onOpenManualEntry={() => openManualEntry()}
          onOpenProfileModal={() => setShowProfileModal(true)}
          onOpenSettings={() => setShowSyncModal(true)}
          isImmersive={isImmersive}
        />

        <main className="flex-1 min-h-0 overflow-hidden relative">
          {activeTab === 'inputs' ? (
            <InputsPage
              state={displayedState}
              subTab={inputsSubTab}
              onChangeSubTab={(sub) => {
                setIsImmersive(false);
                setInputsSubTab(sub);
              }}
              onUpdateState={handleUpdateState}
              isImmersive={isImmersive}
              onToggleImmersive={() => setIsImmersive((prev) => !prev)}
              onAddRibbonItem={handleAddRibbonItem}
              onJumpToPage={handleJumpToPage}
              highlightedVerseKey={highlightedVerseKey}
              onClearHighlightedVerse={() => setHighlightedVerseKey(null)}
              onOpenDhikrInMisbaha={handleOpenDhikrInMisbaha}
            />
          ) : (
            <OutputsPage
              state={displayedState}
              subTab={outputsSubTab}
              onChangeSubTab={setOutputsSubTab}
              statsSection={statsSection}
              onChangeStatsSection={setStatsSection}
              sahifaMode={sahifaMode}
              onChangeSahifaMode={handleChangeSahifaMode}
              onUpdateState={handleUpdateState}
              onJumpToPage={handleJumpToPage}
              onOpenArchiveModal={() => setShowArchiveModal(true)}
              onOpenManualEntry={openManualEntry}
              onOpenProfileModal={() => setShowProfileModal(true)}
              remoteFriends={remoteFriends}
              communityProfiles={communityProfiles}
              libraryStickers={isNewUserPreview ? [] : mergedLibraryStickers}
              onAddLocalLibraryStickers={handleAddLocalLibraryStickers}
              communityCalendarStickers={isNewUserPreview ? [] : communityCalendarStickers}
              isNewUserPreview={isNewUserPreview}
            />
          )}
        </main>
      </div>

      <RaqimNavPill
        activeTab={activeTab}
        outputsSubTab={outputsSubTab}
        onSelectMarqum={() => {
          setIsImmersive(false);
          setOutputsSubTab('stats');
          setActiveTab('outputs');
        }}
        onSelectSahifa={() => {
          setIsImmersive(false);
          if (outputsSubTab === 'stats') {
            setOutputsSubTab(sahifaMode === 'plans_tool' ? 'goals' : 'calendar');
          } else if (sahifaMode === 'plans_tool') {
            setOutputsSubTab('goals');
          } else {
            setOutputsSubTab('calendar');
          }
          setActiveTab('outputs');
        }}
        onSelectLibrary={() => {
          setIsImmersive(false);
          setActiveTab('inputs');
        }}
        isImmersive={isImmersive}
      />

      <SyncModal
        isOpen={showSyncModal}
        onClose={() => setShowSyncModal(false)}
        state={displayedState}
        onUpdateState={handleUpdateState}
      />

      <ProfileModal
        isOpen={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        state={displayedState}
        onUpdateState={handleUpdateState}
        remoteFriends={remoteFriends}
      />

      <ArchiveTableModal
        isOpen={showArchiveModal}
        onClose={() => setShowArchiveModal(false)}
        state={displayedState}
        onUpdateState={handleUpdateState}
        onJumpToPage={handleJumpToPage}
      />

      <ManualEntryModal
        isOpen={showManualModal}
        onClose={() => setShowManualModal(false)}
        initialDateStr={manualModalDate || undefined}
        state={displayedState}
        onUpdateState={handleUpdateState}
      />

      <OwnerDataSyncModal
        isOpen={showOwnerSyncModal}
        onClose={() => setShowOwnerSyncModal(false)}
        state={state}
        localLibraryStickers={localLibraryStickers}
        syncedBundle={syncedBundle}
        onBundleSynced={applySyncedBundleToApp}
        connectedDir={connectedRaqimDir}
        onDirectoryConnected={setConnectedRaqimDir}
      />
    </div>
  );
}
