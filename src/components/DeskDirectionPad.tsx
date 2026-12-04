import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';

const directions = [
  { id: 'up', label: 'فوق', Icon: ArrowUp, cell: 'col-start-2 row-start-1' },
  { id: 'left', label: 'يسار', Icon: ArrowLeft, cell: 'col-start-1 row-start-2' },
  { id: 'down', label: 'تحت', Icon: ArrowDown, cell: 'col-start-2 row-start-2' },
  { id: 'right', label: 'يمين', Icon: ArrowRight, cell: 'col-start-3 row-start-2' },
] as const;

export type DeskDirection = typeof directions[number]['id'];

export function DeskDirectionPad({ onDirection }: { onDirection: (direction: DeskDirection) => void }) {
  return (
    <div
      role="group"
      aria-label="اتجاهات عرض المكتب"
      dir="ltr"
      className="absolute bottom-[max(12px,env(safe-area-inset-bottom))] left-[max(12px,env(safe-area-inset-left))] z-[16] grid w-max sm:left-[max(56px,env(safe-area-inset-left))] grid-cols-3 gap-1"
      onPointerDown={event => event.stopPropagation()}
    >
      {directions.map(({ id, label, Icon, cell }) => (
        <button
          key={id}
          type="button"
          aria-label={label}
          title={label}
          onClick={() => onDirection(id)}
          className={`${cell} grid size-11 touch-manipulation place-items-center rounded-lg border border-[#a48768]/60 bg-[#211913]/95 text-[#fff1da] shadow-sm hover:bg-[#473829] active:bg-[#644e38] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e8c99c]`}
        >
          <Icon size={18} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
