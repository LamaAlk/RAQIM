import React from 'react';
import { X } from 'lucide-react';
import { NOTE_ASSETS, noteUrl, type DeskNote } from '../data/deskNotes';

export type AddCategory = 'book' | 'paper' | 'notes' | 'sticker' | 'photo';
export const ADD_CATEGORIES: { id: AddCategory; label: string }[] = [
  { id: 'book', label: 'دفتر' },
  { id: 'paper', label: 'ورق' },
  { id: 'notes', label: 'ملاحظات' },
  { id: 'sticker', label: 'ستكر' },
  { id: 'photo', label: 'صور' },
];

/** The «إضافة» categories other than دفتر. ملاحظات: Lama's note papers; a click lays one on the desk,
 *  and the row under them lists the ones on the desk, each removable. ورق / ستكر / صور wait for their pictures. */
export function AddCategoryBody({ category, deskNotes, onAdd, onRemove }: {
  category: Exclude<AddCategory, 'book'>;
  deskNotes: DeskNote[];
  onAdd: (assetId: string) => void;
  onRemove: (noteId: string) => void;
}) {
  if (category !== 'notes') {
    return <p className="text-[11px] text-[#C9BBA9] px-1 py-6 text-center">لا توجد عناصر بعد</p>;
  }
  const byId = new Map(NOTE_ASSETS.map((a) => [a.id, a]));
  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        {NOTE_ASSETS.map((a) => (
          <button
            key={a.id}
            type="button"
            title={a.label}
            onClick={() => onAdd(a.id)}
            className="aspect-square rounded-xl bg-white/[0.04] hover:bg-white/[0.1] flex items-center justify-center p-2 cursor-pointer transition-colors"
          >
            <img src={noteUrl(a)} alt={a.label} className="max-w-full max-h-full object-contain drop-shadow-md" draggable={false} />
          </button>
        ))}
      </div>
      {deskNotes.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold text-[#E5BD7E] px-1">على الطاولة ({deskNotes.length})</span>
          <div className="flex flex-wrap gap-1.5">
            {deskNotes.map((n) => {
              const a = byId.get(n.asset);
              return a ? (
                <div key={n.id} className="relative w-12 h-12 rounded-lg bg-white/[0.04] flex items-center justify-center p-1">
                  <img src={noteUrl(a)} alt={a.label} className="max-w-full max-h-full object-contain" draggable={false} />
                  <button
                    type="button"
                    title="إزالة من الطاولة"
                    onClick={() => onRemove(n.id)}
                    className="absolute -top-1 -left-1 w-4 h-4 rounded-full bg-[#2A221C] text-[#F5E6CE] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
              ) : null;
            })}
          </div>
        </div>
      )}
    </>
  );
}
