/**
 * Slide along the sahifa desk: drag the desk (or the pad behind the calendar) sideways to see its
 * other part on the left, where the three desk books lie. Desktop sizes only.
 *
 * The desk also has a wall behind it. In the «front» view the camera stands at the desk's edge and
 * looks up at the wall: every part of the desk tips back like a floor and its wall stands up facing
 * you. The camera stick slides along the desk (never past its two ends) and nudges the look.
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

const SNAP_SHARE = 0.25;

export const DeskPan: React.FC<{
  enabled: boolean;
  /** What lies on the far (left) part of the desk. */
  farSide: React.ReactNode;
  children: React.ReactNode;
  /** Told when the desk slides to its far part (true) or back (false). */
  onSideChange?: (atFar: boolean) => void;
  /** How far the head is lifted: 0 looks straight down at the desk, 1 looks at the wall. */
  pitch?: number;
  /** The camera's move stick (x: -1 left … 1 right). It slides the view along the desk and the view stays where it is let go. */
  stick?: { x: number; y: number };
  /** The camera's height and its distance forward, in px — both open. */
  camY?: number;
  camZ?: number;
  /** Told where the view is along the desk, in px. */
  /** The slide as a fraction of the desk's width: 0 = the calendar end, 1 = the far end. */
  onOffset?: (px: number, fraction: number) => void;
  /** The camera is being moved by hand right now (no easing). */
  live?: boolean;
  /** Glide the view to this fraction of the desk's width (0..1); `n` changes on each new request. */
  goTo?: { f: number; n: number };
  /** What hangs on the wall behind each part of the desk. */
  wallNear?: React.ReactNode;
  wallFar?: React.ReactNode;
}> = ({ enabled, farSide, children, onSideChange, pitch = 0, stick, camY = 0, camZ = 0, onOffset, live = false, goTo, wallNear, wallFar }) => {
  const front = pitch > 0.5;
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);
  const [atFar, setAtFar] = useState(false);
  const [dragX, setDragX] = useState<number | null>(null);
  const start = useRef<{ x: number; base: number } | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setWidth(el.clientWidth);
      setHeight(el.clientHeight);
    });
    ro.observe(el);
    setWidth(el.clientWidth);
    setHeight(el.clientHeight);
    return () => ro.disconnect();
  }, [enabled]);

  useEffect(() => {
    if (!enabled) setAtFar(false);
  }, [enabled]);
  useEffect(() => {
    onSideChange?.(atFar);
  }, [atFar, onSideChange]);

  // The camera stick: held to the side it slides the desk along (within its two ends), and on
  // release the desk settles on the nearer part. Up and down only nudge the look.
  const rig = useRef({ x: 0, offset: 0, width: 0, atFar: false });
  rig.current.width = width;
  rig.current.atFar = atFar;
  const sx = stick?.x ?? 0;
  const heldRef = useRef(false);
  useEffect(() => {
    if (!enabled) return;
    if (Math.abs(sx) < 0.12) {
      if (heldRef.current) {
        heldRef.current = false;
        // free movement: the view stays exactly where it was let go
        setAtFar(rig.current.offset > rig.current.width / 2);
      }
      return;
    }
    if (!heldRef.current) {
      heldRef.current = true;
      rig.current.offset = rig.current.atFar ? rig.current.width : 0;
    }
    rig.current.x = sx;
    let raf = 0;
    const tick = () => {
      const l = rig.current;
      // stick left → look left → the far part (which lies to the left) comes into view
      l.offset = Math.max(0, Math.min(l.width, l.offset - l.x * 16));
      setDragX(l.offset);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [sx, enabled]);

  // tell the camera readout where the view is along the desk
  const offsetNow = dragX ?? (atFar ? width : 0);
  const offsetRef = useRef(0);
  offsetRef.current = offsetNow;
  // a stop on the desk: a slow, cinematic glide there
  useEffect(() => {
    if (!goTo || !enabled || !rig.current.width) return;
    const from = offsetRef.current;
    const to = goTo.f * rig.current.width;
    if (Math.abs(to - from) < 0.5) return;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 1100);
      const e = k < 0.5 ? 4 * k ** 3 : 1 - Math.pow(-2 * k + 2, 3) / 2;
      setDragX(from + (to - from) * e);
      if (k < 1) raf = requestAnimationFrame(step);
      else setAtFar(goTo.f > 0.5);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goTo?.n]);
  useEffect(() => {
    onOffset?.(offsetNow, width > 0 ? offsetNow / width : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offsetNow]);

  if (!enabled) return <>{children}</>;

  const THETA = 90;
  const shiftY = pitch * height * 0.8;
  const tilt = (x: number) => `translate3d(${x}px, ${shiftY + camY}px, ${camZ}px) rotateX(${pitch * THETA}deg)`;
  const wallStyle: React.CSSProperties = {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: '100%',
    height: '165%',
    transformOrigin: '50% 100%',
    transform: 'rotateX(-90deg)',
    pointerEvents: front ? 'auto' : 'none',
  };

  const offset = dragX ?? (atFar ? width : 0);

  // Any drag on the desk itself — its background or the pad behind the calendar — slides it;
  // drags that start on something to use (the notebook, the calendar's paper, a book, a dial,
  // a button or a field) stay theirs.
  const KEEP =
    'button,input,textarea,select,a,label,[contenteditable="true"],[role="button"],[role="dialog"],[role="menu"],.notebook,.book-scene,[data-material-surface="calendar_paper"],[data-desk-book],[data-sahifa-dial],[data-wb]';
  const isEmptyDesk = (e: React.PointerEvent) => {
    const t = e.target as HTMLElement;
    if (t === e.currentTarget || t.dataset.deskSurface === 'true') return true;
    return !t.closest?.(KEEP);
  };

  const onDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || !isEmptyDesk(e)) return;
    // the slide starts only once the finger really moves sideways, so a tap stays a tap
    start.current = { x: e.clientX, base: dragX ?? (atFar ? width : 0), id: e.pointerId, live: false } as typeof start.current;
  };
  const onMove = (e: React.PointerEvent) => {
    if (!start.current) return;
    const st = start.current as { x: number; base: number; id?: number; live?: boolean };
    if (!st.live) {
      if (Math.abs(e.clientX - st.x) < 8) return;
      st.live = true;
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        /* not a live pointer */
      }
    }
    const next = Math.max(0, Math.min(width, start.current.base + (e.clientX - start.current.x)));
    setDragX(next);
  };
  const onUp = () => {
    if (!start.current) return;
    if (!(start.current as { live?: boolean }).live) {
      start.current = null;
      return;
    }
    const base = start.current.base;
    const x = dragX ?? base;
    start.current = null;
    setDragX(null);
    if (base === 0) setAtFar(x > width * SNAP_SHARE);
    else setAtFar(x > width * (1 - SNAP_SHARE));
  };

  // no easing while the stick is held: the view follows it at once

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
      style={{ touchAction: 'pan-y', perspective: '1500px', perspectiveOrigin: '50% 30%' }}
    >
      {/* This part of the desk */}
      <div
        data-desk-surface="true"
        className="absolute inset-0"
        style={{ transform: tilt(offset), transformOrigin: '50% 0%', transformStyle: 'preserve-3d', transition: 'none' }}
        aria-hidden={atFar}
      >
        <div className="absolute inset-0" style={{ pointerEvents: front ? 'none' : undefined }}>
          {children}
        </div>
        <div style={wallStyle} data-desk-wall="near">
          {wallNear}
        </div>
      </div>

      {/* The far part, to the left */}
      <div
        data-desk-surface="true"
        className="absolute inset-0"
        style={{ transform: tilt(offset - width), transformOrigin: '50% 0%', transformStyle: 'preserve-3d', transition: 'none' }}
        aria-hidden={!atFar}
      >
        <div className="absolute inset-0" style={{ pointerEvents: front ? 'none' : undefined }}>
          {(atFar || dragX !== null) && farSide}
        </div>
        <div style={wallStyle} data-desk-wall="far">
          {(atFar || dragX !== null) && wallFar}
        </div>
      </div>

      {/* a button on the edge slides the desk too (besides dragging it) */}
      <button
        type="button"
        onClick={() => {
          setDragX(null);
          setAtFar((v) => !v);
        }}
        aria-label={atFar ? 'رجوع إلى الصحيفة' : 'الجزء الثاني من الطاولة: الكتب واللوح'}
        title={atFar ? 'رجوع إلى الصحيفة' : 'الكتب واللوح'}
        className={`absolute top-1/2 -translate-y-1/2 z-[40] h-16 w-4 flex items-center justify-center bg-[#1A1917]/70 hover:bg-[#1A1917]/85 text-[#F3EFE6] cursor-pointer ${
          atFar ? 'right-0 rounded-l-md' : 'left-0 rounded-r-md'
        }`}
      >
        <span aria-hidden="true" className="text-[12px] leading-none">{atFar ? '›' : '‹'}</span>
      </button>
    </div>
  );
};
