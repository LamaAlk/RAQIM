import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';

const groups = [
  {
    axis: 'X / Y', label: 'الحركة العرضية والرأسية',
    buttons: [
      { id: 'up', label: 'فوق', Icon: ArrowUp, cell: 'col-start-2 row-start-1' },
      { id: 'left', label: 'يسار', Icon: ArrowLeft, cell: 'col-start-1 row-start-2' },
      { id: 'down', label: 'تحت', Icon: ArrowDown, cell: 'col-start-2 row-start-2' },
      { id: 'right', label: 'يمين', Icon: ArrowRight, cell: 'col-start-3 row-start-2' },
    ],
  },
  {
    axis: 'H', label: 'التقدّم والتراجع',
    buttons: [
      { id: 'back', label: 'وراء', Icon: ArrowDown, cell: '' },
      { id: 'forward', label: 'قدّام', Icon: ArrowUp, cell: '' },
    ],
  },
] as const;

export type DeskDirection = typeof groups[number]['buttons'][number]['id'];

export function DeskDirectionPad({ onDirection }: { onDirection: (direction: DeskDirection) => void }) {
  return (
    <div
      role="group"
      aria-label="اتجاهات عرض المكتب"
      dir="ltr"
      className="pointer-events-none absolute inset-x-0 bottom-[max(12px,env(safe-area-inset-bottom))] z-[16] flex items-end justify-between gap-2 pl-[max(12px,env(safe-area-inset-left))] pr-[max(12px,env(safe-area-inset-right))] sm:pl-[max(56px,env(safe-area-inset-left))]"
      data-sahifa-dial=""
      onPointerDown={event => event.stopPropagation()}
    >
      {groups.map(({ axis, label, buttons }) => (
        <fieldset key={axis} aria-label={label} className="pointer-events-auto min-w-0 rounded-lg border border-[#a48768]/60 bg-[#211913]/95 px-1 pb-1 text-[#fff1da]">
          <legend className="mx-auto rounded bg-[#211913] px-1.5 text-center font-mono text-[10px]">{axis}</legend>
          <div className={axis === 'H' ? 'flex gap-0.5' : 'grid grid-cols-3 gap-0.5'}>
            {buttons.map(({ id, label: name, Icon, cell }) => (
              <button
                key={id}
                type="button"
                aria-label={name}
                title={name}
                onClick={() => onDirection(id)}
                className={`${cell} grid size-11 touch-manipulation place-content-center justify-items-center gap-0.5 rounded-md hover:bg-[#473829] active:bg-[#644e38] focus-visible:outline-2 focus-visible:outline-[#e8c99c]`}
              >
                <Icon size={16} aria-hidden="true" />
                <span className="text-[10px]" aria-hidden="true">{name}</span>
              </button>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
