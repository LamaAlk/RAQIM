import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ChevronRight, ChevronLeft, RotateCcw, Maximize2, Bookmark, BookmarkCheck, Plus, Loader2 } from 'lucide-react';
import {
  VerseItem,
  SURAHS_META,
  fetchQuranPage,
  getSurahForPage,
  getJuzForPage,
} from '../utils/quranData';
import { AppState, PageLog, SessionRecord } from '../types';
import { SvgAyahRosette, SvgSurahHeader } from './SvgEffects';
import { Gift } from 'lucide-react';
import { loadSharedLibrary,publishSharedLibrary } from '../cloud/cloud';
import { useCloudSession } from '../cloud/CloudSession';
import { PageRail } from './PageRail';

const ARABIC_INDIC = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
const toArIndic = (num: number): string =>
  String(num)
    .split('')
    .map((ch) => (ch >= '0' && ch <= '9' ? ARABIC_INDIC[Number(ch)] : ch))
    .join('');

interface QuranViewProps {
  state: AppState;
  onUpdateState: (updater: (prev: AppState) => AppState) => void;
  isImmersive: boolean;
  onToggleImmersive: () => void;
  onAddRibbonItem: (text: string, group: string) => void;
  highlightedVerseKey?: string | null;
  onClearHighlightedVerse?: () => void;
}

export const QuranView: React.FC<QuranViewProps> = ({
  state,
  onUpdateState,
  isImmersive,
  onToggleImmersive,
  onAddRibbonItem,
  highlightedVerseKey,
  onClearHighlightedVerse,
}) => {
  const {isAdmin}=useCloudSession();
  type GiftVerse={key:string;text:string;surah:string;number:number};
  const [gifts,setGifts]=useState<GiftVerse[]>([]);
  const [gift,setGift]=useState<GiftVerse|null>(null);
  const [giftStatus,setGiftStatus]=useState('');
  const [giftBusy,setGiftBusy]=useState(false);
  useEffect(()=>{let live=true;loadSharedLibrary().then(raw=>{if(live&&raw){const data=JSON.parse(raw);if(Array.isArray(data.dailyQuranGifts))setGifts(data.dailyQuranGifts)}}).catch(()=>{if(live)setGiftStatus('تعذر تحميل هدايا القرآن')});return()=>{live=false}},[]);
  async function toggleGift(v:GiftVerse){if(!isAdmin||giftBusy)return;setGiftBusy(true);try{const raw=await loadSharedLibrary();if(!raw)throw Error('المكتبة غير متاحة');const data=JSON.parse(raw);const old:GiftVerse[]=Array.isArray(data.dailyQuranGifts)?data.dailyQuranGifts:[];const next=old.some(x=>x.key===v.key)?old.filter(x=>x.key!==v.key):[...old,v];await publishSharedLibrary(JSON.stringify({...data,dailyQuranGifts:next}));setGifts(next);setGiftStatus('تم تحديث مجموعة الهدايا')}catch{setGiftStatus('تعذر حفظ الهدية')}finally{setGiftBusy(false)}}
  async function openGift(){if(giftBusy)return;setGiftBusy(true);try{const raw=await loadSharedLibrary();if(!raw)throw Error();const data=JSON.parse(raw);const pool:GiftVerse[]=Array.isArray(data.dailyQuranGifts)?data.dailyQuranGifts:[];setGifts(pool);if(!pool.length){setGift(null);setGiftStatus('لم تُضف هدايا بعد');return}const day=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Riyadh'});const key='raqim.quran.gift.'+day;const saved=localStorage.getItem(key);const selected=pool.find(v=>v.key===saved)||pool[Math.floor(Math.random()*pool.length)];localStorage.setItem(key,selected.key);setGift(selected);setGiftStatus('')}catch{setGiftStatus('تعذر فتح الهدية، حاولي مجدداً')}finally{setGiftBusy(false)}}
  const [verses, setVerses] = useState<VerseItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [curTimer, setCurTimer] = useState<number>(0);
  const [selectedText, setSelectedText] = useState<string>('');
  const [ribbonPos, setRibbonPos] = useState<{ x: number; y: number } | null>(null);
  const [showRibbonModal, setShowRibbonModal] = useState<boolean>(false);
  const [ribbonCategory, setRibbonCategory] = useState<string>('أوراد الصباح');
  const [customGroup, setCustomGroup] = useState<string>('');

  const containerRef = useRef<HTMLDivElement | null>(null);
  const curTimerRef = useRef<number>(0);

  const page = state.page;
  const surah = getSurahForPage(page);
  const juz = getJuzForPage(page);
  const isBookmarked = state.savedBookmark === page;
  const isDark = state.theme === 'dark';

  useEffect(() => {
    curTimerRef.current = curTimer;
  }, [curTimer]);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurTimer((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const savePageLog = useCallback(
    (pageNumber: number, duration: number) => {
      if (duration >= 5) {
        const endTime = Date.now();
        const startTime = endTime - duration * 1000;
        const todayStr = new Date().toISOString().split('T')[0];

        const surahInfo = getSurahForPage(pageNumber);
        const newSession: SessionRecord = {
          id: 'quran_' + Date.now(),
          type: 'quran',
          title: `ص ${pageNumber} · ${surahInfo.name}`,
          details: `ص ${pageNumber}`,
          page: pageNumber,
          startPoint: pageNumber,
          endPoint: pageNumber,
          planRefId: 'proj_khatma_10',
          entrySource: 'auto',
          startTime,
          endTime,
          durationSeconds: duration,
          date: todayStr,
        };

        onUpdateState((prev) => {
          const currentLogs = { ...prev.logs };
          const existing = currentLogs[pageNumber];
          const newDur = existing ? existing.dur + duration : duration;
          const logEntry: PageLog = {
            dur: newDur,
            date: new Date().toLocaleDateString('ar-SA'),
            timestamp: endTime,
          };
          return {
            ...prev,
            logs: {
              ...currentLogs,
              [pageNumber]: logEntry,
            },
            sessions: [newSession, ...(prev.sessions || [])],
          };
        });
      }
    },
    [onUpdateState]
  );

  const savePageLogRef = useRef(savePageLog);
  useEffect(() => {
    savePageLogRef.current = savePageLog;
  }, [savePageLog]);

  useEffect(() => {
    const activePage = page;
    return () => {
      const elapsed = curTimerRef.current;
      if (elapsed >= 5) {
        curTimerRef.current = 0;
        savePageLogRef.current(activePage, elapsed);
      }
    };
  }, [page]);

  const formatTimer = (sec: number) => {
    const hours = Math.floor(sec / 3600);
    const minutes = Math.floor((sec % 3600) / 60);
    const seconds = sec % 60;
    const pad = (n: number) => n.toString().padStart(2, '0');
    return hours > 0 ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
  };

  useEffect(() => {
    let isCurrent = true;
    setLoading(true);
    setError(null);

    fetchQuranPage(page)
      .then((data) => {
        if (isCurrent) {
          setVerses(data);
          setLoading(false);
          if (containerRef.current) {
            containerRef.current.scrollTop = 0;
          }
        }
      })
      .catch(() => {
        if (isCurrent) {
          setError('تعذر تحميل الصفحة');
          setLoading(false);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [page]);

  // Smoothly scroll highlighted Ayah into view when navigated from an Ayah card
  useEffect(() => {
    if (!highlightedVerseKey || loading || verses.length === 0) return;
    const timer = window.setTimeout(() => {
      const targetEl = containerRef.current?.querySelector<HTMLElement>(
        `[data-verse-key="${highlightedVerseKey}"]`
      );
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [highlightedVerseKey, loading, verses]);

  const handlePageChange = (newPage: number) => {
    const bounded = Math.max(1, Math.min(604, newPage));
    if (bounded === page) return;

    savePageLog(page, curTimer);
    setCurTimer(0);
    setSelectedText('');
    setRibbonPos(null);
    onClearHighlightedVerse?.();

    onUpdateState((prev) => ({
      ...prev,
      page: bounded,
    }));
  };

  const toggleBookmark = () => {
    onUpdateState((prev) => ({
      ...prev,
      savedBookmark: prev.savedBookmark === page ? undefined : page,
    }));
  };

  const handleSelection = (e: React.MouseEvent | React.TouchEvent) => {
    const sel = window.getSelection();
    const text = sel?.toString().trim();
    if (text && text.length > 2) {
      setSelectedText(text);
      let clientX = window.innerWidth / 2;
      let clientY = window.innerHeight / 2;
      if ('clientX' in e) {
        clientX = e.clientX;
        clientY = e.clientY;
      }
      setRibbonPos({
        x: Math.min(Math.max(clientX, 80), window.innerWidth - 80),
        y: Math.max(clientY - 50, 80),
      });
    } else if (!showRibbonModal) {
      setSelectedText('');
      setRibbonPos(null);
    }
  };

  const handleConfirmAddRibbon = () => {
    const groupName = customGroup.trim() || ribbonCategory;
    if (selectedText) {
      onAddRibbonItem(selectedText, groupName);
      setShowRibbonModal(false);
      setSelectedText('');
      setCustomGroup('');
    }
  };

  return (
    <div className="relative flex flex-row w-full h-full overflow-hidden bg-[#F6F4EF] dark:bg-[#141311] text-[#1A1917] dark:text-[#F3EFE7] transition-colors">
      {/* Text Selection Tooltip (contextual only on text highlight) */}
      {selectedText && ribbonPos && (
        <button
          id="ribbon-menu"
          onClick={() => {
            setShowRibbonModal(true);
            setRibbonPos(null);
          }}
          style={{
            top: `${ribbonPos.y}px`,
            left: `${ribbonPos.x}px`,
            transform: 'translate(-50%, -100%)',
          }}
          className="fixed z-50 bg-[#1A1917] dark:bg-[#C5A572] text-[#FAF9F6] dark:text-[#141311] px-3.5 py-2 rounded-lg flex items-center gap-1.5 text-xs font-alexandria font-medium cursor-pointer shadow-lg"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>حفظ</span>
        </button>
      )}

      {/* Madinah Mushaf Reading Sheet (مصحف المدينة النبوية) */}
      <div className={`flex-1 min-w-0 max-w-[760px] mx-auto px-3 sm:px-6 pt-3 min-h-0 flex flex-col ${isImmersive ? 'pb-4' : 'pb-10'}`}>
        <div className="rounded-xl border border-[#C9B289]/50 p-3 mb-2 text-center shrink-0"><button type="button" disabled={giftBusy} onClick={()=>void openGift()} className="inline-flex items-center gap-2"><Gift size={20}/> هدية اليوم من القرآن</button>{isAdmin&&<div className="text-xs">الآيات المختارة: {gifts.length}</div>}{gift&&<div className="mt-2"><p dir="rtl" className="font-quran text-xl leading-loose">{gift.text}</p><small>سورة {gift.surah} — الآية {gift.number}</small></div>}{giftStatus&&<p role="status" className="text-xs">{giftStatus}</p>}</div>
        <div
          ref={containerRef}
          id="qView"
          onClick={() => {
            const sel = window.getSelection()?.toString();
            if (!sel) onToggleImmersive();
          }}
          onMouseUp={handleSelection}
          onTouchEnd={handleSelection}
          className="mushaf-madinah-frame flex-1 rounded-xl overflow-y-auto text-[#1A1713] dark:text-[#F3EFE7] select-text px-5 sm:px-11 py-4 sm:py-6 pb-16"
        >
          {/* Top Madinah Mushaf Running Header: الجزء (Right) & السورة (Left) */}
          <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-[#C9B289]/45 dark:border-[#3C352B]/80 select-none">
            <span className="font-quran text-sm sm:text-base text-[#735A34] dark:text-[#C5A572]">
              الجزء {toArIndic(juz)}
            </span>
            <span className="font-quran text-sm sm:text-base text-[#735A34] dark:text-[#C5A572]">
              سورة {surah.name}
            </span>
          </div>

          {loading ? (
            <div className="h-full flex flex-col items-center justify-center gap-2 text-[#6E675C] dark:text-[#A59D90] py-20">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          ) : error ? (
            <div className="h-full flex flex-col items-center justify-center gap-3 py-20">
              <p className="font-alexandria text-xs text-[#6E675C] dark:text-[#A59D90]">{error}</p>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handlePageChange(page);
                }}
                className="font-alexandria text-xs px-4 py-2 bg-[#1A1917] dark:bg-[#C5A572] text-[#FAF9F6] dark:text-[#141311] rounded-lg cursor-pointer"
              >
                إعادة المحاولة
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {(() => {
                // Group verses by Surah segment so multi-surah pages (e.g. Juz Amma) render authentic Madinah Surah headers + Basmalah
                const segments: Array<{
                  surahNum: number;
                  startsSurah: boolean;
                  items: VerseItem[];
                }> = [];

                verses.forEach((v) => {
                  const sNum = Number(v.verse_key.split(':')[0]) || surah.number;
                  const last = segments[segments.length - 1];
                  if (!last || last.surahNum !== sNum) {
                    segments.push({
                      surahNum: sNum,
                      startsSurah: v.verse_number === 1,
                      items: [v],
                    });
                  } else {
                    last.items.push(v);
                  }
                });

                return segments.map((seg, segIdx) => {
                  const segMeta =
                    SURAHS_META.find((s) => s.number === seg.surahNum) || surah;
                  return (
                    <div key={`seg_${seg.surahNum}_${segIdx}`} className="space-y-2.5">
                      {seg.startsSurah && (
                        <>
                          <SvgSurahHeader
                            surahName={segMeta.name}
                            versesCount={segMeta.versesCount}
                            className="!my-1"
                          />
                          {segMeta.number !== 1 && segMeta.number !== 9 && (
                            <div className="text-center font-quran text-2xl sm:text-[28px] text-[#1A1713] dark:text-[#F3EFE7] leading-[2] py-0.5">
                              بِسۡمِ ٱللَّهِ ٱلرَّحۡمَـٰنِ ٱلرَّحِيمِ
                            </div>
                          )}
                        </>
                      )}

                      <div
                        className={`mushaf-madinah-body ${
                          page <= 2
                            ? 'text-2xl sm:text-[32px] text-center'
                            : 'text-[22px] sm:text-[27px]'
                        }`}
                      >
                        {seg.items.map((verse) => {
                          const isHighlighted =
                            Boolean(highlightedVerseKey) &&
                            verse.verse_key === highlightedVerseKey;
                          return (
                            <span
                              key={verse.id}
                              data-verse-key={verse.verse_key}
                              className={`inline transition-colors duration-300 ${
                                isHighlighted
                                  ? 'bg-[#C5A572]/28 dark:bg-[#C5A572]/30 rounded-md px-1.5 py-0.5 ring-1 ring-[#8B6F47]/45'
                                  : ''
                              }`}
                            >
                              {verse.text_uthmani}{' '}
                              <SvgAyahRosette
                                verseNumber={verse.verse_number}
                                size={26}
                                color={isDark ? '#C5A572' : '#8B6F47'}
                                badgeBg={isDark ? '#24211D' : '#FAF5E7'}
                              />{' '}
                              {isAdmin&&<button type="button" disabled={giftBusy} aria-label="إضافة أو إزالة الآية من الهدايا" aria-pressed={gifts.some(g=>g.key===verse.verse_key)} onClick={e=>{e.stopPropagation();void toggleGift({key:verse.verse_key,text:verse.text_uthmani,surah:segMeta.name,number:verse.verse_number})}} className={gifts.some(g=>g.key===verse.verse_key)?'text-amber-600':'text-gray-400'}><Gift size={15} className="inline"/></button>}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                });
              })()}

              {/* Bottom Madinah Mushaf Page Number Footer */}
              <div className="pt-4 mt-4 border-t border-[#C9B289]/40 dark:border-[#3C352B]/70 flex items-center justify-center select-none">
                <span className="font-quran text-base text-[#735A34] dark:text-[#C5A572]">
                  {toArIndic(page)}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Left Vertical Quran Control Rail (30px width) */}
      {!isImmersive && (
        <PageRail label="أدوات المصحف" className="py-1.5 px-0.5">
          {/* Top: Surah/Juz indicator + Bookmark + Fullscreen */}
          <div className="flex flex-col items-center gap-1">
            <div
              data-tip={`سورة ${surah.name} · الجزء ${juz}`}
              data-tip-pos="right"
              className="w-6 py-1 rounded bg-[#EFECE5] dark:bg-[#24211D] border border-[#E5E1D8] dark:border-[#2C2A26] text-center text-[8px] font-alexandria font-bold text-[#1A1917] dark:text-[#F3EFE7] leading-none"
            >
              {juz}
            </div>

            <button
              type="button"
              onClick={toggleBookmark}
              data-tip={isBookmarked ? 'إزالة العلامة' : 'حفظ علامة الصفحة'}
              data-tip-pos="right"
              aria-label="علامة"
              className={`w-6 h-6 rounded-md border flex items-center justify-center cursor-pointer transition-colors ${
                isBookmarked
                  ? 'bg-[#964112] dark:bg-[#C5A572] text-[#FAF9F6] dark:text-[#141311] border-transparent'
                  : 'bg-[#FFFFFF] dark:bg-[#24211D] text-[#5E584F] dark:text-[#A59D90] hover:text-[#1A1917] dark:hover:text-[#F3EFE7] border-[#E5E1D8] dark:border-[#2C2A26]'
              }`}
            >
              {isBookmarked ? <BookmarkCheck className="w-3 h-3" /> : <Bookmark className="w-3 h-3" />}
            </button>

            <button
              type="button"
              onClick={onToggleImmersive}
              data-tip="ملء الشاشة"
              data-tip-pos="right"
              aria-label="ملء الشاشة"
              className="w-6 h-6 rounded-md border border-[#E5E1D8] dark:border-[#2C2A26] bg-[#FFFFFF] dark:bg-[#24211D] text-[#5E584F] dark:text-[#A59D90] hover:text-[#1A1917] dark:hover:text-[#F3EFE7] flex items-center justify-center cursor-pointer"
            >
              <Maximize2 className="w-3 h-3" />
            </button>
          </div>

          {/* Center: Page Turn & Direct Page Jump */}
          <div className="flex flex-col items-center gap-0.5 py-1 px-0.5 rounded-md bg-[#EFECE5]/75 dark:bg-[#24211D]/85 border border-[#E5E1D8] dark:border-[#2C2A26]">
            <button
              type="button"
              onClick={() => handlePageChange(page - 1)}
              disabled={page <= 1}
              data-tip="الصفحة السابقة"
              data-tip-pos="right"
              aria-label="السابق"
              className="w-5 h-5 rounded bg-[#FFFFFF] dark:bg-[#191816] text-[#1A1917] dark:text-[#F3EFE7] flex items-center justify-center disabled:opacity-25 cursor-pointer"
            >
              <ChevronRight className="w-3 h-3" />
            </button>

            <input
              id="pNum"
              type="number"
              min={1}
              max={604}
              value={page}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                if (!isNaN(val)) handlePageChange(val);
              }}
              aria-label="رقم الصفحة"
              className="w-6 text-center text-[9px] font-mono font-bold tabular-nums text-[#1A1917] dark:text-[#F3EFE7] focus:outline-none bg-transparent"
            />
            <span className="text-[7.5px] font-mono text-[#6E675C] dark:text-[#A59D90] leading-none">
              604
            </span>

            <button
              type="button"
              onClick={() => handlePageChange(page + 1)}
              disabled={page >= 604}
              data-tip="الصفحة التالية"
              data-tip-pos="right"
              aria-label="التالي"
              className="w-5 h-5 rounded bg-[#FFFFFF] dark:bg-[#191816] text-[#1A1917] dark:text-[#F3EFE7] flex items-center justify-center disabled:opacity-25 cursor-pointer"
            >
              <ChevronLeft className="w-3 h-3" />
            </button>
          </div>

          {/* Bottom: Reading Timer + Reset */}
          <div className="flex flex-col items-center gap-1">
            <span className="font-mono text-[7.5px] font-semibold text-[#6E675C] dark:text-[#A59D90] tabular-nums">
              {formatTimer(curTimer)}
            </span>
            <button
              type="button"
              onClick={() => setCurTimer(0)}
              data-tip="إعادة ضبط المؤقت"
              data-tip-pos="right"
              aria-label="إعادة ضبط"
              className="w-6 h-6 rounded-md border border-[#E5E1D8] dark:border-[#2C2A26] bg-[#FFFFFF] dark:bg-[#24211D] text-[#5E584F] dark:text-[#A59D90] hover:text-[#1A1917] dark:hover:text-[#F3EFE7] flex items-center justify-center cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>
        </PageRail>
      )}

      {/* Add Ribbon Modal */}
      {showRibbonModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FAF9F6] dark:bg-[#191816] max-w-sm w-full rounded-xl p-5 border border-[#E5E1D8] dark:border-[#2C2A26] shadow-2xl text-right space-y-4">
            <h3 className="text-sm font-semibold font-alexandria text-[#1A1917] dark:text-[#F3EFE7]">حفظ في الأوراد</h3>
            <div className="p-3 bg-[#FFFFFF] dark:bg-[#24211D] border border-[#E5E1D8] dark:border-[#2C2A26] rounded-lg text-xs font-quran leading-relaxed max-h-24 overflow-y-auto">
              "{selectedText}"
            </div>
            <div className="grid grid-cols-2 gap-2">
              {['أوراد الصباح', 'أوراد المساء', 'آيات مكررة', 'أدعيتي'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setRibbonCategory(cat);
                    setCustomGroup('');
                  }}
                  className={`py-2 px-2.5 text-xs rounded-lg font-alexandria cursor-pointer transition-colors border ${
                    ribbonCategory === cat && !customGroup
                      ? 'bg-[#1A1917] dark:bg-[#C5A572] text-[#FAF9F6] dark:text-[#141311] border-transparent font-semibold'
                      : 'bg-[#FFFFFF] dark:bg-[#24211D] border-[#E5E1D8] dark:border-[#2C2A26] text-[#5E584F] dark:text-[#A59D90]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <input
              type="text"
              placeholder="مجموعة أخرى..."
              value={customGroup}
              onChange={(e) => setCustomGroup(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg bg-[#FFFFFF] dark:bg-[#24211D] border border-[#E5E1D8] dark:border-[#2C2A26] focus:outline-none focus:border-[#C5A572]"
            />
            <div className="flex items-center gap-2">
              <button
                onClick={handleConfirmAddRibbon}
                className="flex-1 bg-[#1A1917] dark:bg-[#C5A572] text-[#FAF9F6] dark:text-[#141311] py-2.5 rounded-lg font-alexandria font-semibold text-xs cursor-pointer"
              >
                حفظ
              </button>
              <button
                onClick={() => setShowRibbonModal(false)}
                className="px-4 py-2.5 bg-[#FFFFFF] dark:bg-[#24211D] border border-[#E5E1D8] dark:border-[#2C2A26] text-[#5E584F] dark:text-[#A59D90] rounded-lg font-alexandria text-xs cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
