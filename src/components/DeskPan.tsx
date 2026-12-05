/**
 * Slide along the sahifa desk: drag the desk (or the pad behind the calendar) sideways to see its
 * other part on the left, where the three desk books lie. Desktop sizes only.
 *
 * The desk also has a wall behind it. In the «front» view the camera stands at the desk's edge and
 * looks up at the wall: every part of the desk tips back like a floor and its wall stands up facing
 * you. The view glides between fixed stops along the desk.
 */
import type { DeskBinderSection } from './DeskBinderPage';
import type { DeskBookContent } from '../scene/DeskSurfaceProjection';
import type { PreviewCover } from '../scene/RaqimMaterialBridge';
import { MobileShelves, usePhoneWorkspace } from './MobileShelves';
import { UnifiedScene } from './UnifiedScene';
import { DeskCameraFields } from './DeskCameraFields';
import type { CameraAxis, CameraField } from '../scene/SceneManager';
import { DeskCameraBridge } from '../scene/CameraManager';
import { SceneLight } from './AmbientLightLayer';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';


export const DeskPan: React.FC<{
  enabled: boolean;
  previewCover?: PreviewCover;
  previewSection?: DeskBinderSection;
  onPreviewChange?: (open: boolean) => void;
  previewContent?: DeskBookContent;
  onBookOptions?: (id: string) => void;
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
}> = ({ enabled, previewCover, previewSection, onPreviewChange, previewContent, onBookOptions, onPose, farSide, children, onSideChange, pitch = 0, camY = 0, camZ = 0, onOffset, onSize, contentInset, farInset, wallGapVh = 2.5, wallNear, wallFar, floor }) => {
  const phone = usePhoneWorkspace();
  const wallGap = Math.round(((wallGapVh) / 100) * (typeof window !== 'undefined' ? window.innerHeight : 900));
  const ref = useRef<HTMLDivElement>(null);
  const [unified,setUnified]=useState(false);
  const [cameraBridge] = useState(()=>new DeskCameraBridge());
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);
  const [position, setPosition] = useState({ x: 0, y: 0, z: 0 });
  const [rotation, setRotation] = useState({ x: 0, y: 0, z: 0 });
  const front = pitch - rotation.x / 90 > 0.5;
  const offsetNow = -position.x;
  const atFar = enabled && width > 0 && offsetNow > width / 2;

  const changeCamera = (field: CameraField, axis: CameraAxis, value: number) => {
    if (field === 'position') {
      const adjustment = axis === 'y' ? camY : axis === 'z' ? camZ : 0;
      setPosition(previous => ({ ...previous, [axis]: value + adjustment }));
    } else {
      const adjustment = axis === 'x' ? pitch * 90 : 0;
      setRotation(previous => ({ ...previous, [axis]: value % 360 + adjustment }));
    }
  };
  const selectPose = (frontView: boolean) => {
    setRotation({ x: 0, y: 0, z: 0 });
    onPose?.(frontView);
  };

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

  useEffect(() => { onSideChange?.(atFar); }, [atFar, onSideChange]);
  useEffect(() => {
    if (width && height) onSize?.(width, height);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, height]);
  useEffect(() => {
    onOffset?.(offsetNow, width > 0 ? offsetNow / width : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offsetNow, width]);

  if(phone && wallNear) return <MobileShelves board={wallNear} books={farSide}>{children}</MobileShelves>;
  if (!enabled) return <>{children}</>;

  // Longhand edges only: mixing the inset shorthand with left/top makes React drop the box's edges on
  // re-render, which collapsed it to the corner and threw the projected calendar and binder off-screen.
  const edges = { left: 0, top: 0, right: 0, bottom: 0 };
  const projection = cameraBridge.project(width,height,pitch,offsetNow,camY-position.y,camZ-position.z,rotation);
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
      data-desk-projection={unified ? "3d" : undefined}
      data-desk-section={unified ? previewSection : undefined}
      className="absolute inset-0 z-[3] overflow-hidden"
      style={{ touchAction: 'pan-y', perspective: unified ? 'none' : `${projection.perspective}px`, perspectiveOrigin: '50% 30%' }}
    >
      <div className="absolute left-2 top-2 z-40 flex max-w-[calc(100%-16px)] flex-wrap gap-1 text-xs text-white" data-sahifa-dial="">
        <button type="button" className="rounded-md bg-[#24211e] px-2.5 py-1.5" onClick={()=>{onPreviewChange?.(!unified);setUnified(!unified)}}>{unified?'العودة للمشهد الأصلي':'معاينة 3D'}</button>
        {!unified && onPose && <>
          <button type="button" className="rounded-md bg-[#24211e] px-2.5 py-1.5" aria-pressed={!front} onClick={()=>selectPose(false)}>عرض المكتب</button>
          <button type="button" className="rounded-md bg-[#24211e] px-2.5 py-1.5" aria-pressed={front} onClick={()=>selectPose(true)}>عرض السبورة</button>
        </>}
      </div>
      {unified && <UnifiedScene content={previewContent} onBookOptions={onBookOptions} cover={previewCover} />}
      {!unified && <DeskCameraFields unit="px" read={()=>({
        position: { x: position.x, y: position.y-camY, z: position.z-camZ },
        rotation: { x: rotation.x-pitch*90, y: rotation.y, z: rotation.z },
      })} onChange={changeCamera} />}
      {/* A single continuous world: both work areas share the same transform and floor. */}
      <div data-desk-world="true" className="absolute top-0 bottom-0"
        style={{ visibility:unified?'hidden':'visible', left: -width, width: width * 2, zIndex: unified ? 20 : undefined, pointerEvents: unified ? 'none' : undefined, transform: unified ? undefined : projection.transform, transformOrigin: `${width * 1.5}px 0px`, transformStyle: unified ? undefined : 'preserve-3d' }}>
        {floor && <div aria-hidden="true" className="absolute pointer-events-none" style={{ inset: '0 -30px -70% -100px' }}>{floor}</div>}
        <div className="absolute top-0 bottom-0 right-0" style={{ width }} aria-hidden={!unified && atFar}>
          <div className="absolute" style={{ ...edges, ...(unified ? undefined : contentInset), pointerEvents: front ? 'none' : undefined }}>{children}</div>
        </div>
        <div className="absolute top-0 bottom-0 left-0" style={{ width }} aria-hidden={!atFar}>
          <div className="absolute" style={{ ...edges, ...(farInset ?? contentInset), pointerEvents: front ? 'none' : undefined }}>{farSide}</div>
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
