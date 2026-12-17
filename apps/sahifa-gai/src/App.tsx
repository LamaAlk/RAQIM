import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDownToLine,
  BookCopy,
  BookOpen,
  Calendar,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CornerUpLeft,
  Eye,
  FileText,
  Film,
  FoldHorizontal,
  FolderOpen,
  GripVertical,
  Image as ImageIcon,
  LampDesk,
  LayoutGrid,
  Library,
  Loader2,
  Magnet,
  Maximize2,
  Moon,
  PenTool,
  Pin,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Square,
  StickyNote,
  Sun,
  Sunset,
  Workflow,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useSahifaState } from './hooks/useSahifaState';
import {
  DESK_WOOD_PALETTE,
  MAX_DESK_BOOKS,
  createDefaultPaperFolioState,
  createDefaultWaraqFlowState,
  getTodayIso,
} from './data/sahifaData';
import {
  EPHEMERA_CATALOG,
  type EphemeraAssetDef,
  type EphemeraCategory,
} from './data/ephemeraCatalog';
import {
  getDetectedScreenCount,
  getProceduralPreviewDataUrl,
} from './scene/ephemeraEngine';
import type {
  CameraPresetId,
  CameraProximityLevel,
  CoverMaterial,
  DeskWoodTone,
  JournalLayoutType,
  JournalLeatherSkin,
  JournalSizeCode,
  PlanAccentColor,
  RenderQualityPreset,
  SahifaBook,
  StudioEphemeraHostType,
  StudioLightingPreset,
} from './types/sahifa';
import {
  Sahifa3DCanvas,
  isFrontBoardEditCamera,
  type DeskBookDragState,
  type PageFlipRequest,
  type SahifaCanvasBridge,
  type SheetStatusEvent,
  type ElementKey,
  type ElementQuad,
} from './components/Sahifa3DCanvas';
import {
  ElementDataPanel,
  SectionsPopup,
  EditToolsLayer,
  loadElementMeta,
  saveElementMeta,
  elementDefaultName,
  projectOfElement,
  type ElementMeta,
} from './components/ElementGesturePanels';
import { registerInkAsset } from './data/ephemeraCatalog';
import { Book2DView, type Book2DRect } from './components/Book2DView';
import { QuickJumpPanel, type JumpTarget } from './components/QuickJumpPanel';
import type { BookSpread2D } from './scene/sahifaSceneBuilder';
import { EphemeraInspector } from './components/EphemeraInspector';
import {
  Board2DEditOverlay,
  type Board2DScreenRect,
} from './components/Board2DEditOverlay';
import { PaperFolio2DOverlay } from './components/PaperFolio2DOverlay';
import { QuickSceneNavBar, type QuickSceneZoneId } from './components/QuickSceneNavBar';
import { WaraqFlowModal } from './components/WaraqFlowModal';
import type {
  ClickZone,
  EphemeraSurfaceHit,
  InteractiveMeta,
} from './scene/sahifaSceneBuilder';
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
  { id: 'topdown', label: 'علوي (عين الطائر)', icon: LayoutGrid },
  { id: 'front', label: 'أمامي نقي', icon: Square },
  { id: 'editorial', label: 'التحريري', icon: Maximize2 },
  { id: 'board2d', label: 'تحرير 2D للوح الجداري', icon: PenTool },
  { id: 'folio2d', label: 'ملف الورق (منظور أمامي)', icon: FolderOpen },
  { id: 'notebook', label: 'الدفتر البني', icon: BookOpen },
  { id: 'calendar', label: 'ملف الورق 3D', icon: Calendar },
  { id: 'deskRight', label: 'طاولة جزء يمين', icon: LayoutGrid },
  { id: 'deskLeft', label: 'طاولة جزء يسار', icon: LayoutGrid },
  { id: 'shelves', label: 'رفّي الكتب', icon: Library },
  { id: 'bookshelf', label: 'الكتب', icon: BookCopy },
  { id: 'board', label: 'اللوح', icon: Pin },
  { id: 'lamp', label: 'المصباح', icon: LampDesk },
];

const LIGHTING_OPTIONS: {
  id: StudioLightingPreset;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'noir', label: 'عاتم للغاية', icon: Film },
  { id: 'evening', label: 'خافت دافئ', icon: Moon },
  { id: 'golden', label: 'مضيء قليلاً', icon: Sunset },
  { id: 'morning', label: 'ضوء ناعم', icon: Sun },
];

const LENS_OPTIONS: { fov: number; label: string; title: string }[] = [
  {
    fov: 14,
    label: 'فل سكرين',
    title: 'زاوية حادة (14°): ملء الشاشة رأسياً أو أمامياً بالكامل حسب موضع العنصر',
  },
  { fov: 30, label: '30mm', title: 'عدسة مقرّبة 30mm' },
  { fov: 38, label: '38mm', title: 'عدسة قياسية 38mm' },
  { fov: 48, label: '48mm', title: 'عدسة واسعة 48mm' },
];

const QUALITY_OPTIONS: { id: RenderQualityPreset; label: string; title: string }[] = [
  { id: 'fast', label: 'سريع', title: 'أولوية السرعة وسلاسة الإطارات' },
  { id: 'balanced', label: 'متوازن', title: 'توازن بين الأداء وجودة الإضاءة والظلال' },
  { id: 'cinematic', label: 'سينمائي', title: 'أعلى دقة للظلال والتظليل المحيطي GTAO وجودة 2x' },
];

const BOARD_PAGE_LABELS = ['فلين', 'بيضاء سادة', 'مربعات', 'نقط', 'ورق كاملة'] as const;

type DockMenuId = 'camera' | 'books' | 'lighting' | 'studio';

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

type AddDrawerTab = 'books' | EphemeraCategory;

const ADD_DRAWER_TABS: {
  id: AddDrawerTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'books', label: 'دفتر', icon: BookCopy },
  { id: 'paper', label: 'ورق', icon: FileText },
  { id: 'notes', label: 'ملاحظات', icon: StickyNote },
  { id: 'stickers', label: 'ستكر', icon: Sparkles },
  { id: 'photos', label: 'صور', icon: ImageIcon },
];

const PLACEMENT_TARGETS: { id: StudioEphemeraHostType; label: string }[] = [
  { id: 'board', label: 'السبورة' },
  { id: 'book_cover', label: 'غلاف الدفتر' },
  { id: 'book_page', label: 'ورقة الدفتر' },
  { id: 'desk', label: 'الطاولة' },
];

function formatHostHitLabel(hit: EphemeraSurfaceHit | null, books: SahifaBook[]): string {
  if (!hit) return 'اسحب نحو السبورة أو الدفتر أو الطاولة';
  switch (hit.hostType) {
    case 'board':
      return 'السبورة الجدارية';
    case 'book_cover': {
      const b = books.find((bk) => bk.id === hit.hostBookId);
      return `غلاف «${b?.name || 'الدفتر'}»`;
    }
    case 'book_page': {
      const b = books.find((bk) => bk.id === hit.hostBookId);
      return `ورقة «${b?.name || 'الدفتر'}»`;
    }
    case 'binder_cover':
      return 'غلاف الدفتر البني';
    case 'binder_page':
      return 'ورقة الدفتر البني';
    case 'desk':
    default:
      return 'سطح الطاولة';
  }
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
  const [cameraProximity, setCameraProximity] = useState<CameraProximityLevel>(2);
  const [cameraRequestNonce, setCameraRequestNonce] = useState(0);
  const [lensFov, setLensFov] = useState<number>(38);
  const [activeBookId, setActiveBookId] = useState<string>(
    () => sahifa.state.deskBookIds[0] || sahifa.state.books[0]?.id || 'book_khatma'
  );
  const [folioOpen, setFolioOpen] = useState(false);
  const [binderFolded, setBinderFolded] = useState(false);
  const [stationBookId, setStationBookId] = useState<string | null>(null);
  const [focusedFlipTarget, setFocusedFlipTarget] = useState<'binder' | string>('binder');
  const [editorialFocusTarget, setEditorialFocusTarget] = useState<
    'binder' | 'calendar' | 'board' | string
  >('binder');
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
  const [board2DRect, setBoard2DRect] = useState<Board2DScreenRect | null>(null);
  const [dockOpen, setDockOpen] = useState(true);
  const [openDockMenu, setOpenDockMenu] = useState<DockMenuId | null>(null);

  // «إضافة» Popup State (Exact 5 tabs: دفتر · ورق · ملاحظات · ستكر · صور)
  const [addPopupOpen, setAddPopupOpen] = useState(false);
  const [addDrawerTab, setAddDrawerTab] = useState<AddDrawerTab>('books');
  const [bookSubTab, setBookSubTab] = useState<'shelf' | 'craft'>('shelf');
  const [ephemeraTargetHost, setEphemeraTargetHost] = useState<StudioEphemeraHostType>('board');
  const [selectedEphemeraId, setSelectedEphemeraId] = useState<string | null>(null);
  const [detectedScreenCounts, setDetectedScreenCounts] = useState<Record<string, number>>({});
  const [lightStudioOpen, setLightStudioOpen] = useState(false);
  const [waraqFlowOpen, setWaraqFlowOpen] = useState(false);
  const [newBookName, setNewBookName] = useState('');
  const [newBookLayout, setNewBookLayout] = useState<JournalLayoutType>('trifold_wrap');
  const [newBookSize, setNewBookSize] = useState<JournalSizeCode>('A6');
  const [newBookSkin, setNewBookSkin] = useState<JournalLeatherSkin>('croc_oxblood');
  const [exportingId, setExportingId] = useState<string | null>(null);

  // Bidirectional Drag-and-Drop Refs & Live Drag Overlays
  const canvasBridgeRef = useRef<SahifaCanvasBridge | null>(null);
  const addPopupRef = useRef<HTMLDivElement | null>(null);
  const addButtonRef = useRef<HTMLButtonElement | null>(null);
  const returnDropZoneRef = useRef<HTMLDivElement | null>(null);
  const dockContainerRef = useRef<HTMLDivElement | null>(null);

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

  const [ephemeraDrag, setEphemeraDrag] = useState<{
    asset: EphemeraAssetDef;
    clientX: number;
    clientY: number;
    hit: EphemeraSurfaceHit | null;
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

  const selectedEphemeraItem = useMemo(
    () =>
      selectedEphemeraId
        ? sahifa.state.ephemeraItems.find((it) => it.id === selectedEphemeraId) || null
        : null,
    [sahifa.state.ephemeraItems, selectedEphemeraId]
  );

  const catalogPreviews = useMemo(() => {
    const map: Record<string, string> = {};
    for (const asset of EPHEMERA_CATALOG) {
      map[asset.id] = asset.src || getProceduralPreviewDataUrl(asset.id) || '';
    }
    return map;
  }, []);

  const handleEphemeraScreensDetected = useCallback((assetId: string, count: number) => {
    setDetectedScreenCounts((prev) =>
      prev[assetId] === count ? prev : { ...prev, [assetId]: count }
    );
  }, []);

  const focusCamera = useCallback((preset: CameraPresetId) => {
    setCameraPreset(preset);
    setCameraRequestNonce((n) => n + 1);
    if (preset === 'calendar') {
      setEditorialFocusTarget('calendar');
    } else if (preset === 'notebook') {
      setEditorialFocusTarget('binder');
    } else if (preset === 'board') {
      setEditorialFocusTarget('board');
    } else if (preset === 'board2d' || preset === 'front') {
      setEditorialFocusTarget('board');
      setDockOpen(false);
      setOpenDockMenu(null);
      setLightStudioOpen(false);
      setSelectedEphemeraId(null);
      setAddPopupOpen(false);
    } else if (preset === 'folio2d') {
      setEditorialFocusTarget('calendar');
      setFolioOpen(true);
      setDockOpen(false);
      setOpenDockMenu(null);
      setLightStudioOpen(false);
      setSelectedEphemeraId(null);
      setAddPopupOpen(false);
    } else if (preset === 'deskRight') {
      setEditorialFocusTarget('calendar');
    } else if (preset === 'deskLeft') {
      setEditorialFocusTarget('binder');
    } else if (preset === 'shelves') {
      setEditorialFocusTarget('shelves');
    } else if (preset === 'editorial') {
      // Collapse bottom dock so the focused item fills the viewport with a clean 10px top margin!
      setDockOpen(false);
    } else if (
      preset === 'overview' ||
      preset === 'topdown' ||
      preset === 'bookshelf' ||
      preset === 'lamp'
    ) {
      setLensFov((prev) => (prev <= 18 ? 38 : prev));
    }
    if (preset === 'topdown' || preset === 'front') {
      setCameraProximity(4);
    } else if (preset === 'overview') {
      setCameraProximity(2);
    }
  }, []);

  const handleSelectQuickScene = useCallback(
    (zone: QuickSceneZoneId) => {
      setOpenDockMenu(null);
      if (zone === 'board') {
        setCameraProximity(4);
      }
      focusCamera(zone);
    },
    [focusCamera]
  );

  const handleSelectProximity = useCallback(
    (level: CameraProximityLevel) => {
      setCameraProximity(level);
      if (level < 4 && (cameraPreset === 'board2d' || cameraPreset === 'front')) {
        setCameraPreset('board');
      }
      setCameraRequestNonce((n) => n + 1);
      if (level === 5) {
        setDockOpen(false);
        setOpenDockMenu(null);
      }
    },
    [cameraPreset]
  );

  const handleCameraZoom = useCallback((direction: 'in' | 'out') => {
    canvasBridgeRef.current?.zoomBy(direction === 'in' ? 0.78 : 1.28);
  }, []);

  const handleSelectLens = useCallback((fov: number) => {
    setLensFov(fov);
    setCameraRequestNonce((n) => n + 1);
    if (fov <= 18) {
      // Sharp full-screen mode: collapse bottom dock so the focused item fills the entire screen!
      setDockOpen(false);
    }
  }, []);

  const handleSelectEphemera = useCallback((id: string | null) => {
    setSelectedEphemeraId(id);
    if (id) {
      setLightStudioOpen(false);
    }
  }, []);

  const handleQuickAddEphemera = useCallback(
    (asset: EphemeraAssetDef) => {
      const targetBook = activeBook || deskBooks[0] || sahifa.state.books[0];
      const hostType = ephemeraTargetHost;
      const jitterU = (Math.random() - 0.5) * 0.24;
      const jitterV = (Math.random() - 0.5) * 0.2;

      let u = jitterU;
      let v = jitterV;
      let hostBookId: string | undefined;
      let pageSide: 'left' | 'right' | undefined;
      let sheetNumber: number | undefined;
      let scale = 0.92;
      let pinStyle = asset.defaultPin;

      if (hostType === 'board') {
        u = Math.max(-0.82, Math.min(0.82, jitterU * 2.2));
        v = Math.max(-0.62, Math.min(0.62, jitterV * 2.0));
        scale = 0.94;
      } else if (hostType === 'book_cover') {
        hostBookId = targetBook?.id;
        u = jitterU * 0.6;
        v = -0.05 + jitterV * 0.6;
        scale = 0.85;
        pinStyle = 'none';
      } else if (hostType === 'book_page') {
        hostBookId = targetBook?.id;
        pageSide = 'right';
        sheetNumber = targetBook
          ? canvasBridgeRef.current?.getBookCurrentSheet(targetBook.id) ?? 1
          : 1;
        u = jitterU * 0.6;
        v = jitterV * 0.6;
        scale = 0.72;
        pinStyle = 'none';
      } else if (hostType === 'desk') {
        u = 0.25 + jitterU * 1.4;
        v = 0.85 + jitterV * 1.1;
        scale = 0.88;
        pinStyle = 'none';
      }

      const created = sahifa.addEphemeraItem({
        assetId: asset.id,
        label: asset.label,
        hostType,
        hostBookId,
        pageSide,
        sheetNumber,
        boardPage: hostType === 'board' ? (sahifa.state.preferences.activeBoardPage ?? 1) : undefined,
        u,
        v,
        scale,
        rotation: (Math.random() - 0.5) * 0.08,
        curlStrength: asset.defaultCurl,
        pinStyle,
        slotPhotos: {},
      });

      handleSelectEphemera(created.id);
      if (hostType === 'board') {
        focusCamera('board');
      }
      sahifa.showToast(`تمت إضافة «${asset.label}» — يمكنك سحبه لأي سطح`);
    },
    [activeBook, deskBooks, ephemeraTargetHost, focusCamera, handleSelectEphemera, sahifa]
  );

  // Drag any stationery / photo / note / paper / sticker straight from «إضافة» onto any 3D surface!
  const startEphemeraCatalogDrag = useCallback(
    (asset: EphemeraAssetDef, e: React.PointerEvent) => {
      if (e.button !== 0) return;
      e.preventDefault();

      const startX = e.clientX;
      const startY = e.clientY;
      let dragging = false;
      const magEnabled = sahifa.state.preferences.magneticSnapEnabled;

      const onMove = (ev: PointerEvent) => {
        const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
        if (!dragging && dist > 6) {
          dragging = true;
        }
        if (!dragging) return;

        const insidePopup = isPointInsideElement(addPopupRef.current, ev.clientX, ev.clientY, 0);
        if (insidePopup) {
          canvasBridgeRef.current?.clearMagneticPreview();
          setEphemeraDrag({
            asset,
            clientX: ev.clientX,
            clientY: ev.clientY,
            hit: null,
          });
          return;
        }

        const hit =
          canvasBridgeRef.current?.setMagneticPreviewAtClient(
            ev.clientX,
            ev.clientY,
            magEnabled
          ) ?? null;

        setEphemeraDrag({
          asset,
          clientX: ev.clientX,
          clientY: ev.clientY,
          hit,
        });
      };

      const cleanup = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
        canvasBridgeRef.current?.clearMagneticPreview();
        setEphemeraDrag(null);
      };

      const onUp = (ev: PointerEvent) => {
        const wasDragging = dragging;
        cleanup();
        if (!wasDragging) return;

        const insidePopup = isPointInsideElement(addPopupRef.current, ev.clientX, ev.clientY, 0);
        if (insidePopup) return;

        const hit =
          canvasBridgeRef.current?.pickEphemeraDropAtClient(
            ev.clientX,
            ev.clientY,
            magEnabled
          ) ?? null;
        if (!hit) return;

        const defaultScale =
          hit.hostType === 'board'
            ? 0.94
            : hit.hostType === 'book_page' || hit.hostType === 'binder_page'
              ? 0.72
              : hit.hostType === 'book_cover' || hit.hostType === 'binder_cover'
                ? 0.84
                : 0.88;

        const created = sahifa.addEphemeraItem({
          assetId: asset.id,
          label: asset.label,
          hostType: hit.hostType,
          hostBookId: hit.hostBookId,
          pageSide: hit.pageSide,
          sheetNumber: hit.sheetNumber,
          boardPage:
            hit.hostType === 'board'
              ? (hit.boardPage ?? sahifa.state.preferences.activeBoardPage ?? 1)
              : undefined,
          u: hit.u,
          v: hit.v,
          scale: defaultScale,
          rotation: hit.snappedRotation ?? 0,
          curlStrength: asset.defaultCurl,
          pinStyle: hit.hostType === 'board' ? asset.defaultPin : 'none',
          slotPhotos: {},
        });

        handleSelectEphemera(created.id);
        sahifa.showToast(
          `تم تثبيت «${asset.label}» على ${formatHostHitLabel(hit, sahifa.state.books)}${hit.snapped ? ' (محاذاة مغناطيسية)' : ''}`
        );
      };

      const onCancel = () => cleanup();

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
    },
    [handleSelectEphemera, sahifa]
  );

  const deskDragOverReturnZone = useMemo(() => {
    if (!deskBookDrag.active || !deskBookDrag.bookId) return false;
    return (
      isPointInsideElement(addPopupRef.current, deskBookDrag.clientX, deskBookDrag.clientY, 12) ||
      isPointInsideElement(returnDropZoneRef.current, deskBookDrag.clientX, deskBookDrag.clientY, 16) ||
      isPointInsideElement(addButtonRef.current, deskBookDrag.clientX, deskBookDrag.clientY, 16)
    );
  }, [deskBookDrag]);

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

  // Keyboard shortcut: H to hide/show bottom studio dock, Escape to close upward popovers
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenDockMenu(null);
        setWaraqFlowOpen(false);
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (!e.metaKey && !e.ctrlKey && !e.altKey) {
        if (e.key === 'h' || e.key === 'H' || e.key === 'ا') {
          setDockOpen((v) => {
            if (v) setOpenDockMenu(null);
            return !v;
          });
        } else if (e.key === '+' || e.key === '=') {
          e.preventDefault();
          handleCameraZoom('in');
        } else if (e.key === '-' || e.key === '_') {
          e.preventDefault();
          handleCameraZoom('out');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCameraZoom]);

  // Dismiss any open upward dock menu when clicking outside the bottom studio bar
  useEffect(() => {
    if (!openDockMenu) return;
    const onPointerDown = (e: PointerEvent) => {
      const container = dockContainerRef.current;
      if (container && !container.contains(e.target as Node)) {
        setOpenDockMenu(null);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [openDockMenu]);

  const toggleDockMenu = useCallback((id: DockMenuId) => {
    setOpenDockMenu((prev) => {
      const next = prev === id ? null : id;
      if (next) setAddPopupOpen(false);
      return next;
    });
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
      const darkPreset = preset === 'evening' || preset === 'noir';
      sahifa.updatePreferences({
        lightingPreset: preset,
        theme: darkPreset ? 'dark' : 'light',
        lampOn: darkPreset ? true : sahifa.state.preferences.lampOn,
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
        setEditorialFocusTarget('calendar');
        if (zone !== 'center') {
          setFolioOpen((v) => !v);
        } else if (folioOpen) {
          focusCamera('folio2d');
        }
        return;
      }

      if (meta.type === 'notebook') {
        setFocusedFlipTarget('binder');
        setEditorialFocusTarget('binder');
        return;
      }

      if (meta.type === 'board') {
        setEditorialFocusTarget('board');
        focusCamera('board2d');
        return;
      }

      if (meta.type === 'wall_shelves') {
        setEditorialFocusTarget('shelves');
        return;
      }

      if (meta.type === 'book' && meta.bookId) {
        setActiveBookId(meta.bookId);
        setFocusedFlipTarget(meta.bookId);
        setEditorialFocusTarget(meta.bookId);
      }
    },
    [focusCamera, folioOpen, sahifa]
  );

  // ---- the four-corner gestures on a journal, the brown binder or the calendar
  // element zoom: 2 = its own close angled view, 3 = vertical (top-down, with a margin), 5 = vertical edge to edge
  const elementZoomRef = useRef<{ key: ElementKey; level: number } | null>(null);
  const [elementMeta, setElementMeta] = useState<Record<string, ElementMeta>>(loadElementMeta);
  const [elementPanel, setElementPanel] = useState<{ kind: 'data' | 'sections' | 'edit'; key: ElementKey } | null>(null);
  // the 2D view of a journal, for the vertical view: same page pictures, cut-out pieces, drawn shadows
  const [book2D, setBook2D] = useState<{ bookId: string; editing: boolean } | null>(null);
  const [quickJumpOpen, setQuickJumpOpen] = useState(false);
  // «العناصر»: the camera goes to what was picked
  const jumpTo = (t: JumpTarget) => {
    setQuickJumpOpen(false);
    const focusKey = (key: string) => {
      setEditorialFocusTarget(key);
      canvasBridgeRef.current?.focusElement(key);
      elementZoomRef.current = { key, level: 2 };
    };
    if (t.kind === 'book') {
      // a journal in the library is brought to the desk first (at most three lie there)
      const onDesk = sahifa.state.deskBookIds.includes(t.key);
      if (!onDesk && !sahifa.placeBookOnDesk(t.key)) return;
      setActiveBookId(t.key);
      setFocusedFlipTarget(t.key);
      if (onDesk) focusKey(t.key);
      else window.setTimeout(() => focusKey(t.key), 600);
      return;
    }
    if (t.kind === 'binder') { setFocusedFlipTarget('binder'); focusKey('binder'); return; }
    if (t.kind === 'calendar') { focusKey('calendar'); return; }
    if (t.kind === 'board') { focusCamera('board'); return; }
    if (t.kind === 'shelves') { focusCamera('shelves'); return; }
    const it = t.item;
    if (it.hostBookId && (it.hostType === 'book_page' || it.hostType === 'book_cover')) { setActiveBookId(it.hostBookId); focusKey(it.hostBookId); return; }
    if (it.hostType === 'board') { focusCamera('board'); return; }
    if (String(it.hostType).startsWith('binder')) { focusKey('binder'); return; }
    focusCamera('topdown');
  };
  const book2DRectRef = useRef<{ rect: Book2DRect | null; spread: BookSpread2D | null }>({ rect: null, spread: null });
  const levelOf = (key: ElementKey) => (elementZoomRef.current?.key === key ? elementZoomRef.current.level : 0);
  const goVertical = useCallback(
    (key: ElementKey, edgeToEdge: boolean) => {
      setEditorialFocusTarget(key);
      setCameraProximity(edgeToEdge ? 5 : 4);
      focusCamera('editorial');
      elementZoomRef.current = { key, level: edgeToEdge ? 5 : 3 };
    },
    [focusCamera]
  );
  const flipElement = useCallback((key: ElementKey) => {
    if (key === 'calendar') {
      setFolioOpen((v) => !v);
      return;
    }
    setFocusedFlipTarget(key);
    setPageFlipRequest((prev) => ({ nonce: prev.nonce + 1, direction: 1, target: key }));
  }, []);
  const handleElementGesture = useCallback(
    (meta: InteractiveMeta, key: ElementKey, quad: ElementQuad, count: 1 | 2) => {
      if (meta.type === 'book' && meta.bookId) {
        setActiveBookId(meta.bookId);
        setFocusedFlipTarget(meta.bookId);
      } else if (meta.type === 'notebook') {
        setFocusedFlipTarget('binder');
      }
      if (quad === 'center') {
        if (count === 1) {
          setEditorialFocusTarget(key);
          canvasBridgeRef.current?.focusElement(key);
          elementZoomRef.current = { key, level: 2 };
        } else {
          goVertical(key, true);
          if (meta.type === 'book' && meta.bookId) setBook2D({ bookId: meta.bookId, editing: false });
        }
        return;
      }
      if (quad === 'top_left') {
        setElementPanel({ kind: 'data', key });
        return;
      }
      if (quad === 'top_right') {
        // editing is done in the vertical view: it is entered first when the camera is not there
        if (levelOf(key) < 3) goVertical(key, false);
        if (meta.type === 'book' && meta.bookId) {
          setBook2D({ bookId: meta.bookId, editing: true });
          return;
        }
        setElementPanel({ kind: 'edit', key });
        return;
      }
      // bottom right
      if (count === 2) {
        setElementPanel({ kind: 'sections', key });
        return;
      }
      // turning a page needs the camera at level three or closer: it is brought there first
      if (levelOf(key) >= 3) {
        flipElement(key);
      } else {
        goVertical(key, false);
        window.setTimeout(() => flipElement(key), 950);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [goVertical, flipElement]
  );
  const elementBook = (key: ElementKey) => sahifa.state.books.find((b) => b.id === key);
  const updateElementMeta = (key: ElementKey, m: ElementMeta) => {
    setElementMeta((all) => {
      const next = { ...all, [key]: m };
      saveElementMeta(next);
      return next;
    });
  };
  const ensureElementProject = (key: ElementKey) => {
    const existing = projectOfElement(sahifa.state.waraqFlow, key);
    if (existing) return existing.id;
    const name = elementBook(key)?.name ?? elementMeta[key]?.name ?? elementDefaultName(key);
    return sahifa.createWaraqProject({
      title: name,
      subtitle: `أقسام ${name}`,
      mode: 'story',
      paperTrack: 'notebook',
      bookId: key,
      groups: [],
      linkedItems: [],
    }).id;
  };
  // what was drawn and written in edit mode becomes a picture of its own, stuck on the page where it was drawn
  const bakeInk = (png: string, screen: { left: number; top: number; width: number; height: number }) => {
    const bridge = canvasBridgeRef.current;
    if (!bridge) return;
    const cx = screen.left + screen.width / 2, cy = screen.top + screen.height / 2;
    const hit = bridge.pickEphemeraDropAtClient(cx, cy, false);
    const a = bridge.projectClientToDesk(screen.left, cy), b = bridge.projectClientToDesk(screen.left + screen.width, cy);
    if (!hit || !a || !b) {
      sahifa.showToast('ما لقيت سطح الورقة تحت الرسم — ارسمي فوق الصفحة أو الغلاف');
      return;
    }
    // the scene shrinks a piece by its host (0.66 on a journal page, 0.72 on covers and the binder, 0.92 on the desk)
    const hostShrink = hit.hostType === 'board' ? 1 : hit.hostType === 'desk' ? 0.92 : hit.hostType === 'book_page' ? 0.66 : 0.72;
    const worldWidth = Math.max(0.02, Math.hypot(b.x - a.x, b.z - a.z)) / hostShrink;
    let def;
    try {
      def = registerInkAsset(png, screen.width / screen.height, worldWidth, 'رسم ونص');
    } catch {
      sahifa.showToast('مساحة التخزين في المتصفح ممتلئة');
      return;
    }
    sahifa.addEphemeraItem({
      assetId: def.id,
      label: def.label,
      hostType: hit.hostType,
      hostBookId: hit.hostBookId,
      pageSide: hit.pageSide,
      sheetNumber: hit.sheetNumber,
      boardPage: hit.boardPage,
      u: hit.u,
      v: hit.v,
      scale: 1,
      rotation: 0,
      curlStrength: 0,
      pinStyle: 'none',
      slotPhotos: {},
    });
    sahifa.showToast('انحفظ الرسم على الورقة');
  };

  // drawn in the 2D view: its place on the page comes straight from the flat spread, no ray needed
  const bakeInk2D = (bookId: string, png: string, screen: { left: number; top: number; width: number; height: number }) => {
    const { rect, spread } = book2DRectRef.current;
    if (!rect || !spread) return;
    const pageW = rect.width / 2;
    const cx = screen.left + screen.width / 2, cy = screen.top + screen.height / 2;
    const side: 'left' | 'right' = cx < rect.left + pageW ? 'left' : 'right';
    const xIn = cx - rect.left - (side === 'right' ? pageW : 0);
    const u = Math.max(-1, Math.min(1, (xIn / pageW) * 2 - 1));
    const v = Math.max(-0.84, Math.min(0.84, ((cy - rect.top) / rect.height - 0.5) / 0.46));
    const worldWidth = ((screen.width / pageW) * spread.pageWidth) / 0.66;
    let def;
    try {
      def = registerInkAsset(png, screen.width / screen.height, worldWidth, 'رسم ونص');
    } catch {
      sahifa.showToast('مساحة التخزين في المتصفح ممتلئة');
      return;
    }
    sahifa.addEphemeraItem({
      assetId: def.id, label: def.label, hostType: 'book_page', hostBookId: bookId, pageSide: side,
      sheetNumber: spread.currentSheet, u, v, scale: 1, rotation: 0, curlStrength: 0, pinStyle: 'none', slotPhotos: {},
    });
    sahifa.showToast('انحفظ الرسم على الورقة');
  };

  const handleSelectBoardPage = useCallback(
    (page: number) => {
      sahifa.updatePreferences({ activeBoardPage: page });
      const labels = ['الأساسي', 'الخطط', 'الملاحظات', 'الإلهام', 'حرة'];
      const name = labels[page - 1] || `${page}`;
      sahifa.showToast(
        page === 1
          ? 'عادت اللوحة الأساسية الفلينية'
          : `نزلت لوحة ${page} (${name}) من الأعلى`
      );
    },
    [sahifa]
  );

  const handleJumpToWaraqBook = useCallback(
    (bookId: string) => {
      setActiveBookId(bookId);
      setFocusedFlipTarget(bookId);
      setEditorialFocusTarget(bookId);
      if (sahifa.state.deskBookIds.includes(bookId)) {
        focusCamera('deskLeft');
      } else {
        focusCamera('shelves');
      }
      const bk = sahifa.state.books.find((b) => b.id === bookId);
      if (bk) sahifa.showToast(`تم الانتقال إلى دفتر «${bk.name}»`);
    },
    [focusCamera, sahifa]
  );

  const handleJumpToWaraqFolioSection = useCallback(
    (sectionId?: string) => {
      if (sectionId) {
        sahifa.setPaperFolioSection(sectionId);
      }
      focusCamera('folio2d');
    },
    [focusCamera, sahifa]
  );

  const handleJumpToWaraqEphemera = useCallback(
    (itemId: string) => {
      const item = sahifa.state.ephemeraItems.find((e) => e.id === itemId);
      if (!item) return;
      handleSelectEphemera(item.id);
      if (item.hostType === 'board') {
        focusCamera('board');
      } else if (item.hostType === 'binder_cover' || item.hostType === 'binder_page') {
        focusCamera('notebook');
      } else if (item.hostType === 'book_cover' || item.hostType === 'book_page') {
        if (item.hostBookId) setActiveBookId(item.hostBookId);
        focusCamera('deskLeft');
      } else {
        focusCamera('overview');
      }
    },
    [focusCamera, handleSelectEphemera, sahifa.state.ephemeraItems]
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
      setBookSubTab('shelf');
    },
    [newBookLayout, newBookName, newBookSize, newBookSkin, sahifa, todayIso]
  );

  const isNoir = sahifa.state.preferences.lightingPreset === 'noir';
  const isEvening = sahifa.state.preferences.lightingPreset === 'evening';

  // Noir Detective Dossier palette ("The Last Statement"): Asphalt Black, Case File Ivory, Warning Amber, Blood Velvet
  // vs Warm Studio Espresso palette in daylight/evening studio modes (zero backdrop-filter over WebGL!)
  const surfaceClass = isNoir
    ? 'bg-[#0C0C0E]/96 text-[#DCD7C9] border-[#2A2C30]'
    : isEvening
      ? 'bg-[#171411]/94 text-[#F3EFE8] border-[#342D26]'
      : 'bg-[#26201C]/94 text-[#F6F1E9] border-[#443A32]';

  const subtleBtnClass = isNoir
    ? 'bg-[#151518] hover:bg-[#1F2025] text-[#DCD7C9] border-[#2B2D32]'
    : isEvening
      ? 'bg-[#221E1A] hover:bg-[#2E2822] text-[#EAE3D8] border-[#38312A]'
      : 'bg-[#342C26] hover:bg-[#423830] text-[#F2ECE2] border-[#51453C]';

  const noirShellRadius = isNoir ? 'rounded-[4px]' : 'rounded-2xl';
  const noirBtnRadius = isNoir ? 'rounded-[3px]' : 'rounded-xl';
  const noirAccentBg = isNoir
    ? 'bg-[#E56320] hover:bg-[#F0712E] text-[#0B0B0C]'
    : 'bg-[#C9A356] hover:bg-[#D7B265] text-[#1A140B]';
  const noirAccentText = isNoir ? 'text-[#E56320]' : 'text-[#D9B468]';

  const deskIsFull = deskBooks.length >= MAX_DESK_BOOKS;
  const isBoardFrontEdit = isFrontBoardEditCamera(cameraPreset, cameraProximity);

  return (
    <div
      dir="rtl"
      className={`relative h-screen w-screen overflow-hidden select-none ${
        isNoir ? 'bg-[#0B0B0C]' : 'bg-[#161310]'
      }`}
    >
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
            cameraProximity={cameraProximity}
            cameraRequestNonce={cameraRequestNonce}
            folioOpen={folioOpen}
            binderFolded={binderFolded}
            stationBookId={stationBookId}
            pageFlipRequest={pageFlipRequest}
            lensFov={lensFov}
            editorialFocusTarget={editorialFocusTarget}
            selectedEphemeraId={selectedEphemeraId}
            lightStudioOpen={lightStudioOpen}
            canvasBridgeRef={canvasBridgeRef}
            onInteract={handle3DInteract}
            onHoverChange={setHoveredMeta}
            onStationBookChange={(id) => {
              setStationBookId(id);
              setFocusedFlipTarget(id ?? 'binder');
              setEditorialFocusTarget(id ?? 'binder');
            }}
            onSheetStatusChange={handleSheetStatusChange}
            onDeskBookDragChange={setDeskBookDrag}
            onDeskBookDropReturnCheck={handleDeskBookDropReturnCheck}
            onSelectEphemera={handleSelectEphemera}
            onUpdateEphemera={sahifa.updateEphemeraItem}
            onEphemeraScreensDetected={handleEphemeraScreensDetected}
            onSelectBoardPage={handleSelectBoardPage}
            onCloseLightStudio={() => setLightStudioOpen(false)}
            onBoard2DRectChange={setBoard2DRect}
            onElementGesture={handleElementGesture}
            onCameraManual={() => { elementZoomRef.current = null; }}
          />
        )}
      </div>

      {/* FRONT-VIEW 2D BOARD EDITING OVERLAY + SIDEBAR (brushes & 7 addition types on exact 7:6 board) */}
      {isBoardFrontEdit && (
        <Board2DEditOverlay
          boardRect={board2DRect}
          activeBoardPage={sahifa.state.preferences.activeBoardPage ?? 1}
          cards={sahifa.state.wallCards}
          threads={sahifa.state.wallThreads}
          strokes={sahifa.state.wallStrokes || []}
          isNoirTheme={isNoir}
          onSelectBoardPage={handleSelectBoardPage}
          onAddCard={sahifa.addWallCard}
          onUpdateCard={sahifa.updateWallCard}
          onDeleteCard={sahifa.deleteWallCard}
          onToggleThread={sahifa.toggleWallThread}
          onAddStroke={sahifa.addWallStroke}
          onDeleteStroke={sahifa.deleteWallStroke}
          onUndoStroke={sahifa.undoWallStroke}
          onClearStrokes={sahifa.clearWallStrokesForPage}
          onExit2DMode={() => {
            setCameraProximity(2);
            focusCamera('board');
            setDockOpen(true);
          }}
        />
      )}

      {/* DEAD-FLAT FRONTAL 2D PAPER FOLIO SPREAD OVERLAY */}
      {cameraPreset === 'folio2d' && (
        <PaperFolio2DOverlay
          folio={sahifa.state.paperFolio || createDefaultPaperFolioState()}
          onSelectSection={sahifa.setPaperFolioSection}
          onUpdateSection={sahifa.updatePaperFolioSection}
          onAddSheet={sahifa.addPaperFolioSheet}
          onUpdateSheet={sahifa.updatePaperFolioSheet}
          onDeleteSheet={sahifa.deletePaperFolioSheet}
          onResetFolio={sahifa.resetPaperFolio}
          onExit={() => {
            focusCamera('calendar');
            setDockOpen(true);
          }}
        />
      )}

      {/* NOIR DETECTIVE OPTICAL VIEWFINDER FRAME & SUBTLE 35MM FILM GRAIN OVERLAY (POINTER-EVENTS-NONE) */}
      {isNoir && !isBoardFrontEdit && cameraPreset !== 'folio2d' && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10 noir-viewfinder-vignette noir-scan-texture"
        >
          <span className="absolute top-3 right-3 w-4 h-4 border-t border-r border-[#DCD7C9]/30" />
          <span className="absolute top-3 left-3 w-4 h-4 border-t border-l border-[#DCD7C9]/30" />
          <span className="absolute bottom-3 right-3 w-4 h-4 border-b border-r border-[#DCD7C9]/30" />
          <span className="absolute bottom-3 left-3 w-4 h-4 border-b border-l border-[#DCD7C9]/30" />
        </div>
      )}

      {/* ULTRA-MINIMAL TOP BRAND + LIVE ZONE/TOAST + RETURN DROP ZONE WHILE DRAGGING A 3D BOOK */}
      {!isBoardFrontEdit && cameraPreset !== 'folio2d' && (
      <header className="pointer-events-none fixed top-0 inset-x-0 z-20 p-3.5 sm:p-5 flex items-start justify-between gap-4">
        <div className="pointer-events-auto flex flex-col gap-1.5 items-start">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => focusCamera('overview')}
              className={`px-4 py-2 border shadow-sm font-display text-sm sm:text-base font-bold tracking-tight cursor-pointer whitespace-nowrap transition-colors ${noirShellRadius} ${surfaceClass} ${
                isNoir
                  ? 'text-[#ECE7DC] hover:border-[#E56320]/65'
                  : 'text-[#F5E6CE]'
              }`}
            >
              صحيفة رقيم
            </button>

            <button
              type="button"
              onClick={() => {
                setOpenDockMenu(null);
                setAddPopupOpen(false);
                setWaraqFlowOpen(true);
              }}
              className={`px-3.5 py-2 border shadow-sm font-display text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${noirShellRadius} ${surfaceClass} ${
                isNoir
                  ? 'text-[#ECE7DC] hover:border-[#E56320]/70'
                  : 'text-[#F5E6CE] hover:border-[#C9A356]/70'
              }`}
              title="فتح نافذة ورق فلو لربط الأوراق والعناصر المضافة بالمشاريع"
            >
              <Workflow className={`w-3.5 h-3.5 shrink-0 ${noirAccentText}`} />
              <span>ورق فلو</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpenDockMenu(null);
                setAddPopupOpen(false);
                setQuickJumpOpen(true);
              }}
              className={`px-3.5 py-2 border shadow-sm font-display text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${noirShellRadius} ${surfaceClass} ${
                isNoir
                  ? 'text-[#ECE7DC] hover:border-[#E56320]/70'
                  : 'text-[#F5E6CE] hover:border-[#C9A356]/70'
              }`}
              title="قائمة العناصر الموجودة للانتقال السريع"
            >
              <LayoutGrid className={`w-3.5 h-3.5 shrink-0 ${noirAccentText}`} />
              <span>العناصر</span>
            </button>

            {(cameraPreset === 'calendar' || folioOpen) && (
              <button
                type="button"
                onClick={() => focusCamera('folio2d')}
                className={`px-3 py-2 border shadow-sm font-display text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${noirShellRadius} ${noirAccentBg} border-transparent`}
              >
                <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                <span>المنظور الأمامي لملف الورق</span>
              </button>
            )}
          </div>

          <AnimatePresence>
            {(sahifa.toast || hoveredMeta) && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.14 }}
                className={`px-3 py-1.5 border text-xs font-medium shadow-xs ${noirBtnRadius} ${surfaceClass} ${
                  isNoir ? 'border-[#E56320]/45 text-[#ECE7DC]' : ''
                }`}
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
              className={`pointer-events-auto px-4 py-3 border-2 border-dashed text-xs font-display font-bold shadow-lg flex items-center gap-2 transition-colors ${noirShellRadius} ${
                deskDragOverReturnZone
                  ? isNoir
                    ? 'bg-[#E56320] text-[#0B0B0C] border-[#F4EFE4]'
                    : 'bg-[#C9A356] text-[#1A140B] border-[#F8E7C2]'
                  : isNoir
                    ? 'bg-[#0C0C0E]/96 text-[#ECE7DC] border-[#E56320]'
                    : 'bg-[#26201C]/95 text-[#F5E6CE] border-[#C9A356]'
              }`}
            >
              <CornerUpLeft className="w-4 h-4 shrink-0" />
              <span>أفلت الكتاب هنا لإرجاعه إلى «إضافة»</span>
            </motion.div>
          )}
        </AnimatePresence>
      </header>
      )}

      {/* SIDE POPUP WINDOW NAMED «إضافة» (MAX 3 ON DESK · BIDIRECTIONAL DRAG & DROP · STANDALONE EXPORT) */}
      <AnimatePresence>
        {addPopupOpen && (
          <motion.div
            ref={addPopupRef}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className={`fixed top-16 sm:top-20 right-3.5 sm:right-5 z-30 w-[calc(100vw-1.75rem)] max-w-[360px] max-h-[calc(100vh-9.5rem)] flex flex-col border shadow-2xl overflow-hidden transition-colors ${noirShellRadius} ${surfaceClass} ${
              deskBookDrag.active
                ? deskDragOverReturnZone
                  ? isNoir
                    ? 'ring-1 ring-[#E56320] border-[#E56320]'
                    : 'ring-2 ring-[#F5D68E] border-[#F5D68E]'
                  : isNoir
                    ? 'ring-1 ring-[#E56320]/60 border-[#E56320]/70'
                    : 'ring-2 ring-[#C9A356]/70 border-[#C9A356]'
                : ''
            }`}
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Plus className={`w-4 h-4 shrink-0 ${noirAccentText}`} />
                <h2 className="font-display text-sm font-bold text-[#ECE7DC] truncate">
                  إضافة
                </h2>
                <span className="text-[11px] font-mono tabular-nums text-[#8C9096]">
                  ·{' '}
                  {addDrawerTab === 'books'
                    ? `${deskBooks.length}/${MAX_DESK_BOOKS} على الطاولة`
                    : `${sahifa.state.ephemeraItems.length} بالمشهد`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAddPopupOpen(false)}
                className={`w-7 h-7 border flex items-center justify-center cursor-pointer shrink-0 ${noirBtnRadius} ${subtleBtnClass}`}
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
                    ? noirAccentBg
                    : isNoir
                      ? 'bg-[#6B1D1D]/30 text-[#F0D5D5] border-b border-[#6B1D1D]'
                      : 'bg-[#C9A356]/20 text-[#F5E6CE] border-b border-[#C9A356]/40'
                }`}
              >
                <CornerUpLeft className="w-4 h-4" />
                <span>أفلت الكتاب هنا لإرجاعه من الطاولة إلى «إضافة»</span>
              </div>
            )}

            {/* Exact 5 Tabs: دفتر · ورق · ملاحظات · ستكر · صور */}
            <div className="px-2.5 pt-2.5 pb-2 grid grid-cols-5 gap-1 shrink-0 border-b border-white/10">
              {ADD_DRAWER_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = addDrawerTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setAddDrawerTab(tab.id)}
                    className={`h-9 text-[11px] font-display font-semibold flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${noirBtnRadius} ${
                      active
                        ? isNoir
                          ? 'bg-[#E56320] text-[#0B0B0C]'
                          : 'bg-[#C9A356] text-[#1C160C]'
                        : `border ${subtleBtnClass}`
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="leading-none">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Scrollable Body */}
            <div className="px-3 py-2.5 overflow-y-auto flex-1 flex flex-col gap-3">
              {addDrawerTab === 'books' ? (
                <>
                  {/* Sub-switcher inside «دفتر»: Shelf/Export vs Craft New Book */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setBookSubTab('shelf')}
                      className={`flex-1 h-8 rounded-xl text-xs font-display font-semibold cursor-pointer transition-colors ${
                        bookSubTab === 'shelf'
                          ? 'bg-[#9A6B2F] text-white'
                          : `border ${subtleBtnClass}`
                      }`}
                    >
                      الكتب والتصدير ({sahifa.state.books.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setBookSubTab('craft')}
                      className={`flex-1 h-8 rounded-xl text-xs font-display font-semibold cursor-pointer transition-colors ${
                        bookSubTab === 'craft'
                          ? 'bg-[#9A6B2F] text-white'
                          : `border ${subtleBtnClass}`
                      }`}
                    >
                      صناعة دفتر جديد
                    </button>
                  </div>

                  {bookSubTab === 'shelf' ? (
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
                            الدفتر البني الجلدي (خياطة يدوية)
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
                </>
              ) : (
                /* Ephemera Gallery Tabs: ورق · ملاحظات · ستكر · صور */
                <>
                  {/* Target Surface Selector + Magnetic Snap Toggle */}
                  <div className="rounded-xl bg-[#1A1512] border border-[#3F352D] p-2.5 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#D9B468]">
                        موضع الإضافة السريعة
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          sahifa.updatePreferences({
                            magneticSnapEnabled:
                              !sahifa.state.preferences.magneticSnapEnabled,
                          })
                        }
                        className={`h-6 px-2 rounded-lg text-[10px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                          sahifa.state.preferences.magneticSnapEnabled
                            ? 'bg-[#C9A356] text-[#1A140B]'
                            : `border ${subtleBtnClass}`
                        }`}
                        title="المحاذاة المغناطيسية التلقائية عند السحب والإفلات"
                      >
                        <Magnet className="w-3 h-3" />
                        <span>
                          {sahifa.state.preferences.magneticSnapEnabled
                            ? 'مغناطيسي: مفعّل'
                            : 'مغناطيسي: إيقاف'}
                        </span>
                      </button>
                    </div>

                    <div className="grid grid-cols-4 gap-1">
                      {PLACEMENT_TARGETS.map((t) => {
                        const active = ephemeraTargetHost === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setEphemeraTargetHost(t.id)}
                            className={`h-7 px-1 rounded-lg text-[10px] font-semibold cursor-pointer transition-colors truncate ${
                              active
                                ? 'bg-[#9A6B2F] text-white'
                                : `border ${subtleBtnClass}`
                            }`}
                          >
                            {t.label}
                          </button>
                        );
                      })}
                    </div>

                    <p className="text-[10px] text-[#B8A996] leading-relaxed">
                      اسحب أي بطاقة وأفلتها مباشرة فوق السبورة أو غلاف الدفتر أو الورق، أو اضغط عليها لإضافتها فوراً.
                    </p>
                  </div>

                  {/* 2-Column Stationery / Photo Cards */}
                  <div className="grid grid-cols-2 gap-2">
                    {EPHEMERA_CATALOG.filter((a) => a.category === addDrawerTab).map(
                      (asset) => {
                        const thumb = catalogPreviews[asset.id];
                        const screens =
                          detectedScreenCounts[asset.id] ?? asset.expectedScreens;
                        return (
                          <div
                            key={asset.id}
                            onPointerDown={(e) => {
                              if ((e.target as HTMLElement).closest('button')) return;
                              startEphemeraCatalogDrag(asset, e);
                            }}
                            className="group rounded-xl border border-[#473D34] bg-[#2D2621] hover:bg-[#372F28] hover:border-[#C9A356]/70 p-2 flex flex-col gap-1.5 cursor-grab active:cursor-grabbing transition-colors"
                          >
                            <div className="relative w-full aspect-[4/3] rounded-lg bg-[#1A1512] border border-white/10 overflow-hidden flex items-center justify-center p-1.5">
                              {thumb ? (
                                <img
                                  src={thumb}
                                  alt={asset.label}
                                  draggable={false}
                                  className="max-w-full max-h-full object-contain pointer-events-none select-none"
                                />
                              ) : null}
                              {screens > 0 && (
                                <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded-md bg-[#12100E]/90 border border-[#C9A356]/60 text-[9px] font-bold text-[#F5D68E]">
                                  {screens === 1
                                    ? 'شاشة ١'
                                    : screens === 3
                                      ? '٣ شاشات'
                                      : `${screens} شاشات`}
                                </span>
                              )}
                              {asset.writable && screens === 0 && (
                                <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded-md bg-[#12100E]/90 border border-white/15 text-[9px] font-medium text-[#D8CFC2]">
                                  كتابة
                                </span>
                              )}
                            </div>

                            <div className="min-w-0">
                              <div className="text-[11px] font-bold text-[#F5EFE6] truncate">
                                {asset.label}
                              </div>
                              <div className="text-[9.5px] text-[#B8A996] truncate">
                                {asset.subtitle}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleQuickAddEphemera(asset)}
                              className="h-7 w-full rounded-lg bg-[#C9A356] hover:bg-[#D7B265] text-[#1A140B] text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                            >
                              <Plus className="w-3 h-3" />
                              <span>إضافة</span>
                            </button>
                          </div>
                        );
                      }
                    )}
                  </div>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* FLOATING INSPECTOR FOR SELECTED 3D PHOTO / NOTE / PAPER / STICKER */}
      {selectedEphemeraItem && !lightStudioOpen && (
        <EphemeraInspector
          item={selectedEphemeraItem}
          books={sahifa.state.books}
          deskBooks={deskBooks}
          activeBookId={activeBook?.id || activeBookId}
          screenCount={
            detectedScreenCounts[selectedEphemeraItem.assetId] ??
            getDetectedScreenCount(selectedEphemeraItem.assetId)
          }
          currentBinderSheet={canvasBridgeRef.current?.getCurrentBinderSheet() ?? 1}
          getBookSheet={(bookId) =>
            canvasBridgeRef.current?.getBookCurrentSheet(bookId) ?? 1
          }
          isEvening={isEvening}
          isNoir={isNoir}
          onUpdate={(patch) =>
            sahifa.updateEphemeraItem(selectedEphemeraItem.id, patch)
          }
          onSetSlotPhoto={(slotIdx, dataUrl) =>
            sahifa.setEphemeraSlotPhoto(selectedEphemeraItem.id, slotIdx, dataUrl)
          }
          onDelete={() => {
            sahifa.deleteEphemeraItem(selectedEphemeraItem.id);
            setSelectedEphemeraId(null);
          }}
          onClose={() => setSelectedEphemeraId(null)}
          onNotify={sahifa.showToast}
        />
      )}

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

      {/* FLOATING DRAG GHOST WHEN DRAGGING STATIONERY / PHOTO / NOTE FROM «إضافة» TO ANY 3D SURFACE */}
      {ephemeraDrag && (
        <div
          className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2"
          style={{ left: ephemeraDrag.clientX, top: ephemeraDrag.clientY }}
        >
          <div
            className={`px-3 py-2 rounded-xl border shadow-2xl flex items-center gap-2.5 ${
              ephemeraDrag.hit
                ? ephemeraDrag.hit.snapped
                  ? 'bg-[#C9A356] text-[#1A140B] border-[#FFF3D1]'
                  : 'bg-[#2E2620] text-[#F5EFE6] border-[#C9A356]'
                : 'bg-[#26201C] text-[#F5EFE6] border-[#66584C]'
            }`}
          >
            {catalogPreviews[ephemeraDrag.asset.id] && (
              <img
                src={catalogPreviews[ephemeraDrag.asset.id]}
                alt={ephemeraDrag.asset.label}
                className="w-7 h-7 rounded object-contain bg-black/20 shrink-0"
              />
            )}
            <div className="flex flex-col">
              <span className="text-xs font-display font-bold whitespace-nowrap">
                {ephemeraDrag.asset.label}
              </span>
              <span className="text-[10px] opacity-85 whitespace-nowrap">
                {formatHostHitLabel(ephemeraDrag.hit, sahifa.state.books)}
                {ephemeraDrag.hit?.snapped ? ' · محاذاة مغناطيسية' : ''}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* PRO STUDIO / NOIR DETECTIVE COMMAND BAR — SINGLE-ROW DOCK WITH UPWARD CASE-FILE DROPDOWN MENUS */}
      {(() => {
        const activeCamItem =
          CAMERA_NAV.find((c) => c.id === cameraPreset) || CAMERA_NAV[0];
        const ActiveCamIcon = activeCamItem.icon;
        const activeLensItem =
          LENS_OPTIONS.find((l) => l.fov === lensFov) || LENS_OPTIONS[2];
        const activeLightingItem =
          LIGHTING_OPTIONS.find(
            (l) => l.id === sahifa.state.preferences.lightingPreset
          ) || LIGHTING_OPTIONS[0];
        const ActiveLightIcon = activeLightingItem.icon;
        const activeQualityId =
          sahifa.state.preferences.renderQuality || 'cinematic';
        const activeQualityItem =
          QUALITY_OPTIONS.find((q) => q.id === activeQualityId) ||
          QUALITY_OPTIONS[2];
        const activeWoodTone = sahifa.state.preferences.deskWoodTone;
        const activeWoodPalette =
          DESK_WOOD_PALETTE[activeWoodTone] || Object.values(DESK_WOOD_PALETTE)[0];
        const activeBoardPage = sahifa.state.preferences.activeBoardPage ?? 1;
        const lampActive = sahifa.state.preferences.lampOn || isEvening || isNoir;

        const dockShellClass = isNoir
          ? 'bg-[#0B0B0C]/96 text-[#DCD7C9] border-[#2A2C30]'
          : isEvening
            ? 'bg-[#14110E]/96 text-[#F4EFE8] border-[#312921]'
            : 'bg-[#1B1714]/96 text-[#F6F1E9] border-[#3C332A]';
        const popoverShellClass = isNoir
          ? 'bg-[#0F0F12]/98 text-[#DCD7C9] border-[#2E3035]'
          : isEvening
            ? 'bg-[#16120F]/98 text-[#F4EFE8] border-[#393027]'
            : 'bg-[#1D1815]/98 text-[#F6F1E9] border-[#453B31]';
        const triggerIdleClass = isNoir
          ? 'text-[#DCD7C9] hover:bg-[#191A1E] hover:text-[#F4EFE4] border-transparent'
          : 'text-[#E9E0D3] hover:bg-[#2A231E] hover:text-[#FAF5EC] border-transparent';
        const triggerOpenClass = isNoir
          ? 'bg-[#1A1B1F] text-[#F4EFE4] border-[#E56320]/70 shadow-[inset_0_-1px_0_rgba(229,99,32,0.55)]'
          : 'bg-[#2C241D] text-[#F7E5BF] border-[#C9A356]/55 shadow-[inset_0_1px_0_rgba(247,229,191,0.12)]';

        const dockRadius = isNoir ? 'rounded-[4px]' : 'rounded-2xl';
        const itemRadius = isNoir ? 'rounded-[3px]' : 'rounded-xl';
        const segRadius = isNoir ? 'rounded-[2px]' : 'rounded-lg';
        const accentIcon = isNoir ? 'text-[#E56320]' : 'text-[#D8B266]';
        const accentHeading = isNoir ? 'text-[#E56320]' : 'text-[#D9B468]';
        const mutedMeta = isNoir ? 'text-[#6E7277]' : 'text-[#9E9080]';
        const dividerHairline = isNoir ? 'bg-[#2A2C30]' : 'bg-[#F5E6CE]/12';
        const segmentTrack = isNoir
          ? 'bg-[#080809] border-[#25272B]'
          : 'bg-[#120F0D] border-[#2F2720]';
        const activeCell = isNoir
          ? 'bg-[#E56320] text-[#0B0B0C] border-[#F07838] font-semibold'
          : 'bg-[#C9A356] text-[#1A140B] border-[#DFC07D] font-semibold';
        const idleCell = isNoir
          ? 'bg-[#15161A] hover:bg-[#1F2026] text-[#DCD7C9] border-[#2A2C31]'
          : 'bg-[#241E1A] hover:bg-[#2F2722] text-[#EFE7DB] border-[#382F27]';
        const activeSeg = isNoir
          ? 'bg-[#E56320] text-[#0B0B0C] font-semibold'
          : 'bg-[#C9A356] text-[#1A140B] font-semibold';
        const idleSeg = isNoir
          ? 'text-[#9A9FA6] hover:text-[#ECE7DC] hover:bg-[#18191D]'
          : 'text-[#C8BBA9] hover:text-[#FAF5EC] hover:bg-[#241E1A]';

        if (cameraPreset === 'folio2d') return null;

        if (isBoardFrontEdit) {
          return (
            <div className="pointer-events-none fixed bottom-2.5 sm:bottom-3.5 inset-x-0 z-40 flex flex-col items-center px-3">
              <QuickSceneNavBar
                activePreset={cameraPreset}
                proximity={cameraProximity}
                isNoir={isNoir}
                isEvening={isEvening}
                onSelectScene={handleSelectQuickScene}
                onSelectProximity={handleSelectProximity}
              />
            </div>
          );
        }

        return (
          <div
            ref={dockContainerRef}
            className="pointer-events-none fixed bottom-2.5 sm:bottom-3.5 inset-x-0 z-20 flex flex-col items-center gap-1.5 px-3"
          >
            <AnimatePresence mode="wait" initial={false}>
              {!dockOpen ? (
                <motion.button
                  key="dock-collapsed"
                  type="button"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  onClick={() => setDockOpen(true)}
                  title="إظهار شريط التحكم (H)"
                  aria-label="إظهار شريط التحكم"
                  className={`pointer-events-auto w-9 h-8 border shadow-[0_14px_34px_-10px_rgba(0,0,0,0.78)] flex items-center justify-center cursor-pointer transition-colors ${itemRadius} ${dockShellClass} ${
                    isNoir ? 'hover:border-[#E56320]/65' : 'hover:border-[#C9A356]/55'
                  }`}
                >
                  <ChevronUp className={`w-4 h-4 ${accentIcon}`} />
                </motion.button>
              ) : (
                <motion.div
                  key="dock-expanded"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 14 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className={`pointer-events-auto relative max-w-full border px-1.5 py-1.5 shadow-[0_22px_48px_-14px_rgba(0,0,0,0.85)] flex flex-wrap sm:flex-nowrap items-center justify-center gap-1 ${dockRadius} ${dockShellClass}`}
                >
                  {/* 1. CAMERA & LENS UPWARD MENU */}
                  <div className="sm:relative">
                    <button
                      type="button"
                      aria-expanded={openDockMenu === 'camera'}
                      onClick={() => toggleDockMenu('camera')}
                      title={`${activeCamItem.label} · ${activeLensItem.label}`}
                      aria-label={`الكاميرا: ${activeCamItem.label}`}
                      className={`w-9 h-9 border flex items-center justify-center cursor-pointer transition-colors ${itemRadius} ${
                        openDockMenu === 'camera' ? triggerOpenClass : triggerIdleClass
                      }`}
                    >
                      <ActiveCamIcon className={`w-4 h-4 shrink-0 ${accentIcon}`} />
                    </button>

                    <AnimatePresence>
                      {openDockMenu === 'camera' && (
                        <motion.div
                          initial={{ opacity: 0, y: 8, scale: 0.985 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 6, scale: 0.985 }}
                          transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                          className={`absolute bottom-full mb-2.5 inset-x-0 sm:inset-x-auto sm:right-0 w-auto sm:w-[336px] border p-3 shadow-[0_24px_56px_-12px_rgba(0,0,0,0.88)] z-30 ${dockRadius} ${popoverShellClass}`}
                        >
                          <div className="flex items-center justify-between px-1 pb-2">
                            <span className={`text-[11px] font-display font-semibold ${accentHeading}`}>
                              زوايا الكاميرا
                            </span>
                            <span className={`text-[10px] ${mutedMeta}`}>
                              {activeCamItem.label}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-1.5">
                            {CAMERA_NAV.map((cam) => {
                              const Icon = cam.icon;
                              const active = cameraPreset === cam.id;
                              return (
                                <button
                                  key={cam.id}
                                  type="button"
                                  onClick={() => {
                                    focusCamera(cam.id);
                                    setOpenDockMenu(null);
                                  }}
                                  className={`h-9 px-2.5 border text-xs font-display font-medium flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                    cam.id === 'board2d' || cam.id === 'folio2d' ? 'col-span-2' : ''
                                  } ${itemRadius} ${
                                    active ? activeCell : idleCell
                                  }`}
                                >
                                  <span className="flex items-center gap-2 min-w-0 truncate">
                                    <Icon className="w-3.5 h-3.5 shrink-0" />
                                    <span className="truncate">{cam.label}</span>
                                  </span>
                                  {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                                </button>
                              );
                            })}
                          </div>

                          <div className={`my-2.5 h-px ${dividerHairline}`} />

                          <div className="flex items-center justify-between px-1 pb-1.5">
                            <span className={`text-[11px] font-display font-semibold flex items-center gap-1.5 ${accentHeading}`}>
                              <ZoomIn className="w-3.5 h-3.5" />
                              <span>التقريب والتبعيد</span>
                            </span>
                            <span className={`text-[10px] font-mono ${mutedMeta}`}>+ / −</span>
                          </div>

                          <div className={`grid grid-cols-2 gap-1 p-1 border ${itemRadius} ${segmentTrack}`}>
                            <button
                              type="button"
                              onClick={() => handleCameraZoom('in')}
                              title="تكبير وتقريب الكاميرا (+)"
                              className={`h-8 text-xs font-display font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${segRadius} ${idleSeg}`}
                            >
                              <ZoomIn className={`w-3.5 h-3.5 ${accentIcon}`} />
                              <span>تكبير</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCameraZoom('out')}
                              title="تصغير وتبعيد الكاميرا (−)"
                              className={`h-8 text-xs font-display font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${segRadius} ${idleSeg}`}
                            >
                              <ZoomOut className={`w-3.5 h-3.5 ${accentIcon}`} />
                              <span>تصغير</span>
                            </button>
                          </div>

                          <div className={`my-2.5 h-px ${dividerHairline}`} />

                          <div className="flex items-center justify-between px-1 pb-1.5">
                            <span className={`text-[11px] font-display font-semibold flex items-center gap-1.5 ${accentHeading}`}>
                              <Camera className="w-3.5 h-3.5" />
                              <span>العدسة والمنظور</span>
                            </span>
                            <span className={`text-[10px] font-mono ${mutedMeta}`}>
                              {activeLensItem.label}
                            </span>
                          </div>

                          <div className={`grid grid-cols-4 gap-1 p-1 border ${itemRadius} ${segmentTrack}`}>
                            {LENS_OPTIONS.map((lens) => {
                              const active = lensFov === lens.fov;
                              return (
                                <button
                                  key={lens.fov}
                                  type="button"
                                  title={lens.title}
                                  onClick={() => handleSelectLens(lens.fov)}
                                  className={`h-8 text-[11px] font-mono font-medium transition-colors cursor-pointer whitespace-nowrap ${segRadius} ${
                                    active ? activeSeg : idleSeg
                                  }`}
                                >
                                  {lens.label}
                                </button>
                              );
                            })}
                          </div>

                          <p className={`mt-2 px-1 text-[10px] leading-relaxed ${mutedMeta}`}>
                            {activeLensItem.title}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Quick One-Click Zoom In / Zoom Out Controls */}
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => handleCameraZoom('in')}
                      title="تكبير الكاميرا (+)"
                      aria-label="تكبير الكاميرا"
                      className={`w-8 h-9 border flex items-center justify-center cursor-pointer transition-colors ${itemRadius} ${triggerIdleClass}`}
                    >
                      <ZoomIn className={`w-3.5 h-3.5 ${accentIcon}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCameraZoom('out')}
                      title="تصغير الكاميرا (−)"
                      aria-label="تصغير الكاميرا"
                      className={`w-8 h-9 border flex items-center justify-center cursor-pointer transition-colors ${itemRadius} ${triggerIdleClass}`}
                    >
                      <ZoomOut className={`w-3.5 h-3.5 ${accentIcon}`} />
                    </button>
                  </div>

                  <span className={`w-px h-5 shrink-0 ${dividerHairline}`} />

                  {/* 2. BOOKS, PAGES & WALL BOARD UPWARD MENU */}
                  <div className="sm:relative">
                    <button
                      type="button"
                      aria-expanded={openDockMenu === 'books'}
                      onClick={() => toggleDockMenu('books')}
                      title={`الدفاتر واللوح (${sheetStatus.sheet}/${sheetStatus.total})`}
                      aria-label="الدفاتر واللوح"
                      className={`w-9 h-9 border flex items-center justify-center cursor-pointer transition-colors ${itemRadius} ${
                        openDockMenu === 'books' ? triggerOpenClass : triggerIdleClass
                      }`}
                    >
                      <BookOpen className={`w-4 h-4 shrink-0 ${accentIcon}`} />
                    </button>

                    <AnimatePresence>
                      {openDockMenu === 'books' && (
                        <motion.div
                          initial={{ opacity: 0, y: 8, scale: 0.985 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 6, scale: 0.985 }}
                          transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                          className={`absolute bottom-full mb-2.5 inset-x-0 sm:inset-x-auto sm:right-0 w-auto sm:w-[316px] border p-3 shadow-[0_24px_56px_-12px_rgba(0,0,0,0.88)] z-30 ${dockRadius} ${popoverShellClass}`}
                        >
                          {/* Sheet Turning Controls */}
                          <div className="flex items-center justify-between px-1 pb-2">
                            <span className={`text-[11px] font-display font-semibold ${accentHeading}`}>
                              تقليب الأوراق
                            </span>
                            <span className={`text-[10px] truncate max-w-[150px] ${mutedMeta}`}>
                              {sheetStatus.label}
                            </span>
                          </div>

                          <div className={`flex items-center gap-1.5 p-1 border ${itemRadius} ${segmentTrack}`}>
                            <button
                              type="button"
                              onClick={() => triggerTargetPageFlip(1)}
                              title="تقليب الورقة التالية"
                              className={`flex-1 h-8 px-2.5 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${segRadius} ${
                                isNoir
                                  ? 'bg-[#16171B] hover:bg-[#22242A] text-[#ECE7DC]'
                                  : 'bg-[#241E1A] hover:bg-[#312922] text-[#F5EFE6]'
                              }`}
                            >
                              <ChevronRight className={`w-3.5 h-3.5 ${accentIcon}`} />
                              <span>التالية</span>
                            </button>
                            <div className="px-2.5 text-center font-mono tabular-nums">
                              <span className="text-xs font-bold text-[#ECE7DC]">
                                {sheetStatus.sheet}
                              </span>
                              <span className={`text-[10px] ${mutedMeta}`}>
                                /{sheetStatus.total}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => triggerTargetPageFlip(-1)}
                              title="الورقة السابقة / إغلاق"
                              className={`flex-1 h-8 px-2.5 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${segRadius} ${
                                isNoir
                                  ? 'bg-[#16171B] hover:bg-[#22242A] text-[#ECE7DC]'
                                  : 'bg-[#241E1A] hover:bg-[#312922] text-[#F5EFE6]'
                              }`}
                            >
                              <span>السابقة</span>
                              <ChevronLeft className={`w-3.5 h-3.5 ${accentIcon}`} />
                            </button>
                          </div>

                          <div className={`my-2.5 h-px ${dividerHairline}`} />

                          {/* Physical Rig Toggles */}
                          <div className="px-1 pb-1.5">
                            <span className={`text-[11px] font-display font-semibold ${accentHeading}`}>
                              التحكم بالدفاتر والملفات
                            </span>
                          </div>

                          <div className="flex flex-col gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setBinderFolded((v) => !v);
                                setFocusedFlipTarget('binder');
                              }}
                              className={`h-9 px-3 border text-xs font-medium flex items-center justify-between cursor-pointer transition-colors ${itemRadius} ${idleCell}`}
                            >
                              <span className="flex items-center gap-2">
                                <FoldHorizontal className={`w-3.5 h-3.5 ${accentIcon}`} />
                                <span>
                                  {binderFolded ? 'فتح الدفتر البني' : 'طي الدفتر البني'}
                                </span>
                              </span>
                              <span
                                className={`text-[10px] font-semibold ${
                                  binderFolded ? mutedMeta : accentHeading
                                }`}
                              >
                                {binderFolded ? 'مطوي' : 'مفتوح'}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setFolioOpen((v) => !v)}
                              className={`h-9 px-3 border text-xs font-medium flex items-center justify-between cursor-pointer transition-colors ${itemRadius} ${idleCell}`}
                            >
                              <span className="flex items-center gap-2">
                                <Calendar className={`w-3.5 h-3.5 ${accentIcon}`} />
                                <span>{folioOpen ? 'إغلاق ملف الورق' : 'فتح ملف الورق'}</span>
                              </span>
                              <span
                                className={`text-[10px] font-semibold ${
                                  folioOpen ? accentHeading : mutedMeta
                                }`}
                              >
                                {folioOpen ? 'مفتوح' : 'مغلق'}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => focusCamera('folio2d')}
                              className={`h-9 px-3 border text-xs font-display font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors ${itemRadius} ${activeCell}`}
                            >
                              <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                              <span>المنظور الأمامي لملف الورق</span>
                            </button>
                          </div>

                          <div className={`my-2.5 h-px ${dividerHairline}`} />

                          {/* Pull-down Wall Board Pages */}
                          <div className="flex items-center justify-between px-1 pb-1.5">
                            <span className={`text-[11px] font-display font-semibold flex items-center gap-1.5 ${accentHeading}`}>
                              <Pin className="w-3.5 h-3.5" />
                              <span>صفحات اللوحة الجدارية</span>
                            </span>
                            <span className={`text-[10px] ${mutedMeta}`}>
                              {BOARD_PAGE_LABELS[activeBoardPage - 1] || activeBoardPage}
                            </span>
                          </div>

                          <div className={`grid grid-cols-5 gap-1 p-1 border ${itemRadius} ${segmentTrack}`}>
                            {BOARD_PAGE_LABELS.map((label, idx) => {
                              const pageNum = idx + 1;
                              const active = activeBoardPage === pageNum;
                              return (
                                <button
                                  key={pageNum}
                                  type="button"
                                  title={`لوحة ${pageNum} — ${label}`}
                                  onClick={() => handleSelectBoardPage(pageNum)}
                                  className={`h-8 text-xs font-mono font-bold transition-colors cursor-pointer px-1 ${segRadius} ${
                                    active ? activeSeg : idleSeg
                                  }`}
                                >
                                  {pageNum}
                                </button>
                              );
                            })}
                          </div>

                          <button
                            type="button"
                            onClick={() => focusCamera('board2d')}
                            className={`mt-2 w-full h-9 px-3 border text-xs font-display font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors ${itemRadius} ${activeCell}`}
                          >
                            <PenTool className="w-3.5 h-3.5 shrink-0" />
                            <span>وضع التحرير 2D المسطّح للوح الجداري</span>
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <span className={`w-px h-5 shrink-0 ${dividerHairline}`} />

                  {/* 3. LIGHTING, NOIR STYLE & LAMP UPWARD MENU */}
                  <div className="sm:relative">
                    <button
                      type="button"
                      aria-expanded={openDockMenu === 'lighting'}
                      onClick={() => toggleDockMenu('lighting')}
                      title={`الإضاءة: ${activeLightingItem.label}`}
                      aria-label={`الإضاءة: ${activeLightingItem.label}`}
                      className={`w-9 h-9 border flex items-center justify-center cursor-pointer transition-colors ${itemRadius} ${
                        openDockMenu === 'lighting' || lightStudioOpen
                          ? triggerOpenClass
                          : triggerIdleClass
                      }`}
                    >
                      <ActiveLightIcon className={`w-4 h-4 shrink-0 ${accentIcon}`} />
                    </button>

                    <AnimatePresence>
                      {openDockMenu === 'lighting' && (
                        <motion.div
                          initial={{ opacity: 0, y: 8, scale: 0.985 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 6, scale: 0.985 }}
                          transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                          className={`absolute bottom-full mb-2.5 inset-x-0 sm:inset-x-auto sm:left-0 w-auto sm:w-[320px] border p-3 shadow-[0_24px_56px_-12px_rgba(0,0,0,0.88)] z-30 ${dockRadius} ${popoverShellClass}`}
                        >
                          <div className="flex items-center justify-between px-1 pb-2">
                            <span className={`text-[11px] font-display font-semibold ${accentHeading}`}>
                              الأجواء والنمط البصري
                            </span>
                            <span className={`text-[10px] ${mutedMeta}`}>
                              {activeLightingItem.label}
                            </span>
                          </div>

                          <div className={`grid grid-cols-4 gap-1 p-1 border ${itemRadius} ${segmentTrack}`}>
                            {LIGHTING_OPTIONS.map((l) => {
                              const Icon = l.icon;
                              const active =
                                sahifa.state.preferences.lightingPreset === l.id;
                              return (
                                <button
                                  key={l.id}
                                  type="button"
                                  onClick={() => handleSelectLighting(l.id)}
                                  className={`h-9 text-[11px] font-display font-medium flex items-center justify-center gap-1 transition-colors cursor-pointer ${segRadius} ${
                                    active ? activeSeg : idleSeg
                                  }`}
                                >
                                  <Icon className="w-3.5 h-3.5 shrink-0" />
                                  <span>{l.label}</span>
                                </button>
                              );
                            })}
                          </div>

                          <div className={`my-2.5 h-px ${dividerHairline}`} />

                          <div className="flex flex-col gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                sahifa.updatePreferences({
                                  lampOn: !sahifa.state.preferences.lampOn,
                                })
                              }
                              className={`h-9 px-3 border text-xs font-medium flex items-center justify-between cursor-pointer transition-colors ${itemRadius} ${idleCell}`}
                            >
                              <span className="flex items-center gap-2">
                                <LampDesk
                                  className={`w-3.5 h-3.5 ${
                                    lampActive ? accentIcon : mutedMeta
                                  }`}
                                />
                                <span>مصباح المكتب</span>
                              </span>
                              <span
                                className={`w-8 h-4.5 p-0.5 flex items-center transition-colors ${
                                  isNoir ? 'rounded-[2px]' : 'rounded-full'
                                } ${
                                  lampActive
                                    ? isNoir
                                      ? 'bg-[#E56320] justify-start'
                                      : 'bg-[#C9A356] justify-start'
                                    : isNoir
                                      ? 'bg-[#26282D] justify-end'
                                      : 'bg-[#3A3129] justify-end'
                                }`}
                              >
                                <span
                                  className={`w-3.5 h-3.5 bg-[#0B0B0C] ${
                                    isNoir ? 'rounded-[1px]' : 'rounded-full'
                                  }`}
                                />
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setLightStudioOpen((prev) => {
                                  const next = !prev;
                                  if (next) setSelectedEphemeraId(null);
                                  return next;
                                });
                                setOpenDockMenu(null);
                              }}
                              className={`h-9 px-3 border text-xs font-display font-medium flex items-center justify-between cursor-pointer transition-colors ${itemRadius} ${
                                lightStudioOpen ? activeCell : idleCell
                              }`}
                            >
                              <span className="flex items-center gap-2">
                                <SlidersHorizontal className="w-3.5 h-3.5" />
                                <span>أداة الإضاءة ثلاثية الأبعاد</span>
                              </span>
                              <span className="text-[10px] opacity-80">
                                {lightStudioOpen ? 'مفتوحة' : 'فتح'}
                              </span>
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <span className={`w-px h-5 shrink-0 ${dividerHairline}`} />

                  {/* 4. MATERIALS & RENDER QUALITY UPWARD MENU */}
                  <div className="sm:relative">
                    <button
                      type="button"
                      aria-expanded={openDockMenu === 'studio'}
                      onClick={() => toggleDockMenu('studio')}
                      title={`الخامات والجودة: ${activeWoodPalette.label} · ${activeQualityItem.label}`}
                      aria-label="الخامات والجودة"
                      className={`w-9 h-9 border flex items-center justify-center cursor-pointer transition-colors ${itemRadius} ${
                        openDockMenu === 'studio' ? triggerOpenClass : triggerIdleClass
                      }`}
                    >
                      <span
                        className={`w-4 h-4 border border-white/35 shrink-0 ${
                          isNoir ? 'rounded-[2px]' : 'rounded-full'
                        }`}
                        style={{ backgroundColor: activeWoodPalette.base }}
                      />
                    </button>

                    <AnimatePresence>
                      {openDockMenu === 'studio' && (
                        <motion.div
                          initial={{ opacity: 0, y: 8, scale: 0.985 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 6, scale: 0.985 }}
                          transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                          className={`absolute bottom-full mb-2.5 inset-x-0 sm:inset-x-auto sm:left-0 w-auto sm:w-[304px] border p-3 shadow-[0_24px_56px_-12px_rgba(0,0,0,0.88)] z-30 ${dockRadius} ${popoverShellClass}`}
                        >
                          <div className="flex items-center justify-between px-1 pb-2">
                            <span className={`text-[11px] font-display font-semibold ${accentHeading}`}>
                              خامة خشب الطاولة
                            </span>
                            <span className={`text-[10px] ${mutedMeta}`}>
                              {activeWoodPalette.label.split(' ')[0]}
                            </span>
                          </div>

                          <div className="grid grid-cols-3 gap-1.5">
                            {(Object.keys(DESK_WOOD_PALETTE) as DeskWoodTone[]).map(
                              (tone) => {
                                const p = DESK_WOOD_PALETTE[tone];
                                const active = activeWoodTone === tone;
                                return (
                                  <button
                                    key={tone}
                                    type="button"
                                    onClick={() =>
                                      sahifa.updatePreferences({ deskWoodTone: tone })
                                    }
                                    className={`h-10 px-2 border text-xs font-display font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${itemRadius} ${
                                      active
                                        ? isNoir
                                          ? 'border-[#E56320] bg-[#E56320]/18 text-[#F4EFE4] font-semibold'
                                          : 'border-[#C9A356] bg-[#C9A356]/20 text-[#F8E7C2] font-semibold'
                                        : idleCell
                                    }`}
                                  >
                                    <span
                                      className={`w-3.5 h-3.5 border border-white/30 shrink-0 ${
                                        isNoir ? 'rounded-[2px]' : 'rounded-full'
                                      }`}
                                      style={{ backgroundColor: p.base }}
                                    />
                                    <span>{p.label.split(' ')[0]}</span>
                                  </button>
                                );
                              }
                            )}
                          </div>

                          <div className={`my-2.5 h-px ${dividerHairline}`} />

                          <div className="flex items-center justify-between px-1 pb-1.5">
                            <span className={`text-[11px] font-display font-semibold ${accentHeading}`}>
                              التشغيل من السرعة إلى الجودة
                            </span>
                            <span className={`text-[10px] ${mutedMeta}`}>
                              {activeQualityItem.label}
                            </span>
                          </div>

                          <div className={`grid grid-cols-3 gap-1 p-1 border ${itemRadius} ${segmentTrack}`}>
                            {QUALITY_OPTIONS.map((q) => {
                              const active = activeQualityId === q.id;
                              return (
                                <button
                                  key={q.id}
                                  type="button"
                                  title={q.title}
                                  onClick={() =>
                                    sahifa.updatePreferences({ renderQuality: q.id })
                                  }
                                  className={`h-8 text-xs font-display font-medium transition-colors cursor-pointer ${segRadius} ${
                                    active ? activeSeg : idleSeg
                                  }`}
                                >
                                  {q.label}
                                </button>
                              );
                            })}
                          </div>

                          <p className={`mt-2 px-1 text-[10px] leading-relaxed ${mutedMeta}`}>
                            {activeQualityItem.title}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <span className={`w-px h-5 shrink-0 ${dividerHairline}`} />

                  {/* 5. ICON-ONLY «ورق فلو» TRIGGER BUTTON */}
                  <button
                    type="button"
                    onClick={() => {
                      setOpenDockMenu(null);
                      setAddPopupOpen(false);
                      setWaraqFlowOpen((v) => !v);
                    }}
                    title="ورق فلو — هيكل ترابط الإضافات الورقية بالمشروع"
                    aria-label="ورق فلو"
                    className={`w-9 h-9 border flex items-center justify-center cursor-pointer transition-colors ${itemRadius} ${
                      waraqFlowOpen ? activeCell : triggerIdleClass
                    }`}
                  >
                    <Workflow className={`w-4 h-4 ${waraqFlowOpen ? '' : accentIcon}`} />
                  </button>

                  {/* 6. PRIMARY «إضافة» BUTTON (PRESERVED REF FOR 3D BOOK DRAG-RETURN) */}
                  <button
                    ref={addButtonRef}
                    type="button"
                    onClick={() => {
                      setOpenDockMenu(null);
                      setAddPopupOpen((v) => !v);
                    }}
                    title={`إضافة (${deskBooks.length}/${MAX_DESK_BOOKS})`}
                    aria-label="إضافة"
                    className={`w-9 h-9 border flex items-center justify-center cursor-pointer transition-colors ${itemRadius} ${
                      addPopupOpen || (deskBookDrag.active && deskDragOverReturnZone)
                        ? activeCell
                        : isNoir
                          ? 'bg-[#1D1511] hover:bg-[#2A1D16] text-[#F2D5C4] border-[#E56320]/50'
                          : 'bg-[#2B2219] hover:bg-[#372B1F] text-[#F5DFB0] border-[#C9A356]/40'
                    }`}
                  >
                    <Plus className="w-4 h-4" />
                  </button>

                  {/* 6. MINIMAL DOCK COLLAPSE BUTTON */}
                  <button
                    type="button"
                    onClick={() => {
                      setOpenDockMenu(null);
                      setDockOpen(false);
                    }}
                    title="إخفاء الشريط (H)"
                    className={`h-9 w-8 flex items-center justify-center cursor-pointer transition-colors shrink-0 ${itemRadius} ${
                      isNoir
                        ? 'text-[#6E7277] hover:text-[#ECE7DC] hover:bg-[#191A1E]'
                        : 'text-[#9C8D7B] hover:text-[#FAF5EC] hover:bg-[#2A231E]'
                    }`}
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* LOWER QUICK-NAVIGATION BAR: 4 ARCHITECTURAL SCENE SYMBOLS + 5 CAMERA PROXIMITY LEVELS */}
            <QuickSceneNavBar
              activePreset={cameraPreset}
              proximity={cameraProximity}
              isNoir={isNoir}
              isEvening={isEvening}
              onSelectScene={handleSelectQuickScene}
              onSelectProximity={handleSelectProximity}
            />
          </div>
        );
      })()}

      {/* «ورق فلو» — PAPER-TO-PROJECT & EVENT HIERARCHY FLOW WINDOW */}
      {quickJumpOpen && (
        <QuickJumpPanel
          books={sahifa.state.books}
          deskBookIds={sahifa.state.deskBookIds}
          items={sahifa.state.ephemeraItems}
          snapshot={(key) => canvasBridgeRef.current?.snapshotElement(key) ?? null}
          onJump={jumpTo}
          onClose={() => setQuickJumpOpen(false)}
        />
      )}

      {book2D && (
        <Book2DView
          bookId={book2D.bookId}
          bookName={elementBook(book2D.bookId)?.name ?? 'الدفتر'}
          quality={sahifa.state.preferences.renderQuality || 'cinematic'}
          getSpread={() => canvasBridgeRef.current?.getBookSpread2D(book2D.bookId) ?? null}
          sheetKey={String(pageFlipRequest.nonce)}
          items={sahifa.state.ephemeraItems}
          editing={book2D.editing}
          onFlip={(dir) => {
            setFocusedFlipTarget(book2D.bookId);
            setPageFlipRequest((prev) => ({ nonce: prev.nonce + 1, direction: dir, target: book2D.bookId }));
          }}
          onEdit={() => setBook2D((b) => (b ? { ...b, editing: true } : b))}
          onClose={() => setBook2D(null)}
          onSpreadRect={(rect, spread) => { book2DRectRef.current = { rect, spread }; }}
        />
      )}
      {book2D?.editing && (
        <EditToolsLayer
          key={`2d-${book2D.bookId}`}
          getRect={() => book2DRectRef.current.rect}
          onSave={(png, screen) => {
            bakeInk2D(book2D.bookId, png, screen);
            setBook2D((b) => (b ? { ...b, editing: false } : b));
          }}
          onOpenPhotos={() => { setBook2D(null); setAddDrawerTab('photos'); setAddPopupOpen(true); }}
          onOpenStickers={() => { setBook2D(null); setAddDrawerTab('stickers'); setAddPopupOpen(true); }}
          onClose={() => setBook2D((b) => (b ? { ...b, editing: false } : b))}
        />
      )}

      {elementPanel?.kind === 'data' && (
        <ElementDataPanel
          elementKey={elementPanel.key}
          book={elementBook(elementPanel.key)}
          meta={elementMeta[elementPanel.key] ?? {}}
          project={projectOfElement(sahifa.state.waraqFlow, elementPanel.key)}
          onSave={(bookPatch, m) => {
            if (bookPatch) sahifa.updateBook(elementPanel.key, bookPatch);
            updateElementMeta(elementPanel.key, m);
          }}
          onClose={() => setElementPanel(null)}
        />
      )}
      {elementPanel?.kind === 'sections' && (() => {
        const key = elementPanel.key;
        const book = elementBook(key);
        const name = book?.name ?? elementMeta[key]?.name ?? elementDefaultName(key);
        return (
          <SectionsPopup
            elementKey={key}
            name={name}
            sheetCount={book?.sheetCount ?? elementMeta[key]?.sheetCount ?? 0}
            project={projectOfElement(sahifa.state.waraqFlow, key)}
            onSetSheets={(n) => {
              if (book) sahifa.updateBook(key, { sheetCount: n });
              else updateElementMeta(key, { ...(elementMeta[key] ?? {}), sheetCount: n });
            }}
            onAddSection={(title, color, from, to) => {
              const pid = ensureElementProject(key);
              sahifa.addWaraqGroup(pid, {
                title,
                unitLabel: 'قسم من الدفتر',
                bookmarkLabel: title,
                bookmarkColor: color,
                startSheet: Math.min(from, to),
                endSheet: Math.max(from, to),
              });
            }}
            onStartDividing={() => {
              const pid = ensureElementProject(key);
              sahifa.setActiveWaraqProject(pid);
              setElementPanel(null);
              setWaraqFlowOpen(true);
            }}
            onClose={() => setElementPanel(null)}
          />
        );
      })()}
      {elementPanel?.kind === 'edit' && (
        <EditToolsLayer
          key={elementPanel.key}
          getRect={() => canvasBridgeRef.current?.elementScreenRect(elementPanel.key) ?? null}
          onSave={(png, screen) => {
            bakeInk(png, screen);
            setElementPanel(null);
          }}
          onOpenPhotos={() => {
            setAddDrawerTab('photos');
            setAddPopupOpen(true);
          }}
          onOpenStickers={() => {
            setAddDrawerTab('stickers');
            setAddPopupOpen(true);
          }}
          onClose={() => setElementPanel(null)}
        />
      )}

      <WaraqFlowModal
        open={waraqFlowOpen}
        waraqFlow={sahifa.state.waraqFlow || createDefaultWaraqFlowState()}
        books={sahifa.state.books}
        ephemeraItems={sahifa.state.ephemeraItems}
        wallCards={sahifa.state.wallCards}
        paperFolio={sahifa.state.paperFolio || createDefaultPaperFolioState()}
        isNoir={isNoir}
        isEvening={isEvening}
        onClose={() => setWaraqFlowOpen(false)}
        onSelectProject={sahifa.setActiveWaraqProject}
        onCreateProject={sahifa.createWaraqProject}
        onUpdateProject={sahifa.updateWaraqProject}
        onDeleteProject={sahifa.deleteWaraqProject}
        onAddGroup={sahifa.addWaraqGroup}
        onUpdateGroup={sahifa.updateWaraqGroup}
        onDeleteGroup={sahifa.deleteWaraqGroup}
        onAddTask={sahifa.addWaraqTask}
        onToggleTask={sahifa.toggleWaraqTask}
        onDeleteTask={sahifa.deleteWaraqTask}
        onLinkItem={sahifa.linkItemToWaraqNode}
        onUnlinkItem={sahifa.unlinkItemFromWaraqNode}
        onJumpToBook={handleJumpToWaraqBook}
        onJumpToFolioSection={handleJumpToWaraqFolioSection}
        onJumpToWallBoard={() => focusCamera('board')}
        onJumpToEphemera={handleJumpToWaraqEphemera}
      />
    </div>
  );
}
