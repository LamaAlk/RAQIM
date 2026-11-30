/**
 * «اللوح» — a felt pin-board under the desk books (the far side of the sahifa desk).
 *  - A dish in the corner always holds two pins: drag one out and another takes its place.
 *  - Tap a pin and a thread comes out of it and follows you; tap another pin (or anywhere on the
 *    board, which places a new pin there) and the thread is pinned, stretched straight.
 *  - Cards: «+ بطاقة» adds a card; pins dropped on a card stay on it when it moves.
 *  - Tap a pin, thread or card to select it: change its colour or remove it.
 *  - «الكتب على الرف» puts the books away small on a shelf at the bottom.
 * Everything is kept in the account; positions are shares of the board, so it fits any screen.
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Library, Plus, Trash2 } from 'lucide-react';
import { WhiteboardData } from '../types';
import { generateProcedural } from '../utils/proceduralMaterials';

const PIN_COLORS = ['#C0392B', '#E3B23C', '#2E86C1', '#27AE60', '#F4F1EA', '#1A1917'];
const THREAD_COLORS = ['#D9D6D0', '#C0392B', '#E3B23C', '#2E86C1', '#27AE60', '#1A1917'];
const CARD_COLORS = ['#E2E0DC', '#FBF8F1', '#F6E7A8', '#CFE3F2', '#D8EED3', '#F3D3D0'];

type Sel = { kind: 'pin' | 'thread' | 'card'; id: string } | null;
const uid = (p: string) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

const mix = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k))));
  return `rgb(${ch((n >> 16) & 255)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
};

/**
 * A real push-pin seen from above: a flat cap, a waisted neck, a wide domed base, and the steel
 * needle in the board. It leans a little away from the board's middle (more near the corners), so
 * the cap sits off the needle and the needle shows — as a pin pushed in by hand. Soft, light shine.
 * `lean` is how far it leans (0..1) and toward where (x, y).
 */
const PushPin: React.FC<{ color: string; lean?: { x: number; y: number }; size?: number; lifted?: boolean }> = ({
  color,
  lean = { x: 0, y: 0 },
  size = 30,
  lifted,
}) => {
  const L = Math.min(1, Math.hypot(lean.x, lean.y));
  const ang = (Math.atan2(lean.y, lean.x) * 180) / Math.PI;
  const tilt = 0.16 + L * 0.3; // every pin leans a little (pushed in by hand), more near the edges
  const up = lifted ? 6 : 0; // lifted off the board while carried
  // along the lean, measured from the needle's point (0, 0): base, then neck, then cap
  const baseD = 5 + 6 * tilt; // the needle shows between the board and the base
  const capD = baseD + 3 + 13 * tilt; // the waisted neck up to the cap (foreshortened from above)
  const sq = Math.cos(tilt * 1.4); // circles seen at a slant turn into ellipses
  const id = React.useId().replace(/:/g, '');
  const S = size * 2.6;
  return (
    <svg width={S} height={S} viewBox="-30 -30 60 60" style={{ overflow: 'visible', display: 'block' }} aria-hidden="true">
      <defs>
        <radialGradient id={`c${id}`} cx="35%" cy="32%" r="75%">
          <stop offset="0%" stopColor={mix(color, 0.45)} />
          <stop offset="45%" stopColor={color} />
          <stop offset="100%" stopColor={mix(color, -0.42)} />
        </radialGradient>
        <radialGradient id={`b${id}`} cx="38%" cy="34%" r="80%">
          <stop offset="0%" stopColor={mix(color, 0.3)} />
          <stop offset="55%" stopColor={mix(color, -0.08)} />
          <stop offset="100%" stopColor={mix(color, -0.5)} />
        </radialGradient>
        <linearGradient id={`n${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={mix(color, 0.2)} />
          <stop offset="50%" stopColor={color} />
          <stop offset="100%" stopColor={mix(color, -0.45)} />
        </linearGradient>
        <filter id={`s${id}`} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation={1.4 + up * 0.35 + tilt * 2} />
        </filter>
      </defs>
      {/* shadow on the board: falls down-right (light from the top-left), longer as the pin leans or lifts */}
      <g transform={`translate(${3 + up * 0.7}, ${4 + up * 0.9})`} opacity={lifted ? 0.32 : 0.42}>
        <g transform={`rotate(${ang})`}>
          <ellipse cx={baseD + 2 + tilt * 6} cy={0} rx={8 + tilt * 6} ry={7 * sq} fill="#000" filter={`url(#s${id})`} />
        </g>
      </g>
      <g transform={`translate(0, ${-up}) rotate(${ang})`}>
        {/* the steel needle, showing where the pin leans */}
        <line x1={0} y1={0} x2={baseD} y2={0} stroke="#9AA0A6" strokeWidth={1.4} strokeLinecap="round" />
        <line x1={0.6} y1={-0.4} x2={baseD} y2={-0.4} stroke="#E6E9EC" strokeWidth={0.5} strokeLinecap="round" />
        {/* the domed base */}
        <ellipse cx={baseD} cy={0} rx={8.4} ry={8.4 * sq} fill={`url(#b${id})`} />
        {/* the waisted neck up to the cap */}
        <path
          d={`M ${baseD} -3.6 C ${(baseD + capD) / 2} -2.2, ${(baseD + capD) / 2} -2.2, ${capD} -3 L ${capD} 3 C ${(baseD + capD) / 2} 2.2, ${(baseD + capD) / 2} 2.2, ${baseD} 3.6 Z`}
          fill={`url(#n${id})`}
        />
        {/* the cap: a flat disc with its rim showing on the far side */}
        <ellipse cx={capD + 1.4 * tilt + 0.4} cy={0} rx={7.4} ry={7.4 * sq} fill={mix(color, -0.4)} />
        <ellipse cx={capD} cy={0} rx={7.2} ry={7.2 * sq} fill={`url(#c${id})`} />
      </g>
      {/* a soft, light shine (always from the top-left, whatever the lean) */}
      <g transform={`translate(0, ${-up})`}>
        <ellipse
          cx={Math.cos((ang * Math.PI) / 180) * capD - 2.2}
          cy={Math.sin((ang * Math.PI) / 180) * capD - 2.4}
          rx={2.2}
          ry={1.3}
          fill="#fff"
          opacity={0.5}
          transform={`rotate(-30 ${Math.cos((ang * Math.PI) / 180) * capD - 2.2} ${Math.sin((ang * Math.PI) / 180) * capD - 2.4})`}
        />
      </g>
    </svg>
  );
};

/** Pins lean away from the board's middle — more near the edges and corners. */
const leanAt = (x: number, y: number) => {
  const vx = (x - 0.5) * 2;
  const vy = (y - 0.5) * 2;
  const m = Math.min(1, Math.hypot(vx, vy));
  if (m < 0.04) return { x: 0, y: 0.12 }; // in the middle: a slight lean, as a hand pushes it
  return { x: (vx / Math.hypot(vx, vy)) * m, y: (vy / Math.hypot(vx, vy)) * m };
};

export const Whiteboard: React.FC<{
  data?: WhiteboardData;
  onChange: (next: WhiteboardData) => void;
  shelved: boolean;
  onToggleShelf: () => void;
}> = ({ data, onChange, shelved, onToggleShelf }) => {
  const board = data || { pins: [], threads: [], cards: [] };
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 1000, h: 600 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setBox({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);
  const felt = useRef<string>('');
  if (!felt.current && typeof document !== 'undefined') felt.current = generateProcedural('nap', '#2B2826');

  const [sel, setSel] = useState<Sel>(null);
  const [pinColor, setPinColor] = useState(PIN_COLORS[0]);
  const [threadColor, setThreadColor] = useState(THREAD_COLORS[0]);
  /** A thread on its way: from this pin to the pointer. */
  const [pending, setPending] = useState<{ from: string; x: number; y: number } | null>(null);
  /** A pin or card being moved, or a new pin from the dish. */
  const [moving, setMoving] = useState<{
    kind: 'pin' | 'card' | 'new';
    id: string;
    x: number;
    y: number;
    moved: boolean;
    offX?: number;
    offY?: number;
  } | null>(null);
  /** A press that moved or tapped a pin/card must not also count as a tap on the board. */
  const handled = useRef(false);

  const local = (e: { clientX: number; clientY: number }) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  const cardAt = (x: number, y: number) =>
    [...board.cards].reverse().find((c) => x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h);
  /** Where a pin really is (pins on a card ride with it). */
  const pinPos = (id: string) => {
    const p = board.pins.find((q) => q.id === id);
    if (!p) return null;
    const c = p.cardId ? board.cards.find((k) => k.id === p.cardId) : null;
    return c ? { x: c.x + p.x * c.w, y: c.y + p.y * c.h } : { x: p.x, y: p.y };
  };
  const placePin = (x: number, y: number, color: string) => {
    const c = cardAt(x, y);
    const pin = c
      ? { id: uid('pin'), color, cardId: c.id, x: (x - c.x) / c.w, y: (y - c.y) / c.h }
      : { id: uid('pin'), color, x, y };
    return pin;
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPending(null);
        setSel(null);
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && sel && !(e.target as HTMLElement)?.closest?.('textarea,input')) remove();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const remove = () => {
    if (!sel) return;
    if (sel.kind === 'pin')
      onChange({
        ...board,
        pins: board.pins.filter((p) => p.id !== sel.id),
        threads: board.threads.filter((t) => t.a !== sel.id && t.b !== sel.id),
      });
    if (sel.kind === 'thread') onChange({ ...board, threads: board.threads.filter((t) => t.id !== sel.id) });
    if (sel.kind === 'card') {
      const gone = new Set(board.pins.filter((p) => p.cardId === sel.id).map((p) => p.id));
      onChange({
        ...board,
        cards: board.cards.filter((c) => c.id !== sel.id),
        pins: board.pins.filter((p) => !gone.has(p.id)),
        threads: board.threads.filter((t) => !gone.has(t.a) && !gone.has(t.b)),
      });
    }
    setSel(null);
  };
  const recolor = (hex: string) => {
    if (!sel) return;
    if (sel.kind === 'pin') onChange({ ...board, pins: board.pins.map((p) => (p.id === sel.id ? { ...p, color: hex } : p)) });
    if (sel.kind === 'thread') onChange({ ...board, threads: board.threads.map((t) => (t.id === sel.id ? { ...t, color: hex } : t)) });
    if (sel.kind === 'card') onChange({ ...board, cards: board.cards.map((c) => (c.id === sel.id ? { ...c, color: hex } : c)) });
  };

  // ── pointer: moving things, finishing threads ──
  const onBoardMove = (e: React.PointerEvent) => {
    if (pending) {
      const p = local(e);
      setPending({ ...pending, x: p.x, y: p.y });
    }
    if (moving) {
      const p = local(e);
      setMoving({ ...moving, x: p.x, y: p.y, moved: true });
    }
  };
  const onBoardUp = (e: React.PointerEvent) => {
    if (!moving) return;
    handled.current = true;
    const p = local(e);
    const inside = p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1;
    if (moving.kind === 'new') {
      if (inside && moving.moved) {
        const pin = placePin(p.x, p.y, pinColor);
        onChange({ ...board, pins: [...board.pins, pin] });
        setSel({ kind: 'pin', id: pin.id });
      }
    } else if (moving.kind === 'pin') {
      if (moving.moved && inside) {
        const moved = placePin(p.x, p.y, '');
        onChange({
          ...board,
          pins: board.pins.map((q) => (q.id === moving.id ? { ...q, x: moved.x, y: moved.y, cardId: moved.cardId } : q)),
        });
      } else if (!moving.moved) tapPin(moving.id);
    } else if (moving.kind === 'card' && moving.moved) {
      const c = board.cards.find((k) => k.id === moving.id);
      if (c)
        onChange({
          ...board,
          cards: board.cards.map((k) =>
            k.id === c.id
              ? { ...k, x: Math.max(0, Math.min(1 - k.w, p.x - (moving.offX ?? 0))), y: Math.max(0, Math.min(1 - k.h, p.y - (moving.offY ?? 0))) }
              : k
          ),
        });
    }
    setMoving(null);
  };
  const tapPin = (id: string) => {
    if (pending && pending.from !== id) {
      const exists = board.threads.some((t) => (t.a === pending.from && t.b === id) || (t.b === pending.from && t.a === id));
      if (!exists) onChange({ ...board, threads: [...board.threads, { id: uid('th'), a: pending.from, b: id, color: threadColor }] });
      setPending(null);
      return;
    }
    if (pending?.from === id) {
      setPending(null);
      return;
    }
    const at = pinPos(id)!;
    setSel({ kind: 'pin', id });
    setPending({ from: id, x: at.x, y: at.y });
  };
  /** Tap on the board itself: finishes a thread with a new pin there, or clears the selection. */
  const onBoardClick = (e: React.MouseEvent) => {
    if (handled.current) {
      handled.current = false;
      return;
    }
    if (e.target !== e.currentTarget && !(e.target as HTMLElement).dataset.wbFelt) return;
    if (pending) {
      const p = local(e);
      const pin = placePin(p.x, p.y, pinColor);
      onChange({
        ...board,
        pins: [...board.pins, pin],
        threads: [...board.threads, { id: uid('th'), a: pending.from, b: pin.id, color: threadColor }],
      });
      setPending(null);
      return;
    }
    setSel(null);
  };

  const addCard = () => {
    const n = board.cards.length;
    const card = { id: uid('card'), x: 0.18 + (n % 5) * 0.12, y: 0.12 + (n % 3) * 0.16, w: 0.13, h: 0.2, text: '', color: CARD_COLORS[0] };
    onChange({ ...board, cards: [...board.cards, card] });
    setSel({ kind: 'card', id: card.id });
  };

  const px = (v: number, axis: 'x' | 'y') => v * (axis === 'x' ? box.w : box.h);
  const selColor =
    sel?.kind === 'pin'
      ? board.pins.find((p) => p.id === sel.id)?.color
      : sel?.kind === 'thread'
        ? board.threads.find((t) => t.id === sel.id)?.color
        : sel?.kind === 'card'
          ? board.cards.find((c) => c.id === sel.id)?.color
          : undefined;
  const palette = sel?.kind === 'thread' ? THREAD_COLORS : sel?.kind === 'card' ? CARD_COLORS : PIN_COLORS;

  return (
    <div className="absolute inset-0" dir="rtl">
      {/* the felt board */}
      <div
        ref={ref}
        data-wb-felt="1"
        onClick={onBoardClick}
        onPointerMove={onBoardMove}
        onPointerUp={onBoardUp}
        className={`absolute left-[3%] right-[3%] top-[54px] rounded-[14px] overflow-hidden transition-[bottom] duration-500 ${
          shelved ? 'bottom-[118px]' : 'bottom-[34px]'
        }`}
        style={{
          backgroundColor: '#22201F',
          backgroundImage: felt.current ? `url(${felt.current})` : undefined,
          backgroundSize: '512px',
          boxShadow: 'inset 0 2px 14px rgba(0,0,0,0.6), 0 18px 34px -18px rgba(0,0,0,0.6), 0 0 0 6px #3A2A1C, 0 0 0 7px rgba(0,0,0,0.35)',
          cursor: pending ? 'crosshair' : undefined,
        }}
      >
        {/* cards */}
        {board.cards.map((c) => {
          const live = moving?.kind === 'card' && moving.id === c.id && moving.moved;
          const x = live ? Math.max(0, Math.min(1 - c.w, moving!.x - (moving!.offX ?? 0))) : c.x;
          const y = live ? Math.max(0, Math.min(1 - c.h, moving!.y - (moving!.offY ?? 0))) : c.y;
          const on = sel?.kind === 'card' && sel.id === c.id;
          return (
            <div
              key={c.id}
              data-wb="card"
              onPointerDown={(e) => {
                if ((e.target as HTMLElement).tagName === 'TEXTAREA') return;
                e.stopPropagation();
                const p = local(e);
                setSel({ kind: 'card', id: c.id });
                setMoving({ kind: 'card', id: c.id, x: p.x, y: p.y, moved: false, offX: p.x - c.x, offY: p.y - c.y });
                ref.current?.setPointerCapture?.(e.pointerId);
              }}
              onClick={(e) => e.stopPropagation()}
              className={`absolute p-[6%] cursor-grab active:cursor-grabbing ${on ? 'ring-2 ring-[#C5A572]' : ''}`}
              style={{
                left: px(x, 'x'),
                top: px(y, 'y'),
                width: px(c.w, 'x'),
                height: px(c.h, 'y'),
                background: c.color,
                boxShadow: live ? '6px 14px 18px rgba(0,0,0,0.5)' : '2px 4px 8px rgba(0,0,0,0.45)',
              }}
            >
              <textarea
                value={c.text}
                onChange={(e) =>
                  onChange({ ...board, cards: board.cards.map((k) => (k.id === c.id ? { ...k, text: e.target.value.slice(0, 200) } : k)) })
                }
                placeholder="اكتب…"
                aria-label="نص البطاقة"
                className="w-full h-full resize-none bg-white/45 border border-black/10 outline-none p-1 text-[11px] text-[#1A1917] font-alexandria cursor-text"
              />
            </div>
          );
        })}

        {/* threads, stretched straight between their pins */}
        <svg className="absolute inset-0 w-full h-full overflow-visible" style={{ pointerEvents: 'none' }}>
          {board.threads.map((t) => {
            const a = movingPos(t.a) || pinPos(t.a);
            const b = movingPos(t.b) || pinPos(t.b);
            if (!a || !b) return null;
            const on = sel?.kind === 'thread' && sel.id === t.id;
            return (
              <g key={t.id}>
                <line x1={px(a.x, 'x')} y1={px(a.y, 'y') + 2} x2={px(b.x, 'x')} y2={px(b.y, 'y') + 2} stroke="rgba(0,0,0,0.45)" strokeWidth={2} />
                <line
                  x1={px(a.x, 'x')}
                  y1={px(a.y, 'y')}
                  x2={px(b.x, 'x')}
                  y2={px(b.y, 'y')}
                  stroke={t.color}
                  strokeWidth={on ? 2.6 : 1.6}
                  strokeLinecap="round"
                />
                {/* a wide clear line to tap */}
                <line
                  data-wb="thread"
                  x1={px(a.x, 'x')}
                  y1={px(a.y, 'y')}
                  x2={px(b.x, 'x')}
                  y2={px(b.y, 'y')}
                  stroke="transparent"
                  strokeWidth={12}
                  style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSel({ kind: 'thread', id: t.id });
                  }}
                />
              </g>
            );
          })}
          {pending &&
            (() => {
              const a = pinPos(pending.from);
              if (!a) return null;
              return (
                <line
                  x1={px(a.x, 'x')}
                  y1={px(a.y, 'y')}
                  x2={px(pending.x, 'x')}
                  y2={px(pending.y, 'y')}
                  stroke={threadColor}
                  strokeWidth={1.6}
                  strokeDasharray="5 4"
                  strokeLinecap="round"
                />
              );
            })()}
        </svg>

        {/* pins */}
        {board.pins.map((p) => {
          const at = movingPos(p.id) || pinPos(p.id);
          if (!at) return null;
          const on = sel?.kind === 'pin' && sel.id === p.id;
          const lifted = moving?.kind === 'pin' && moving.id === p.id && moving.moved;
          return (
            <button
              key={p.id}
              type="button"
              data-wb="pin"
              aria-label="دبوس — اضغطي يطلع منه خيط، واسحبيه يتحرك"
              onPointerDown={(e) => {
                e.stopPropagation();
                const q = local(e);
                setMoving({ kind: 'pin', id: p.id, x: q.x, y: q.y, moved: false });
                ref.current?.setPointerCapture?.(e.pointerId);
              }}
              onClick={(e) => e.stopPropagation()}
              className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer"
              style={{
                left: px(at.x, 'x'),
                top: px(at.y, 'y'),
                zIndex: 5,
                // the chosen pin glows softly
                filter: on ? 'drop-shadow(0 0 4px rgba(212,175,90,0.95))' : undefined,
              }}
            >
              <PushPin color={p.color} lean={leanAt(at.x, at.y)} lifted={lifted} />
            </button>
          );
        })}

        {/* the new pin on its way from the dish */}
        {moving?.kind === 'new' && moving.moved && (
          <span className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none" style={{ left: px(moving.x, 'x'), top: px(moving.y, 'y'), zIndex: 6 }}>
            <PushPin color={pinColor} lean={leanAt(moving.x, moving.y)} lifted />
          </span>
        )}

        {/* the dish: always two pins */}
        <div
          data-wb="dish"
          className="absolute left-3 bottom-3 w-[112px] h-[58px] rounded-full flex items-center justify-center gap-0"
          style={{
            background: 'radial-gradient(ellipse at 50% 35%, #5A4A3C 0%, #3A2E25 70%, #2A211B 100%)',
            boxShadow: 'inset 0 3px 6px rgba(0,0,0,0.55), 0 2px 3px rgba(255,255,255,0.06)',
            zIndex: 7,
          }}
          title="اسحبي دبوس — يطلع غيره مكانه"
        >
          {[0, 1].map((i) => (
            <button
              key={i}
              type="button"
              aria-label="دبوس جديد — اسحبيه على اللوح"
              onPointerDown={(e) => {
                e.stopPropagation();
                const q = local(e);
                setMoving({ kind: 'new', id: String(i), x: q.x, y: q.y, moved: false });
                ref.current?.setPointerCapture?.(e.pointerId);
              }}
              className="cursor-grab active:cursor-grabbing"
            >
              <PushPin color={pinColor} lean={{ x: i ? 0.5 : -0.5, y: 0.3 }} size={19} />
            </button>
          ))}
        </div>
      </div>

      {/* the board's bar: colours, cards, remove, books on the shelf */}
      <div className="absolute top-[14px] left-[190px] right-[3%] flex items-center justify-between gap-2 pointer-events-auto" data-wb="bar">
        <div className="flex items-center gap-1.5 rounded-full bg-[#1A1917]/80 px-2 py-1">
          <span className="text-[10px] font-alexandria text-[#F3EFE6]/80 ml-1">
            {sel?.kind === 'thread' ? 'لون الخيط' : sel?.kind === 'card' ? 'لون البطاقة' : sel?.kind === 'pin' ? 'لون الدبوس' : 'الدبوس'}
          </span>
          {palette.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => (sel ? recolor(c) : setPinColor(c))}
              aria-label={`لون ${c}`}
              aria-pressed={(sel ? selColor : pinColor) === c}
              className={`w-4 h-4 rounded-full border border-white/25 cursor-pointer ${(sel ? selColor : pinColor) === c ? 'ring-2 ring-[#C5A572]' : ''}`}
              style={{ backgroundColor: c }}
            />
          ))}
          {!sel && (
            <>
              <span className="w-px h-4 bg-white/20 mx-1" />
              <span className="text-[10px] font-alexandria text-[#F3EFE6]/80">الخيط</span>
              {THREAD_COLORS.map((c) => (
                <button
                  key={`t${c}`}
                  type="button"
                  onClick={() => setThreadColor(c)}
                  aria-label={`لون الخيط ${c}`}
                  aria-pressed={threadColor === c}
                  className={`w-4 h-1.5 rounded-full cursor-pointer ${threadColor === c ? 'ring-2 ring-[#C5A572]' : ''}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </>
          )}
          {sel && (
            <button
              type="button"
              onClick={remove}
              aria-label="شيلي المحدد"
              title="شيلي المحدد"
              className="w-6 h-6 rounded-full flex items-center justify-center text-[#F3B4AE] hover:bg-white/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={addCard}
            className="h-7 px-3 rounded-full bg-[#1A1917]/80 text-[#F3EFE6] text-[11px] font-alexandria flex items-center gap-1 cursor-pointer hover:bg-[#1A1917]"
          >
            <Plus className="w-3 h-3" />
            بطاقة
          </button>
          <button
            type="button"
            onClick={onToggleShelf}
            className="h-7 px-3 rounded-full bg-[#1A1917]/80 text-[#F3EFE6] text-[11px] font-alexandria flex items-center gap-1 cursor-pointer hover:bg-[#1A1917]"
          >
            <Library className="w-3 h-3" />
            {shelved ? 'رجّعي الكتب' : 'الكتب على الرف'}
          </button>
        </div>
      </div>
      {pending && (
        <p className="absolute bottom-2 inset-x-0 text-center text-[10px] text-[#F3EFE6]/80 pointer-events-none">
          اضغطي على دبوس ثاني، أو على أي مكان في اللوح يحط دبوس ويثبت الخيط · Esc يلغي
        </p>
      )}
    </div>
  );

  /** While a pin is being dragged, where it is now. */
  function movingPos(id: string) {
    if (moving?.kind === 'pin' && moving.id === id && moving.moved) return { x: moving.x, y: moving.y };
    return null;
  }
};
