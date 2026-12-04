/**
 * Slide along the sahifa desk: drag the desk (or the pad behind the calendar) sideways to see its
 * other part on the left, where the three desk books lie. Desktop sizes only.
 *
 * The desk also has a wall behind it. In the «front» view the camera stands at the desk's edge and
 * looks up at the wall: every part of the desk tips back like a floor and its wall stands up facing
 * you. The view glides between fixed stops along the desk.
 */
import type { NotebookAgenda } from '../scene/NotebookAgenda';
import type { PreviewCover } from '../scene/RaqimMaterialBridge';
import { MobileShelves, usePhoneWorkspace } from './MobileShelves';
import { UnifiedScene } from './UnifiedScene';
import { DeskDirectionPad, deskAxisOrder, type DeskAxis, type DeskDirection } from './DeskDirectionPad';
import { DeskCameraBridge } from '../scene/CameraManager';
import { SceneLight } from './AmbientLightLayer';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';


export const DeskPan: React.FC<{
  enabled: boolean;
  previewCover?: PreviewCover;
  notebookAgenda?: NotebookAgenda;
  onBookOptions?: (id: string) => void;
  onDirection?: (direction: DeskDirection) => void;
  onPose?: (front: boolean) => void;
  /** What lies on the far (left) part of the desk. */
  farSide: React.ReactNode;
  children: React.ReactNode;
  /** Told when the desk slides to its far part (true) or back (false). */
  onSideChange?: (atFar: boolean) => void;
  /** How far the head is lifted: 0 looks straight down at the desk, 1 looks at the wall. */
  pitch?: number;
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
  /** Where the old (bounded) desk slot sat in the window, so the calendar, notebook and dials keep their places. */
  contentInset?: { left: number; top: number; right: number; bottom: number };
  /** the open space between the table's back edge and the wall (% of the screen's height): the shadow falls through it */
  wallGapVh?: number;
  /** the far part's own space (the side books): wider than the calendar side */
  farInset?: React.CSSProperties;
  /** Told the desk's size when it changes. */
  onSize?: (w: number, h: number) => void;
  /** What hangs on the wall behind each part of the desk. */
  wallNear?: React.ReactNode;
  /** the table's own layers (wood or her material): drawn inside each desk part so they tip and slide with it */
  floor?: React.ReactNode;
  wallFar?: React.ReactNode;
}> = ({ enabled, previewCover, notebookAgenda, onBookOptions, onDirection, onPose, farSide, children, onSideChange, pitch = 0, camY = 0, camZ = 0, onOffset, live = false, goTo, onSize, contentInset, farInset, wallGapVh = 2.5, wallNear, wallFar, floor }) => {
  const phone = usePhoneWorkspace();
  const wallGap = Math.round(((wallGapVh) / 100) * (typeof window !== 'undefined' ? window.innerHeight : 900));
  const front = pitch > 0.5;
  const ref = useRef<HTMLDivElement>(null);
  const [unified,setUnified]=useState(false);
  const [activeAxes, setActiveAxes] = useState<DeskAxis[]>(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem('raqim.desk.camera-axes.v1') ?? 'null');
      if (Array.isArray(saved)) {
        const valid = [...new Set(saved.filter((axis): axis is DeskAxis => deskAxisOrder.includes(axis)))].slice(-2);
        if (valid.length) return valid;
      }
    } catch {}
    return ['X', 'Z'];
  });
  useEffect(() => {
    try { localStorage.setItem('raqim.desk.camera-axes.v1', JSON.stringify(activeAxes)); } catch {}
  }, [activeAxes]);
  const selectAxis = (axis: DeskAxis) => setActiveAxes(current => {
    if (current.includes(axis)) return current.length === 1 ? current : current.filter(value => value !== axis);
    return [...current.slice(-1), axis];
  });
  const [cameraBridge] = useState(()=>new DeskCameraBridge());
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);
  const [atFar, setAtFar] = useState(false);
  const [dragX, setDragX] = useState<number | null>(null);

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

  const rig = useRef({ offset: 0, width: 0, atFar: false });
  rig.current.width = width;
  rig.current.atFar = atFar;

  useEffect(() => {
    if (width && height) onSize?.(width, height);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, height]);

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

  if(phone && wallNear) return <MobileShelves board={wallNear} books={farSide}>{children}</MobileShelves>;
  if (!enabled) return <>{children}</>;

  const projection = cameraBridge.project(width,height,pitch,offsetNow,camY,camZ);
  const wallStyle: React.CSSProperties = {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: `calc(100% + ${wallGap}px)`, // the wall is held off the table's back edge by the gap: the shadow passes through it
    height: 'calc(100% + 100px)',
    transformOrigin: '50% 100%',
    transform: 'rotateX(-90deg)',
    pointerEvents: front ? 'auto' : 'none',
  };


  return (
    <div
      ref={ref}
      data-desk-surface="true"
      className="absolute inset-0 z-[3] overflow-hidden"
      style={{ touchAction: 'pan-y', perspective: `${projection.perspective}px`, perspectiveOrigin: '50% 30%' }}
    >
      <div className="absolute left-2 top-2 z-20 flex max-w-[calc(100%-16px)] flex-wrap gap-1 text-xs text-white" data-sahifa-dial="">
        <button type="button" className="rounded-md bg-[#24211e] px-2.5 py-1.5" onClick={()=>setUnified(v=>!v)}>{unified?'العودة للمشهد الأصلي':'معاينة 3D'}</button>
        {!unified && onPose && <>
          <button type="button" className="rounded-md bg-[#24211e] px-2.5 py-1.5" aria-pressed={!front} onClick={()=>onPose(false)}>عرض المكتب</button>
          <button type="button" className="rounded-md bg-[#24211e] px-2.5 py-1.5" aria-pressed={front} onClick={()=>onPose(true)}>عرض السبورة</button>
        </>}
      </div>
      {unified&&<div style={{position:'absolute',inset:0,zIndex:19,background:'#dedbd5',transform:'none',isolation:'isolate'}}><UnifiedScene activeAxes={activeAxes} onAxis={selectAxis} onBookOptions={onBookOptions} agenda={notebookAgenda} cover={previewCover} pitch={pitch} offset={width?offsetNow/width:0}/></div>}
      {!unified && onDirection && <DeskDirectionPad activeAxes={activeAxes} onAxis={selectAxis} onDirection={onDirection} />}
      {/* A single continuous world: both work areas share the same transform and floor. */}
      <div data-desk-world="true" className="absolute top-0 bottom-0"
        style={{ visibility:unified?'hidden':'visible', left: -width, width: width * 2, transform: projection.transform, transformOrigin: `${width * 1.5}px 0px`, transformStyle: 'preserve-3d' }}>
        {floor && <div aria-hidden="true" className="absolute pointer-events-none" style={{ inset: '0 -30px -70% -100px' }}>{floor}</div>}
        <div className="absolute top-0 bottom-0 right-0" style={{ width }} aria-hidden={atFar}>
          <div className="absolute" style={{ inset: 0, ...contentInset, pointerEvents: front ? 'none' : undefined }}>{children}</div>
        </div>
        <div className="absolute top-0 bottom-0 left-0" style={{ width }} aria-hidden={!atFar}>
          <div className="absolute" style={{ inset: 0, ...(farInset ?? contentInset), pointerEvents: front ? 'none' : undefined }}>{farSide}</div>
        </div>
        <div style={wallStyle} data-desk-wall="continuous">
          <div className="absolute inset-y-0 right-0" style={{ width }}>{wallNear}</div>
          <div className="absolute inset-y-0 left-0" style={{ width }}>{wallFar}</div>
          <div className="absolute inset-0 pointer-events-none"><SceneLight plane="wall" /></div>
        </div>
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none"><SceneLight plane="desk" /></div>
        <div aria-hidden="true" className="absolute pointer-events-none" style={{ left: 0, right: 0, top: -wallGap, height: wallGap, background: 'linear-gradient(180deg, #17110b, #2c2218)' }} />
      </div>
    </div>
  );
};
