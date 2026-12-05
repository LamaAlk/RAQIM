import { useContentFont, fittedTextHeight } from '../utils/contentTypography';
import { DeskPageGrip } from './DeskPageGrip';
import type { DeskBook, CalendarStylePreferences } from '../types';
import { BOOK_PAGE_COUNT, BOOK_SECTION_PAGES } from '../utils/deskBookPages';

export function DeskPreviewBook({ book, planning, onSection, update, close, typography }: {
  book: DeskBook;
  planning: boolean;
  onSection: (plans: boolean) => void;
  update?: (book: DeskBook) => void;
  close: () => void;
  typography?: Pick<CalendarStylePreferences,'contentFontCss'|'contentFontSizePx'|'contentLineHeightPx'|'contentTextOffsetPx'>;
}) {
  const measured=useContentFont(typography?.contentFontCss||'Amiri, serif',fittedTextHeight(typography?.contentFontSizePx??15,typography?.contentLineHeightPx??28));
  const first = planning ? BOOK_SECTION_PAGES : 0;
  const end = planning ? BOOK_PAGE_COUNT : BOOK_SECTION_PAGES;
  const stored = planning ? book.planningSpread ?? 0 : book.spread ?? 0;
  const index = Math.min(end - 1, first + Math.max(0,stored) * 2);
  const start = first + 2 * Math.floor((index - first) / 2);
  const go = (page: number) => update?.({ ...book, [planning ? 'planningSpread' : 'spread']: (page-first)/2 });

  return (
    <section data-desk-projected="side-book" data-desk-object={book.id} dir="rtl" aria-label={book.title || 'دفتر جانبي'}
      className="absolute flex h-[340px] w-[510px] flex-col gap-2 p-2 text-[16px] text-[#3d2d25]">
      <div className="flex items-center justify-between gap-2 rounded bg-[#f8efdf]/95 px-2 py-1">
        <strong>{book.title || 'دفتر المكتب'}</strong>
        <button type="button" aria-pressed={!planning} onClick={() => onSection(false)}>الصفحات المسطّرة</button>
        <button type="button" onClick={close}>إغلاق</button>
      </div>
      <div data-desk-turn-sheet className="relative flex min-h-0 flex-1 flex-col gap-2">
        <div className="grid min-h-0 flex-1 grid-cols-2 gap-4">
          {[start, start + 1].filter(page => page < end).map(page => (
            <label key={page} className="flex min-h-0 flex-col rounded-sm bg-[#fbf5e7]/95 p-1.5">
              <textarea aria-label={`صفحة ${page + 1}`} readOnly={!update} value={book.pages[page] ?? ''}
                style={{fontFamily:typography?.contentFontCss||'Amiri, serif',fontSize:measured,lineHeight:`${typography?.contentLineHeightPx??28}px`,position:'relative',top:-(typography?.contentTextOffsetPx??0)}}
                className={`desk-book-sheet min-h-0 flex-1 resize-none px-1.5 ${planning ? 'desk-book-plan-sheet' : ''}`}
                onChange={event => {
                  const pages = Array.from({ length: Math.max(BOOK_PAGE_COUNT, book.pages.length) }, (_, i) => book.pages[i] ?? '');
                  pages[page] = event.currentTarget.value;
                  update?.({ ...book, pages });
                }} />
              <span className="text-center text-xs">{page + 1}</span>
            </label>
          ))}
        </div>
        <div className="flex items-center justify-between rounded bg-[#f8efdf]/95 px-2 py-1">
          <DeskPageGrip direction="left" disabled={start <= first || !update} onTurn={() => go(start - 2)}>السابق</DeskPageGrip>
          <span>{planning ? 'الخطط · ٦١–١٢٠' : 'مسطّرة · ١–٦٠'}</span>
          <DeskPageGrip direction="right" disabled={start + 2 >= end || !update} onTurn={() => go(start + 2)}>التالي</DeskPageGrip>
        </div>
      </div>
    </section>
  );
}
