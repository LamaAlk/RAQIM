import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { UNDO_EVENT, UNDO_STATE_EVENT } from './utils/undo';
import { ActiveTab, AppState, CommunitySticker, GanttMode, OutputsSubTab } from './types';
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
import { AppLeftRail } from './components/AppLeftRail';
import { PageRailSlotProvider } from './components/PageRail';
import { OutputsPage } from './components/OutputsPage';
import { SyncModal } from './components/SyncModal';
import { CloudSessionProvider } from './cloud/CloudSession';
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
  // The app always opens on the sahifa.
  const activeTab: ActiveTab = 'outputs';   // صحيفة only
  const [outputsSubTab, setOutputsSubTab] = useState<OutputsSubTab>('calendar');
  const [sahifaMode, setSahifaMode] = useState<GanttMode>('monthly');
  const [isImmersive, setIsImmersive] = useState<boolean>(false);
  const [showSyncModal, setShowSyncModal] = useState<boolean>(false);
  const [showArchiveModal, setShowArchiveModal] = useState<boolean>(false);
  const [showManualModal, setShowManualModal] = useState<boolean>(false);
  const [manualModalDate, setManualModalDate] = useState<string | null>(null);
  const [showOwnerSyncModal, setShowOwnerSyncModal] = useState<boolean>(false);
  const [ownerNotice, setOwnerNotice] = useState<string | null>(null);
  const [syncedBundle, setSyncedBundle] = useState<RaqimSyncedDatasetBundle>(EMPTY_SYNCED_BUNDLE);
  const [pageRailSlot, setPageRailSlot] = useState<HTMLDivElement | null>(null);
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

  useEffect(() => { document.documentElement.style.fontSize = '16px'; }, []);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    loadSavedUploadedFonts();
  }, []);

  const applySyncedBundleToApp = useCallback(
    (bundle: RaqimSyncedDatasetBundle, newStickers?: CommunitySticker[], opts: { applyCustomState?: boolean } = {}) => {
      setSyncedBundle(bundle);
      // The imported state snapshot is applied once, when it is imported. At startup it must not be laid
      // again over the live state, or every launch brings back the old looks and notebooks.
      const customState = opts.applyCustomState === false ? null : bundle.customState;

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
        Boolean(customState);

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
        const mergedCustomState = customState || {};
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
        applySyncedBundleToApp(bundle, undefined, { applyCustomState: false });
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

  // «تراجع»: earlier states, newest last. A burst of changes (typing, dragging a slider) is one step.
  const undoStack = useRef<AppState[]>([]);
  const lastUndoPush = useRef(0);
  const announceUndo = () =>
    window.dispatchEvent(new CustomEvent(UNDO_STATE_EVENT, { detail: { canUndo: undoStack.current.length > 0 } }));

  const handleUpdateState = useCallback((updater: (prev: AppState) => AppState) => {
    if (perspectiveRef.current) {
      setNewUserPreviewState((prev) => updater(prev));
      return;
    }

    setState((prev) => {
      const updated = updater(prev);
      if (updated !== prev) {
        const now = Date.now();
        if (now - lastUndoPush.current > 900) {
          undoStack.current.push(prev);
          if (undoStack.current.length > 40) undoStack.current.shift();
          window.setTimeout(announceUndo, 0);
        }
        lastUndoPush.current = now;
      }
      saveState(updated);
      return updated;
    });
  }, []);

  useEffect(() => {
    const undo = () => {
      const back = undoStack.current.pop();
      if (!back) return;
      lastUndoPush.current = 0;
      setState(back);
      saveState(back);
      announceUndo();
    };
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== 'z') return;
      const t = e.target as HTMLElement | null;
      // inside a text field the browser's own undo works on the text
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      e.preventDefault();
      undo();
    };
    window.addEventListener(UNDO_EVENT, undo);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener(UNDO_EVENT, undo);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const handleToggleTheme = useCallback(() => {
    handleUpdateState((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  }, [handleUpdateState]);

  const handleJumpToPage = useCallback(
    (pageNum: number) => {
      handleUpdateState((prev) => ({
        ...prev,
        page: Math.max(1, Math.min(604, pageNum)),
      }));
    },
    [handleUpdateState]
  );

  const openManualEntry = useCallback((dateStr?: string) => {
    setManualModalDate(dateStr || null);
    setShowManualModal(true);
  }, []);

  const handleChangeSahifaMode = useCallback((mode: GanttMode) => {
    setSahifaMode(mode);
    setOutputsSubTab(mode === 'plans_tool' ? 'goals' : 'calendar');
    setIsImmersive(false);
  }, []);

  // ── account sync callbacks ──
  const handleReplaceStateFromCloud = useCallback((next: AppState) => {
    undoStack.current = []; // another account's data: nothing to take back
    announceUndo();
    setPerspective('lama');
    setState(next);
    saveState(next);
  }, []);

  const handleIdentityFromCloud = useCallback((name: string, code: string) => {
    setState((prev) =>
      prev.userName === name && prev.userCode === code ? prev : { ...prev, userName: name, userCode: code }
    );
  }, []);

  const handleReplaceLibraryStickers = useCallback((items: CommunitySticker[]) => {
    setLocalLibraryStickers(items);
    saveLocalStickerLibrary(items);
  }, []);


  const handleAddPublicStickers = useCallback((items: CommunitySticker[]) => {
    setLocalLibraryStickers((prev) => {
      const next = mergeUniqueById(prev, items);
      saveLocalStickerLibrary(next);
      return next;
    });
  }, []);

  const handlePatchStateFromCloud = useCallback((updater: (prev: AppState) => AppState) => {
    setState((prev) => {
      const next = updater(prev);
      if (next !== prev) saveState(next);
      return next;
    });
  }, []);

  return (
    <CloudSessionProvider
      state={state}
      onReplaceState={handleReplaceStateFromCloud}
      onIdentity={handleIdentityFromCloud}
      onReplaceLibraryStickers={handleReplaceLibraryStickers}
      onAddLibraryStickers={handleAddPublicStickers}
      libraryStickers={localLibraryStickers}
      onPatchState={handlePatchStateFromCloud}
    >
    <div
      dir="rtl"
      data-theme={isDarkMode ? 'dark' : 'light'}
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


        <PageRailSlotProvider value={pageRailSlot}>
        <main className="flex-1 min-h-0 overflow-hidden relative">
            <OutputsPage
              state={displayedState}
              subTab={outputsSubTab}
              onChangeSubTab={setOutputsSubTab}
              sahifaMode={sahifaMode}
              onChangeSahifaMode={handleChangeSahifaMode}
              onUpdateState={handleUpdateState}
              onJumpToPage={handleJumpToPage}
              onOpenArchiveModal={() => setShowArchiveModal(true)}
              onOpenManualEntry={openManualEntry}
              onOpenProfileModal={() => {}}
              remoteFriends={remoteFriends}
              communityProfiles={communityProfiles}
              libraryStickers={isNewUserPreview ? [] : mergedLibraryStickers}
              onAddLocalLibraryStickers={handleAddLocalLibraryStickers}
              communityCalendarStickers={isNewUserPreview ? [] : communityCalendarStickers}
              isNewUserPreview={isNewUserPreview}
            />
        </main>
        </PageRailSlotProvider>

        <AppLeftRail
          state={displayedState}
          activeTab={activeTab}
          outputsSubTab={outputsSubTab}
          hasLamaData={hasLamaData}
          perspective={perspective}
          onChangePerspective={handleChangePerspective}
          onOpenOwnerSync={() => setShowOwnerSyncModal(true)}
          onPrepareForGitHub={() => void handlePrepareForGitHub()}
          onExportAsHtml={() => void handleExportAsHtml()}
          onToggleTheme={handleToggleTheme}
          onOpenManualEntry={() => openManualEntry()}
          onOpenSettings={() => setShowSyncModal(true)}
          onSlotRef={setPageRailSlot}
          isImmersive={isImmersive}
        />
      </div>

      <RaqimNavPill
        onSelectSahifa={() => {
          setIsImmersive(false);
          setOutputsSubTab(sahifaMode === 'plans_tool' ? 'goals' : 'calendar');
        }}
        isImmersive={isImmersive}
      />

      <SyncModal
        isOpen={showSyncModal}
        onClose={() => setShowSyncModal(false)}
        state={displayedState}
        onUpdateState={handleUpdateState}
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
    </CloudSessionProvider>
  );
}
