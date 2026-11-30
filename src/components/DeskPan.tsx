/**
 * Slide along the sahifa desk: drag the empty desk sideways (or use the edge tab) to see its
 * other part on the left, where the three desk books lie. Desktop sizes only.
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const SNAP_SHARE = 0.25;

export const DeskPan: React.FC<{
  enabled: boolean;
  /** What lies on the far (left) part of the desk. */
  farSide: React.ReactNode;
  children: React.ReactNode;
  /** Told when the desk slides to its far part (true) or back (false). */
  onSideChange?: (atFar: boolean) => void;
}> = ({ enabled, farSide, children, onSideChange }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [atFar, setAtFar] = useState(false);
  const [dragX, setDragX] = useState<number | null>(null);
  const start = useRef<{ x: number; base: number } | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, [enabled]);

  useEffect(() => {
    if (!enabled) setAtFar(false);
  }, [enabled]);
  useEffect(() => {
    onSideChange?.(atFar);
  }, [atFar, onSideChange]);

  if (!enabled) return <>{children}</>;

  const offset = dragX ?? (atFar ? width : 0);

  const isEmptyDesk = (e: React.PointerEvent) => {
    const t = e.target as HTMLElement;
    return t === e.currentTarget || t.dataset.deskSurface === 'true';
  };

  const onDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || !isEmptyDesk(e)) return;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      /* not a live pointer */
    }
    start.current = { x: e.clientX, base: atFar ? width : 0 };
    setDragX(start.current.base);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!start.current) return;
    const next = Math.max(0, Math.min(width, start.current.base + (e.clientX - start.current.x)));
    setDragX(next);
  };
  const onUp = () => {
    if (!start.current) return;
    const base = start.current.base;
    const x = dragX ?? base;
    start.current = null;
    setDragX(null);
    if (base === 0) setAtFar(x > width * SNAP_SHARE);
    else setAtFar(x > width * (1 - SNAP_SHARE));
  };

  const slide = dragX === null ? 'transform 480ms cubic-bezier(0.22,1,0.36,1)' : 'none';

  return (
    <div
      ref={ref}
      data-desk-surface="true"
      className="absolute inset-0 z-[3] overflow-hidden"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onWheel={(e) => {
        // sideways trackpad swipe
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.5 && Math.abs(e.deltaX) > 18) setAtFar(e.deltaX < 0);
      }}
      style={{ touchAction: 'pan-y' }}
    >
      {/* This part of the desk */}
      <div
        data-desk-surface="true"
        className="absolute inset-0"
        style={{ transform: `translateX(${offset}px)`, transition: slide }}
        aria-hidden={atFar}
      >
        {children}
      </div>

      {/* The far part, to the left */}
      <div
        data-desk-surface="true"
        className="absolute inset-0"
        style={{ transform: `translateX(${offset - width}px)`, transition: slide }}
        aria-hidden={!atFar}
      >
        {(atFar || dragX !== null) && farSide}
      </div>

      {/* Edge tab to slide without dragging */}
      <button
        type="button"
        onClick={() => setAtFar((v) => !v)}
        aria-label={atFar ? 'رجوع إلى الصحيفة' : 'الجزء الثاني من الطاولة: الكتب'}
        title={atFar ? 'رجوع إلى الصحيفة' : 'الكتب على الطاولة'}
        className={`absolute top-1/2 -translate-y-1/2 z-[40] h-16 w-4 flex items-center justify-center bg-[#1A1917]/70 hover:bg-[#1A1917]/85 text-[#F3EFE6] cursor-pointer transition-[left,right] ${
          atFar ? 'right-0 rounded-l-md' : 'left-0 rounded-r-md'
        }`}
      >
        {atFar ? <ChevronRight className="w-3 h-3" /> : <ChevronLeft className="w-3 h-3" />}
      </button>
    </div>
  );
};
