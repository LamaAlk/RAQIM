/**
 * «دليل رقيم»: a ten-page booklet that explains the app, the same size as the welcome frame.
 * Opens from above the welcome frame and from the book button at the end of the top bar.
 * Turn pages with the arrows, a swipe, or the keyboard (← next, → back, Esc closes).
 */
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AudioLines,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Clock,
  Hourglass,
  Images,
  KeyRound,
  NotebookPen,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';

export const OPEN_GUIDE_EVENT = 'raqim:open-guide';
export const openGuide = () => window.dispatchEvent(new Event(OPEN_GUIDE_EVENT));

/** Same frame as the welcome screen (2674 × 2178). */
const FRAME_W = 2674;
const FRAME_H = 2178;

/** Pictures beside a page: `stack` lie one over the other, `side` stands next to them. */
type GuideMedia = { stack?: string[]; side?: string };
/** A term in Arabic with its English name under it. */
type Term = [ar: string, en: string, note?: string];
/** One step of a flow: what it does, and the name of the stage it belongs to. */
type FlowStep = { label: string; stage?: string };
type GuidePage = {
  title: string;
  Icon: React.ComponentType<{ className?: string }>;
  lines: string[];
  media?: GuideMedia;
  /** Terms laid out in columns, each group under its own heading. */
  groups?: Array<{ head?: string; items: Term[] }>;
  flow?: FlowStep[];
  /** The branch of the flow that skips the matching («دعاء»). */
  branch?: string;
  table?: { head: string[]; rows: string[][] };
};
// the pictures are built into the page itself (one file), so they show on every copy of the site
import shotAyahFlow from '../assets/guide/ayah-flow.jpg';
import shotVoiceMemory from '../assets/guide/voice-memory.jpg';
import shotDuasWindow from '../assets/guide/duas-window.jpg';
import artVoiceMisbaha from '../assets/guide/voice-misbaha.svg';
const SHOTS: Record<string, string> = {
  'ayah-flow.jpg': shotAyahFlow,
  'voice-memory.jpg': shotVoiceMemory,
  'duas-window.jpg': shotDuasWindow,
  'voice-misbaha.svg': artVoiceMisbaha,
};
const img = (name: string) => SHOTS[name];

const PAGES: GuidePage[] = [
  {
    title: 'منطق رقيم',
    Icon: Sparkles,
    lines: [
      'رقيم يبني على فكرة وحدة: كل شي تقرأه أو تسبّح به يتحوّل إلى رقم.',
      'الأرقام الأساسية تُسجَّل مرة وحدة: وين بدأت، ووين وقفت، وكم أخذ منك الوقت.',
      'وكل ما بعدها يُحسب منها: المنجز، والمتبقي، والنسب، ومتوسط القراءة، ومدة الختمة.',
      'فما تكرر الإدخال، وما يتعارض رقم مع رقم.',
    ],
  },
  {
    title: 'أدوات رقيم',
    Icon: NotebookPen,
    lines: [],
    groups: [
      {
        head: 'الصحيفة',
        items: [
          ['صحيفتك الرقمية', 'Digital Agenda'],
          ['المفكرة الرقمية', 'Digital Planner'],
          ['المخطط الزمني للمهام', 'Timeline'],
          ['مخطط جانت للمهام', 'Gantt Chart'],
          ['التقويم الرقمي', 'Digital Calendar'],
          ['الملاحظات', 'Notes'],
          ['البطاقات', 'Cards'],
          ['الملصقات', 'Stickers'],
        ],
      },
      {
        head: 'المكتبة',
        items: [
          ['قرآن', 'Quran'],
          ['مسبحة', 'Tasbih'],
          ['آية فلو', 'Ayah Flow'],
          ['مسبحة صوتية', 'Voice Tasbih'],
          ['قراءة صوتية', 'Audio Reading'],
        ],
      },
    ],
  },
  {
    title: 'التصنيف',
    Icon: ShieldCheck,
    lines: ['كل مهمة تقع في واحد من ثلاثة أنواع، والنوع يحدّد كيف تُحسب وتُعرض:'],
    groups: [
      {
        items: [
          ['مجموعة مهام متتالية', 'Sequential Task Group', 'مثل: ختم القرآن'],
          ['قائمة مجموعة مهام بموعد تسليم واحد', 'Task Group List with One Deadline', 'مثل: التحصين'],
          ['المهام المستقلة', 'Independent Tasks', 'مثل: الاستغفار'],
        ],
      },
    ],
  },
  {
    title: 'المدخلات',
    Icon: Images,
    lines: ['من صورة أو نص إلى بطاقة، بخمس مراحل:'],
    flow: [
      { stage: 'Extraction', label: 'صور (حتى ١٠) أو نص' },
      { stage: 'Classification', label: 'آية / سورة' },
      { stage: 'Matching', label: 'المطابقة مع القرآن' },
      { label: 'ومع المحتوى الصوتي' },
      { stage: 'Verification', label: 'عدد التكرار' },
      { stage: 'Export', label: 'بطاقة، أو مسار حسب الترتيب' },
    ],
    branch: 'الدعاء: يتجاوز المطابقة مع القرآن ويروح مباشرة إلى البطاقة.',
    media: { side: img('duas-window.jpg') },
  },
  {
    title: 'الكل يُقرأ كرقم أو معادلة',
    Icon: BarChart3,
    lines: ['كل سجل له مرجع ونوع وقيمة، وهذا جدول عناصر القرآن والمسبحة:'],
    table: {
      head: ['Elements', 'record', 'RE_by', 'RE_type', 'RE_value', 'Reference'],
      rows: [
        ['القرآن', 'الصفحة', 'رقم الصفحة', 'Auto', 'Integer', 'الختمة'],
        ['', 'السورة', 'ID', 'Click', 'Integer', 'مستقل'],
        ['', 'آية', 'السورة + ID الآية', 'Click', 'Integer', 'مستقل'],
        ['السبحة', 'الذكر', 'ID الذكر', 'Click', 'Integer', 'مستقل'],
      ],
    },
  },
  {
    title: 'ما يحسبه لك رقيم',
    Icon: Hourglass,
    lines: [],
    groups: [
      {
        items: [
          ['متوسط مدة قراءة الصفحة', 'Average Page Reading Time'],
          ['المنجز', 'Completed'],
          ['المتبقي', 'Remaining'],
          ['نسبة الإنجاز', 'Completion Percentage'],
          ['نسبة المتبقي', 'Remaining Percentage'],
          ['النمو والتباطؤ', 'Growth and Slowdown'],
          ['الختمة بالساعات والدقائق', 'Khatmah Calculation in Hours and Minutes'],
          ['تحليل أوقات الذروة والتنبؤ بها', 'Peak Reading Times Analysis and Prediction'],
        ],
      },
    ],
  },
  {
    title: 'طرق التسجيل',
    Icon: Clock,
    lines: ['الرقم يدخل بإحدى هذي الطرق، والتلقائي منها ما يحتاج نقر:'],
    groups: [
      {
        items: [
          ['التسجيل التلقائي لصفحة البداية والنهاية، وتحليل السلوك بينهما', 'Automatic Start and End Page Logging with In-Between Behavior Analysis'],
          ['التسجيل التلقائي لمدة المكوث', 'No-Click Automatic Page and Dwell Time Logging'],
          ['التسجيل بالنقر: السورة', 'Surah Header Click Logging'],
          ['التسجيل بالنقر: الآيات', 'Verse Selection Click Logging'],
        ],
      },
    ],
  },
  {
    title: 'الصوت',
    Icon: AudioLines,
    lines: [],
    groups: [
      {
        items: [
          ['التكرار بصوت قارئ معين', "Repeat with a Specific Reciter's Voice"],
          ['كل كرة بصوت قارئ مختلف', "Each Bead with a Different Reciter's Voice"],
          ['كل آية بصوت قارئ مختلف', "Each Ayah with a Different Reciter's Voice"],
          ['المسبحة الصوتية (تحت التدريب)', 'Voice Tasbih', 'تسمعك وتعدّ عنك'],
        ],
      },
    ],
    media: { stack: [img('ayah-flow.jpg'), img('voice-memory.jpg')], side: img('voice-misbaha.svg') },
  },
  {
    title: 'ابدأ الحين',
    Icon: KeyRound,
    lines: [
      'تقدر تجرّب بدون حساب، ولما تبي تحفظ سجلّك احجز كودك باسمك وكلمة سر.',
      'إحصاءاتك خاصة فيك، وما يطلع شي لأحد إلا إذا اخترت تشاركه.',
      'رقيم صدقة جارية — لا تنسونا من دعائكم.',
    ],
  },
];

const toAr = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);

/** Terms in Arabic with their English name under each, in columns by group. */
const GuideGroups: React.FC<{ groups: NonNullable<GuidePage['groups']>; narrow?: boolean }> = ({ groups, narrow }) => (
  <div className="mt-[1.6cqw] w-full flex gap-[4cqw] justify-center text-right" dir="rtl">
    {groups.map((g, gi) => (
      <div key={gi} className="flex-1 min-w-0 max-w-[40cqw]">
        {g.head && (
          <div className="font-alexandria font-bold text-[#13501B] dark:text-[#8FC79D] border-b border-black/15 pb-[0.5cqw] mb-[0.8cqw]" style={{ fontSize: '2cqw' }}>
            {g.head}
          </div>
        )}
        <ul className="space-y-[0.7cqw]">
          {g.items.map(([ar, en, note]) => (
            <li key={en}>
              <div className="font-alexandria font-semibold text-[#1A1917] dark:text-[#F3EFE6] leading-snug" style={{ fontSize: narrow ? '1.7cqw' : '1.9cqw' }}>
                {ar}
                {note && <span className="font-normal text-[#7A7366]"> — {note}</span>}
              </div>
              <div dir="ltr" className="text-left font-alexandria text-[#7A7366] leading-snug" style={{ fontSize: narrow ? '1.25cqw' : '1.4cqw' }}>
                {en}
              </div>
            </li>
          ))}
        </ul>
      </div>
    ))}
  </div>
);

/** The input pipeline: each step, with its stage name beside it. */
const GuideFlow: React.FC<{ steps: FlowStep[]; branch?: string }> = ({ steps, branch }) => (
  <div className="mt-[1.4cqw] w-full flex flex-col items-center" dir="rtl">
    {steps.map((st, i) => (
      <React.Fragment key={i}>
        <div className="w-full flex items-center justify-center gap-[1.4cqw]">
          <span dir="ltr" className="w-[9cqw] text-left font-alexandria text-[#7A7366]" style={{ fontSize: '1.3cqw' }}>
            {st.stage}
          </span>
          <span
            className="w-[20cqw] rounded-[0.8cqw] bg-black/[0.06] dark:bg-white/10 font-alexandria text-[#1A1917] dark:text-[#F3EFE6] py-[0.6cqw]"
            style={{ fontSize: '1.7cqw' }}
          >
            {st.label}
          </span>
        </div>
        {i < steps.length - 1 && (
          <span aria-hidden="true" className="text-[#7A7366] leading-none" style={{ fontSize: '1.4cqw' }}>
            ↓
          </span>
        )}
      </React.Fragment>
    ))}
    {branch && (
      <p className="font-alexandria text-[#3F3A33] dark:text-[#D9D4CA] mt-[1.2cqw]" style={{ fontSize: '1.5cqw' }}>
        {branch}
      </p>
    )}
  </div>
);

/** A plain table: the first row is the head. */
const GuideTable: React.FC<{ table: NonNullable<GuidePage['table']> }> = ({ table }) => (
  <table className="mt-[1.6cqw] w-full border-collapse font-alexandria text-center" dir="rtl" style={{ fontSize: '1.8cqw' }}>
    <thead>
      <tr className="bg-black/[0.06] dark:bg-white/10">
        {table.head.map((h) => (
          <th key={h} className="font-semibold py-[0.8cqw] px-[0.6cqw] border-b border-black/20 text-[#1A1917] dark:text-[#F3EFE6]">
            {h}
          </th>
        ))}
      </tr>
    </thead>
    <tbody>
      {table.rows.map((r, i) => (
        <tr key={i} className="border-b border-black/10">
          {r.map((c, j) => (
            <td key={j} className="py-[0.8cqw] px-[0.6cqw] text-[#3F3A33] dark:text-[#D9D4CA]">
              {c}
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  </table>
);

/** One picture on a guide page, like a print laid on the paper. */
const GuideShot: React.FC<{ src: string; tall?: boolean }> = ({ src, tall }) => (
  <img
    src={src}
    alt=""
    draggable={false}
    className="block min-h-0 max-w-full object-contain rounded-[1cqw] bg-white border border-black/10 shadow-[0_1cqw_2.4cqw_-1cqw_rgba(0,0,0,0.35)]"
    style={{ maxHeight: tall ? '100%' : '48%' }}
  />
);

export const AppGuide: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const swipe = useRef<number | null>(null);

  useEffect(() => {
    const on = () => {
      setPage(0);
      setOpen(true);
    };
    window.addEventListener(OPEN_GUIDE_EVENT, on);
    return () => window.removeEventListener(OPEN_GUIDE_EVENT, on);
  }, []);

  const go = (d: 1 | -1) => {
    setDir(d);
    setPage((p) => Math.max(0, Math.min(PAGES.length - 1, p + d)));
  };
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
      if (e.key === 'ArrowLeft') go(1); // an Arabic book: the next page is to the left
      if (e.key === 'ArrowRight') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;
  const p = PAGES[page];
  const last = page === PAGES.length - 1;

  return createPortal(
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="دليل رقيم"
      className="fixed inset-0 z-[95] bg-[#1A1917]/30 dark:bg-black/55 backdrop-blur-[2px] flex items-center justify-center px-2 py-3"
      onClick={(e) => e.target === e.currentTarget && setOpen(false)}
    >
      <div
        className="relative select-none rounded-[2.2cqw] bg-[#FBF8F1] dark:bg-[#1E1C19] shadow-[0_28px_70px_-20px_rgba(0,0,0,0.55)] overflow-hidden"
        style={{
          width: `min(96vw, calc((100dvh - 48px) * ${FRAME_W / FRAME_H}))`,
          aspectRatio: `${FRAME_W} / ${FRAME_H}`,
          containerType: 'inline-size',
        }}
        onPointerDown={(e) => (swipe.current = e.clientX)}
        onPointerUp={(e) => {
          if (swipe.current == null) return;
          const dx = e.clientX - swipe.current;
          swipe.current = null;
          if (Math.abs(dx) > 50) go(dx > 0 ? 1 : -1); // swipe right = next (Arabic book)
        }}
      >
        {/* paper: soft ruling and a spine shadow on the right */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none opacity-60 dark:opacity-20"
          style={{
            backgroundImage:
              'repeating-linear-gradient(to bottom, transparent 0 3.3cqw, rgba(19,80,27,0.08) 3.3cqw calc(3.3cqw + 1px))',
          }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-y-0 right-0 w-[4cqw] pointer-events-none"
          style={{ background: 'linear-gradient(to left, rgba(0,0,0,0.12), transparent)' }}
        />

        {/* header */}
        <div className="absolute top-[3cqw] inset-x-[5cqw] flex items-center justify-between">
          <span className="font-alexandria font-bold text-[#13501B] dark:text-[#8FC79D]" style={{ fontSize: '1.9cqw' }}>
            دليل رقيم
          </span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="إغلاق الدليل"
            className="rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center cursor-pointer hover:bg-black/10"
            style={{ width: '4cqw', height: '4cqw' }}
          >
            <X style={{ width: '2cqw', height: '2cqw' }} />
          </button>
        </div>

        {/* the page */}
        <div
          key={page}
          className={`absolute inset-x-[6cqw] top-[10cqw] bottom-[10cqw] flex ${
            p.media ? 'flex-row items-center gap-[4cqw]' : 'flex-col items-center'
          }`}
          style={{ animation: `raqim-guide-${dir === 1 ? 'next' : 'back'} 360ms cubic-bezier(0.22,1,0.36,1)` }}
        >
        <div className={`flex flex-col items-center text-center ${p.media ? 'w-[38cqw] shrink-0' : 'w-full'}`}>
          <span
            className="rounded-full bg-[#13501B]/10 dark:bg-[#8FC79D]/15 text-[#13501B] dark:text-[#8FC79D] flex items-center justify-center"
            style={{ width: '9cqw', height: '9cqw' }}
          >
            <p.Icon className="w-[4.4cqw] h-[4.4cqw]" />
          </span>
          <h2
            className="font-alexandria font-bold text-[#1A1917] dark:text-[#F3EFE6] mt-[2cqw]"
            style={{ fontSize: '3.4cqw' }}
          >
            {p.title}
          </h2>
          {p.groups && <GuideGroups groups={p.groups} narrow={!!p.media} />}
          {p.flow && <GuideFlow steps={p.flow} branch={p.branch} />}
          {p.table && <GuideTable table={p.table} />}
          <div className="mt-[2.2cqw] space-y-[1.4cqw] max-w-[70cqw]">
            {p.lines.map((l, i) => (
              <p
                key={i}
                className="font-alexandria text-[#3F3A33] dark:text-[#D9D4CA] leading-[1.75]"
                style={{ fontSize: p.media ? '1.9cqw' : '2.1cqw' }}
              >
                {l}
              </p>
            ))}
          </div>
        </div>
        {p.media && (
          // the pictures that show what the page says
          <div className="flex-1 min-w-0 h-full flex items-center justify-center gap-[1.6cqw]">
            {p.media.stack && (
              <div className="flex flex-col gap-[1.6cqw] h-full justify-center min-w-0 flex-[1.4]">
                {p.media.stack.map((src) => (
                  <GuideShot key={src} src={src} />
                ))}
              </div>
            )}
            {p.media.side && (
              <div className={`h-full flex items-center justify-center min-w-0 ${p.media.stack ? 'flex-1' : 'w-full'}`}>
                <GuideShot src={p.media.side} tall />
              </div>
            )}
          </div>
        )}
        </div>

        {/* turning the pages */}
        <div className="absolute bottom-[3.2cqw] inset-x-[5cqw] flex items-center justify-between">
          <button
            type="button"
            onClick={() => go(-1)}
            disabled={page === 0}
            aria-label="الصفحة السابقة"
            className="rounded-full flex items-center justify-center gap-[0.6cqw] px-[1.6cqw] font-alexandria text-[#3F3A33] dark:text-[#D9D4CA] cursor-pointer disabled:opacity-30 disabled:cursor-default hover:bg-black/5"
            style={{ height: '4.2cqw', fontSize: '1.6cqw' }}
          >
            <ChevronRight style={{ width: '2cqw', height: '2cqw' }} />
            السابق
          </button>
          <div className="flex items-center gap-[0.7cqw]" aria-label={`صفحة ${page + 1} من ${PAGES.length}`}>
            {PAGES.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setDir(i > page ? 1 : -1);
                  setPage(i);
                }}
                aria-label={`صفحة ${i + 1}`}
                aria-current={i === page ? 'page' : undefined}
                className={`rounded-full cursor-pointer transition-all ${i === page ? 'bg-[#13501B] dark:bg-[#8FC79D]' : 'bg-black/15 dark:bg-white/20'}`}
                style={{ width: i === page ? '2.6cqw' : '0.9cqw', height: '0.9cqw' }}
              />
            ))}
            <span className="font-alexandria text-[#7A7366] mr-[1cqw]" style={{ fontSize: '1.4cqw' }}>
              {toAr(page + 1)} / {toAr(PAGES.length)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => (last ? setOpen(false) : go(1))}
            aria-label={last ? 'إنهاء الدليل' : 'الصفحة التالية'}
            className="rounded-full flex items-center justify-center gap-[0.6cqw] px-[2cqw] font-alexandria font-semibold bg-[#13501B] text-white dark:bg-[#8FC79D] dark:text-[#141311] cursor-pointer hover:opacity-90"
            style={{ height: '4.2cqw', fontSize: '1.6cqw' }}
          >
            {last ? 'يلا نبدأ' : 'التالي'}
            {!last && <ChevronLeft style={{ width: '2cqw', height: '2cqw' }} />}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
