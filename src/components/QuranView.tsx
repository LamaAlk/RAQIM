import React, { useState, useEffect, useRef, useCallback } from 'react';
import { BookLoader } from './BookLoader';
import { ChevronRight, ChevronLeft, RotateCcw, Maximize2, Bookmark, BookmarkCheck, Plus, Check, Heart, ListChecks, Library } from 'lucide-react';
import {
  VerseItem,
  SURAHS_META,
  fetchQuranPage,
  getSurahForPage,
  getJuzForPage,
} from '../utils/quranData';
import { AppState, PageLog, SessionRecord } from '../types';
import { SvgAyahRosette } from './SvgEffects';
import { PageRail } from './PageRail';

const ARABIC_INDIC = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
const toArIndic = (num: number): string =>
  String(num)
    .split('')
    .map((ch) => (ch >= '0' && ch <= '9' ? ARABIC_INDIC[Number(ch)] : ch))
    .join('');


/** Preserve the 604-page Madani line map; never fabricate missing words or line positions. */
type MushafLineWord={word:NonNullable<VerseItem['words']>[number];verse:VerseItem;label:string};
function getMushafRows(page:number,verses:VerseItem[]){
  const count=page<=2?8:15;
  const lines=new Map<number,MushafLineWord[]>();
  for(const verse of verses){
    if(!verse.words?.length)return null;
    const pageWords=verse.words.filter(w=>Number(w.page_number)===page);
    if(!pageWords.length)return null;
    for(const word of pageWords){
      const line=Number(word.line_number);
      const label=word.char_type_name==='end'?'۞'+toArIndic(verse.verse_number):word.text_qpc_hafs||word.text_uthmani||word.text||'';
      if(!Number.isInteger(line)||line<1||line>count||!label||/[\uE000-\uF8FF]/.test(label))return null;
      const list=lines.get(line)||[];list.push({word,verse,label});lines.set(line,list);
    }
  }
  if(!lines.size)return null;
  const rows:Array<{line:number;words?:MushafLineWord[];heading?:number;bismillah?:boolean}>=[];
  for(let line=1;line<=count;line++){
    const words=lines.get(line);
    if(words){rows.push({line,words});continue;}
    let next=line+1;while(next<=count&&!lines.has(next))next++;
    if(next<=count){
      const first=lines.get(next)![0];
      const chapter=Number(first.verse.verse_key.split(':')[0]);
      if(first.verse.verse_number!==1||Number(first.word.position)!==1||next-line>2)return null;
      const bismillah=chapter!==1&&chapter!==9&&next===line+1;
      rows.push({line,heading:chapter,bismillah});
    }else{
      if(line!==count||!lines.get(line-1)?.length)return null;
      const last=lines.get(line-1)!;
      const chapter=Number(last[last.length-1].verse.verse_key.split(':')[0])+1;
      if(chapter>114)return null;
      rows.push({line,heading:chapter});
    }
  }
  return rows;
}
function FittedMushafLine({children}:{children:React.ReactNode}){
  const outer=useRef<HTMLDivElement>(null),inner=useRef<HTMLDivElement>(null);
  const [scale,setScale]=useState(1);
  React.useLayoutEffect(()=>{
    const a=outer.current,b=inner.current;if(!a||!b)return;
    const fit=()=>{const width=b.offsetWidth;if(width>0)setScale(Math.min(1,a.clientWidth/width))};
    fit();const observer=new ResizeObserver(fit);observer.observe(a);observer.observe(b);
    let alive=true;void document.fonts.ready.then(()=>{if(alive)fit()});
    return()=>{alive=false;observer.disconnect()};
  },[]);
  return <div className="raqim-mushaf-line" ref={outer}><div className="raqim-mushaf-line-text" ref={inner} style={{transform:'scaleX('+scale+')'}}>{children}</div></div>;
}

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
  const [verses, setVerses] = useState<VerseItem[]>([]);
  const [secondVerses,setSecondVerses]=useState<VerseItem[]>([]);
  const [retry,setRetry]=useState(0);
  const [selecting,setSelecting]=useState(false);
  const [chosen,setChosen]=useState<Record<string,{verse:VerseItem;page:number}>>({});
  const [savedNotice,setSavedNotice]=useState('');
  const [showFavorites,setShowFavorites]=useState(false);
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

  const page = Math.max(1,Math.min(603,Math.floor((Math.max(1,state.page)-1)/2)*2+1));
  const secondPage=page+1;
  const favoriteSurahs=state.favoriteSurahs||[];
  const toggleSurah=(number:number)=>onUpdateState(prev=>({...prev,favoriteSurahs:(prev.favoriteSurahs||[]).includes(number)?(prev.favoriteSurahs||[]).filter(n=>n!==number):[...(prev.favoriteSurahs||[]),number]}));
  const toggleVerse=(verse:VerseItem,pageNumber:number)=>{setSavedNotice('');setChosen(old=>{const next={...old};if(next[verse.verse_key])delete next[verse.verse_key];else next[verse.verse_key]={verse,page:pageNumber};return next})};
  const saveChosen=()=>{const items=(Object.values(chosen) as Array<{verse:VerseItem;page:number}>).sort((a,b)=>a.verse.id-b.verse.id);if(!items.length)return;onUpdateState(prev=>{const old=prev.customLibraryVerses||[];const existing=new Set(old.map(v=>v.id));const added=items.flatMap(({verse,page:pageNumber})=>{const number=Number(verse.verse_key.split(':')[0]);const meta=SURAHS_META.find(s=>s.number===number);const id='quran-saved-'+verse.verse_key;if(!meta||existing.has(id))return [];return [{id,groupNumber:99,groupLabel:'آياتي المحفوظة',text:verse.text_uthmani,surahRef:meta.name+': '+verse.verse_number,surahNumber:number,ayahNumber:verse.verse_number,surahName:meta.name,pageNumber}]});return {...prev,customLibraryVerses:[...added,...old],libraryFavoriteIds:[...new Set([...(prev.libraryFavoriteIds||[]),...items.map(x=>'quran-saved-'+x.verse.verse_key)])]}});setChosen({});setSelecting(false);setSavedNotice('حُفظت الآيات في المكتبة — مجموعة آياتي المحفوظة');};
  const surah = getSurahForPage(page);
  const juz = getJuzForPage(page);
  const isBookmarked = state.savedBookmark === state.page;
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
    const activePage = state.page;
    return () => {
      const elapsed = curTimerRef.current;
      if (elapsed >= 5) {
        curTimerRef.current = 0;
        savePageLogRef.current(activePage, elapsed);
      }
    };
  }, [state.page]);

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

    Promise.all([fetchQuranPage(page),fetchQuranPage(secondPage)])
      .then(([data,second]) => {
        if (isCurrent) {
          setVerses(data);
          setSecondVerses(second);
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
  }, [page,secondPage,retry]);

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
  }, [highlightedVerseKey, loading, verses, secondVerses]);

  const handlePageChange = (newPage: number) => {
    if (newPage === state.page) return;

    const elapsed=curTimerRef.current;
    curTimerRef.current=0;
    savePageLog(state.page,elapsed);
    setCurTimer(0);
    setSelectedText('');
    setRibbonPos(null);
    onClearHighlightedVerse?.();

    onUpdateState((prev) => ({
      ...prev,
      page: Math.max(1,Math.min(604,newPage)),
    }));
  };

  const toggleBookmark = () => {
    onUpdateState((prev) => ({
      ...prev,
      savedBookmark: prev.savedBookmark === state.page ? undefined : state.page,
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
      <div className="raqim-mushaf-reader flex-1 min-w-0 w-full min-h-0 flex flex-col">
        {!isImmersive&&<div className="shrink-0 flex flex-wrap items-center justify-center gap-2 mb-1 text-xs">
          <button type="button" className="rounded border px-2 py-1 flex items-center gap-1" aria-pressed={selecting} onClick={()=>{setSelecting(v=>!v);setChosen({});setSavedNotice('')}}><ListChecks size={15}/> {selecting?'إلغاء التحديد':'تحديد آيات'}</button>
          {selecting&&<button type="button" disabled={!Object.keys(chosen).length} className="rounded bg-neutral-800 text-white px-3 py-1 disabled:opacity-40" onClick={saveChosen}>حفظ {Object.keys(chosen).length} آية في المكتبة</button>}
          <button type="button" className="rounded border px-2 py-1 flex items-center gap-1" aria-expanded={showFavorites} onClick={()=>setShowFavorites(v=>!v)}><Heart size={14}/> السور المفضلة ({favoriteSurahs.length})</button>
          {savedNotice&&<span role="status">{savedNotice}</span>}
        </div>}
        {!isImmersive&&showFavorites&&<div className="shrink-0 max-h-32 overflow-auto rounded border p-2 mb-2 text-xs flex flex-wrap gap-2">
          {favoriteSurahs.length===0&&<p>اضغطي على القلب بجوار اسم السورة لإضافتها.</p>}
          {SURAHS_META.filter(m=>favoriteSurahs.includes(m.number)).map(m=><div key={m.number} className="flex items-center border rounded"><button type="button" className="px-2 py-1" onClick={()=>{handlePageChange(m.startPage);setShowFavorites(false)}}>سورة {m.name}</button><button type="button" className="px-2 py-1" aria-label={'إزالة سورة '+m.name} onClick={()=>toggleSurah(m.number)}>×</button></div>)}
        </div>}
        <div ref={containerRef} id="qView" onDoubleClick={()=>{if(!selecting)onToggleImmersive()}} className="raqim-mushaf-viewport relative flex-1 min-h-0 overflow-auto" onMouseUp={selecting?undefined:handleSelection} onTouchEnd={selecting?undefined:handleSelection}>
          {loading?<div className="grid place-items-center py-20"><BookLoader label="جارٍ فتح المصحف…"/></div>:error?<div className="text-center py-10"><p>{error}</p><button type="button" onClick={()=>setRetry(n=>n+1)} className="border rounded px-3 py-1 mt-2">إعادة المحاولة</button></div>:
          <div className="raqim-quran-spread">
            {[{number:page,items:verses},{number:secondPage,items:secondVerses}].map(sheet=>{
              const meta=getSurahForPage(sheet.number);
              const rows=getMushafRows(sheet.number,sheet.items);
              const segments:Array<{surahNum:number;startsSurah:boolean;items:VerseItem[]}>= [];
              sheet.items.forEach(v=>{const number=Number(v.verse_key.split(':')[0]);const last=segments[segments.length-1];if(last?.surahNum===number)last.items.push(v);else segments.push({surahNum:number,startsSurah:v.verse_number===1,items:[v]})});
              return <article key={sheet.number} className={"mushaf-madinah-frame raqim-mushaf-sheet min-w-0 flex flex-col "+(rows?"raqim-mushaf-exact":"raqim-mushaf-fallback")} aria-label={'صفحة '+sheet.number}>
                <header className="raqim-mushaf-pagehead flex items-center justify-between gap-1 text-xs font-quran shrink-0">
                  <span>الجزء {toArIndic(getJuzForPage(sheet.number))}</span>
                  <button type="button" className="flex items-center gap-1" aria-pressed={favoriteSurahs.includes(meta.number)} aria-label={'حفظ سورة '+meta.name+' في المفضلة'} onClick={()=>toggleSurah(meta.number)}>سورة {meta.name}<Heart size={14} fill={favoriteSurahs.includes(meta.number)?'currentColor':'none'}/></button>
                </header>
                {rows?<div className={'raqim-mushaf-lines '+(sheet.number<=2?'raqim-mushaf-opening':'')} style={{gridTemplateRows:'repeat('+rows.length+',minmax(0,1fr))'}}>
                  {rows.map(row=>row.words?<FittedMushafLine key={row.line}>{row.words.map(({word,verse,label},i)=><span key={verse.verse_key+'-'+word.position+'-'+i} data-verse-key={verse.verse_key} role={selecting?'checkbox':undefined} aria-checked={selecting?!!chosen[verse.verse_key]:undefined} tabIndex={selecting&&Number(word.position)===1?0:undefined} onClick={selecting?()=>toggleVerse(verse,sheet.number):undefined} onKeyDown={selecting?e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggleVerse(verse,sheet.number)}}:undefined} className={(selecting?'cursor-pointer ':'')+(chosen[verse.verse_key]||highlightedVerseKey===verse.verse_key?'bg-neutral-200 dark:bg-neutral-700 rounded ':'')}>{word.char_type_name==='end'?<span className="raqim-mushaf-verse-no">{toArIndic(verse.verse_number)}</span>:label}{' '}</span>)}</FittedMushafLine>:<div key={row.line} className="raqim-mushaf-heading">{row.bismillah?'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ':<button type="button" aria-pressed={favoriteSurahs.includes(row.heading!)} onClick={()=>toggleSurah(row.heading!)}>سورة {SURAHS_META.find(m=>m.number===row.heading)?.name}</button>}</div>)}
                </div>:<div className="flex-1 space-y-2 select-text"><p className="text-[10px] text-neutral-500 text-center">عرض نص الصفحة — بيانات الأسطر الأصلية غير متاحة</p>{segments.map(seg=>{
                  const surahMeta=SURAHS_META.find(m=>m.number===seg.surahNum)||meta;
                  return <section key={seg.surahNum} className="space-y-2">
                    {seg.startsSurah&&<><button type="button" className="relative w-full block" aria-pressed={favoriteSurahs.includes(seg.surahNum)} aria-label={'حفظ سورة '+surahMeta.name+' في المفضلة'} onClick={()=>toggleSurah(seg.surahNum)}><span className="block text-center font-quran text-lg font-medium py-1">سورة {surahMeta.name}</span><Heart size={14} fill={favoriteSurahs.includes(seg.surahNum)?'currentColor':'none'} className="absolute top-1 left-1"/></button>{seg.surahNum!==1&&seg.surahNum!==9&&<div className="font-quran text-center text-xl leading-loose">بِسۡمِ ٱللَّهِ ٱلرَّحۡمَـٰنِ ٱلرَّحِيمِ</div>}</>}
                    <div className="mushaf-madinah-body">{seg.items.map(verse=><span key={verse.id} data-verse-key={verse.verse_key} role={selecting?'checkbox':undefined} aria-checked={selecting?!!chosen[verse.verse_key]:undefined} tabIndex={selecting?0:undefined} onClick={selecting?()=>toggleVerse(verse,sheet.number):undefined} onKeyDown={selecting?e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();toggleVerse(verse,sheet.number)}}:undefined} className={(selecting?'cursor-pointer ':'')+(chosen[verse.verse_key]?'bg-neutral-300 dark:bg-neutral-600 rounded ring-1 ring-neutral-500 ':highlightedVerseKey===verse.verse_key?'bg-neutral-200 dark:bg-neutral-700 rounded ':'')}>
                      {verse.text_uthmani}{' '}<SvgAyahRosette verseNumber={verse.verse_number} size={23} color={isDark?'#ddd':'#555'} badgeBg={isDark?'#222':'#fff'}/>{' '}
                      {chosen[verse.verse_key]&&<Check size={14} className="inline"/>}
                    </span>)}</div>
                  </section>
                })}</div>}
                <footer className="raqim-mushaf-pagenum text-center font-quran text-xs shrink-0">{toArIndic(sheet.number)}</footer>
              </article>
            })}
          </div>}
        </div>
      </div>

      {isImmersive&&<button type="button" onClick={onToggleImmersive} aria-label="إظهار الأدوات" title="إظهار الأدوات" className="absolute z-30 top-1 left-1 rounded-full p-2 bg-white/90 text-black border border-neutral-200 dark:bg-neutral-900 dark:text-white"><Maximize2 size={14}/></button>}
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
              onClick={() => handlePageChange(page - 2)}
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
              value={state.page}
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
              onClick={() => handlePageChange(page + 2)}
              disabled={page >= 603}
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
