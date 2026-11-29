/**
 * The sahifa's round tool dial (sits in the free corner of the desk).
 * Five tools around a disc: text, image, sticker, tasks, draw.
 * Tapping a tool turns the dial until that tool reaches the top mark, then a small
 * translucent black menu opens out of the dial with that tool's actions.
 * The centre shows the chosen tool's name; tapping the centre folds the dial.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Brush, ImagePlus, LayoutGrid, ListTodo, Sticker, Type } from 'lucide-react';

export type SahifaDialTool = 'text' | 'image' | 'sticker' | 'tasks' | 'draw';

export interface SahifaDialAction {
  id: string;
  label: string;
  icon?: React.ReactNode;
  active?: boolean;
  onClick: () => void;
}

const OPEN_KEY = 'RAQIM_SAHIFA_DIAL_OPEN_V1';

const SIZE = 124;
const C = SIZE / 2;
const R_OUT = 60;
const R_IN = 26;
const R_ICON = (R_OUT + R_IN) / 2 + 1;
const ACCENT = '#C5A572';
const TURN_MS = 420;
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

const ITEMS: Array<{ id: SahifaDialTool; label: string; Icon: React.FC<{ className?: string; strokeWidth?: number }> }> = [
  { id: 'text', label: 'نص', Icon: Type },
  { id: 'image', label: 'صور', Icon: ImagePlus },
  { id: 'sticker', label: 'ملصقات', Icon: Sticker },
  { id: 'tasks', label: 'مهام', Icon: ListTodo },
  { id: 'draw', label: 'رسم', Icon: Brush },
];
const STEP = 360 / ITEMS.length;

/** Point at an angle measured clockwise from the top. */
const pt = (r: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return [C + r * Math.sin(a), C - r * Math.cos(a)] as const;
};

const wedge = (deg: number) => {
  const a0 = deg - STEP / 2;
  const a1 = deg + STEP / 2;
  const [x0, y0] = pt(R_OUT, a0);
  const [x1, y1] = pt(R_OUT, a1);
  const [x2, y2] = pt(R_IN, a1);
  const [x3, y3] = pt(R_IN, a0);
  return `M${x0} ${y0} A${R_OUT} ${R_OUT} 0 0 1 ${x1} ${y1} L${x2} ${y2} A${R_IN} ${R_IN} 0 0 0 ${x3} ${y3} Z`;
};

/** The fixed mark at the top of the dial — the chosen tool turns into it. */
const TOP_RIM = (() => {
  const r = R_OUT + 0.5;
  const [x0, y0] = pt(r, -STEP / 2 + 7);
  const [x1, y1] = pt(r, STEP / 2 - 7);
  return `M${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1}`;
})();

const readOpen = () => {
  try {
    return localStorage.getItem(OPEN_KEY) !== '0';
  } catch {
    return true;
  }
};

export const SahifaDial: React.FC<{
  /** The tool that is switched on right now (e.g. drawing), shown in gold. */
  activeTool?: SahifaDialTool | null;
  /** The actions shown in the menu of each tool. */
  menus: Record<SahifaDialTool, SahifaDialAction[]>;
  className?: string;
}> = ({ activeTool, menus, className = '' }) => {
  const [open, setOpen] = useState(readOpen);
  const [hover, setHover] = useState<SahifaDialTool | null>(null);
  const [chosen, setChosen] = useState<SahifaDialTool | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [rotation, setRotation] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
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

  const toggleFold = () => {
    setMenuOpen(false);
    setOpen((v) => {
      try {
        localStorage.setItem(OPEN_KEY, v ? '0' : '1');
      } catch {
        /* storage may be unavailable */
      }
      return !v;
    });
  };

  const choose = (tool: SahifaDialTool, index: number) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    if (chosen === tool) {
      setMenuOpen((v) => !v);
      return;
    }
    // Turn the shortest way until this tool sits under the top mark.
    const target = -index * STEP;
    let delta = (target - rotation) % 360;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    setRotation(rotation + delta);
    setChosen(tool);
    setMenuOpen(false);
    timerRef.current = window.setTimeout(() => setMenuOpen(true), Math.abs(delta) < 1 ? 0 : TURN_MS);
  };

  const run = (action: SahifaDialAction) => {
    action.onClick();
    setMenuOpen(false);
  };

  const shown = hover ?? chosen ?? null;
  const centreLabel = shown ? ITEMS.find((i) => i.id === shown)?.label : 'أدوات';

  if (!open) {
    return (
      <button
        type="button"
        onClick={toggleFold}
        aria-label="فتح أدوات الصحيفة"
        title="أدوات الصحيفة"
        className={`w-11 h-11 rounded-full bg-[#141311] text-[#F3EFE6] flex items-center justify-center shadow-[0_10px_24px_-8px_rgba(0,0,0,0.45)] hover:scale-105 transition-transform cursor-pointer ${className}`}
      >
        <LayoutGrid className="w-4 h-4" />
      </button>
    );
  }

  const actions = chosen ? menus[chosen] || [] : [];

  return (
    <div
      ref={rootRef}
      dir="rtl"
      role="toolbar"
      aria-label="أدوات الصحيفة"
      className={`relative select-none ${className}`}
      style={{ width: SIZE, height: SIZE }}
      onMouseLeave={() => setHover(null)}
    >
      {/* The disc, which turns */}
      <div
        className="absolute inset-0"
        style={{ transform: `rotate(${rotation}deg)`, transition: `transform ${TURN_MS}ms ${EASE}` }}
      >
        <svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="absolute inset-0 drop-shadow-[0_14px_22px_rgba(0,0,0,0.35)]"
          aria-hidden="true"
        >
          <circle cx={C} cy={C} r={R_OUT} fill="#141311" />
          {ITEMS.map((it, i) => (
            <path
              key={it.id}
              d={wedge(i * STEP)}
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
                transition: `transform ${TURN_MS}ms ${EASE}`,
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
        {chosen && <path d={TOP_RIM} stroke={ACCENT} strokeWidth={3} fill="none" strokeLinecap="round" />}
        <circle cx={C} cy={C} r={R_IN} fill="#2A2724" />
      </svg>
      <button
        type="button"
        onClick={toggleFold}
        aria-label="طي أدوات الصحيفة"
        title="طي"
        className="absolute rounded-full flex items-center justify-center text-center text-[#F3EFE6] font-alexandria font-medium leading-tight cursor-pointer focus:outline-none"
        style={{ left: C - R_IN, top: C - R_IN, width: R_IN * 2, height: R_IN * 2, fontSize: 10 }}
      >
        {centreLabel}
      </button>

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
            className={`w-full flex items-center gap-2 px-2 py-1 rounded-lg text-right text-[10px] leading-[1.35] whitespace-nowrap cursor-pointer hover:bg-white/10 ${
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
