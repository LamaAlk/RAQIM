import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react';

type Direction = 'right' | 'left' | 'up' | 'down';

function sheetTransform(direction: Direction, angle: number) {
  if (direction === 'up' || direction === 'down') {
    return `rotateX(${direction === 'up' ? angle : -angle}deg)`;
  }
  return `rotateY(${direction === 'right' ? angle : -angle}deg)`;
}

function pointerAngle(progress: number) {
  return Math.acos(1 - progress) * 180 / Math.PI;
}

export function DeskPageGrip({ direction, onTurn, children, label, disabled, className }: {
  direction: Direction;
  onTurn: () => void;
  children: ReactNode;
  label?: string;
  disabled?: boolean;
  className?: string;
}) {
  const drag = useRef<{ id: number; sheet: HTMLElement; start: number; length: number; progress: number; travel: number } | null>(null);
  const settling = useRef<{ sheet: HTMLElement; animation: Animation } | null>(null);
  const horizontal = direction === 'left' || direction === 'right';
  const positive = direction === 'right' || direction === 'down';

  const reset = (sheet: HTMLElement) => {
    sheet.removeAttribute('data-desk-turning');
    sheet.style.removeProperty('--desk-turn-transform');
    sheet.style.removeProperty('--desk-turn-origin');
  };

  useEffect(() => () => {
    if (drag.current) reset(drag.current.sheet);
    if (settling.current) {
      settling.current.animation.cancel();
      reset(settling.current.sheet);
    }
  }, []);

  const move = (event: PointerEvent<HTMLButtonElement>) => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    const distance = (horizontal ? event.clientX : event.clientY) - current.start;
    current.travel = Math.max(current.travel, Math.abs(distance));
    current.progress = Math.min(1, Math.max(0, (positive ? distance : -distance) / current.length));
    if(!(horizontal&&current.sheet.closest('[data-desk-projection="3d"]')))current.sheet.style.setProperty('--desk-turn-transform', sheetTransform(direction, pointerAngle(current.progress)));
  };

  const release = (event: PointerEvent<HTMLButtonElement>, cancelled: boolean) => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    if (!cancelled) move(event);
    drag.current = null;
    const { sheet, progress } = current;
    const tap = !cancelled && current.travel < 4;
    const complete = !cancelled && (tap || progress >= .32);
    // Book faces in WebGL turn on their own physical rig. Calendar keeps its original vertical animation.
    if(horizontal && sheet.closest('[data-desk-projection="3d"]')){
      reset(sheet);if(complete)onTurn();return;
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      reset(sheet);
      if (complete) onTurn();
      return;
    }
    const animation = sheet.animate(
      [{ transform: sheetTransform(direction, pointerAngle(progress)) }, { transform: sheetTransform(direction, complete ? 180 : 0) }],
      { duration: tap ? 480 : 280, easing: 'ease-in-out', fill: 'forwards' },
    );
    settling.current = { sheet, animation };
    animation.onfinish = () => {
      settling.current = null;
      animation.cancel();
      reset(sheet);
      if (complete) onTurn();
    };
  };

  return (
    <button type="button" aria-label={label} disabled={disabled}
      className={`desk-page-grip ${className ?? ''}`}
      onClick={event => {
        event.stopPropagation();
        if (event.detail === 0 && !drag.current && !settling.current) onTurn();
      }}
      onPointerDown={(event: PointerEvent<HTMLButtonElement>) => {
        if (event.button !== 0 || drag.current || settling.current) return;
        const sheet = event.currentTarget.closest<HTMLElement>('[data-desk-turn-sheet]');
        if (!sheet || sheet.hasAttribute('data-desk-turning')) return;
        event.stopPropagation();
        const bounds = sheet.getBoundingClientRect();
        const start = horizontal ? event.clientX : event.clientY;
        const hinges = { right: bounds.right, left: bounds.left, up: bounds.top, down: bounds.bottom };
        drag.current = {
          id: event.pointerId, sheet, start,
          length: Math.max(32, Math.abs(hinges[direction] - start)), progress: 0, travel: 0,
        };
        const origin = { right: 'right center', left: 'left center', up: 'center top', down: 'center bottom' };
        sheet.style.setProperty('--desk-turn-origin', origin[direction]);
        sheet.style.setProperty('--desk-turn-transform', sheetTransform(direction, 0));
        if(!(horizontal&&sheet.closest('[data-desk-projection="3d"]')))sheet.setAttribute('data-desk-turning', '');
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={move}
      onPointerUp={event => release(event, false)}
      onPointerCancel={event => release(event, true)}
      onLostPointerCapture={event => release(event, true)}>
      {children}
    </button>
  );
}
