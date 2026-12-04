import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw, RotateCw } from 'lucide-react';

const axes = {
  X: {
    label: 'الحركة العرضية', color: '#ff9f98',
    buttons: [
      { id: 'left', label: 'يسار', Icon: ArrowLeft },
      { id: 'right', label: 'يمين', Icon: ArrowRight },
    ],
  },
  Y: {
    label: 'الحركة الرأسية', color: '#93dfa0',
    buttons: [
      { id: 'up', label: 'أعلى', Icon: ArrowUp },
      { id: 'down', label: 'أسفل', Icon: ArrowDown },
    ],
  },
  Z: {
    label: 'التقدّم والتراجع', color: '#8fcaff',
    buttons: [
      { id: 'forward', label: 'قدّام', Icon: ArrowUp },
      { id: 'back', label: 'وراء', Icon: ArrowDown },
    ],
  },
} as const;

export type DeskAxis = keyof typeof axes;
export type DeskDirection = typeof axes[DeskAxis]['buttons'][number]['id'];
export const deskAxisOrder: DeskAxis[] = ['X', 'Y', 'Z'];

export function DeskDirectionPad({ activeAxes, onAxis, onDirection, onRotate }: {
  activeAxes: DeskAxis[];
  onAxis: (axis: DeskAxis) => void;
  onDirection: (direction: DeskDirection) => void;
  onRotate?: (direction: -1 | 1) => void;
}) {
  const dock = 'pointer-events-auto rounded-lg border border-[#a48768]/60 bg-[#211913]/95 p-1 text-[#fff1da]';
  const button = 'grid size-11 touch-manipulation place-content-center justify-items-center gap-0.5 rounded-md hover:bg-white/15 active:bg-white/25 focus-visible:outline-2 focus-visible:outline-current';

  return (
    <div role="group" aria-label="اتجاهات عرض المكتب" dir="ltr" data-sahifa-dial=""
      className="pointer-events-none absolute inset-x-0 bottom-[max(12px,env(safe-area-inset-bottom))] z-[16] flex flex-wrap items-end justify-between gap-2 pl-[max(12px,env(safe-area-inset-left))] pr-[max(12px,env(safe-area-inset-right))] sm:pl-[max(56px,env(safe-area-inset-left))]"
      onPointerDown={event => event.stopPropagation()}
    >
      <div className="grid gap-1.5">
        <div className={`flex gap-0.5 ${dock}`} role="group" aria-label="اختيار محوري الكاميرا">
          {deskAxisOrder.map(axis => {
            const active = activeAxes.includes(axis);
            return <button key={axis} type="button" aria-label={`محور ${axis}`} aria-pressed={active}
              title={axis === 'Z' ? 'التقدّم والتراجع (H)' : axes[axis].label}
              onClick={() => onAxis(axis)} className={`${button} border font-mono text-sm`}
              style={{ color: axes[axis].color, borderColor: active ? axes[axis].color : 'transparent', opacity: active ? 1 : .68 }}>
              {axis}
            </button>;
          })}
        </div>
        <div className="flex gap-1.5">
          {deskAxisOrder.filter(axis => activeAxes.includes(axis)).map(axis => {
            const group = axes[axis];
            return <fieldset key={axis} aria-label={group.label} className={dock} style={{ color: group.color, borderColor: group.color }}>
              <legend className="mx-auto rounded bg-[#211913] px-1.5 text-center font-mono text-[10px]">{axis === 'Z' ? 'Z / H' : axis}</legend>
              <div className="flex gap-0.5">
                {group.buttons.map(({ id, label, Icon }) => (
                  <button key={id} type="button" aria-label={label} title={label} className={button} onClick={() => onDirection(id)}>
                    <Icon size={17} aria-hidden="true" />
                    <span className="text-[10px]" aria-hidden="true">{label}</span>
                  </button>
                ))}
              </div>
            </fieldset>;
          })}
        </div>
      </div>
      {onRotate && <div role="group" aria-label="استدارة الكاميرا" className={`ml-auto flex gap-0.5 ${dock}`}>
        <button type="button" className={button} aria-label="استدارة يسار" title="استدارة يسار" onClick={() => onRotate(-1)}><RotateCcw size={18} aria-hidden="true" /></button>
        <button type="button" className={button} aria-label="استدارة يمين" title="استدارة يمين" onClick={() => onRotate(1)}><RotateCw size={18} aria-hidden="true" /></button>
      </div>}
    </div>
  );
}
