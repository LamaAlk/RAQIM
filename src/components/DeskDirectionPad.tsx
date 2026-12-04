import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';

const groups = [
  {
    axis: 'X / Y', label: 'الحركة العرضية',
    buttons: [
      { id: 'left', label: 'يسار', Icon: ArrowLeft },
      { id: 'right', label: 'يمين', Icon: ArrowRight },
    ],
  },
  {
    axis: 'H', label: 'التقدّم والتراجع',
    buttons: [
      { id: 'back', label: 'وراء', Icon: ArrowDown },
      { id: 'forward', label: 'قدّام', Icon: ArrowUp },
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
      className="absolute bottom-[max(12px,env(safe-area-inset-bottom))] left-[max(12px,env(safe-area-inset-left))] z-[16] flex max-w-[calc(100%-24px)] flex-wrap items-end gap-2 sm:left-[max(56px,env(safe-area-inset-left))]"
      onPointerDown={event => event.stopPropagation()}
    >
      {groups.map(({ axis, label, buttons }) => (
        <fieldset key={axis} aria-label={label} className="min-w-0 rounded-lg border border-[#a48768]/60 bg-[#211913]/95 px-1 pb-1 text-[#fff1da]">
          <legend className="mx-auto rounded bg-[#211913] px-1.5 text-center font-mono text-[10px]">{axis}</legend>
          <div className="flex gap-0.5">
            {buttons.map(({ id, label: name, Icon }) => (
              <button
                key={id}
                type="button"
                aria-label={name}
                title={name}
                onClick={() => onDirection(id)}
                className="grid size-11 touch-manipulation place-content-center justify-items-center gap-0.5 rounded-md hover:bg-[#473829] active:bg-[#644e38] focus-visible:outline-2 focus-visible:outline-[#e8c99c]"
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
