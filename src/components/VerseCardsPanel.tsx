/**
 * Verse cards, one under the other, waiting to be placed on the Ayah Flow:
 * drag a card onto a group, or press + to add it to the last group.
 */
import React, { useMemo, useState } from 'react';
import { GripVertical, LayoutList, Plus, Search } from 'lucide-react';
import { LibraryVerseItem } from '../data/libraryData';
import { DraggedVerse, VERSE_DRAG_MIME } from './AyahFlowCanvas';

interface Props {
  verses: LibraryVerseItem[];
  onAdd: (verse: DraggedVerse) => void;
  onOpenClassicView: () => void;
}

function toDragged(v: LibraryVerseItem): DraggedVerse | null {
  if (!v.surahNumber || !v.ayahNumber) return null;
  return {
    surahNumber: v.surahNumber,
    ayahNumber: v.ayahNumber,
    surahName: v.surahName || v.surahRef || '',
    text: v.text,
  };
}

export const VerseCardsPanel: React.FC<Props> = ({ verses, onAdd, onOpenClassicView }) => {
  const [q, setQ] = useState('');
  const [added, setAdded] = useState<string | null>(null);

  const list = useMemo(() => {
    const t = q.trim();
    if (!t) return verses;
    return verses.filter(
      (v) => v.text.includes(t) || (v.surahRef || '').includes(t) || (v.surahName || '').includes(t) || v.groupLabel.includes(t)
    );
  }, [verses, q]);

  return (
    <section
      aria-label="بطاقات الآيات"
      className="h-full flex flex-col bg-[#FAF9F6]/90 dark:bg-[#191816]/90 border-r border-[#E5E1D8] dark:border-[#2C2A26]"
    >
      <header className="shrink-0 px-3 pt-12 pb-2 space-y-2 border-b border-[#E5E1D8] dark:border-[#2C2A26]">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-alexandria font-bold text-[#161513] dark:text-[#F3EFE7]">الآيات ({verses.length})</h2>
            <p className="text-[10px] text-[#8A8275]">اسحب البطاقة إلى مجموعة في الفلو، أو اضغط +</p>
          </div>
          <button
            type="button"
            onClick={onOpenClassicView}
            className="h-7 px-2.5 rounded-lg border border-[#E5E1D8] dark:border-[#2C2A26] bg-[#FFFFFF] dark:bg-[#211F1B] text-[10.5px] font-alexandria text-[#686259] dark:text-[#A69E91] hover:border-[#8B6F47] flex items-center gap-1 cursor-pointer"
          >
            <LayoutList className="w-3 h-3" /> العرض القديم
          </button>
        </div>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#8A8275] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ابحث في الآيات…"
            className="w-full h-8 pr-8 pl-2 rounded-lg bg-[#FFFFFF] dark:bg-[#201D1A] border border-[#E5E1D8] dark:border-[#2E2A25] text-xs focus:outline-none focus:border-[#964112]"
          />
        </div>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
        {list.length === 0 ? (
          <div className="text-xs text-center py-8 text-[#8A8275]">لا توجد آيات</div>
        ) : (
          list.map((v) => {
            const dragged = toDragged(v);
            return (
              <article
                key={v.id}
                draggable={Boolean(dragged)}
                onDragStart={(e) => {
                  if (!dragged) return;
                  e.dataTransfer.setData(VERSE_DRAG_MIME, JSON.stringify(dragged));
                  e.dataTransfer.effectAllowed = 'copy';
                }}
                className={`group rounded-xl bg-[#FFFFFF] dark:bg-[#211F1B] border border-[#E5E1D8] dark:border-[#2C2A26] p-2.5 flex items-start gap-2 ${
                  dragged ? 'cursor-grab active:cursor-grabbing hover:border-[#C5A572]' : 'opacity-70'
                }`}
              >
                <GripVertical className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#B5AC9E]" aria-hidden="true" />
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="text-[10px] font-alexandria font-bold text-[#964112] dark:text-[#C5A572]">
                    {v.surahRef || v.surahName || v.groupLabel}
                  </div>
                  <p className="font-quran text-[13px] leading-relaxed text-[#161513] dark:text-[#F3EFE7] line-clamp-3">{v.text}</p>
                </div>
                <button
                  type="button"
                  disabled={!dragged}
                  onClick={() => {
                    if (!dragged) return;
                    onAdd(dragged);
                    setAdded(v.id);
                    window.setTimeout(() => setAdded((cur) => (cur === v.id ? null : cur)), 1200);
                  }}
                  aria-label="إضافة للفلو"
                  title={dragged ? 'إضافة لآخر مجموعة في الفلو' : 'هذه الآية بلا رقم سورة/آية'}
                  className={`w-7 h-7 shrink-0 rounded-lg flex items-center justify-center cursor-pointer disabled:cursor-not-allowed ${
                    added === v.id
                      ? 'bg-[#1F4E37] text-white'
                      : 'bg-[#EFECE5] dark:bg-[#24211D] text-[#1A1917] dark:text-[#F3EFE7] hover:bg-[#1A1917] hover:text-[#FAF9F6] dark:hover:bg-[#C5A572] dark:hover:text-[#141311]'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
};
