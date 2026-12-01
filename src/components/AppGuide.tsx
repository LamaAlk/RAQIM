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
  Waves,
  X,
} from 'lucide-react';

export const OPEN_GUIDE_EVENT = 'raqim:open-guide';
export const openGuide = () => window.dispatchEvent(new Event(OPEN_GUIDE_EVENT));

/** Same frame as the welcome screen (2674 × 2178). */
const FRAME_W = 2674;
const FRAME_H = 2178;

/** Pictures beside a page: `stack` lie one over the other, `side` stands next to them. */
type GuideMedia = { stack?: string[]; side?: string };
/** A written chat: she is on the right, Raqim on the left. */
type ChatLine = { who: 'me' | 'raqim'; text: string };
type GuidePage = {
  title: string;
  Icon: React.ComponentType<{ className?: string }>;
  lines: string[];
  media?: GuideMedia;
  chat?: ChatLine[];
};
// the pictures are built into the page itself (one file), so they show on every copy of the site
import shotAyahFlow from '../assets/guide/ayah-flow.jpg';
import shotVoiceMemory from '../assets/guide/voice-memory.jpg';
import shotFlow from '../assets/guide/flow.jpg';
import shotDuasWindow from '../assets/guide/duas-window.jpg';
import artVoiceMisbaha from '../assets/guide/voice-misbaha.svg';
import artRaqim from '../assets/guide/raqim-character.svg';
import artGirl from '../assets/guide/girl-avatar.svg';
import artProjectManager from '../assets/guide/project-manager.svg';
const SHOTS: Record<string, string> = {
  'ayah-flow.jpg': shotAyahFlow,
  'voice-memory.jpg': shotVoiceMemory,
  'flow.jpg': shotFlow,
  'duas-window.jpg': shotDuasWindow,
  'voice-misbaha.svg': artVoiceMisbaha,
  'raqim-character.svg': artRaqim,
  'project-manager.svg': artProjectManager,
};
const img = (name: string) => SHOTS[name];

const PAGES: GuidePage[] = [
  {
    title: 'رقيم ومرقوم',
    Icon: Sparkles,
    lines: [
      'كلمتين من القرآن: «أَصْحَابَ الْكَهْفِ وَالرَّقِيمِ»، و«كِتَابٌ مَّرْقُومٌ».',
      'وأصلهم من «رقم»: مثل ما الجريح هو المجروح، الرقيم هو المرقوم — المكتوب الثابت.',
      'وشخصية رقيم من المخطوطة نفسها: القاف راسه ونقطتيها عيونه، والراء يده، والميم قلمه اللي يسجّل فيه.',
      'محاسب بلا مشاعر: نظرته ما تكترث، ويقول لك المعلومة المبهرة بنبرة وحدة — متعوّد على الإبهار.',
    ],
    media: { side: img('raqim-character.svg') },
  },
  {
    title: 'لوحك المرقوم',
    Icon: BarChart3,
    lines: [
      'زي مدير المشاريع اللي صار يشوف كل شي من خلف نظارته أرقام: كل شي رمادي إلا صفحة رقيم.',
      'رقيم يعكس يومك في لوح مرقوم: التزامك، وتسارعك، وتباطؤك.',
      'أنت هنا ما توثّق عشان تثبت لأحد؛ أنت توثّق عشان تثبت لنفسك، وترتّب أفكارك.',
    ],
    media: { side: img('project-manager.svg') },
  },
  {
    title: 'وين وقفت أمس؟',
    Icon: Clock,
    lines: [],
    chat: [
      { who: 'me', text: 'طيب… أوه! نسيت أكتب وين وقفت أمس' },
      { who: 'raqim', text: 'مسجّل. وقفتِ الأحد، ٤:٥٩ العصر. مدة القراءة ٤٨ دقيقة.' },
    ],
  },
  {
    title: 'الأرقام تكسر الوهم',
    Icon: Hourglass,
    lines: [],
    chat: [
      { who: 'me', text: 'طيب لو كل يوم أقرأ زي أمس متـ…' },
      { who: 'raqim', text: 'إنتِ مو كل يوم تقرين زي أمس. حسب السجل: تقرين أكثر بعشر دقايق. أوقاتك الفجر والعصر. الإجمالي ساعة في اليوم.' },
      { who: 'me', text: 'يعني أختم القرآن بشهر؟ أقدر؟' },
      { who: 'raqim', text: 'لا. الختمة ١٦ ساعة. على معدلك: أسبوعين، بالراحة.' },
      { who: 'raqim', text: 'ملاحظة: قراءتك تثقل عادةً في آيات من الجزء ١٢ و١٧. فيه تحسّن. إذا تبين أكثر، بحطها لك في توصيات الاستماع.' },
    ],
  },
  {
    title: 'آية فلو والذاكرة الصوتية',
    Icon: Waves,
    lines: [
      'رتّب الآيات في مسار تختاره، واختر عدد الكرات وشغّل — والآيات تمشي قدامك.',
      'وخلّ كل كرة أو كل آية بصوت قارئ: تسمع وتشوف في نفس الوقت، فيثبت الحفظ أسرع.',
    ],
    media: { stack: [img('ayah-flow.jpg'), img('voice-memory.jpg')], side: img('flow.jpg') },
  },
  {
    title: 'آياتك وأدعيتك من الصور',
    Icon: Images,
    lines: [
      'عندك لقطات شاشة لآيات أو أدعية؟ أضفها من النافذة كصور.',
      'حدّد عشر صور دفعة وحدة، ورقيم يحوّلها لك نص تقدر تقرأه وترتّبه.',
    ],
    media: { side: img('duas-window.jpg') },
  },
  {
    title: 'خطة التحصين',
    Icon: ShieldCheck,
    lines: [
      'عندك لقطة شاشة لخطة تحصين؟ حطها كصورة.',
      'رقيم يقرأ الصورة، ويربط الآيات بالقرآن في بطاقة، والأدعية في بطاقة، ويحطهم لك في مسار جاهز.',
    ],
  },
  {
    title: 'المسبحة الصوتية',
    Icon: AudioLines,
    lines: [
      'يدك مشغولة بغرزة صوف أو بشغل بيتك؟ استغفر بصوتك، ورقيم يسجّل ويعدّ عنك.',
      'تحت التدريب — وكل ما استخدمتها صارت تسمعك أحسن.',
    ],
    media: { side: img('voice-misbaha.svg') },
  },
  {
    title: 'دفترك يحفظ أيامك',
    Icon: NotebookPen,
    lines: [],
    chat: [
      { who: 'me', text: 'ليش دفتر الشهر اللي فات عشر صفحات بس!' },
      { who: 'raqim', text: 'يمكن لأنك ما عشتيه. تصحين وتنامين.' },
      { who: 'raqim', text: 'كل صفحة في الدفتر تساوي ساعتين. كيف تحتفظين بالذكريات إذا ما دوّنتيها؟' },
    ],
  },
  {
    title: 'ابدأ الحين',
    Icon: KeyRound,
    lines: [
      'جرّب بدون حساب، ولما تبي تحفظ احجز كودك باسمك وكلمة سر.',
      'إحصاءاتك خاصة فيك، وما يطلع شي لأحد إلا إذا اخترت تشاركه.',
      'رقيم صدقة جارية — لا تنسونا من دعائكم.',
    ],
  },
];

const toAr = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);

/** A written chat between her (right) and Raqim (left), each line a bubble. */
const GuideChat: React.FC<{ lines: ChatLine[] }> = ({ lines }) => (
  <div className="mt-[2cqw] w-[72cqw] flex flex-col gap-[1.1cqw]" dir="rtl">
    {lines.map((l, i) => {
      const me = l.who === 'me';
      const first = i === 0 || lines[i - 1].who !== l.who;
      return (
        <div key={i} className={`flex items-end gap-[1cqw] ${me ? 'flex-row' : 'flex-row-reverse'}`}>
          <span className="shrink-0 flex items-end justify-center" style={{ width: me ? '5cqw' : '6cqw' }}>
            {first &&
              (me ? (
                <img src={artGirl} alt="" className="w-[5cqw] h-[5cqw]" draggable={false} />
              ) : (
                <img src={artRaqim} alt="رقيم" className="w-[6cqw] h-auto" draggable={false} />
              ))}
          </span>
          <p
            className={`font-alexandria leading-[1.65] text-right max-w-[52cqw] px-[1.8cqw] py-[1cqw] ${
              me
                ? 'bg-[#E9E2D2] dark:bg-[#3A352F] text-[#1A1917] dark:text-[#F3EFE6] rounded-[2cqw] rounded-tr-[0.5cqw]'
                : 'bg-white dark:bg-[#141311] border border-[#13501B]/20 text-[#1A1917] dark:text-[#F3EFE6] rounded-[2cqw] rounded-tl-[0.5cqw]'
            }`}
            style={{ fontSize: '1.75cqw', marginLeft: me ? 'auto' : undefined, marginRight: me ? undefined : 'auto' }}
          >
            {l.text}
          </p>
        </div>
      );
    })}
  </div>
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
          {p.chat && <GuideChat lines={p.chat} />}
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
