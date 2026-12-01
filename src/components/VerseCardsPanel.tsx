/**
 * Verse cards, one under the other, waiting to be placed on the Ayah Flow:
 * drag a card onto a group, or press + to add it to the last group.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { GripVertical, LayoutList, Plus, Search } from 'lucide-react';
import { QuranHit, fetchVerseRun, searchQuran } from '../utils/quranSearch';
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
  // the whole Quran: found by words or by a reference («2:255» / «البقرة 255»)
  const [hits, setHits] = useState<QuranHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [failed, setFailed] = useState(false);
  // «إلى آية»: when a number is written, the card adds the run from its verse to that one
  const [toAyah, setToAyah] = useState<Record<string, string>>({});

  useEffect(() => {
    const t = q.trim();
    if (t.length < 2) {
      setHits([]);
      setSearching(false);
      setFailed(false);
      return;
    }
    const ctl = new AbortController();
    setSearching(true);
    setFailed(false);
    const timer = window.setTimeout(() => {
      searchQuran(t, ctl.signal)
        .then((r) => setHits(r))
        .catch((e) => {
          if (e?.name === 'AbortError') return;
          setHits([]);
          setFailed(true);
        })
        .finally(() => !ctl.signal.aborted && setSearching(false));
    }, 380);
    return () => {
      window.clearTimeout(timer);
      ctl.abort();
    };
  }, [q]);

  const addFromQuran = async (h: QuranHit) => {
    const key = `${h.surahNumber}:${h.ayahNumber}`;
    const end = Number(toAyah[key]);
    try {
      const run = end > h.ayahNumber ? await fetchVerseRun(h.surahNumber, h.ayahNumber, end) : await fetchVerseRun(h.surahNumber, h.ayahNumber, h.ayahNumber);
      // if the text could not be fetched, add what was found in the search
      (run.length ? run : [h]).forEach((v) => onAdd({ surahNumber: v.surahNumber, ayahNumber: v.ayahNumber, surahName: v.surahName, text: v.text }));
    } catch {
      onAdd({ surahNumber: h.surahNumber, ayahNumber: h.ayahNumber, surahName: h.surahName, text: h.text });
    }
    setAdded(`q-${key}`);
    window.setTimeout(() => setAdded((cur) => (cur === `q-${key}` ? null : cur)), 1200);
  };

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
            placeholder="ابحث في الآيات… أو في القرآن كله (كلمات، أو 2:255)"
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

        {q.trim().length >= 2 && (
          <div className="pt-2 space-y-2">
            <div className="text-[10.5px] font-alexandria font-bold text-[#686259] dark:text-[#A69E91] border-t border-[#E5E1D8] dark:border-[#2C2A26] pt-2">
              من القرآن {searching && <span className="font-normal text-[#8A8275]">… يبحث</span>}
            </div>
            {failed && <div className="text-[11px] text-[#9A2626]">ما قدرت أوصل للبحث في القرآن الحين، تأكدي من الاتصال.</div>}
            {!searching && !failed && hits.length === 0 && <div className="text-[11px] text-[#8A8275]">ما لقيت آية بهذي الكلمات.</div>}
            {hits.map((h) => {
              const key = `${h.surahNumber}:${h.ayahNumber}`;
              const dragged: DraggedVerse = { surahNumber: h.surahNumber, ayahNumber: h.ayahNumber, surahName: h.surahName, text: h.text };
              return (
                <article
                  key={key}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData(VERSE_DRAG_MIME, JSON.stringify(dragged));
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  className="rounded-xl bg-[#FFFFFF] dark:bg-[#211F1B] border border-[#E5E1D8] dark:border-[#2C2A26] p-2.5 flex items-start gap-2 cursor-grab active:cursor-grabbing hover:border-[#C5A572]"
                >
                  <GripVertical className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#B5AC9E]" aria-hidden="true" />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="text-[10px] font-alexandria font-bold text-[#964112] dark:text-[#C5A572]">
                      {h.surahName}: {h.ayahNumber}
                    </div>
                    <p className="font-quran text-[13px] leading-relaxed text-[#161513] dark:text-[#F3EFE7] line-clamp-3">{h.text}</p>
                    <label className="flex items-center gap-1 text-[10px] text-[#8A8275]">
                      <span>الآية لحالها، أو إلى آية</span>
                      <input
                        type="number"
                        min={h.ayahNumber + 1}
                        inputMode="numeric"
                        value={toAyah[key] || ''}
                        onChange={(e) => setToAyah((m) => ({ ...m, [key]: e.target.value }))}
                        aria-label="إلى آية رقم"
                        placeholder="—"
                        className="w-12 h-5 rounded border border-[#E5E1D8] dark:border-[#2E2A25] bg-transparent text-center text-[11px] focus:outline-none focus:border-[#964112]"
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={() => void addFromQuran(h)}
                    aria-label="إضافة للفلو"
                    title="إضافة لآخر مجموعة في الفلو"
                    className={`w-7 h-7 shrink-0 rounded-lg flex items-center justify-center cursor-pointer ${
                      added === `q-${key}`
                        ? 'bg-[#1F4E37] text-white'
                        : 'bg-[#EFECE5] dark:bg-[#24211D] text-[#1A1917] dark:text-[#F3EFE7] hover:bg-[#1A1917] hover:text-[#FAF9F6] dark:hover:bg-[#C5A572] dark:hover:text-[#141311]'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
