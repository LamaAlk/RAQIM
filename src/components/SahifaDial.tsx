/**
 * The sahifa's round tool dial (sits in the free corner of the desk).
 * Tools around a disc, no words on it: each dial has its own very close dark tone.
 * Tapping a tool turns the dial until that tool reaches the mark on the left, then a small
 * translucent black menu opens out of the dial with that tool's actions. The disc can also be
 * turned by hand — drag it round and it follows the finger, then settles on the nearest tool.
 * The centre hub moves the dial (drag) and puts it away into the side rail (tap).
 */
import React, { useEffect, useRef, useState } from 'react';
import { Brush, ImagePlus, LayoutGrid, ListTodo, Sticker, Type } from 'lucide-react';
import { DIAL_TONES, DialId, setDialHidden, useDialHidden } from '../utils/dialVisibility';

export type SahifaDialTool = 'text' | 'image' | 'sticker' | 'tasks' | 'draw';

export interface SahifaDialItem {
  id: string;
  label: string;
  Icon: React.FC<{ className?: string; strokeWidth?: number }>;
}

export interface SahifaDialAction {
  id: string;
  label: string;
  icon?: React.ReactNode;
  active?: boolean;
  onClick: () => void;
}

const OPEN_KEY = 'RAQIM_SAHIFA_DIAL_OPEN_V1';


const SIZE = 116;
const C = SIZE / 2;
const R_OUT = 56;
const R_IN = 24;
const R_ICON = (R_OUT + R_IN) / 2 + 1;
const ACCENT = '#C5A572';
const TURN_MS = 420;
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

/** Where a dial's panel opens: just under the dial, with the dial's own edges. */
export type DialAnchor = { left: number; top: number; right?: number; dialTop?: number };

export const TOOL_ITEMS: SahifaDialItem[] = [
  { id: 'text', label: 'نص', Icon: Type },
  { id: 'image', label: 'صور', Icon: ImagePlus },
  { id: 'sticker', label: 'ملصقات', Icon: Sticker },
  { id: 'tasks', label: 'مهام', Icon: ListTodo },
  { id: 'draw', label: 'رسم', Icon: Brush },
];

/** Point at an angle measured clockwise from the top. */
const pt = (r: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return [C + r * Math.sin(a), C - r * Math.cos(a)] as const;
};

const wedge = (deg: number, STEP: number) => {
  const a0 = deg - STEP / 2;
  const a1 = deg + STEP / 2;
  const [x0, y0] = pt(R_OUT, a0);
  const [x1, y1] = pt(R_OUT, a1);
  const [x2, y2] = pt(R_IN, a1);
  const [x3, y3] = pt(R_IN, a0);
  return `M${x0} ${y0} A${R_OUT} ${R_OUT} 0 0 1 ${x1} ${y1} L${x2} ${y2} A${R_IN} ${R_IN} 0 0 0 ${x3} ${y3} Z`;
};

/** The place on the dial where the chosen tool settles: its left side. */
const MARK_DEG = 270;
/** The fixed mark on the left of the dial — the chosen tool turns into it. */
const topRim = (STEP: number) => {
  const r = R_OUT + 0.5;
  const half = Math.min(STEP / 2 - 7, 40);
  const [x0, y0] = pt(r, MARK_DEG - half);
  const [x1, y1] = pt(r, MARK_DEG + half);
  return `M${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1}`;
};
const wrap180 = (d: number) => {
  let v = d % 360;
  if (v > 180) v -= 360;
  if (v < -180) v += 360;
  return v;
};

/** Drag the dial (open or folded) anywhere on the desk; the spot is remembered. */
const useDialMove = (storageKey: string) => {
  const posKey = `${storageKey}_POS`;
  const [offset, setOffset] = useState<{ x: number; y: number }>(() => {
    try {
      const v = JSON.parse(localStorage.getItem(posKey) || 'null');
      if (v && Number.isFinite(v.x) && Number.isFinite(v.y)) return v;
    } catch {
      /* nothing saved */
    }
    return { x: 0, y: 0 };
  });
  const drag = useRef<{ sx: number; sy: number; ox: number; oy: number; moved: boolean; id: number } | null>(null);
  const justMoved = useRef(false);
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    drag.current = { sx: e.clientX, sy: e.clientY, ox: offset.x, oy: offset.y, moved: false, id: e.pointerId };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    if (!d.moved) {
      d.moved = true;
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        /* not a live pointer */
      }
    }
    // keep at least part of the dial on the screen
    const x = Math.max(-40, Math.min(window.innerWidth - 120, d.ox + dx));
    const y = Math.max(-20, Math.min(window.innerHeight - 120, d.oy + dy));
    setOffset({ x, y });
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d || !d.moved) return;
    justMoved.current = true;
    window.setTimeout(() => (justMoved.current = false), 0);
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      /* already released */
    }
    setOffset((o) => {
      try {
        localStorage.setItem(posKey, JSON.stringify(o));
      } catch {
        /* storage may be unavailable */
      }
      return o;
    });
  };
  /** A drag must not also count as a tap on what is under the finger. */
  const onClickCapture = (e: React.MouseEvent) => {
    if (justMoved.current) {
      e.stopPropagation();
      e.preventDefault();
      justMoved.current = false;
    }
  };
  return {
    style: { transform: offset.x || offset.y ? `translate(${offset.x}px, ${offset.y}px)` : undefined, touchAction: 'none' as const },
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onClickCapture },
  };
};

export const SahifaDial: React.FC<{
  /** The tool that is switched on right now (e.g. drawing), shown in gold. */
  activeTool?: string | null;
  /** The actions shown in the menu of each item. */
  menus: Record<string, SahifaDialAction[]>;
  /** Items that open their own panel instead of a menu; gets the point just under the dial. */
  onPick?: Record<string, (anchor: DialAnchor) => void>;
  /** Items around the dial (defaults to the sahifa tools). */
  items?: SahifaDialItem[];
  /** Name of the dial (for screen readers). */
  name?: string;
  idleLabel?: string;
  /** Icon of the small round button this dial shrinks to. */
  FoldedIcon?: React.FC<{ className?: string }>;
  /** Where the dial's moved-to spot is remembered. */
  storageKey?: string;
  /** Which dial this is — its look, and the side-rail button that calls it back. */
  dialId?: DialId;
  className?: string;
  /** Shrink to its small round button (e.g. while the desk shows its far part); a tap opens it
   *  there for now without changing the remembered state. */
  compact?: boolean;
}> = ({
  activeTool,
  menus,
  onPick,
  items = TOOL_ITEMS,
  name = 'أدوات الصحيفة',
  idleLabel = 'أدوات',
  FoldedIcon = LayoutGrid,
  storageKey = OPEN_KEY,
  dialId: dialIdProp = 'material',
  className = '',
  compact = false,
}) => {
  const ITEMS = items;
  const STEP = 360 / ITEMS.length;
  const dialId = dialIdProp as DialId;
  const tone = DIAL_TONES[dialId];
  const hidden = useDialHidden(dialId);
  const [openHere, setOpenHere] = useState(false);
  useEffect(() => setOpenHere(false), [compact]);
  const open = compact ? openHere : true;
  const [hover, setHover] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [rotation, setRotation] = useState(0);
  /** The disc is being turned by hand right now (it follows the finger, no easing). */
  const [turning, setTurning] = useState(false);
  const turn = useRef<{ a0: number; r0: number; x: number; y: number; moved: boolean; id: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const move = useDialMove(storageKey);
  const timerRef = useRef<number | null>(null);

  // Tapping anywhere else (or Esc) closes the menu.
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    []
  );

  /** Tap on the hub: a dial that shrank folds back to its button; a full dial goes back into the side rail. */
  const toggleFold = () => {
    setMenuOpen(false);
    if (compact) {
      setOpenHere((v) => !v);
      return;
    }
    setDialHidden(dialId, true);
  };

  const pickNow = (tool: string) => {
    const r = rootRef.current?.getBoundingClientRect();
    onPick?.[tool]?.({ left: r ? r.left : 64, top: r ? r.bottom + 2 : 120, right: r ? r.right : 180, dialTop: r ? r.top : 10 });
  };
  const choose = (tool: string, index: number) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    const direct = !!onPick?.[tool];
    if (chosen === tool) {
      if (direct) pickNow(tool);
      else setMenuOpen((v) => !v);
      return;
    }
    // Turn the shortest way until this tool sits at the mark on the left.
    const target = MARK_DEG - index * STEP;
    const delta = wrap180(target - rotation);
    setRotation(rotation + delta);
    setChosen(tool);
    setMenuOpen(false);
    timerRef.current = window.setTimeout(
      () => (direct ? pickNow(tool) : setMenuOpen(true)),
      Math.abs(delta) < 1 ? 0 : TURN_MS
    );
  };

  /** The angle of the pointer around the dial's centre, in degrees, clockwise. */
  const angleOf = (e: { clientX: number; clientY: number }) => {
    const r = rootRef.current!.getBoundingClientRect();
    return (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI;
  };
  const turnDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    turn.current = { a0: angleOf(e), r0: rotation, x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
  };
  const turnMove = (e: React.PointerEvent) => {
    const t = turn.current;
    if (!t || t.id !== e.pointerId) return;
    if (!t.moved) {
      if (Math.hypot(e.clientX - t.x, e.clientY - t.y) < 7) return;
      t.moved = true;
      setTurning(true);
      setMenuOpen(false);
      if (timerRef.current) window.clearTimeout(timerRef.current);
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        /* not a live pointer */
      }
    }
    setRotation(t.r0 + wrap180(angleOf(e) - t.a0));
  };
  const turnUp = (e: React.PointerEvent) => {
    const t = turn.current;
    turn.current = null;
    if (!t || !t.moved) return;
    setTurning(false);
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      /* already released */
    }
    // settle on the tool nearest the mark, and open it
    let best = 0;
    let bestGap = 999;
    ITEMS.forEach((_, i) => {
      const gap = Math.abs(wrap180(i * STEP + rotation - MARK_DEG));
      if (gap < bestGap) {
        bestGap = gap;
        best = i;
      }
    });
    const tool = ITEMS[best].id;
    setRotation(rotation + wrap180(MARK_DEG - (best * STEP + rotation)));
    const direct = !!onPick?.[tool];
    setChosen(tool);
    setMenuOpen(false);
    timerRef.current = window.setTimeout(() => (direct ? pickNow(tool) : setMenuOpen(true)), TURN_MS);
    // the tap that ends a turn must not also press the tool under the finger
    justTurned.current = true;
    window.setTimeout(() => (justTurned.current = false), 0);
  };
  const justTurned = useRef(false);

  const run = (action: SahifaDialAction) => {
    action.onClick();
    setMenuOpen(false);
  };

  if (hidden) return null;

  if (!open) {
    return (
      <button
        type="button"
        onClick={toggleFold}
        aria-label={`فتح ${name}`}
        title={`${name} — اسحبيها لتحريكها`}
        {...move.handlers}
        style={{ ...move.style, backgroundColor: tone.disc }}
        className={`w-11 h-11 rounded-full text-[#F3EFE6] flex items-center justify-center shadow-[0_10px_24px_-8px_rgba(0,0,0,0.45)] hover:scale-105 transition-transform cursor-pointer ${className}`}
      >
        <FoldedIcon className="w-4 h-4" />
      </button>
    );
  }

  const actions = chosen ? menus[chosen] || [] : [];

  return (
    <div
      ref={rootRef}
      dir="rtl"
      role="toolbar"
      aria-label={name}
      data-sahifa-dial=""
      className={`relative select-none ${className}`}
      style={{ width: SIZE, height: SIZE, ...move.style }}
      onMouseLeave={() => setHover(null)}
    >
      {/* The disc, which turns — by a tap on a tool, or by dragging it round */}
      <div
        className="absolute inset-0"
        style={{
          transform: `rotate(${rotation}deg)`,
          transition: turning ? 'none' : `transform ${TURN_MS}ms ${EASE}`,
          touchAction: 'none',
          cursor: turning ? 'grabbing' : 'grab',
        }}
        onPointerDown={turnDown}
        onPointerMove={turnMove}
        onPointerUp={turnUp}
        onPointerCancel={turnUp}
        onClickCapture={(e) => {
          if (justTurned.current) {
            e.stopPropagation();
            e.preventDefault();
            justTurned.current = false;
          }
        }}
      >
        <svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="absolute inset-0 drop-shadow-[0_14px_22px_rgba(0,0,0,0.35)]"
          aria-hidden="true"
        >
          <circle cx={C} cy={C} r={R_OUT} fill={tone.disc} />
          {ITEMS.map((it, i) => (
            <path
              key={it.id}
              d={wedge(i * STEP, STEP)}
              fill={hover === it.id || chosen === it.id ? 'rgba(255,255,255,0.10)' : 'transparent'}
            />
          ))}
        </svg>

        {ITEMS.map((it, i) => {
          const [x, y] = pt(R_ICON, i * STEP);
          return (
            <button
              key={it.id}
              type="button"
              onClick={() => choose(it.id, i)}
              onMouseEnter={() => setHover(it.id)}
              onFocus={() => setHover(it.id)}
              onBlur={() => setHover(null)}
              aria-label={it.label}
              aria-expanded={chosen === it.id && menuOpen}
              aria-haspopup="menu"
              title={it.label}
              className={`absolute w-8 h-8 rounded-full flex items-center justify-center cursor-pointer focus:outline-none ${
                activeTool === it.id ? 'text-[#C5A572]' : 'text-[#F3EFE6]'
              }`}
              style={{
                left: x - 16,
                top: y - 16,
                // the icon stays upright while the disc turns
                transform: `rotate(${-rotation}deg)`,
                transition: turning ? 'none' : `transform ${TURN_MS}ms ${EASE}`,
              }}
            >
              <it.Icon className="w-[15px] h-[15px]" strokeWidth={2} />
            </button>
          );
        })}
      </div>

      {/* Fixed parts: the top mark and the centre */}
      <svg
        width={SIZE}
        height={SIZE}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="absolute inset-0 pointer-events-none"
        aria-hidden="true"
      >
        {chosen && <path d={topRim(STEP)} stroke={ACCENT} strokeWidth={3} fill="none" strokeLinecap="round" />}
        <circle cx={C} cy={C} r={R_IN} fill={tone.hub} />
        <circle cx={C} cy={C} r={R_IN - 6} fill="none" stroke="rgba(255,255,255,0.08)" />
      </svg>
      {/* the hub: drag it to move the dial, tap it to put the dial away into the side rail */}
      <button
        type="button"
        onClick={toggleFold}
        aria-label={compact ? `طي ${name}` : `رجّعي ${name} للشريط الجانبي`}
        title={compact ? 'طي' : 'رجّعيها للشريط الجانبي · اسحبي لتحريكها'}
        {...move.handlers}
        className="absolute rounded-full cursor-grab active:cursor-grabbing focus:outline-none"
        style={{ left: C - R_IN, top: C - R_IN, width: R_IN * 2, height: R_IN * 2, touchAction: 'none' }}
      />

      {/* The menu that opens out of the dial — small type, never needs a scrollbar */}
      <div
        role="menu"
        aria-label={chosen ? ITEMS.find((i) => i.id === chosen)?.label : undefined}
        aria-hidden={!menuOpen}
        className={`absolute top-1 min-w-[128px] rounded-xl bg-black/70 backdrop-blur-md text-[#F3EFE6] p-1 shadow-[0_16px_32px_-12px_rgba(0,0,0,0.55)] ring-1 ring-white/10 origin-top-left transition-all duration-200 ${
          menuOpen && actions.length ? 'opacity-100 scale-100 translate-x-0' : 'opacity-0 scale-75 -translate-x-3 pointer-events-none'
        }`}
        style={{ left: SIZE + 6 }}
      >
        {actions.map((a) => (
          <button
            key={a.id}
            type="button"
            role="menuitem"
            tabIndex={menuOpen ? 0 : -1}
            onClick={() => run(a)}
            className={`w-full flex items-center gap-2 px-2 py-1 rounded-lg text-right text-[12px] leading-[1.35] whitespace-nowrap cursor-pointer hover:bg-white/10 ${
              a.active ? 'text-[#C5A572]' : ''
            }`}
          >
            {a.icon && (
              <span className="w-3.5 h-3.5 flex items-center justify-center shrink-0 [&>svg]:w-3.5 [&>svg]:h-3.5">{a.icon}</span>
            )}
            <span>{a.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
