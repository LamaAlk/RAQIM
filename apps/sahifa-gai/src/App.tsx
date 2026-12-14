import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDownToLine,
  BookCopy,
  BookOpen,
  Calendar,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CornerUpLeft,
  Eye,
  FoldHorizontal,
  GripVertical,
  LampDesk,
  ScanSearch,
  LayoutGrid,
  Loader2,
  Moon,
  Pin,
  Plus,
  Sun,
  Sunset,
  X,
} from 'lucide-react';
import { useSahifaState } from './hooks/useSahifaState';
import { DESK_WOOD_PALETTE, MAX_DESK_BOOKS, getTodayIso } from './data/sahifaData';
import type {
  CameraPresetId,
  CoverMaterial,
  DeskWoodTone,
  JournalLayoutType,
  JournalLeatherSkin,
  JournalSizeCode,
  PlanAccentColor,
  SahifaBook,
  StudioLightingPreset,
} from './types/sahifa';
import {
  Sahifa3DCanvas,
  type DeskBookDragState,
  type PageFlipRequest,
  type SahifaCanvasBridge,
  type SheetStatusEvent,
} from './components/Sahifa3DCanvas';
import type { ClickZone, InteractiveMeta } from './scene/sahifaSceneBuilder';
import { LiteBookGenerator } from './components/LiteBookGenerator';
import { FahesPanel } from './components/FahesPanel';
import { AddCategoryBody, ADD_CATEGORIES, type AddCategory } from './components/AddCategoryBody';
import { NOTE_ASSETS, noteUrl, slotsUrl, assetCategory, loadDeskNotes, saveDeskNotes, placeNewNote, loadSlotPhoto, storeSlotPhoto, dropSlotPhoto, type DeskNote } from './data/deskNotes';
import {
  exportBrownBinderZip,
  exportSingleLeatherBookZip,
} from './utils/bookExporter';

const CAMERA_NAV: {
  id: CameraPresetId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'overview', label: 'المشهد', icon: Eye },
  { id: 'topdown', label: 'علوي', icon: LayoutGrid },
  { id: 'notebook', label: 'الدفتر البني', icon: BookOpen },
  { id: 'calendar', label: 'ملف التقويم', icon: Calendar },
  { id: 'bookshelf', label: 'الكتب', icon: BookCopy },
  { id: 'board', label: 'اللوح', icon: Pin },
  { id: 'lamp', label: 'المصباح', icon: LampDesk },
];

const LIGHTING_OPTIONS: {
  id: StudioLightingPreset;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'morning', label: 'صباح', icon: Sun },
  { id: 'golden', label: 'عصر', icon: Sunset },
  { id: 'evening', label: 'مساء', icon: Moon },
];

const LENS_OPTIONS: { fov: number; label: string }[] = [
  { fov: 30, label: '30mm' },
  { fov: 38, label: '38mm' },
  { fov: 48, label: '48mm' },
];

const LAYOUT_OPTIONS: {
  id: JournalLayoutType;
  label: string;
  desc: string;
}[] = [
  {
    id: 'trifold_wrap',
    label: 'تغليف كامل بلسان طويل',
    desc: 'لسان جلد بارتفاع الدفتر يطوى أولاً ثم الغلاف',
  },
  {
    id: 'band_wrap',
    label: 'غلاف مرن بحبل مطاطي',
    desc: 'جلد ملفوف قطعة واحدة مع حبل وحلية نحاسية',
  },
  {
    id: 'tab_buckle',
    label: 'لسان إغلاق جانبي',
    desc: 'غلاف مسطح مع إبزيم زر جانبي مدمج',
  },
];

const SIZE_OPTIONS: { id: JournalSizeCode; label: string }[] = [
  { id: 'A5', label: 'A5' },
  { id: 'A6', label: 'A6' },
  { id: 'A7', label: 'A7' },
  { id: 'M5', label: 'M5' },
];

const SKIN_OPTIONS: {
  id: JournalLeatherSkin;
  label: string;
  swatch: string;
  coverMat: CoverMaterial;
  accent: PlanAccentColor;
}[] = [
  { id: 'croc_oxblood', label: 'تمساح عنابي', swatch: '#581820', coverMat: 'rose', accent: 'plum' },
  { id: 'espresso_supple', label: 'إسبريسو ناعم', swatch: '#3C251C', coverMat: 'leather', accent: 'amber' },
  { id: 'hornback_cognac', label: 'كونياك بارز', swatch: '#7A4223', coverMat: 'fawn', accent: 'terracotta' },
  { id: 'croc_forest', label: 'تمساح زمردي', swatch: '#1F4533', coverMat: 'damask', accent: 'emerald' },
  { id: 'obsidian_wrinkled', label: 'أسود مطفي', swatch: '#282624', coverMat: 'obsidian', accent: 'slate' },
  { id: 'pony_cowhide', label: 'فرو بقري', swatch: '#7B4E2D', coverMat: 'leather', accent: 'amber' },
  { id: 'pony_zebra', label: 'فرو زيبرا', swatch: '#D6CFC0', coverMat: 'obsidian', accent: 'slate' },
  { id: 'pony_dalmatian', label: 'فرو منقط', swatch: '#EFEAE0', coverMat: 'linen', accent: 'terracotta' },
  { id: 'croc_cowhide_split', label: 'تمساح + فرو بقري', swatch: '#4B281B', coverMat: 'leather', accent: 'amber' },
];

function getBookSwatch(book: SahifaBook): { color: string; label: string } {
  if (book.leatherSkin) {
    const found = SKIN_OPTIONS.find((s) => s.id === book.leatherSkin);
    if (found) return { color: found.swatch, label: found.label };
  }
  switch (book.coverMaterial) {
    case 'damask':
      return { color: '#1F4533', label: 'تمساح زمردي' };
    case 'rose':
      return { color: '#581820', label: 'تمساح عنابي' };
    case 'obsidian':
      return { color: '#282624', label: 'أسود مطفي' };
    case 'fawn':
      return { color: '#7A4223', label: 'كونياك بارز' };
    case 'linen':
      return { color: '#C6B79F', label: 'كتان دافئ' };
    case 'leather':
    default:
      return { color: '#4B281B', label: 'جلد طبيعي' };
  }
}

function isPointInsideElement(el: HTMLElement | null, x: number, y: number, pad = 10): boolean {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
}

export default function App() {
  const sahifa = useSahifaState();
  const todayIso = getTodayIso();
  const now = new Date();

  const [viewYear] = useState(now.getFullYear());
  const [viewMonth] = useState(now.getMonth());
  const [selectedDate] = useState(todayIso);

  // Studio Camera, Open-Desk Rig & Material State
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('overview');
  const [lightEditorOpen, setLightEditorOpen] = useState(false);
  const [liteGenOpen, setLiteGenOpen] = useState(false);   // مولد الكتب للزوار
  const [fahesOpen, setFahesOpen] = useState(false);   // الفاحص
  const [cameraRequestNonce, setCameraRequestNonce] = useState(0);
  const [lensFov, setLensFov] = useState<number>(38);
  const [activeBookId, setActiveBookId] = useState<string>(
    () => sahifa.state.deskBookIds[0] || sahifa.state.books[0]?.id || 'book_khatma'
  );
  const [folioOpen, setFolioOpen] = useState(false);
  const [binderFolded, setBinderFolded] = useState(false);
  const [stationBookId, setStationBookId] = useState<string | null>(null);
  const [focusedFlipTarget, setFocusedFlipTarget] = useState<'binder' | string>('binder');
  const [sheetStatus, setSheetStatus] = useState<{ sheet: number; total: number; label: string }>({
    sheet: 1,
    total: 100,
    label: 'الدفتر البني',
  });
  const [pageFlipRequest, setPageFlipRequest] = useState<PageFlipRequest>({
    nonce: 0,
    direction: 1,
    target: 'binder',
  });
  const [hoveredMeta, setHoveredMeta] = useState<InteractiveMeta | null>(null);
  const [dockOpen, setDockOpen] = useState(true);

  // «إضافة» Popup State (Library Drag-and-Drop + Craft New Book + Standalone Book Export)
  const [addPopupOpen, setAddPopupOpen] = useState(false);
  const [addPopupTab, setAddPopupTab] = useState<'shelf' | 'craft'>('shelf');
  const [addCategory, setAddCategory] = useState<AddCategory>('book');
  const [deskNotes, setDeskNotes] = useState<DeskNote[]>(loadDeskNotes);
  const [selectedDeskItem, setSelectedDeskItem] = useState<string | null>(null);
  const [newBookName, setNewBookName] = useState('');
  const [newBookLayout, setNewBookLayout] = useState<JournalLayoutType>('trifold_wrap');
  const [newBookSize, setNewBookSize] = useState<JournalSizeCode>('A6');
  const [newBookSkin, setNewBookSkin] = useState<JournalLeatherSkin>('croc_oxblood');
  const [exportingId, setExportingId] = useState<string | null>(null);

  // Bidirectional Drag-and-Drop Refs & Live Drag Overlays
  const canvasBridgeRef = useRef<SahifaCanvasBridge | null>(null);
  // the paper notes on the desk: kept in this browser and handed to the scene whenever they change
  useEffect(() => {
    saveDeskNotes(deskNotes);
    const assets = new Map(NOTE_ASSETS.map((a) => [a.id, a]));
    canvasBridgeRef.current?.setDeskNotes?.(
      deskNotes.flatMap((n) => {
        const a = assets.get(n.asset);
        if (!a) return [];
        return [{
          ...n, url: noteUrl(a), width: a.width,
          ...(a.slots ? { slotsUrl: slotsUrl(a), slots: a.slots, photos: a.slots.map((_, i) => { const k = n.photos?.[i]; return k ? loadSlotPhoto(k) : null; }) } : {}),
        }];
      })
    );
  }, [deskNotes]);
  const addPopupRef = useRef<HTMLDivElement | null>(null);
  const addButtonRef = useRef<HTMLButtonElement | null>(null);
  const returnDropZoneRef = useRef<HTMLDivElement | null>(null);

  const [deskBookDrag, setDeskBookDrag] = useState<DeskBookDragState>({
    active: false,
    bookId: null,
    clientX: 0,
    clientY: 0,
  });

  const [libraryDrag, setLibraryDrag] = useState<{
    book: SahifaBook;
    clientX: number;
    clientY: number;
    overDesk: boolean;
  } | null>(null);

  const deskBookSet = useMemo(() => new Set(sahifa.state.deskBookIds), [sahifa.state.deskBookIds]);

  const deskBooks = useMemo(
    () =>
      sahifa.state.deskBookIds
        .map((id) => sahifa.state.books.find((b) => b.id === id))
        .filter((b): b is SahifaBook => Boolean(b))
        .slice(0, MAX_DESK_BOOKS),
    [sahifa.state.books, sahifa.state.deskBookIds]
  );

  const libraryBooks = useMemo(
    () => sahifa.state.books.filter((b) => !deskBookSet.has(b.id)),
    [sahifa.state.books, deskBookSet]
  );

  const activeBook = useMemo(() => {
    return (
      sahifa.state.books.find((b) => b.id === activeBookId) ||
      deskBooks[0] ||
      sahifa.state.books[0]
    );
  }, [activeBookId, deskBooks, sahifa.state.books]);

  const deskDragOverReturnZone = useMemo(() => {
    if (!deskBookDrag.active || !deskBookDrag.bookId) return false;
    return (
      isPointInsideElement(addPopupRef.current, deskBookDrag.clientX, deskBookDrag.clientY, 12) ||
      isPointInsideElement(returnDropZoneRef.current, deskBookDrag.clientX, deskBookDrag.clientY, 16) ||
      isPointInsideElement(addButtonRef.current, deskBookDrag.clientX, deskBookDrag.clientY, 16)
    );
  }, [deskBookDrag]);

  const focusCamera = useCallback((preset: CameraPresetId) => {
    setCameraPreset(preset);
    setCameraRequestNonce((n) => n + 1);
  }, []);

  const triggerTargetPageFlip = useCallback(
    (direction: 1 | -1) => {
      setPageFlipRequest((prev) => ({
        nonce: prev.nonce + 1,
        direction,
        target: focusedFlipTarget,
      }));
    },
    [focusedFlipTarget]
  );

  // Keyboard shortcut: H to hide/show bottom studio dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'h' || e.key === 'H' || e.key === 'ا') {
        if (!e.metaKey && !e.ctrlKey && !e.altKey) {
          setDockOpen((v) => !v);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Pointer-event drag-and-drop from «إضافة» popup onto the 3D wooden desk!
  const startLibraryBookDrag = useCallback(
    (book: SahifaBook, e: React.PointerEvent) => {
      if (e.button !== 0) return;
      e.preventDefault();

      const startX = e.clientX;
      const startY = e.clientY;
      let dragging = false;

      const onMove = (ev: PointerEvent) => {
        const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
        if (!dragging && dist > 6) {
          dragging = true;
        }
        if (dragging) {
          const insidePopup = isPointInsideElement(addPopupRef.current, ev.clientX, ev.clientY, 0);
          setLibraryDrag({
            book,
            clientX: ev.clientX,
            clientY: ev.clientY,
            overDesk: !insidePopup,
          });
        }
      };

      const onUp = (ev: PointerEvent) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
        setLibraryDrag(null);

        if (!dragging) return;
        const insidePopup = isPointInsideElement(addPopupRef.current, ev.clientX, ev.clientY, 0);
        if (insidePopup) return;

        if (sahifa.state.deskBookIds.length >= MAX_DESK_BOOKS) {
          sahifa.showToast('الحد الأقصى ٣ كتب على الطاولة — اسحب كتاباً إلى «إضافة» لإرجاعه أولاً');
          return;
        }

        const worldPt = canvasBridgeRef.current?.projectClientToDesk(ev.clientX, ev.clientY);
        if (worldPt) {
          canvasBridgeRef.current?.setPendingBookDropPos(book.id, worldPt.x, worldPt.z);
        }
        if (sahifa.placeBookOnDesk(book.id)) {
          setActiveBookId(book.id);
          setFocusedFlipTarget(book.id);
        }
      };

      const onCancel = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
        setLibraryDrag(null);
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
    },
    [sahifa]
  );

  // Check if a 3D desk book was dropped back onto «إضافة» popup or return drop tray
  const handleDeskBookDropReturnCheck = useCallback(
    (bookId: string, clientX: number, clientY: number): boolean => {
      const hitReturn =
        isPointInsideElement(addPopupRef.current, clientX, clientY, 12) ||
        isPointInsideElement(returnDropZoneRef.current, clientX, clientY, 16) ||
        isPointInsideElement(addButtonRef.current, clientX, clientY, 16);
      if (!hitReturn) return false;

      sahifa.returnBookToLibrary(bookId);
      if (stationBookId === bookId) {
        setStationBookId(null);
      }
      if (focusedFlipTarget === bookId) {
        setFocusedFlipTarget('binder');
      }
      return true;
    },
    [focusedFlipTarget, sahifa, stationBookId]
  );

  const handleExportBook = useCallback(
    async (book: SahifaBook) => {
      if (exportingId) return;
      setExportingId(book.id);
      try {
        const res = await exportSingleLeatherBookZip(book);
        sahifa.showToast(`تم تصدير «${res.bookName}» بكوده وخاماته (${res.fileName})`);
      } catch {
        sahifa.showToast('تعذر تصدير حزمة الكتاب حالياً');
      } finally {
        setExportingId(null);
      }
    },
    [exportingId, sahifa]
  );

  const handleExportBinder = useCallback(async () => {
    if (exportingId || !activeBook) return;
    setExportingId('binder');
    try {
      const res = await exportBrownBinderZip(activeBook, selectedDate);
      sahifa.showToast(`تم تصدير «${res.bookName}» بكوده وخاماته (${res.fileName})`);
    } catch {
      sahifa.showToast('تعذر تصدير الدفتر البني حالياً');
    } finally {
      setExportingId(null);
    }
  }, [activeBook, exportingId, sahifa, selectedDate]);

  const handleSelectLighting = useCallback(
    (preset: StudioLightingPreset) => {
      sahifa.updatePreferences({
        lightingPreset: preset,
        theme: preset === 'evening' ? 'dark' : 'light',
        lampOn: preset === 'evening' ? true : sahifa.state.preferences.lampOn,
      });
    },
    [sahifa]
  );

  const handleSheetStatusChange = useCallback(
    (ev: SheetStatusEvent) => {
      setFocusedFlipTarget(ev.target);
      const bookName =
        ev.target === 'binder'
          ? 'الدفتر البني'
          : sahifa.state.books.find((b) => b.id === ev.target)?.name || 'الدفتر';
      setSheetStatus({ sheet: ev.sheet, total: ev.total, label: bookName });

      if (ev.target === 'binder') {
        if (ev.action === 'closed' || ev.action === 'finished') {
          setBinderFolded(true);
        } else if (ev.action === 'opened') {
          setBinderFolded(false);
        }
      }
      if (ev.action === 'finished') {
        sahifa.showToast(`انتهى دفتر «${bookName}» (${ev.total} ورقة) وتم إغلاقه`);
      }
    },
    [sahifa]
  );

  // Center click -> Camera zooms straight onto element (handled in canvas via live world position!)
  // Edge click -> Opens / Flips pages sequentially until finished!
  const handle3DInteract = useCallback(
    (meta: InteractiveMeta, zone: ClickZone) => {
      if (meta.type === 'lamp') {
        const nextLamp = !sahifa.state.preferences.lampOn;
        sahifa.updatePreferences({ lampOn: nextLamp });
        return;
      }

      if (meta.type === 'calendar') {
        if (zone !== 'center') {
          setFolioOpen((v) => !v);
        }
        return;
      }

      if (meta.type === 'notebook') {
        setFocusedFlipTarget('binder');
        return;
      }

      if (meta.type === 'book' && meta.bookId) {
        setActiveBookId(meta.bookId);
        setFocusedFlipTarget(meta.bookId);
      }
    },
    [sahifa]
  );

  const handleCreateLeatherJournal = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const skinInfo = SKIN_OPTIONS.find((s) => s.id === newBookSkin) || SKIN_OPTIONS[0];
      const title = newBookName.trim() || `دفتر ${newBookSize}`;
      const created = sahifa.createBook({
        name: title,
        subtitle: `${newBookSize} · ١٠٠ ورقة`,
        startDate: todayIso,
        durationDays: 100,
        dailyHours: 1,
        recurrence: 'daily',
        sheetCount: 100,
        coverMaterial: skinInfo.coverMat,
        paperPattern: 'ruled',
        accentColor: skinInfo.accent,
        journalLayout: newBookLayout,
        journalSize: newBookSize,
        leatherSkin: newBookSkin,
        hashtags: [],
        activeOnCalendar: true,
        tasks: [],
      });
      setActiveBookId(created.id);
      setFocusedFlipTarget(created.id);
      setNewBookName('');
      setAddPopupTab('shelf');
    },
    [newBookLayout, newBookName, newBookSize, newBookSkin, sahifa, todayIso]
  );

  const isEvening = sahifa.state.preferences.lightingPreset === 'evening';

  // Solid warm espresso HUD surfaces (zero backdrop-filter over WebGL!)
  const surfaceClass = isEvening
    ? 'bg-[#171411]/94 text-[#F3EFE8] border-[#342D26]'
    : 'bg-[#26201C]/94 text-[#F6F1E9] border-[#443A32]';

  const subtleBtnClass = isEvening
    ? 'bg-[#221E1A] hover:bg-[#2E2822] text-[#EAE3D8] border-[#38312A]'
    : 'bg-[#342C26] hover:bg-[#423830] text-[#F2ECE2] border-[#51453C]';

  const deskIsFull = deskBooks.length >= MAX_DESK_BOOKS;

  return (
    <div dir="rtl" className="relative h-screen w-screen overflow-hidden select-none bg-[#161310]">
      {/* FULL-VIEWPORT 3D SAHIFA STUDIO CANVAS */}
      <div className="absolute inset-0">
        {activeBook && (
          <Sahifa3DCanvas
            state={sahifa.state}
            activeBook={activeBook}
            viewYear={viewYear}
            viewMonth={viewMonth}
            selectedDate={selectedDate}
            cameraPreset={cameraPreset}
            cameraRequestNonce={cameraRequestNonce}
            folioOpen={folioOpen}
            binderFolded={binderFolded}
            stationBookId={stationBookId}
            pageFlipRequest={pageFlipRequest}
            lensFov={lensFov}
            canvasBridgeRef={canvasBridgeRef}
            onInteract={handle3DInteract}
            onHoverChange={setHoveredMeta}
            onStationBookChange={(id) => {
              setStationBookId(id);
              setFocusedFlipTarget(id ?? 'binder');
            }}
            onSheetStatusChange={handleSheetStatusChange}
            onDeskBookDragChange={setDeskBookDrag}
            onDeskBookDropReturnCheck={handleDeskBookDropReturnCheck}
            onDeskItemMoved={(id, x, z) => setDeskNotes((list) => {
              const top = list.reduce((m, d) => Math.max(m, d.layer), -1);
              return list.map((n) => (n.id === id ? { ...n, x, z, layer: n.layer === top ? n.layer : top + 1 } : n));
            })}
            onDeskItemSelect={(id) => {
              const n = deskNotes.find((d) => d.id === id);
              const a = n && NOTE_ASSETS.find((x) => x.id === n.asset);
              if (!a) return;
              setAddCategory(assetCategory(a));
              setSelectedDeskItem(id);
              setAddPopupOpen(true);
            }}
          />
        )}
      </div>

      {fahesOpen && <FahesPanel onClose={() => setFahesOpen(false)} />}

      {liteGenOpen && (
        <LiteBookGenerator
          books={sahifa.state.books}
          skins={SKIN_OPTIONS}
          onClose={() => setLiteGenOpen(false)}
          onSave={(input) => {
            const created = sahifa.createBook(input);
            setActiveBookId(created.id);
            setFocusedFlipTarget(created.id);
            setLiteGenOpen(false);
          }}
        />
      )}

      {/* ULTRA-MINIMAL TOP BRAND + LIVE ZONE/TOAST + RETURN DROP ZONE WHILE DRAGGING A 3D BOOK */}
      <header className="pointer-events-none fixed top-0 inset-x-0 z-20 p-3.5 sm:p-5 flex items-start justify-between gap-4">
        <div className="pointer-events-auto flex flex-col gap-1.5 items-start">
          <button
            type="button"
            onClick={() => focusCamera('overview')}
            className={`px-4 py-2 rounded-2xl border shadow-sm font-display text-sm sm:text-base font-bold tracking-tight text-[#F5E6CE] cursor-pointer whitespace-nowrap ${surfaceClass}`}
          >
            صحيفة رقيم
          </button>

          <AnimatePresence>
            {(sahifa.toast || hoveredMeta) && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.14 }}
                className={`px-3 py-1.5 rounded-xl border text-xs font-medium shadow-xs ${surfaceClass}`}
              >
                {sahifa.toast || hoveredMeta?.label}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Floating return drop target when dragging a 3D book while «إضافة» popup is closed */}
        <AnimatePresence>
          {deskBookDrag.active && !addPopupOpen && (
            <motion.div
              ref={returnDropZoneRef}
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ duration: 0.14 }}
              className={`pointer-events-auto px-4 py-3 rounded-2xl border-2 border-dashed text-xs font-display font-bold shadow-lg flex items-center gap-2 transition-colors ${
                deskDragOverReturnZone
                  ? 'bg-[#C9A356] text-[#1A140B] border-[#F8E7C2]'
                  : 'bg-[#26201C]/95 text-[#F5E6CE] border-[#C9A356]'
              }`}
            >
              <CornerUpLeft className="w-4 h-4 shrink-0" />
              <span>أفلت الكتاب هنا لإرجاعه إلى «إضافة»</span>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* SIDE POPUP WINDOW NAMED «إضافة» (MAX 3 ON DESK · BIDIRECTIONAL DRAG & DROP · STANDALONE EXPORT) */}
      <AnimatePresence>
        {addPopupOpen && (
          <motion.div
            ref={addPopupRef}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className={`fixed top-16 sm:top-20 right-3.5 sm:right-5 z-30 w-[calc(100vw-1.75rem)] max-w-[360px] max-h-[calc(100vh-12.5rem)] flex flex-col rounded-2xl border shadow-2xl overflow-hidden transition-colors ${surfaceClass} ${
              deskBookDrag.active
                ? deskDragOverReturnZone
                  ? 'ring-2 ring-[#F5D68E] border-[#F5D68E]'
                  : 'ring-2 ring-[#C9A356]/70 border-[#C9A356]'
                : ''
            }`}
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <BookCopy className="w-4 h-4 text-[#D9B468] shrink-0" />
                <h2 className="font-display text-sm font-bold text-[#F5E6CE] truncate">
                  إضافة
                </h2>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-[#1A1512] border border-[#443A32] text-[#E5BD7E]">
                  {deskBooks.length}/{MAX_DESK_BOOKS} على الطاولة
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAddPopupOpen(false)}
                className={`w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer shrink-0 ${subtleBtnClass}`}
                title="إغلاق"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Active 3D-to-Popup Drop-Back Banner */}
            {deskBookDrag.active && (
              <div
                className={`px-4 py-2.5 text-xs font-display font-bold flex items-center justify-center gap-2 shrink-0 transition-colors ${
                  deskDragOverReturnZone
                    ? 'bg-[#C9A356] text-[#1A140B]'
                    : 'bg-[#C9A356]/20 text-[#F5E6CE] border-b border-[#C9A356]/40'
                }`}
              >
                <CornerUpLeft className="w-4 h-4" />
                <span>أفلت الكتاب هنا لإرجاعه من الطاولة إلى «إضافة»</span>
              </div>
            )}

            {/* Categories: دفتر / ورق / ملاحظات / ستكر / صور */}
            <div className="px-3 pt-2.5 flex items-center gap-1 shrink-0">
              {ADD_CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setAddCategory(c.id)}
                  className={`flex-1 h-8 rounded-xl text-xs font-display font-semibold cursor-pointer transition-colors ${
                    addCategory === c.id ? 'bg-[#C9A356] text-[#1C160C]' : 'bg-white/[0.05] text-[#E8DCCB] hover:bg-white/[0.1]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            {/* Tabs */}
            {addCategory === 'book' && (
            <div className="px-3 pt-2.5 pb-2 flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setAddPopupTab('shelf')}
                className={`flex-1 h-8 rounded-xl text-xs font-display font-semibold cursor-pointer transition-colors ${
                  addPopupTab === 'shelf'
                    ? 'bg-[#C9A356] text-[#1C160C]'
                    : `border ${subtleBtnClass}`
                }`}
              >
                الكتب والتصدير ({sahifa.state.books.length})
              </button>
              <button
                type="button"
                onClick={() => setAddPopupTab('craft')}
                className={`flex-1 h-8 rounded-xl text-xs font-display font-semibold cursor-pointer transition-colors ${
                  addPopupTab === 'craft'
                    ? 'bg-[#C9A356] text-[#1C160C]'
                    : `border ${subtleBtnClass}`
                }`}
              >
                صناعة دفتر جديد
              </button>
              <button
                type="button"
                onClick={() => setLiteGenOpen(true)}
                className={`flex-1 h-8 rounded-xl text-xs font-display font-semibold cursor-pointer transition-colors border ${subtleBtnClass}`}
              >
                توليد الكتب
              </button>
            </div>
            )}

            {/* Scrollable Body */}
            <div className={`px-3 pb-3 overflow-y-auto flex-1 flex flex-col gap-3 ${addCategory === 'book' ? '' : 'pt-3'}`}>
              {addCategory !== 'book' ? (
                <AddCategoryBody
                  category={addCategory}
                  deskNotes={deskNotes}
                  selectedId={selectedDeskItem}
                  onSelect={setSelectedDeskItem}
                  onAdd={(assetId) => {
                    const placed = placeNewNote(assetId, deskNotes);
                    setDeskNotes((list) => [...list, placed]);
                    if (placed.photos) setSelectedDeskItem(placed.id);
                  }}
                  onRemove={(id) => {
                    deskNotes.find((n) => n.id === id)?.photos?.forEach((k) => k && dropSlotPhoto(k));
                    setDeskNotes((list) => list.filter((n) => n.id !== id));
                  }}
                  onSetPhoto={async (id, slot, file) => {
                    let key: string;
                    try { key = await storeSlotPhoto(file); } catch { window.alert('مساحة التخزين في المتصفح ممتلئة'); return; }
                    setDeskNotes((list) => list.map((n) => {
                      if (n.id !== id) return n;
                      const photos = [...(n.photos ?? [])];
                      if (photos[slot]) dropSlotPhoto(photos[slot]!);
                      photos[slot] = key;
                      return { ...n, photos };
                    }));
                  }}
                  onClearPhoto={(id, slot) => setDeskNotes((list) => list.map((n) => {
                    if (n.id !== id || !n.photos?.[slot]) return n;
                    dropSlotPhoto(n.photos[slot]!);
                    const photos = [...n.photos];
                    photos[slot] = null;
                    return { ...n, photos };
                  }))}
                />
              ) : addPopupTab === 'shelf' ? (
                <>
                  {/* Brief Bidirectional Drag Hint */}
                  <p className="text-[11px] leading-relaxed text-[#C9BBA9] px-1">
                    الحد الأقصى على الطاولة <strong className="text-[#F5E6CE]">٣ كتب</strong> لثبات الأداء. اسحب أي كتاب وأفلته على الطاولة، أو اسحب أي كتاب من الطاولة إلى هنا لإرجاعه.
                  </p>

                  {/* Stored Library Books (Draggable onto 3D Desk) */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[11px] font-semibold text-[#D9B468]">
                        الكتب المحفوظة — اسحب للطاولة ({libraryBooks.length})
                      </span>
                    </div>

                    {libraryBooks.length === 0 ? (
                      <div className="px-3 py-4 rounded-xl bg-[#1A1512]/70 border border-[#3B322B] text-center text-[11px] text-[#A89A8A]">
                        لا توجد كتب إضافية محفوظة حالياً — اصنع دفتراً جديداً أو أرجع كتاباً من الطاولة.
                      </div>
                    ) : (
                      libraryBooks.map((book) => {
                        const sw = getBookSwatch(book);
                        const isExporting = exportingId === book.id;
                        return (
                          <div
                            key={book.id}
                            onPointerDown={(e) => {
                              // Ignore pointerdown on action buttons inside the card
                              if ((e.target as HTMLElement).closest('button')) return;
                              startLibraryBookDrag(book, e);
                            }}
                            className={`group rounded-xl border p-2.5 flex items-center justify-between gap-2 transition-colors ${
                              deskIsFull
                                ? 'bg-[#1D1814]/80 border-[#3A312A] cursor-grab'
                                : 'bg-[#2D2621] hover:bg-[#372F28] border-[#4A3F36] cursor-grab active:cursor-grabbing'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <GripVertical className="w-3.5 h-3.5 text-[#9C8D7C] shrink-0" />
                              <span
                                className="w-5 h-7 rounded-md border border-white/25 shrink-0 shadow-xs"
                                style={{ backgroundColor: sw.color }}
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-[#F5EFE6] truncate">
                                  {book.name}
                                </div>
                                <div className="text-[10px] text-[#B8A996] truncate">
                                  {book.journalSize || 'A6'} · {sw.label}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  if (sahifa.placeBookOnDesk(book.id)) {
                                    setActiveBookId(book.id);
                                    setFocusedFlipTarget(book.id);
                                  }
                                }}
                                title={
                                  deskIsFull
                                    ? 'الطاولة ممتلئة (٣/٣) — أرجع كتاباً أولاً'
                                    : 'إضافة إلى الطاولة'
                                }
                                className={`h-7 px-2 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                                  deskIsFull
                                    ? 'bg-[#26201B] text-[#8E8072] border border-[#3B322B]'
                                    : 'bg-[#C9A356] hover:bg-[#D7B265] text-[#1A140B]'
                                }`}
                              >
                                <Plus className="w-3 h-3" />
                                <span>وضع</span>
                              </button>
                              <button
                                type="button"
                                disabled={Boolean(exportingId)}
                                onClick={() => handleExportBook(book)}
                                title="تصدير هذا الكتاب مستقلاً بكوده وخاماته (ZIP)"
                                className={`h-7 px-2 rounded-lg border text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors ${subtleBtnClass}`}
                              >
                                {isExporting ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <ArrowDownToLine className="w-3 h-3 text-[#E5BD7E]" />
                                )}
                                <span>تصدير</span>
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="h-px bg-white/10" />

                  {/* Currently On-Desk Books (Returnable & Exportable) */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[11px] font-semibold text-[#9BD8B3] px-1">
                      على الطاولة الآن ({deskBooks.length}/{MAX_DESK_BOOKS})
                    </span>

                    {deskBooks.map((book) => {
                      const sw = getBookSwatch(book);
                      const isExporting = exportingId === book.id;
                      return (
                        <div
                          key={book.id}
                          className="rounded-xl border border-[#473D34] bg-[#1F1A16] p-2.5 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-5 h-7 rounded-md border border-white/25 shrink-0"
                              style={{ backgroundColor: sw.color }}
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#F5EFE6] truncate">
                                {book.name}
                              </div>
                              <div className="text-[10px] text-[#B8A996] truncate">
                                {book.journalSize || 'A6'} · {sw.label}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                sahifa.returnBookToLibrary(book.id);
                                if (stationBookId === book.id) setStationBookId(null);
                                if (focusedFlipTarget === book.id) setFocusedFlipTarget('binder');
                              }}
                              title="إرجاع الكتاب إلى نافذة إضافة"
                              className={`h-7 px-2 rounded-lg border text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors ${subtleBtnClass}`}
                            >
                              <CornerUpLeft className="w-3 h-3 text-[#E8A98E]" />
                              <span>إرجاع</span>
                            </button>
                            <button
                              type="button"
                              disabled={Boolean(exportingId)}
                              onClick={() => handleExportBook(book)}
                              title="تصدير هذا الكتاب مستقلاً بكوده وخاماته (ZIP)"
                              className={`h-7 px-2 rounded-lg border text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors ${subtleBtnClass}`}
                            >
                              {isExporting ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <ArrowDownToLine className="w-3 h-3 text-[#E5BD7E]" />
                              )}
                              <span>تصدير</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    {/* Main Brown Leather 6-Ring Binder Export Row */}
                    <div className="rounded-xl border border-[#473D34] bg-[#1F1A16] p-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-5 h-7 rounded-md border border-white/25 shrink-0"
                          style={{ backgroundColor: '#5B3722' }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#F5EFE6] truncate">
                            الدفتر البني الجلدي (٦ حلقات)
                          </div>
                          <div className="text-[10px] text-[#B8A996] truncate">
                            دفتر المكتب الأساسي · ١٠٠ ورقة
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={Boolean(exportingId)}
                        onClick={handleExportBinder}
                        title="تصدير الدفتر البني مستقلاً بكوده وخاماته (ZIP)"
                        className={`h-7 px-2.5 rounded-lg border text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors shrink-0 ${subtleBtnClass}`}
                      >
                        {exportingId === 'binder' ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <ArrowDownToLine className="w-3 h-3 text-[#E5BD7E]" />
                        )}
                        <span>تصدير</span>
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                /* Craft New Book Form (التقسيمة · المقاس · نوع الخامة) */
                <form onSubmit={handleCreateLeatherJournal} className="flex flex-col gap-3">
                  <input
                    type="text"
                    value={newBookName}
                    onChange={(e) => setNewBookName(e.target.value)}
                    placeholder="اسم الدفتر (مثال: يوميات التأمل)"
                    className="w-full h-9 px-3 rounded-xl bg-[#1A1512] border border-[#443A32] text-xs text-[#F5EFE6] placeholder:text-[#9E9082] focus:outline-none focus:border-[#C9A356]"
                  />

                  <div className="flex flex-col gap-1.5">
                    <span className="text-[11px] font-medium text-[#C8B9A6]">التقسيمة والطي</span>
                    <div className="grid grid-cols-1 gap-1.5">
                      {LAYOUT_OPTIONS.map((opt) => {
                        const active = newBookLayout === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setNewBookLayout(opt.id)}
                            className={`text-right px-3 py-2 rounded-xl border transition-colors cursor-pointer ${
                              active
                                ? 'border-[#C9A356] bg-[#C9A356]/18 text-[#F9E9C6]'
                                : subtleBtnClass
                            }`}
                          >
                            <div className="text-xs font-semibold">{opt.label}</div>
                            <div className="text-[10px] opacity-75 mt-0.5">{opt.desc}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[#C8B9A6]">المقاس</span>
                    <div className="flex items-center gap-1.5">
                      {SIZE_OPTIONS.map((sz) => {
                        const active = newBookSize === sz.id;
                        return (
                          <button
                            key={sz.id}
                            type="button"
                            onClick={() => setNewBookSize(sz.id)}
                            className={`h-7 px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#C9A356] text-[#1C160C] border-[#C9A356]'
                                : subtleBtnClass
                            }`}
                          >
                            {sz.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="text-[11px] font-medium text-[#C8B9A6]">نوع الخامة</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {SKIN_OPTIONS.map((sk) => {
                        const active = newBookSkin === sk.id;
                        return (
                          <button
                            key={sk.id}
                            type="button"
                            onClick={() => setNewBookSkin(sk.id)}
                            className={`h-8 px-2.5 rounded-xl border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                              active
                                ? 'border-[#C9A356] bg-[#C9A356]/20 text-[#F9E9C6]'
                                : subtleBtnClass
                            }`}
                          >
                            <span
                              className="w-3 h-3 rounded-full border border-white/30 shrink-0"
                              style={{ backgroundColor: sk.swatch }}
                            />
                            <span className="truncate">{sk.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="h-9 mt-1 rounded-xl bg-[#C9A356] hover:bg-[#D4B064] text-[#1A140B] font-display text-xs font-bold cursor-pointer transition-colors"
                  >
                    {deskIsFull ? 'حفظ الدفتر في نافذة «إضافة»' : 'صناعة ووضع الدفتر على الطاولة'}
                  </button>
                </form>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* FLOATING DRAG GHOST WHEN DRAGGING A BOOK FROM «إضافة» TO THE 3D DESK */}
      {libraryDrag && (
        <div
          className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2"
          style={{ left: libraryDrag.clientX, top: libraryDrag.clientY }}
        >
          <div
            className={`px-3 py-2 rounded-xl border shadow-2xl flex items-center gap-2.5 ${
              libraryDrag.overDesk && !deskIsFull
                ? 'bg-[#C9A356] text-[#1A140B] border-[#F9E9C6]'
                : 'bg-[#26201C] text-[#F5EFE6] border-[#C9A356]'
            }`}
          >
            <span
              className="w-4 h-6 rounded border border-white/30 shrink-0"
              style={{ backgroundColor: getBookSwatch(libraryDrag.book).color }}
            />
            <div className="text-xs font-display font-bold whitespace-nowrap">
              {libraryDrag.book.name}
            </div>
            <span className="text-[10px] opacity-85 whitespace-nowrap">
              {deskIsFull
                ? 'الطاولة ممتلئة ٣/٣'
                : libraryDrag.overDesk
                  ? 'أفلت للوضع هنا'
                  : 'اسحب نحو الطاولة'}
            </span>
          </div>
        </div>
      )}

      {/* COLLAPSIBLE 3D STUDIO BAR (CAMERA · RIG · إضافة · LIGHTING · MATERIALS) */}
      <div className="pointer-events-none fixed bottom-3 sm:bottom-4 inset-x-0 z-20 flex flex-col items-center px-3">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className={`pointer-events-auto mb-1.5 px-3.5 py-1 rounded-full border text-[11px] font-display font-medium shadow-xs flex items-center gap-1.5 cursor-pointer transition-colors ${surfaceClass}`}
        >
          {dockOpen ? (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>إخفاء شريط الكاميرا والخامات</span>
            </>
          ) : (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>الكاميرا والخامات</span>
            </>
          )}
        </button>

        <AnimatePresence initial={false}>
          {dockOpen && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className={`pointer-events-auto w-full max-w-5xl rounded-2xl border shadow-lg px-3 py-2.5 flex flex-col gap-2 ${surfaceClass}`}
            >
              {/* Row 1: Camera Presets + Focal Length Lens Selector */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 overflow-x-auto">
                  {CAMERA_NAV.map((cam) => {
                    const Icon = cam.icon;
                    const active = cameraPreset === cam.id;
                    return (
                      <button
                        key={cam.id}
                        type="button"
                        onClick={() => focusCamera(cam.id)}
                        className={`h-8 px-2.5 sm:px-3 rounded-xl text-xs font-display font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-[#C9A356] text-[#1C160C] font-semibold'
                            : `border ${subtleBtnClass}`
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{cam.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Camera Lens Focal Length */}
                <div className="flex items-center gap-1">
                  <Camera className="w-3.5 h-3.5 opacity-65 ml-1" />
                  {LENS_OPTIONS.map((lens) => {
                    const active = lensFov === lens.fov;
                    return (
                      <button
                        key={lens.fov}
                        type="button"
                        onClick={() => setLensFov(lens.fov)}
                        className={`h-8 px-2.5 rounded-xl text-[11px] font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#9A6B2F] text-white'
                            : `border ${subtleBtnClass}`
                        }`}
                      >
                        {lens.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="h-px w-full bg-current opacity-10" />

              {/* Row 2: 3D Book Mechanics + «إضافة» Popup Trigger + Lighting & Desk Wood Materials */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                {/* Physical 3D Book Rig Actions */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    ref={addButtonRef}
                    type="button"
                    onClick={() => setAddPopupOpen((v) => !v)}
                    className={`h-8 px-3 rounded-xl text-xs font-display font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      addPopupOpen || (deskBookDrag.active && deskDragOverReturnZone)
                        ? 'bg-[#C9A356] text-[#1C160C]'
                        : `border ${subtleBtnClass}`
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة</span>
                    <span className="text-[10px] opacity-80">
                      ({deskBooks.length}/{MAX_DESK_BOOKS})
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setBinderFolded((v) => !v);
                      setFocusedFlipTarget('binder');
                    }}
                    className={`h-8 px-2.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${subtleBtnClass}`}
                  >
                    <FoldHorizontal className="w-3.5 h-3.5 text-[#E5BD7E]" />
                    <span>{binderFolded ? 'فتح الدفتر البني' : 'طي الدفتر البني'}</span>
                  </button>

                  {/* Sequential 1..100 Page Flip Controls */}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => triggerTargetPageFlip(1)}
                      className={`h-8 px-2.5 rounded-xl border text-xs font-medium flex items-center gap-1 cursor-pointer transition-colors ${subtleBtnClass}`}
                      title="تقليب الورقة التالية"
                    >
                      <ChevronRight className="w-3.5 h-3.5 text-[#E5BD7E]" />
                      <span>
                        ورقة {sheetStatus.sheet}/{sheetStatus.total}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerTargetPageFlip(-1)}
                      className={`h-8 w-8 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${subtleBtnClass}`}
                      title="الورقة السابقة / إغلاق"
                    >
                      <ChevronLeft className="w-3.5 h-3.5 text-[#E5BD7E]" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setFolioOpen((v) => !v)}
                    className={`h-8 px-2.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${subtleBtnClass}`}
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#9BD8B3]" />
                    <span>{folioOpen ? 'إغلاق التقويم' : 'فتح التقويم'}</span>
                  </button>
                </div>

                {/* Lighting Mood & Desk Wood Tone */}
                <div className="flex items-center gap-2 flex-wrap">
                  {/* Wood Material Swatches */}
                  <div className="flex items-center gap-1">
                    {(Object.keys(DESK_WOOD_PALETTE) as DeskWoodTone[]).map((tone) => {
                      const p = DESK_WOOD_PALETTE[tone];
                      const active = sahifa.state.preferences.deskWoodTone === tone;
                      return (
                        <button
                          key={tone}
                          type="button"
                          onClick={() => sahifa.updatePreferences({ deskWoodTone: tone })}
                          className={`h-8 px-2.5 rounded-xl border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                            active
                              ? 'border-[#C9A356] bg-[#C9A356]/20 text-[#F8E7C2]'
                              : subtleBtnClass
                          }`}
                        >
                          <span
                            className="w-3 h-3 rounded-full border border-white/25"
                            style={{ backgroundColor: p.base }}
                          />
                          <span>{p.label.split(' ')[0]}</span>
                        </button>
                      );
                    })}
                  </div>

                  <span className="h-4 w-px bg-current opacity-15 hidden sm:inline-block" />

                  {/* محرر الإضاءة: opens Lama's light studio (it replaces the moods and the lamp switch) */}
                  <button
                    type="button"
                    onClick={() => setLightEditorOpen(canvasBridgeRef.current?.toggleLightEditor?.() ?? false)}
                    className={`h-8 px-2.5 rounded-xl text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer ${
                      lightEditorOpen ? 'bg-[#C9A356] text-[#1D160B]' : `border ${subtleBtnClass}`
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                    <span>محرر الإضاءة</span>
                  </button>

                  {/* فاحص: Lama's inspector over the app's rendering code */}
                  <button
                    type="button"
                    onClick={() => setFahesOpen(true)}
                    className={`h-8 px-2.5 rounded-xl text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer border ${subtleBtnClass}`}
                  >
                    <ScanSearch className="w-3.5 h-3.5" />
                    <span>فاحص</span>
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
