/**
 * The sahifa's round tool dial (sits in the free corner of the desk).
 * Five tools around a disc: text, image, sticker, tasks, draw.
 * The centre shows the name of the tool under the pointer; tapping the centre folds the dial.
 */
import React, { useState } from 'react';
import { Brush, ImagePlus, LayoutGrid, ListTodo, Sticker, Type } from 'lucide-react';

export type SahifaDialTool = 'text' | 'image' | 'sticker' | 'tasks' | 'draw';

const OPEN_KEY = 'RAQIM_SAHIFA_DIAL_OPEN_V1';

const SIZE = 148;
const C = SIZE / 2;
const R_OUT = 72;
const R_IN = 31;
const R_ICON = (R_OUT + R_IN) / 2 + 1;
const ACCENT = '#C5A572';

const ITEMS: Array<{ id: SahifaDialTool; label: string; Icon: React.FC<{ className?: string; strokeWidth?: number }> }> = [
  { id: 'text', label: 'إضافة نص', Icon: Type },
  { id: 'image', label: 'إضافة صورة', Icon: ImagePlus },
  { id: 'sticker', label: 'إضافة ملصق', Icon: Sticker },
  { id: 'tasks', label: 'إضافة مهام', Icon: ListTodo },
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

const rim = (deg: number) => {
  const r = R_OUT + 0.5;
  const [x0, y0] = pt(r, deg - STEP / 2 + 6);
  const [x1, y1] = pt(r, deg + STEP / 2 - 6);
  return `M${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1}`;
};

const readOpen = () => {
  try {
    return localStorage.getItem(OPEN_KEY) !== '0';
  } catch {
    return true;
  }
};

export const SahifaDial: React.FC<{
  activeTool?: SahifaDialTool | null;
  onPick: (tool: SahifaDialTool) => void;
  className?: string;
}> = ({ activeTool, onPick, className = '' }) => {
  const [open, setOpen] = useState(readOpen);
  const [hover, setHover] = useState<SahifaDialTool | null>(null);

  const toggle = () =>
    setOpen((v) => {
      try {
        localStorage.setItem(OPEN_KEY, v ? '0' : '1');
      } catch {
        /* storage may be unavailable */
      }
      return !v;
    });

  const shown = hover ?? activeTool ?? null;
  const centreLabel = shown ? ITEMS.find((i) => i.id === shown)?.label : 'أدوات';

  if (!open) {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-label="فتح أدوات الصحيفة"
        title="أدوات الصحيفة"
        className={`w-12 h-12 rounded-full bg-[#141311] text-[#F3EFE6] flex items-center justify-center shadow-[0_10px_24px_-8px_rgba(0,0,0,0.45)] hover:scale-105 transition-transform cursor-pointer ${className}`}
      >
        <LayoutGrid className="w-4 h-4" />
      </button>
    );
  }

  return (
    <div
      dir="rtl"
      role="toolbar"
      aria-label="أدوات الصحيفة"
      className={`relative select-none ${className}`}
      style={{ width: SIZE, height: SIZE }}
      onMouseLeave={() => setHover(null)}
    >
      <svg
        width={SIZE}
        height={SIZE}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="absolute inset-0 drop-shadow-[0_14px_22px_rgba(0,0,0,0.35)]"
        aria-hidden="true"
      >
        <circle cx={C} cy={C} r={R_OUT} fill="#141311" />
        {ITEMS.map((it, i) => {
          const deg = i * STEP;
          const lit = shown === it.id;
          return (
            <g key={it.id}>
              <path d={wedge(deg)} fill={lit ? 'rgba(255,255,255,0.10)' : 'transparent'} />
              {lit && <path d={rim(deg)} stroke={ACCENT} strokeWidth={3.5} fill="none" strokeLinecap="round" />}
            </g>
          );
        })}
        <circle cx={C} cy={C} r={R_IN} fill="#2A2724" />
      </svg>

      {/* Tool buttons placed on the ring */}
      {ITEMS.map((it, i) => {
        const [x, y] = pt(R_ICON, i * STEP);
        const isActive = activeTool === it.id;
        return (
          <button
            key={it.id}
            type="button"
            onClick={() => onPick(it.id)}
            onMouseEnter={() => setHover(it.id)}
            onFocus={() => setHover(it.id)}
            onBlur={() => setHover(null)}
            aria-label={it.label}
            aria-pressed={isActive}
            title={it.label}
            className={`absolute w-9 h-9 -translate-x-1/2 -translate-y-1/2 rounded-full flex items-center justify-center cursor-pointer focus:outline-none ${
              isActive ? 'text-[#C5A572]' : 'text-[#F3EFE6]'
            }`}
            style={{ left: x, top: y }}
          >
            <it.Icon className="w-[17px] h-[17px]" strokeWidth={2} />
          </button>
        );
      })}

      {/* Centre: the name of the tool; tap to fold the dial */}
      <button
        type="button"
        onClick={toggle}
        aria-label="طي أدوات الصحيفة"
        title="طي"
        className="absolute rounded-full flex items-center justify-center text-center text-[#F3EFE6] font-alexandria font-medium leading-tight cursor-pointer focus:outline-none"
        style={{ left: C - R_IN, top: C - R_IN, width: R_IN * 2, height: R_IN * 2, fontSize: 10 }}
      >
        {centreLabel}
      </button>
    </div>
  );
};
