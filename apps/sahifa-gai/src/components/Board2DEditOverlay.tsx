import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Eraser,
  FileText,
  FolderOpen,
  ImagePlus,
  Link2,
  MousePointer2,
  MoveHorizontal,
  RotateCcw,
  Shield,
  Sparkles,
  StickyNote,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import type {
  BoardBrushType,
  WallBoardCard,
  WallBoardStroke,
  WallBoardThread,
  WallCardColor,
  WallCardKind,
} from '../types/sahifa';
import { WALL_CARD_PALETTE } from '../data/sahifaData';
import {
  BOARD_PAGE_SPECS,
  WHITEBOARD_TEMPLATE_CROP,
  WHITEBOARD_TEMPLATE_URL,
} from '../scene/sahifaTextures';
import {
  BOARD_STICKER_PRESETS,
  drawBoardStickerOnCanvas,
  drawBoardStrokeOnCanvas,
} from '../scene/boardBrushRenderer';

export type Board2DTool = 'select' | 'draw' | 'eraser' | 'connect';

export interface Board2DScreenRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface Board2DEditOverlayProps {
  boardRect: Board2DScreenRect | null;
  activeBoardPage: number;
  cards: WallBoardCard[];
  threads: WallBoardThread[];
  strokes: WallBoardStroke[];
  isNoirTheme: boolean;
  onSelectBoardPage: (page: number) => void;
  onAddCard: (card: Omit<WallBoardCard, 'id'>) => WallBoardCard;
  onUpdateCard: (cardId: string, patch: Partial<WallBoardCard>) => void;
  onDeleteCard: (cardId: string) => void;
  onToggleThread: (fromCardId: string, toCardId: string, color?: string) => void;
  onAddStroke: (stroke: Omit<WallBoardStroke, 'id'>) => void;
  onDeleteStroke: (strokeId: string) => void;
  onUndoStroke: (boardPage: number) => void;
  onClearStrokes: (boardPage: number) => void;
  onExit2DMode: () => void;
}

const INK_SWATCHES = [
  { hex: '#1C1917', label: 'فحم' },
  { hex: '#8B1E3F', label: 'عنابي' },
  { hex: '#3D5A3E', label: 'زيتوني' },
  { hex: '#B8862D', label: 'مغرة ذهبية' },
  { hex: '#284B70', label: 'كحلي' },
  { hex: '#C66B4F', label: 'طيني' },
  { hex: '#7D4E96', label: 'خزامى' },
  { hex: '#F3EFE6', label: 'أبيض طباشيري' },
] as const;

const CARD_COLORS: WallCardColor[] = ['cream', 'sand', 'sage', 'blush', 'lavender', 'sky'];

const PEN_BRUSHES: {
  id: BoardBrushType;
  label: string;
  baseWidth: { fine: number; medium: number; bold: number };
  opacity: number;
}[] = [
  { id: 'ink', label: 'قلم حبر', baseWidth: { fine: 2.1, medium: 3.8, bold: 6.2 }, opacity: 0.96 },
  {
    id: 'calligraphy',
    label: 'قلم خط',
    baseWidth: { fine: 3.0, medium: 5.2, bold: 8.0 },
    opacity: 0.96,
  },
  {
    id: 'pencil',
    label: 'قلم رصاص',
    baseWidth: { fine: 1.9, medium: 3.4, bold: 5.5 },
    opacity: 0.78,
  },
  {
    id: 'marker',
    label: 'فلوماستر',
    baseWidth: { fine: 3.6, medium: 5.8, bold: 8.8 },
    opacity: 0.9,
  },
  {
    id: 'highlighter',
    label: 'تحديد مضيء',
    baseWidth: { fine: 5.4, medium: 8.2, bold: 11.5 },
    opacity: 0.34,
  },
  {
    id: 'watercolor',
    label: 'فرشاة ناعمة',
    baseWidth: { fine: 4.5, medium: 7.4, bold: 11.0 },
    opacity: 0.65,
  },
];

// Exact normalized mapping matching sahifaSceneBuilder.ts (usableW = boardW*0.74, usableH = boardH*0.64 on exact 7:6 inner surface)
const NORM_X_SCALE = 0.74 / 1.96;
const NORM_Y_SCALE = 0.64 / 1.96;

/** Multiplier for horizontal canvas width ONLY when user explicitly activates horizontal scroll */
const HORIZONTAL_SCROLL_WIDTH_MULT = 2.35;

function cardNormToPct(x: number, y: number): { leftPct: number; topPct: number } {
  return {
    leftPct: (0.5 + x * NORM_X_SCALE) * 100,
    topPct: (0.5 - y * NORM_Y_SCALE) * 100,
  };
}

let cachedCroppedTemplateUrl: string | null = null;

/** Compact live-rendered sticker canvas preview for both sidebar picker and placed 2D stickers */
const StickerGraphic: React.FC<{ stickerKey?: string; size: number }> = ({ stickerKey, size }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(size * dpr);
    c.height = Math.round(size * dpr);
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    drawBoardStickerOnCanvas(ctx, stickerKey, size * 0.5, size * 0.5, size * 0.44);
  }, [stickerKey, size]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: `${size}px`, height: `${size}px` }}
      className="block pointer-events-none select-none"
    />
  );
};

/** Mini stroke-character SVG preview for each of the 6 pen brush types */
const BrushStrokeGlyph: React.FC<{ brush: BoardBrushType; active: boolean }> = ({
  brush,
  active,
}) => {
  if (brush === 'calligraphy') {
    return (
      <svg viewBox="0 0 28 16" className="w-7 h-4 shrink-0" fill="none" aria-hidden="true">
        <path
          d="M3 12.5 C8 4, 15 13, 24.5 4.2"
          stroke="currentColor"
          strokeWidth="3.2"
          strokeLinecap="butt"
        />
        <path
          d="M3 12.5 C8 4, 15 13, 24.5 4.2"
          stroke={active ? '#0B0B0C' : 'currentColor'}
          strokeOpacity={active ? 0.25 : 0.4}
          strokeWidth="0.9"
          transform="translate(1.2,-1.1)"
        />
      </svg>
    );
  }
  if (brush === 'pencil') {
    return (
      <svg viewBox="0 0 28 16" className="w-7 h-4 shrink-0" fill="none" aria-hidden="true">
        <path
          d="M3 11.5 Q10 4.5, 16 10 T25 5.5"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeDasharray="3.2 1.2 1.8 1"
          opacity="0.88"
        />
      </svg>
    );
  }
  if (brush === 'marker') {
    return (
      <svg viewBox="0 0 28 16" className="w-7 h-4 shrink-0" fill="none" aria-hidden="true">
        <path
          d="M3.5 11.5 L12 5.5 L18 10.5 L24.5 5"
          stroke="currentColor"
          strokeWidth="4.2"
          strokeLinecap="square"
          strokeLinejoin="bevel"
        />
      </svg>
    );
  }
  if (brush === 'highlighter') {
    return (
      <svg viewBox="0 0 28 16" className="w-7 h-4 shrink-0" fill="none" aria-hidden="true">
        <path
          d="M3 9 H25"
          stroke="currentColor"
          strokeWidth="7.5"
          strokeLinecap="butt"
          opacity="0.38"
        />
        <path d="M5 9 H23" stroke="currentColor" strokeWidth="1.2" opacity="0.85" />
      </svg>
    );
  }
  if (brush === 'watercolor') {
    return (
      <svg viewBox="0 0 28 16" className="w-7 h-4 shrink-0" fill="none" aria-hidden="true">
        <path
          d="M3.5 10.5 C9 4, 17 12, 24.5 5.5"
          stroke="currentColor"
          strokeWidth="6"
          strokeLinecap="round"
          opacity="0.24"
        />
        <path
          d="M3.5 10.5 C9 4, 17 12, 24.5 5.5"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.65"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 28 16" className="w-7 h-4 shrink-0" fill="none" aria-hidden="true">
      <path
        d="M3 11.5 C9 4.5, 16 12, 25 4.8"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </svg>
  );
};

export const Board2DEditOverlay: React.FC<Board2DEditOverlayProps> = ({
  boardRect,
  activeBoardPage,
  cards,
  threads,
  strokes,
  isNoirTheme,
  onSelectBoardPage,
  onAddCard,
  onUpdateCard,
  onDeleteCard,
  onToggleThread,
  onAddStroke,
  onDeleteStroke,
  onUndoStroke,
  onClearStrokes,
  onExit2DMode,
}) => {
  const [tool, setTool] = useState<Board2DTool>('select');
  const [activeBrush, setActiveBrush] = useState<BoardBrushType>('ink');
  const [inkColor, setInkColor] = useState<string>(INK_SWATCHES[0].hex);
  const [penSize, setPenSize] = useState<'fine' | 'medium' | 'bold'>('medium');
  const [stickerDrawerOpen, setStickerDrawerOpen] = useState<boolean>(false);

  // Strictly opt-in horizontal scrolling — OFF by default (never automatic!)
  const [horizontalScrollEnabled, setHorizontalScrollEnabled] = useState<boolean>(false);
  const [scrollFrac, setScrollFrac] = useState<number>(0);
  const [isPanningBoard, setIsPanningBoard] = useState<boolean>(false);
  const [croppedTemplateUrl, setCroppedTemplateUrl] = useState<string | null>(
    cachedCroppedTemplateUrl
  );

  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [pointerNorm, setPointerNorm] = useState<[number, number] | null>(null);
  const [draftPoints, setDraftPoints] = useState<[number, number][] | null>(null);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const inkCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const draggingCardRef = useRef<{
    cardId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const panningBoardRef = useRef<{
    startClientX: number;
    startScrollLeft: number;
  } | null>(null);
  const drawingActiveRef = useRef<boolean>(false);
  const erasingActiveRef = useRef<boolean>(false);

  // Prepare clean cropped whiteboard template (removes screenshot letterbox & sidebar once)
  useEffect(() => {
    if (cachedCroppedTemplateUrl || typeof Image === 'undefined') return;
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth <= 0 || img.naturalHeight <= 0) return;
      const sx = Math.round(img.naturalWidth * WHITEBOARD_TEMPLATE_CROP.sxFrac);
      const sy = Math.round(img.naturalHeight * WHITEBOARD_TEMPLATE_CROP.syFrac);
      const sw = Math.round(img.naturalWidth * WHITEBOARD_TEMPLATE_CROP.swFrac);
      const sh = Math.round(img.naturalHeight * WHITEBOARD_TEMPLATE_CROP.shFrac);
      const canvas = document.createElement('canvas');
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      try {
        cachedCroppedTemplateUrl = canvas.toDataURL('image/png');
        setCroppedTemplateUrl(cachedCroppedTemplateUrl);
      } catch {
        setCroppedTemplateUrl(WHITEBOARD_TEMPLATE_URL);
      }
    };
    img.src = WHITEBOARD_TEMPLATE_URL;
  }, []);

  const pageCards = useMemo(
    () => cards.filter((c) => (c.boardPage ?? 1) === activeBoardPage),
    [cards, activeBoardPage]
  );

  const pageCardMap = useMemo(() => {
    const map = new Map<string, WallBoardCard>();
    pageCards.forEach((c) => map.set(c.id, c));
    return map;
  }, [pageCards]);

  const pageThreads = useMemo(
    () => threads.filter((t) => pageCardMap.has(t.fromCardId) && pageCardMap.has(t.toCardId)),
    [threads, pageCardMap]
  );

  const pageStrokes = useMemo(
    () => strokes.filter((s) => (s.boardPage ?? 1) === activeBoardPage),
    [strokes, activeBoardPage]
  );

  const activeBrushMeta = useMemo(
    () => PEN_BRUSHES.find((b) => b.id === activeBrush) || PEN_BRUSHES[0],
    [activeBrush]
  );

  useEffect(() => {
    setSelectedCardId(null);
    setEditingCardId(null);
    setConnectSourceId(null);
    setDraftPoints(null);
  }, [activeBoardPage]);

  useEffect(() => {
    const vp = viewportRef.current;
    if (!horizontalScrollEnabled && vp) {
      vp.scrollLeft = 0;
      setScrollFrac(0);
    }
  }, [horizontalScrollEnabled]);

  const syncScrollFrac = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const maxScroll = Math.max(1, vp.scrollWidth - vp.clientWidth);
    setScrollFrac(Math.max(0, Math.min(1, vp.scrollLeft / maxScroll)));
  }, []);

  const scrollToFraction = useCallback((frac: number) => {
    const vp = viewportRef.current;
    if (!vp) return;
    const maxScroll = Math.max(0, vp.scrollWidth - vp.clientWidth);
    const clamped = Math.max(0, Math.min(1, frac));
    vp.scrollLeft = clamped * maxScroll;
    setScrollFrac(clamped);
  }, []);

  const stepHorizontalScroll = useCallback(
    (deltaFrac: number) => {
      const vp = viewportRef.current;
      if (!vp || !horizontalScrollEnabled) return;
      const maxScroll = Math.max(1, vp.scrollWidth - vp.clientWidth);
      const next = Math.max(0, Math.min(maxScroll, vp.scrollLeft + deltaFrac * vp.clientWidth));
      vp.scrollTo({ left: next, behavior: 'smooth' });
      setScrollFrac(next / maxScroll);
    },
    [horizontalScrollEnabled]
  );

  // Escape / Delete / Ctrl+Z keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        if (e.key === 'Escape') {
          setEditingCardId(null);
        }
        return;
      }
      if (e.key === 'Escape') {
        if (connectSourceId) {
          setConnectSourceId(null);
        } else if (selectedCardId) {
          setSelectedCardId(null);
        } else {
          onExit2DMode();
        }
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedCardId) {
        onDeleteCard(selectedCardId);
        setSelectedCardId(null);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        onUndoStroke(activeBoardPage);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeBoardPage, connectSourceId, onDeleteCard, onExit2DMode, onUndoStroke, selectedCardId]);

  const baseW = Math.max(280, Math.round(boardRect?.width || 700));
  const stageW = horizontalScrollEnabled
    ? Math.round(baseW * HORIZONTAL_SCROLL_WIDTH_MULT)
    : baseW;
  const stageH = Math.max(240, Math.round(boardRect?.height || 600));

  // Crisp HiDPI Canvas live stroke renderer for all 6 pen brush types
  useEffect(() => {
    const canvas = inkCanvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetW = Math.round(stageW * dpr);
    const targetH = Math.round(stageH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, stageW, stageH);

    const widthScale = Math.max(0.7, stageW / 760);
    for (const s of pageStrokes) {
      drawBoardStrokeOnCanvas(ctx, s, stageW, stageH, widthScale);
    }

    if (draftPoints && draftPoints.length >= 2) {
      drawBoardStrokeOnCanvas(
        ctx,
        {
          id: '__draft__',
          boardPage: activeBoardPage,
          color: inkColor,
          width: activeBrushMeta.baseWidth[penSize],
          opacity: activeBrushMeta.opacity,
          brush: activeBrush,
          points: draftPoints,
        },
        stageW,
        stageH,
        widthScale
      );
    }
  }, [
    activeBoardPage,
    activeBrush,
    activeBrushMeta,
    draftPoints,
    inkColor,
    pageStrokes,
    penSize,
    stageH,
    stageW,
  ]);

  const clientToBoardNorm = useCallback(
    (clientX: number, clientY: number): [number, number] | null => {
      const el = stageRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 1 || rect.height <= 1) return null;
      const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((clientY - rect.top) / rect.height) * 2 - 1);
      return [Math.max(-0.99, Math.min(0.99, nx)), Math.max(-0.99, Math.min(0.99, ny))];
    },
    []
  );

  const eraseStrokeAt = useCallback(
    (nx: number, ny: number) => {
      const threshold = 0.055;
      for (const s of pageStrokes) {
        for (const [px, py] of s.points) {
          if (Math.hypot(px - nx, py - ny) < threshold) {
            onDeleteStroke(s.id);
            return;
          }
        }
      }
    },
    [onDeleteStroke, pageStrokes]
  );

  const handleViewportWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      if (!horizontalScrollEnabled) return;
      const vp = viewportRef.current;
      if (!vp) return;
      e.preventDefault();
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      vp.scrollLeft += delta;
      syncScrollFrac();
    },
    [horizontalScrollEnabled, syncScrollFrac]
  );

  const handleStagePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      const norm = clientToBoardNorm(e.clientX, e.clientY);
      if (!norm) return;

      if (tool === 'draw') {
        e.currentTarget.setPointerCapture(e.pointerId);
        drawingActiveRef.current = true;
        setSelectedCardId(null);
        setEditingCardId(null);
        setDraftPoints([norm]);
        return;
      }

      if (tool === 'eraser') {
        e.currentTarget.setPointerCapture(e.pointerId);
        erasingActiveRef.current = true;
        eraseStrokeAt(norm[0], norm[1]);
        return;
      }

      if (tool === 'select') {
        setSelectedCardId(null);
        setEditingCardId(null);
        if (horizontalScrollEnabled && viewportRef.current) {
          e.currentTarget.setPointerCapture(e.pointerId);
          panningBoardRef.current = {
            startClientX: e.clientX,
            startScrollLeft: viewportRef.current.scrollLeft,
          };
          setIsPanningBoard(true);
        }
      } else if (tool === 'connect') {
        setConnectSourceId(null);
      }
    },
    [clientToBoardNorm, eraseStrokeAt, horizontalScrollEnabled, tool]
  );

  const handleStagePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (panningBoardRef.current && viewportRef.current && horizontalScrollEnabled) {
        const dx = e.clientX - panningBoardRef.current.startClientX;
        viewportRef.current.scrollLeft = panningBoardRef.current.startScrollLeft - dx;
        syncScrollFrac();
        return;
      }

      const norm = clientToBoardNorm(e.clientX, e.clientY);
      if (!norm) return;

      if (tool === 'connect' && connectSourceId) {
        setPointerNorm(norm);
      }

      if (drawingActiveRef.current) {
        setDraftPoints((prev) => {
          if (!prev || prev.length === 0) return [norm];
          const last = prev[prev.length - 1];
          if (Math.hypot(norm[0] - last[0], norm[1] - last[1]) < 0.004) return prev;
          return [...prev, norm];
        });
        return;
      }

      if (erasingActiveRef.current) {
        eraseStrokeAt(norm[0], norm[1]);
      }
    },
    [clientToBoardNorm, connectSourceId, eraseStrokeAt, horizontalScrollEnabled, syncScrollFrac, tool]
  );

  const handleStagePointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (panningBoardRef.current) {
        panningBoardRef.current = null;
        setIsPanningBoard(false);
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        return;
      }
      if (drawingActiveRef.current) {
        drawingActiveRef.current = false;
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        if (draftPoints && draftPoints.length >= 2) {
          onAddStroke({
            boardPage: activeBoardPage,
            color: inkColor,
            width: activeBrushMeta.baseWidth[penSize],
            opacity: activeBrushMeta.opacity,
            brush: activeBrush,
            points: draftPoints,
          });
        }
        setDraftPoints(null);
      }
      if (erasingActiveRef.current) {
        erasingActiveRef.current = false;
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }
    },
    [activeBoardPage, activeBrush, activeBrushMeta, draftPoints, inkColor, onAddStroke, penSize]
  );

  const handleAddNewCard = useCallback(
    (
      kind: WallCardKind,
      extra?: {
        imageDataUrl?: string;
        title?: string;
        body?: string;
        color?: WallCardColor;
        stickerKey?: string;
      }
    ) => {
      let centerNormX = 0;
      if (horizontalScrollEnabled && viewportRef.current && stageRef.current) {
        const vp = viewportRef.current;
        const visCenterPx = vp.scrollLeft + vp.clientWidth * 0.5;
        const fracX = visCenterPx / Math.max(1, stageRef.current.clientWidth);
        centerNormX = (fracX - 0.5) / NORM_X_SCALE;
      }
      const jitterX = centerNormX + (Math.random() - 0.5) * 0.36;
      const jitterY = (Math.random() - 0.5) * 0.42;

      const defaultsByKind: Record<
        WallCardKind,
        { title: string; body: string; color: WallCardColor }
      > = {
        paper: {
          title: 'ورقة عمل',
          body: 'اكتب أفكارك ومسوداتك هنا...',
          color: 'cream',
        },
        note: {
          title: 'ملاحظة سريعة',
          body: 'انقر مرتين للكتابة والتعديل...',
          color: 'sand',
        },
        notebook: {
          title: 'دفتر المشروع',
          body: 'ملخص الفصول والصفحات المرتبطة...',
          color: 'cream',
        },
        folder: {
          title: 'ملف أوراق',
          body: 'حافظة وثائق ومراجع مرتبة...',
          color: 'sand',
        },
        leather: {
          title: 'بطاقة جلدية',
          body: 'ختم رئيسي أو عنوان مشروع خاص',
          color: 'sand',
        },
        sticker: {
          title: 'ستكر',
          body: '',
          color: 'cream',
        },
        photo: {
          title: 'صورة مرجعية',
          body: '',
          color: 'cream',
        },
        tag: {
          title: 'عنوان رئيسي',
          body: '',
          color: 'lavender',
        },
      };

      const def = defaultsByKind[kind];
      const created = onAddCard({
        title: extra?.title ?? def.title,
        body: extra?.body ?? def.body,
        color: extra?.color ?? def.color,
        kind,
        stickerKey: extra?.stickerKey,
        imageDataUrl: extra?.imageDataUrl,
        x: Math.max(-1.02, Math.min(1.02, jitterX)),
        y: Math.max(-0.92, Math.min(0.92, jitterY)),
        rotation: kind === 'sticker' ? (Math.random() - 0.5) * 0.16 : 0,
        pinColor: kind === 'leather' ? 'brass' : 'brass',
        boardPage: activeBoardPage,
      });
      setTool('select');
      setSelectedCardId(created.id);
      if (kind !== 'photo' && kind !== 'sticker') {
        setEditingCardId(created.id);
      }
    },
    [activeBoardPage, horizontalScrollEnabled, onAddCard]
  );

  const handleImageFilePicked = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        if (!result) return;
        const img = new Image();
        img.onload = () => {
          const maxDim = 680;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.max(60, Math.round(img.width * scale));
          c.height = Math.max(60, Math.round(img.height * scale));
          const ctx = c.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, c.width, c.height);
            const compressed = c.toDataURL('image/jpeg', 0.86);
            handleAddNewCard('photo', {
              imageDataUrl: compressed,
              title: file.name.replace(/\.[^.]+$/, '').slice(0, 26) || 'صورة',
              color: 'cream',
            });
          } else {
            handleAddNewCard('photo', { imageDataUrl: result, title: 'صورة', color: 'cream' });
          }
        };
        img.src = result;
      };
      reader.readAsDataURL(file);
    },
    [handleAddNewCard]
  );

  const handleCardPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>, card: WallBoardCard) => {
      if (tool === 'draw' || tool === 'eraser') return;
      e.stopPropagation();

      if (tool === 'connect') {
        if (!connectSourceId) {
          setConnectSourceId(card.id);
          setSelectedCardId(card.id);
        } else if (connectSourceId === card.id) {
          setConnectSourceId(null);
        } else {
          onToggleThread(connectSourceId, card.id, '#1F1C18');
          setConnectSourceId(null);
        }
        return;
      }

      if (editingCardId === card.id) return;

      setSelectedCardId(card.id);
      e.currentTarget.setPointerCapture(e.pointerId);
      draggingCardRef.current = {
        cardId: card.id,
        startClientX: e.clientX,
        startClientY: e.clientY,
        origX: card.x,
        origY: card.y,
        moved: false,
      };
    },
    [connectSourceId, editingCardId, onToggleThread, tool]
  );

  const handleCardPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>, card: WallBoardCard) => {
      const drag = draggingCardRef.current;
      if (!drag || drag.cardId !== card.id || !stageRef.current) return;
      e.stopPropagation();
      const rect = stageRef.current.getBoundingClientRect();
      if (rect.width <= 1 || rect.height <= 1) return;
      const dxPx = e.clientX - drag.startClientX;
      const dyPx = e.clientY - drag.startClientY;
      if (!drag.moved && Math.hypot(dxPx, dyPx) < 3) return;
      drag.moved = true;

      const dxNorm = dxPx / (rect.width * NORM_X_SCALE);
      const dyNorm = -dyPx / (rect.height * NORM_Y_SCALE);
      const nextX = Math.max(-1.12, Math.min(1.12, drag.origX + dxNorm));
      const nextY = Math.max(-1.02, Math.min(1.02, drag.origY + dyNorm));
      onUpdateCard(card.id, { x: nextX, y: nextY });
    },
    [onUpdateCard]
  );

  const handleCardPointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingCardRef.current) return;
    draggingCardRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  }, []);

  // Zero backdrop-filter over WebGL — solid tactile studio surfaces
  const shellBg = isNoirTheme
    ? 'bg-[#121214] border-[#2A2B30] text-[#EFEAE0]'
    : 'bg-[#F5F0E6] border-[#D5C9B6] text-[#231F1A]';
  const sidebarSurface = isNoirTheme
    ? 'bg-[#111113] border-[#28292E] text-[#ECE7DC]'
    : 'bg-[#F6F1E8] border-[#D3C6B2] text-[#24201B]';
  const sectionLabel = isNoirTheme ? 'text-[#9F988C]' : 'text-[#766A5A]';
  const hairline = isNoirTheme ? 'bg-[#26272C]' : 'bg-[#DDD2C0]';
  const activeBtn = isNoirTheme
    ? 'bg-[#E56320] text-[#0B0B0C] border-[#F07838] font-semibold'
    : 'bg-[#26211C] text-[#FAF5EC] border-[#26211C] font-semibold';
  const idleBtn = isNoirTheme
    ? 'bg-[#18191D] text-[#D8D1C4] border-[#28292F] hover:bg-[#222329] hover:text-[#FFF8EE]'
    : 'bg-[#EFE8DB] text-[#3B342C] border-[#DDD2C0] hover:bg-[#E5DCCB] hover:text-[#1B1713]';
  const topIdleBtn = isNoirTheme
    ? 'bg-transparent text-[#CFC8BC] border-transparent hover:bg-[#1E1F24] hover:text-[#FFF8EE]'
    : 'bg-transparent text-[#4B4339] border-transparent hover:bg-[#E7DFD1] hover:text-[#1C1814]';

  const stageCursor =
    tool === 'draw'
      ? 'cursor-crosshair'
      : tool === 'eraser'
        ? 'cursor-cell'
        : tool === 'connect'
          ? 'cursor-pointer'
          : horizontalScrollEnabled
            ? isPanningBoard
              ? 'cursor-grabbing'
              : 'cursor-grab'
            : 'cursor-default';

  const isWhiteboardTemplatePage = activeBoardPage === 2;
  const isDrawingTool = tool === 'draw' || tool === 'eraser';

  const additionButtons: {
    kind: WallCardKind;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    onClick: () => void;
    active?: boolean;
  }[] = [
    {
      kind: 'paper',
      label: 'ورق',
      icon: FileText,
      onClick: () => {
        setStickerDrawerOpen(false);
        handleAddNewCard('paper');
      },
    },
    {
      kind: 'note',
      label: 'ملاحظة',
      icon: StickyNote,
      onClick: () => {
        setStickerDrawerOpen(false);
        handleAddNewCard('note');
      },
    },
    {
      kind: 'notebook',
      label: 'دفتر',
      icon: BookOpen,
      onClick: () => {
        setStickerDrawerOpen(false);
        handleAddNewCard('notebook');
      },
    },
    {
      kind: 'folder',
      label: 'ملف أوراق',
      icon: FolderOpen,
      onClick: () => {
        setStickerDrawerOpen(false);
        handleAddNewCard('folder');
      },
    },
    {
      kind: 'leather',
      label: 'جلد',
      icon: Shield,
      onClick: () => {
        setStickerDrawerOpen(false);
        handleAddNewCard('leather');
      },
    },
    {
      kind: 'sticker',
      label: 'ستكر',
      icon: Sparkles,
      active: stickerDrawerOpen,
      onClick: () => setStickerDrawerOpen((v) => !v),
    },
    {
      kind: 'photo',
      label: 'صورة',
      icon: ImagePlus,
      onClick: () => {
        setStickerDrawerOpen(false);
        fileInputRef.current?.click();
      },
    },
  ];

  return (
    <div className="fixed inset-0 z-30 pointer-events-none select-none" dir="rtl">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleImageFilePicked}
      />

      {/* TOP-CENTER: NUMBERS ONLY (1..5) WITH ZERO BACKGROUND («الأزرار فوق بدون خلفية فقط أرقام») */}
      <nav
        aria-label="صفحات اللوح"
        className="pointer-events-auto fixed top-3 left-1/2 -translate-x-1/2 z-40 flex items-center gap-5"
      >
        {BOARD_PAGE_SPECS.map((spec) => {
          const active = spec.page === activeBoardPage;
          return (
            <button
              key={spec.page}
              type="button"
              onClick={() => onSelectBoardPage(spec.page)}
              aria-current={active ? 'page' : undefined}
              title={spec.subtitle}
              className={`relative bg-transparent border-0 p-1 font-mono text-base sm:text-lg tabular-nums leading-none cursor-pointer transition-colors ${
                active
                  ? isNoirTheme
                    ? 'text-[#E56320] font-extrabold'
                    : 'text-[#C9A356] font-extrabold'
                  : 'text-[#F5EFE4]/75 hover:text-[#FFFBF4] font-medium'
              }`}
              style={{
                textShadow: '0 1px 4px rgba(0, 0, 0, 0.72)',
              }}
            >
              {spec.numeral}
              {active && (
                <span
                  aria-hidden="true"
                  className={`block mx-auto mt-1 h-[2px] w-4 rounded-full ${
                    isNoirTheme ? 'bg-[#E56320]' : 'bg-[#C9A356]'
                  }`}
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* ALWAYS-VISIBLE RIGHT-DOCKED BOARD SETTINGS & TOOLS SIDEBAR («إعدادات السبورة تبان على طول») */}
      <aside
        aria-label="إعدادات وأدوات السبورة"
        className="pointer-events-auto fixed top-3 bottom-3 right-3 z-40 flex items-start"
      >
        <div
          className={`w-[228px] max-h-full overflow-y-auto rounded-2xl border shadow-[0_18px_44px_-14px_rgba(0,0,0,0.52)] flex flex-col ${sidebarSurface}`}
          style={{ scrollbarWidth: 'thin' }}
        >
          {/* Sidebar Header + Direct 3D Exit */}
          <div className="px-3 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="w-2 h-2 rounded-sm shrink-0"
                style={{ backgroundColor: isNoirTheme ? '#E56320' : '#B8862D' }}
              />
              <span className="text-xs font-display font-bold truncate">إعدادات السبورة</span>
              <span className={`text-[10px] font-mono ${sectionLabel}`}>9:6</span>
            </div>
            <button
              type="button"
              onClick={onExit2DMode}
              title="العودة للمنظور ثلاثي الأبعاد"
              className={`h-6 px-2 rounded-md border flex items-center gap-1 text-[10px] font-display font-semibold cursor-pointer transition-colors shrink-0 ${idleBtn}`}
            >
              <span>3D</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>

          <div className={`h-px w-full ${hairline}`} />

          {/* Board Settings Row: Strictly Opt-In Horizontal Scroll + Clear Ink */}
          <div className="px-2.5 py-2 flex items-center gap-1.5">
            <button
              type="button"
              aria-pressed={horizontalScrollEnabled}
              onClick={() => setHorizontalScrollEnabled((v) => !v)}
              title={
                horizontalScrollEnabled
                  ? 'إيقاف التمرير الجانبي والعودة للعرض الثابت'
                  : 'تفعيل التمرير الجانبي للوحات'
              }
              className={`flex-1 h-7 px-2 rounded-lg border flex items-center justify-center gap-1.5 text-[11px] font-display cursor-pointer transition-colors ${
                horizontalScrollEnabled ? activeBtn : idleBtn
              }`}
            >
              <MoveHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">التمرير الجانبي</span>
            </button>
            <button
              type="button"
              disabled={pageStrokes.length === 0}
              onClick={() => onClearStrokes(activeBoardPage)}
              title="مسح كل الرسوم الحرة في هذه اللوحة"
              className={`h-7 px-2 rounded-lg border flex items-center justify-center gap-1 text-[10px] font-display transition-colors shrink-0 ${
                pageStrokes.length === 0 ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
              } ${idleBtn}`}
            >
              <RotateCcw className="w-3 h-3" />
              <span>مسح</span>
            </button>
          </div>

          <div className={`h-px w-full ${hairline}`} />

          {/* Quick Mode Controls (Select · Connect · Eraser · Undo) */}
          <div className="px-2.5 py-2">
            <div className="grid grid-cols-4 gap-1">
              <button
                type="button"
                onClick={() => {
                  setTool('select');
                  setConnectSourceId(null);
                }}
                title="تحديد وتحريك العناصر"
                className={`h-8 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                  tool === 'select' ? activeBtn : idleBtn
                }`}
              >
                <MousePointer2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setTool((prev) => (prev === 'connect' ? 'select' : 'connect'));
                  setConnectSourceId(null);
                }}
                title="ربط عنصرين بخط"
                className={`h-8 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                  tool === 'connect' ? activeBtn : idleBtn
                }`}
              >
                <Link2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setTool('eraser')}
                title="ممحاة الحبر"
                className={`h-8 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                  tool === 'eraser' ? activeBtn : idleBtn
                }`}
              >
                <Eraser className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onUndoStroke(activeBoardPage)}
                title="تراجع عن آخر خط (Ctrl+Z)"
                className={`h-8 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${idleBtn}`}
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
            </div>
            {tool === 'connect' && (
              <p className={`mt-1.5 text-[10px] font-display leading-snug ${sectionLabel}`}>
                {connectSourceId
                  ? 'اختر العنصر الثاني لإتمام الربط'
                  : 'انقر على العنصر الأول ثم الثاني'}
              </p>
            )}
          </div>

          <div className={`h-px w-full ${hairline}`} />

          {/* SECTION 1: PEN BRUSH TYPES («أنواع فرش القلم») */}
          <div className="p-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className={`text-[11px] font-display font-bold ${sectionLabel}`}>
                فرش القلم
              </span>
              <span className={`text-[10px] font-display ${sectionLabel}`}>
                {tool === 'draw' ? activeBrushMeta.label : 'اختر فرشاة'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {PEN_BRUSHES.map((brush) => {
                const isActive = tool === 'draw' && activeBrush === brush.id;
                return (
                  <button
                    key={brush.id}
                    type="button"
                    onClick={() => {
                      setActiveBrush(brush.id);
                      setTool('draw');
                    }}
                    className={`px-2 py-1.5 rounded-lg border flex flex-col items-start gap-1 cursor-pointer transition-colors ${
                      isActive ? activeBtn : idleBtn
                    }`}
                  >
                    <BrushStrokeGlyph brush={brush.id} active={isActive} />
                    <span className="text-[11px] font-display leading-none whitespace-nowrap">
                      {brush.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Brush Thickness Selector */}
            <div className="grid grid-cols-3 gap-1 pt-0.5">
              {(
                [
                  { id: 'fine', label: 'رفيع', dot: 'w-1.5 h-1.5' },
                  { id: 'medium', label: 'متوسط', dot: 'w-2 h-2' },
                  { id: 'bold', label: 'عريض', dot: 'w-3 h-3' },
                ] as const
              ).map((sz) => {
                const active = penSize === sz.id;
                return (
                  <button
                    key={sz.id}
                    type="button"
                    onClick={() => {
                      setPenSize(sz.id);
                      if (tool !== 'draw') setTool('draw');
                    }}
                    className={`h-7 px-1.5 rounded-lg border flex items-center justify-center gap-1.5 text-[10px] font-display cursor-pointer transition-colors ${
                      active ? activeBtn : idleBtn
                    }`}
                  >
                    <span className={`rounded-full bg-current ${sz.dot}`} />
                    <span>{sz.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Ink Color Swatches */}
            <div className="grid grid-cols-8 gap-1 pt-0.5">
              {INK_SWATCHES.map((sw) => {
                const isSelected = inkColor === sw.hex;
                return (
                  <button
                    key={sw.hex}
                    type="button"
                    title={sw.label}
                    aria-label={sw.label}
                    onClick={() => {
                      setInkColor(sw.hex);
                      if (tool !== 'draw') setTool('draw');
                    }}
                    className={`w-5 h-5 rounded-full border cursor-pointer transition-transform ${
                      isSelected
                        ? isNoirTheme
                          ? 'scale-115 ring-2 ring-[#E56320] border-[#FFF8EE]'
                          : 'scale-115 ring-2 ring-[#26211C] border-white'
                        : 'border-black/25 hover:scale-105'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  />
                );
              })}
            </div>
          </div>

          <div className={`h-px w-full ${hairline}`} />

          {/* SECTION 2: BOARD ADDITIONS («ورق · ملاحظة · دفتر · ملف أوراق · جلد · ستكر · صورة») */}
          <div className="p-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className={`text-[11px] font-display font-bold ${sectionLabel}`}>
                إضافات اللوح
              </span>
              <span className={`text-[10px] font-mono ${sectionLabel}`}>7 أنواع</span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {additionButtons.map((item) => {
                const Icon = item.icon;
                const isPhotoWide = item.kind === 'photo';
                return (
                  <button
                    key={item.kind}
                    type="button"
                    onClick={item.onClick}
                    className={`h-8 px-2 rounded-lg border flex items-center gap-1.5 text-xs font-display cursor-pointer transition-colors ${
                      isPhotoWide ? 'col-span-2 justify-center' : ''
                    } ${item.active ? activeBtn : idleBtn}`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Inline Sticker Gallery Tray when user clicks «ستكر» */}
            {stickerDrawerOpen && (
              <div
                className={`p-2 rounded-xl border ${
                  isNoirTheme
                    ? 'bg-[#17181C] border-[#2C2E35]'
                    : 'bg-[#ECE4D6] border-[#D4C7B2]'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className={`text-[10px] font-display font-semibold ${sectionLabel}`}>
                    اختر ستكر لإضافته
                  </span>
                  <button
                    type="button"
                    onClick={() => setStickerDrawerOpen(false)}
                    className="p-0.5 rounded hover:bg-black/10 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {BOARD_STICKER_PRESETS.map((st) => (
                    <button
                      key={st.key}
                      type="button"
                      title={st.label}
                      onClick={() => {
                        handleAddNewCard('sticker', {
                          stickerKey: st.key,
                          title: st.label,
                          body: '',
                        });
                      }}
                      className={`p-1 rounded-lg border flex items-center justify-center cursor-pointer transition-transform hover:scale-105 ${
                        isNoirTheme
                          ? 'bg-[#1F2026] border-[#31333B]'
                          : 'bg-[#FAF6EE] border-[#D8CCB8]'
                      }`}
                    >
                      <StickerGraphic stickerKey={st.key} size={34} />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Selected Card Quick Delete */}
            {selectedCardId && (
              <button
                type="button"
                onClick={() => {
                  onDeleteCard(selectedCardId);
                  setSelectedCardId(null);
                }}
                className="mt-0.5 h-8 px-2.5 rounded-lg border border-red-500/35 bg-red-500/10 text-red-500 hover:bg-red-500/20 flex items-center justify-center gap-1.5 text-xs font-display cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>حذف العنصر المحدد</span>
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* EXACT PROJECTED 7:6 2D BOARD VIEWPORT (locked 100% width by default; horizontally scrollable ONLY when user enables horizontalScrollEnabled!) */}
      {boardRect && (
        <div
          ref={viewportRef}
          dir="ltr"
          onWheel={handleViewportWheel}
          onScroll={syncScrollFrac}
          className={`pointer-events-auto fixed ${
            horizontalScrollEnabled
              ? 'overflow-x-auto overflow-y-hidden'
              : 'overflow-hidden'
          }`}
          style={{
            left: `${boardRect.left}px`,
            top: `${boardRect.top}px`,
            width: `${boardRect.width}px`,
            height: `${boardRect.height}px`,
            scrollbarWidth: 'none',
          }}
        >
          <div
            ref={stageRef}
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerUp}
            onPointerCancel={handleStagePointerUp}
            className={`relative h-full ${stageCursor}`}
            style={{
              width: `${stageW}px`,
              height: `${stageH}px`,
              touchAction: horizontalScrollEnabled ? 'pan-x' : 'none',
              backgroundColor:
                isWhiteboardTemplatePage && horizontalScrollEnabled ? '#F9FAF8' : 'transparent',
            }}
          >
            {/* PAGE 2 (WHITE BOARD): EMBEDDED CROPPED VISUAL TEMPLATE MODEL */}
            {isWhiteboardTemplatePage && (
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center bg-[#F9FAF8] p-2">
                {croppedTemplateUrl ? (
                  <img
                    src={croppedTemplateUrl}
                    alt="نموذج اللوحة البيضاء"
                    draggable={false}
                    className={`w-full h-full select-none ${
                      horizontalScrollEnabled ? 'object-fill' : 'object-contain'
                    }`}
                  />
                ) : (
                  <img
                    src={WHITEBOARD_TEMPLATE_URL}
                    alt="نموذج اللوحة البيضاء"
                    draggable={false}
                    className="w-full h-full object-contain select-none"
                  />
                )}
              </div>
            )}

            {/* Layer 1: Crisp Vector Connector Lines with Dot Endpoints */}
            <svg
              viewBox={`0 0 ${stageW} ${stageH}`}
              className="absolute inset-0 w-full h-full pointer-events-none z-10"
            >
              {pageThreads.map((thr) => {
                const from = pageCardMap.get(thr.fromCardId);
                const to = pageCardMap.get(thr.toCardId);
                if (!from || !to) return null;
                const p1 = cardNormToPct(from.x, from.y);
                const p2 = cardNormToPct(to.x, to.y);
                const x1 = (p1.leftPct / 100) * stageW;
                const y1 = (p1.topPct / 100) * stageH;
                const x2 = (p2.leftPct / 100) * stageW;
                const y2 = (p2.topPct / 100) * stageH;
                const strokeCol = thr.color || '#1F1C18';
                return (
                  <g key={thr.id}>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={strokeCol}
                      strokeWidth={2}
                      strokeLinecap="round"
                    />
                    <circle cx={x1} cy={y1} r={5} fill="#FFFFFF" stroke={strokeCol} strokeWidth={2} />
                    <circle cx={x1} cy={y1} r={2.5} fill={strokeCol} />
                    <circle cx={x2} cy={y2} r={5} fill="#FFFFFF" stroke={strokeCol} strokeWidth={2} />
                    <circle cx={x2} cy={y2} r={2.5} fill={strokeCol} />
                  </g>
                );
              })}

              {tool === 'connect' &&
                connectSourceId &&
                pointerNorm &&
                pageCardMap.has(connectSourceId) && (() => {
                  const src = pageCardMap.get(connectSourceId)!;
                  const p1 = cardNormToPct(src.x, src.y);
                  const x1 = (p1.leftPct / 100) * stageW;
                  const y1 = (p1.topPct / 100) * stageH;
                  const x2 = (pointerNorm[0] * 0.5 + 0.5) * stageW;
                  const y2 = (-pointerNorm[1] * 0.5 + 0.5) * stageH;
                  return (
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="#1F1C18"
                      strokeWidth={1.8}
                      strokeDasharray="6 5"
                    />
                  );
                })()}
            </svg>

            {/* Layer 2: Interactive Draggable & Inline-Editable Board Additions (all 7 types + tag) */}
            {pageCards.map((card) => {
              const pal = WALL_CARD_PALETTE[card.color] || WALL_CARD_PALETTE.cream;
              const pos = cardNormToPct(card.x, card.y);
              const isSelected = selectedCardId === card.id;
              const isEditing = editingCardId === card.id;
              const isConnectSrc = connectSourceId === card.id;
              const kind: WallCardKind = card.kind || 'note';

              const isSticker = kind === 'sticker';
              const isTag = kind === 'tag';
              const stickerSizePx = Math.max(66, Math.round(baseW * 0.13));
              const cardWidthPx = isSticker
                ? stickerSizePx
                : Math.max(
                    isTag ? 120 : 148,
                    Math.round(baseW * (isTag ? 0.2 : 0.255))
                  );

              // Style container per addition kind
              let containerBg = pal.bg;
              let containerBorder = `1.5px solid ${pal.border}`;
              let containerRadius = '8px';
              if (kind === 'photo') {
                containerBg = '#FFFFFF';
              } else if (kind === 'paper') {
                containerBg = '#FCFBF7';
                containerBorder = '1.5px solid #D9D2C4';
                containerRadius = '3px';
              } else if (kind === 'notebook') {
                containerBg = '#F2EBE0';
                containerBorder = '1.5px solid #B7A286';
                containerRadius = '6px';
              } else if (kind === 'folder') {
                containerBg = '#DFBC8C';
                containerBorder = '1.5px solid #A88250';
                containerRadius = '6px';
              } else if (kind === 'leather') {
                containerBg = '#3B2216';
                containerBorder = '1.5px solid #6E4731';
                containerRadius = '6px';
              } else if (isSticker) {
                containerBg = 'transparent';
                containerBorder = 'none';
                containerRadius = '999px';
              }

              return (
                <div
                  key={card.id}
                  dir="rtl"
                  onPointerDown={(e) => handleCardPointerDown(e, card)}
                  onPointerMove={(e) => handleCardPointerMove(e, card)}
                  onPointerUp={handleCardPointerUp}
                  onPointerCancel={handleCardPointerUp}
                  onDoubleClick={(e) => {
                    if (isDrawingTool || tool === 'connect' || isSticker) return;
                    e.stopPropagation();
                    setSelectedCardId(card.id);
                    setEditingCardId(card.id);
                  }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 transition-shadow ${
                    isDrawingTool ? 'pointer-events-none' : 'pointer-events-auto'
                  } ${
                    isSticker
                      ? isSelected || isConnectSrc
                        ? 'ring-2 ring-[#E56320] z-20'
                        : 'z-15'
                      : isSelected || isConnectSrc
                        ? 'ring-2 ring-[#26221D] shadow-[0_14px_28px_-8px_rgba(0,0,0,0.36)] z-20'
                        : 'shadow-[0_6px_16px_-6px_rgba(0,0,0,0.24)] z-10'
                  } ${
                    tool === 'connect'
                      ? 'cursor-pointer'
                      : isEditing
                        ? 'cursor-text'
                        : 'cursor-grab active:cursor-grabbing'
                  }`}
                  style={{
                    left: `${pos.leftPct}%`,
                    top: `${pos.topPct}%`,
                    width: `${cardWidthPx}px`,
                    backgroundColor: containerBg,
                    border: containerBorder,
                    borderRadius: containerRadius,
                    transform: `translate(-50%, -50%) rotate(${(card.rotation || 0).toFixed(3)}rad)`,
                  }}
                >
                  {/* Floating Card Action Bar when selected */}
                  {isSelected && !isDrawingTool && (
                    <div
                      onPointerDown={(e) => e.stopPropagation()}
                      className={`absolute -top-10 left-1/2 -translate-x-1/2 flex items-center gap-1 px-2 py-1 rounded-lg border shadow-lg whitespace-nowrap z-30 ${shellBg}`}
                    >
                      {(kind === 'note' || kind === 'tag') &&
                        CARD_COLORS.map((colKey) => {
                          const sw = WALL_CARD_PALETTE[colKey];
                          return (
                            <button
                              key={colKey}
                              type="button"
                              onClick={() => onUpdateCard(card.id, { color: colKey })}
                              title={sw.label}
                              className={`w-4 h-4 rounded-full border cursor-pointer transition-transform ${
                                card.color === colKey
                                  ? 'scale-120 border-[#1C1917]'
                                  : 'border-black/20'
                              }`}
                              style={{ backgroundColor: sw.bg }}
                            />
                          );
                        })}

                      {isSticker &&
                        BOARD_STICKER_PRESETS.slice(0, 5).map((st) => (
                          <button
                            key={st.key}
                            type="button"
                            onClick={() =>
                              onUpdateCard(card.id, { stickerKey: st.key, title: st.label })
                            }
                            title={st.label}
                            className={`w-4 h-4 rounded-full border cursor-pointer ${
                              card.stickerKey === st.key
                                ? 'scale-120 border-white'
                                : 'border-black/20'
                            }`}
                            style={{ backgroundColor: st.bg }}
                          />
                        ))}

                      <span className="w-px h-3.5 bg-current opacity-20 mx-0.5" />
                      <button
                        type="button"
                        onClick={() => {
                          setTool('connect');
                          setConnectSourceId(card.id);
                        }}
                        title="ربط هذا العنصر"
                        className="p-1 rounded hover:bg-black/10 cursor-pointer"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteCard(card.id);
                          setSelectedCardId(null);
                        }}
                        title="حذف"
                        className="p-1 rounded text-red-500 hover:bg-red-500/15 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {/* CARD VISUAL BODY BY KIND */}
                  {isSticker ? (
                    <div className="flex items-center justify-center">
                      <StickerGraphic stickerKey={card.stickerKey} size={stickerSizePx} />
                    </div>
                  ) : kind === 'photo' ? (
                    <div className="p-1.5">
                      {card.imageDataUrl ? (
                        <img
                          src={card.imageDataUrl}
                          alt={card.title}
                          draggable={false}
                          className="w-full h-24 object-cover rounded-[4px] bg-[#ECE7DF]"
                        />
                      ) : (
                        <div className="w-full h-24 rounded-[4px] bg-[#ECE7DF] flex items-center justify-center text-[#787063] text-xs font-display">
                          صورة
                        </div>
                      )}
                      {isEditing ? (
                        <input
                          type="text"
                          value={card.title}
                          autoFocus
                          onChange={(e) => onUpdateCard(card.id, { title: e.target.value })}
                          onBlur={() => setEditingCardId(null)}
                          className="mt-1.5 w-full bg-transparent text-xs font-display font-bold text-[#25211B] focus:outline-none border-b border-black/25"
                        />
                      ) : (
                        <div className="mt-1.5 text-xs font-display font-bold text-[#25211B] truncate">
                          {card.title}
                        </div>
                      )}
                    </div>
                  ) : kind === 'paper' ? (
                    <div
                      className="relative px-3 py-2.5 pr-4"
                      style={{
                        backgroundImage:
                          'repeating-linear-gradient(to bottom, transparent 0px, transparent 19px, rgba(94,126,162,0.22) 19px, rgba(94,126,162,0.22) 20px)',
                      }}
                    >
                      <span
                        aria-hidden="true"
                        className="absolute top-1.5 bottom-1.5 right-2.5 w-px bg-[#C4625C]/45"
                      />
                      {isEditing ? (
                        <div className="flex flex-col gap-1">
                          <input
                            type="text"
                            value={card.title}
                            autoFocus
                            onChange={(e) => onUpdateCard(card.id, { title: e.target.value })}
                            className="w-full bg-transparent text-xs font-display font-bold text-[#25211B] focus:outline-none"
                          />
                          <textarea
                            rows={3}
                            value={card.body}
                            onChange={(e) => onUpdateCard(card.id, { body: e.target.value })}
                            onBlur={() => setEditingCardId(null)}
                            className="w-full bg-transparent text-[11px] font-display text-[#3B3630] leading-[20px] resize-none focus:outline-none"
                          />
                        </div>
                      ) : (
                        <div>
                          <div className="text-xs font-display font-bold text-[#25211B] truncate">
                            {card.title}
                          </div>
                          <p className="mt-1 text-[11px] font-display text-[#3B3630] leading-[20px] line-clamp-4 whitespace-pre-wrap">
                            {card.body}
                          </p>
                        </div>
                      )}
                    </div>
                  ) : kind === 'notebook' ? (
                    <div className="relative flex min-h-[96px] overflow-hidden rounded-[5px]">
                      {/* Right stitched leather spine */}
                      <div className="w-4 shrink-0 bg-[#4B3222] border-l border-dashed border-[#C9A356]" />
                      <div className="flex-1 p-2.5 pl-4 bg-[#F7F1E6]">
                        {isEditing ? (
                          <div className="flex flex-col gap-1">
                            <input
                              type="text"
                              value={card.title}
                              autoFocus
                              onChange={(e) => onUpdateCard(card.id, { title: e.target.value })}
                              className="w-full bg-transparent text-xs font-display font-bold text-[#3A2618] focus:outline-none border-b border-[#C9A356]/50"
                            />
                            <textarea
                              rows={2}
                              value={card.body}
                              onChange={(e) => onUpdateCard(card.id, { body: e.target.value })}
                              onBlur={() => setEditingCardId(null)}
                              className="w-full bg-transparent text-[11px] font-display text-[#57483A] resize-none focus:outline-none"
                            />
                          </div>
                        ) : (
                          <div className="border border-[#C9A356]/60 bg-[#FCF9F2] p-1.5 rounded-[3px]">
                            <div className="text-xs font-display font-bold text-[#3A2618] truncate">
                              {card.title}
                            </div>
                            <p className="mt-0.5 text-[10.5px] font-display text-[#57483A] line-clamp-3">
                              {card.body}
                            </p>
                          </div>
                        )}
                      </div>
                      {/* Elastic band on left */}
                      <span
                        aria-hidden="true"
                        className="absolute top-0 bottom-0 left-2 w-1.5 bg-[#2B221B]"
                      />
                      {/* Crimson bookmark ribbon */}
                      <span
                        aria-hidden="true"
                        className="absolute bottom-0 left-1/2 -translate-x-1/2 w-2.5 h-3 bg-[#8F2937]"
                      />
                    </div>
                  ) : kind === 'folder' ? (
                    <div className="relative pt-2">
                      {/* Top-right manila folder index tab */}
                      <span
                        aria-hidden="true"
                        className="absolute -top-3 right-2 w-16 h-3 rounded-t-md bg-[#D9B684] border-t border-x border-[#A88250]"
                      />
                      {/* Peeking white inner sheet */}
                      <span
                        aria-hidden="true"
                        className="absolute -top-1.5 left-3 right-20 h-2 bg-[#FCFBF6] border-t border-x border-[#D5CCBC]"
                      />
                      <div className="mx-2 mb-2 p-2 rounded-[4px] bg-[#FAF5EA] border border-[#C4A576]">
                        {isEditing ? (
                          <div className="flex flex-col gap-1">
                            <input
                              type="text"
                              value={card.title}
                              autoFocus
                              onChange={(e) => onUpdateCard(card.id, { title: e.target.value })}
                              className="w-full bg-transparent text-xs font-display font-bold text-[#4A341C] focus:outline-none border-b border-[#C4A576]"
                            />
                            <textarea
                              rows={2}
                              value={card.body}
                              onChange={(e) => onUpdateCard(card.id, { body: e.target.value })}
                              onBlur={() => setEditingCardId(null)}
                              className="w-full bg-transparent text-[11px] font-display text-[#5F4B35] resize-none focus:outline-none"
                            />
                          </div>
                        ) : (
                          <>
                            <div className="text-xs font-display font-bold text-[#4A341C] truncate">
                              {card.title}
                            </div>
                            <p className="mt-0.5 text-[10.5px] font-display text-[#5F4B35] line-clamp-3">
                              {card.body}
                            </p>
                          </>
                        )}
                      </div>
                    </div>
                  ) : kind === 'leather' ? (
                    <div className="p-1.5">
                      <div className="p-2 rounded-[4px] border border-dashed border-[#C79B59]/85 bg-[#331D13]/40">
                        {isEditing ? (
                          <div className="flex flex-col gap-1">
                            <input
                              type="text"
                              value={card.title}
                              autoFocus
                              onChange={(e) => onUpdateCard(card.id, { title: e.target.value })}
                              className="w-full bg-transparent text-xs font-display font-bold text-[#E8C680] focus:outline-none border-b border-[#C79B59]/45"
                            />
                            <textarea
                              rows={2}
                              value={card.body}
                              onChange={(e) => onUpdateCard(card.id, { body: e.target.value })}
                              onBlur={() => setEditingCardId(null)}
                              className="w-full bg-transparent text-[11px] font-display text-[#E6D6BC] resize-none focus:outline-none"
                            />
                          </div>
                        ) : (
                          <>
                            <div className="text-xs font-display font-bold text-[#E8C680] truncate">
                              {card.title}
                            </div>
                            <p className="mt-1 text-[10.5px] font-display text-[#E6D6BC] line-clamp-3">
                              {card.body}
                            </p>
                          </>
                        )}
                      </div>
                    </div>
                  ) : kind === 'tag' ? (
                    <div className="px-3 py-2 text-center">
                      {isEditing ? (
                        <input
                          type="text"
                          value={card.title}
                          autoFocus
                          onChange={(e) => onUpdateCard(card.id, { title: e.target.value })}
                          onBlur={() => setEditingCardId(null)}
                          className="w-full bg-transparent text-center text-sm font-display font-bold focus:outline-none"
                          style={{ color: pal.ink }}
                        />
                      ) : (
                        <div
                          className="text-sm font-display font-bold truncate"
                          style={{ color: pal.ink }}
                        >
                          {card.title}
                        </div>
                      )}
                    </div>
                  ) : (
                    /* Sticky Note ('note') */
                    <div className="overflow-hidden rounded-[6px]">
                      <div className="h-1.5 w-full" style={{ backgroundColor: pal.accent }} />
                      <div className="px-2.5 py-2">
                        {isEditing ? (
                          <div className="flex flex-col gap-1">
                            <input
                              type="text"
                              value={card.title}
                              autoFocus
                              onChange={(e) => onUpdateCard(card.id, { title: e.target.value })}
                              className="w-full bg-transparent text-xs font-display font-bold focus:outline-none border-b border-black/15"
                              style={{ color: pal.accent }}
                            />
                            <textarea
                              rows={3}
                              value={card.body}
                              onChange={(e) => onUpdateCard(card.id, { body: e.target.value })}
                              onBlur={() => setEditingCardId(null)}
                              className="w-full bg-transparent text-[11px] font-display resize-none focus:outline-none leading-relaxed"
                              style={{ color: pal.ink }}
                            />
                          </div>
                        ) : (
                          <>
                            <div
                              className="text-xs font-display font-bold truncate"
                              style={{ color: pal.accent }}
                            >
                              {card.title}
                            </div>
                            <p
                              className="mt-1 text-[11px] font-display leading-relaxed line-clamp-4 whitespace-pre-wrap"
                              style={{ color: pal.ink }}
                            >
                              {card.body}
                            </p>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Layer 3: High-DPI Freehand Pen Brush Canvas Layer (renders all 6 brushes identically to 3D!) */}
            <canvas
              ref={inkCanvasRef}
              className="absolute inset-0 w-full h-full pointer-events-none z-20"
            />
          </div>
        </div>
      )}

      {/* OPT-IN HORIZONTAL SCROLL CONTROLS (VISIBLE ONLY WHEN USER ACTIVATES HORIZONTAL SCROLL!) */}
      {horizontalScrollEnabled && boardRect && (
        <div
          className={`pointer-events-auto fixed bottom-3.5 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 px-3 py-1.5 rounded-xl border shadow-[0_12px_30px_-10px_rgba(0,0,0,0.45)] ${shellBg}`}
        >
          <button
            type="button"
            onClick={() => stepHorizontalScroll(-0.35)}
            title="تمرير لليسار"
            className={`w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${topIdleBtn}`}
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <div
            onPointerDown={(e) => {
              const track = e.currentTarget.getBoundingClientRect();
              const frac = (e.clientX - track.left) / Math.max(1, track.width);
              scrollToFraction(frac);
            }}
            className={`relative w-36 sm:w-52 h-2 rounded-full cursor-pointer ${
              isNoirTheme ? 'bg-[#2A2B30]' : 'bg-[#DDD3C3]'
            }`}
          >
            <div
              className={`absolute top-0 bottom-0 rounded-full ${
                isNoirTheme ? 'bg-[#E56320]' : 'bg-[#26211C]'
              }`}
              style={{
                width: `${Math.round((1 / HORIZONTAL_SCROLL_WIDTH_MULT) * 100)}%`,
                left: `${Math.round(scrollFrac * (1 - 1 / HORIZONTAL_SCROLL_WIDTH_MULT) * 100)}%`,
              }}
            />
          </div>

          <button
            type="button"
            onClick={() => stepHorizontalScroll(0.35)}
            title="تمرير لليمين"
            className={`w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${topIdleBtn}`}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
