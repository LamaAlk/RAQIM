import { DeskPageGrip } from './DeskPageGrip';
import type { DailyTimelineEntry, ProjectPlan } from '../types';
import { PlansStrap } from './PlansStrap';

export type DeskBinderSection = 'cover' | 'plans' | 'daily' | 'pages';

export function DeskBinderPage({ section, onSection, plans, activePlan, onPlan, date, onStepDay, onNotebookPlans, onOpenPages, events, formatHour }: {
  section: DeskBinderSection;
  onSection: (section: DeskBinderSection) => void;
  plans: ProjectPlan[];
  activePlan: string;
  onPlan: (id: string) => void;
  date: string;
  onNotebookPlans: () => void;
  onOpenPages: () => void;
  onStepDay: (offset: -1 | 1) => void;
  events: readonly DailyTimelineEntry[];
  formatHour: (event: DailyTimelineEntry) => string;
}) {
  return (
    <section data-desk-projected="binder" dir="rtl" aria-label="دفتر المكتب الأساسي"
      className="absolute flex h-[29rem] w-[21rem] flex-col rounded-sm p-4 text-lg text-[#392f25]"
      style={{ backgroundColor: section === 'cover' ? 'transparent' : '#f5eddb' }}>
      {/* The one «الخطط» strap — the same leather as on the open pages — tucked under the sheets: only its head shows above the page. */}
      <div className="desk-binder-strap">
        <PlansStrap active={false} closed={true} colorHex="#9e1530" onPull={onNotebookPlans} />
      </div>
      <div data-desk-turn-sheet className="relative flex min-h-0 flex-1 flex-col">
        {section === 'cover' ? (
          <DeskPageGrip direction="right" className="mt-auto self-center rounded bg-[#292218]/90 px-4 py-2 text-lg font-semibold text-[#fff2d8]" onTurn={onOpenPages}>
            فتح دفتر المكتب
          </DeskPageGrip>
        ) : <>
          <div className="mb-3 flex shrink-0 flex-wrap gap-2 border-b border-[#ac967d] pb-2">
            <button type="button" className="rounded px-2 py-1 aria-pressed:bg-[#e4d1ae]"
              aria-pressed={section === 'plans'} onClick={() => onSection('plans')}>الخطط</button>
            <button type="button" className="rounded px-2 py-1 aria-pressed:bg-[#e4d1ae]"
              aria-pressed={section === 'daily'} onClick={() => onSection('daily')}>الأحداث اليومية</button>
            <DeskPageGrip direction="right" onTurn={onOpenPages} className="rounded px-2 py-1">فتح الصفحات</DeskPageGrip>
          </div>
          <div className="min-h-0 flex-1 space-y-2 overflow-auto overscroll-contain">
            {section === 'plans' && (plans.length ? plans.map(plan => (
              <button type="button" key={plan.id} aria-pressed={plan.id === activePlan} onClick={() => onPlan(plan.id)}
                className="block w-full rounded border border-[#c7b498] px-2.5 py-2 text-right aria-pressed:bg-[#e4d1ae]">
                <span className="block font-semibold">{plan.name}</span>
                <span className="block text-sm">{plan.tasks.filter(task => task.isDone).length} / {plan.tasks.length} مهام مكتملة</span>
              </button>
            )) : <p>ما فيه خطط مضافة.</p>)}
            {section === 'daily' && <>
              <div className="flex items-center justify-between gap-2">
                <button type="button" aria-label="اليوم السابق" className="rounded border border-[#c7b498] px-2" onClick={() => onStepDay(-1)}>›</button>
                <h3 className="text-center font-semibold" aria-live="polite">{date}</h3>
                <button type="button" aria-label="اليوم التالي" className="rounded border border-[#c7b498] px-2" onClick={() => onStepDay(1)}>‹</button>
              </div>
              {events.length ? [...events].sort((a, b) => a.hourNum - b.hourNum || (a.startMinute ?? 0) - (b.startMinute ?? 0)).map(event => (
                <article key={event.id} className="rounded border border-[#c7b498] px-2.5 py-2">
                  <div className="flex flex-wrap justify-between gap-2">
                    <h4 className="font-semibold">{event.title}</h4>
                    <time>{formatHour(event)}</time>
                  </div>
                  {event.note && <p className="whitespace-pre-wrap break-words">{event.note}</p>}
                  {event.imageDataUrl && <img src={event.imageDataUrl} alt="" className="mt-1 max-h-32 rounded object-contain" />}
                </article>
              )) : <p>ما فيه أحداث مسجلة لهذا اليوم في الخطة المحددة.</p>}
            </>}
          </div>
        </>}
      </div>
    </section>
  );
}
