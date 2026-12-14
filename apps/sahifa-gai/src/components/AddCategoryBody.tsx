import React, { useRef } from 'react';
import { ImagePlus, Trash2, X } from 'lucide-react';
import { NOTE_ASSETS, noteUrl, assetCategory, loadSlotPhoto, type AssetCategory, type DeskNote } from '../data/deskNotes';

export type AddCategory = 'book' | 'paper' | 'notes' | 'sticker' | 'photo';
export const ADD_CATEGORIES: { id: AddCategory; label: string }[] = [
  { id: 'book', label: 'دفتر' },
  { id: 'paper', label: 'ورق' },
  { id: 'notes', label: 'ملاحظات' },
  { id: 'sticker', label: 'ستكر' },
  { id: 'photo', label: 'صور' },
];

const byId = new Map(NOTE_ASSETS.map((a) => [a.id, a]));

/** The «إضافة» categories other than دفتر: the pictures of the category (a click lays one on the desk), the ones
 *  of it already on the desk (each removable), and for a photo frame picked on the desk or in that row, its windows:
 *  each one takes a photo or stays as it is. */
export function AddCategoryBody({ category, deskNotes, selectedId, onSelect, onAdd, onRemove, onSetPhoto, onClearPhoto }: {
  category: AssetCategory;
  deskNotes: DeskNote[];
  selectedId: string | null;
  onSelect: (noteId: string | null) => void;
  onAdd: (assetId: string) => void;
  onRemove: (noteId: string) => void;
  onSetPhoto: (noteId: string, slot: number, file: File) => void;
  onClearPhoto: (noteId: string, slot: number) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const pendingSlot = useRef<{ noteId: string; slot: number } | null>(null);
  const assets = NOTE_ASSETS.filter((a) => assetCategory(a) === category);
  const onDesk = deskNotes.filter((n) => { const a = byId.get(n.asset); return a && assetCategory(a) === category; });
  const selected = onDesk.find((n) => n.id === selectedId);
  const selAsset = selected ? byId.get(selected.asset) : undefined;

  if (assets.length === 0) {
    return <p className="text-[11px] text-[#C9BBA9] px-1 py-6 text-center">لا توجد عناصر بعد</p>;
  }
  return (
    <>
      <div className={`grid gap-2 ${category === 'photo' ? 'grid-cols-4' : 'grid-cols-3'}`}>
        {assets.map((a) => (
          <button
            key={a.id}
            type="button"
            title={a.label}
            onClick={() => onAdd(a.id)}
            className="aspect-square rounded-xl bg-white/[0.04] hover:bg-white/[0.1] flex items-center justify-center p-1.5 cursor-pointer transition-colors"
          >
            <img src={noteUrl(a)} alt={a.label} className="max-w-full max-h-full object-contain drop-shadow-md" draggable={false} />
          </button>
        ))}
      </div>

      {onDesk.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold text-[#E5BD7E] px-1">
            على الطاولة ({onDesk.length}){category === 'photo' ? ' · اضغطي على إطار هنا أو على الطاولة لإدراج الصور' : ''}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {onDesk.map((n) => {
              const a = byId.get(n.asset)!;
              return (
                <div
                  key={n.id}
                  onClick={() => onSelect(n.id === selectedId ? null : n.id)}
                  className={`relative w-12 h-12 rounded-lg flex items-center justify-center p-1 cursor-pointer ${
                    n.id === selectedId ? 'bg-[#C9A356]/35' : 'bg-white/[0.04] hover:bg-white/[0.1]'
                  }`}
                >
                  <img src={noteUrl(a)} alt={a.label} className="max-w-full max-h-full object-contain" draggable={false} />
                  <button
                    type="button"
                    title="إزالة من الطاولة"
                    onClick={(e) => { e.stopPropagation(); onRemove(n.id); }}
                    className="absolute -top-1 -left-1 w-4 h-4 rounded-full bg-[#2A221C] text-[#F5E6CE] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {selected && selAsset?.slots && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold text-[#E5BD7E] px-1">
            {selAsset.label} · {selAsset.slots.length === 1 ? 'خانة واحدة' : `${selAsset.slots.length} خانات`}
          </span>
          <div className="grid grid-cols-4 gap-1.5">
            {selAsset.slots.map((s, i) => {
              const key = selected.photos?.[i] ?? null;
              const src = key ? loadSlotPhoto(key) : null;
              return (
                <div key={i} className="flex flex-col gap-1">
                  <button
                    type="button"
                    title="إدراج صورة"
                    onClick={() => { pendingSlot.current = { noteId: selected.id, slot: i }; fileRef.current?.click(); }}
                    className="aspect-square rounded-lg overflow-hidden flex items-center justify-center cursor-pointer"
                    style={{ background: s.fill }}
                  >
                    {src ? (
                      <img src={src} alt="" className="w-full h-full object-cover" draggable={false} />
                    ) : (
                      <ImagePlus className={`w-4 h-4 ${parseInt(s.fill.slice(1, 3), 16) > 128 ? 'text-[#6B5E52]' : 'text-[#D9CBB8]'}`} />
                    )}
                  </button>
                  {src && (
                    <button
                      type="button"
                      title="إفراغ الخانة"
                      onClick={() => onClearPhoto(selected.id, i)}
                      className="h-5 rounded-md bg-white/[0.05] hover:bg-white/[0.1] text-[#E8DCCB] flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              const t = pendingSlot.current;
              e.target.value = '';
              if (f && t) onSetPhoto(t.noteId, t.slot, f);
            }}
          />
        </div>
      )}
    </>
  );
}
