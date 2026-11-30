/**
 * «دليل رقيم»: a ten-page booklet that explains the app, the same size as the welcome frame.
 * Opens from above the welcome frame and from the book button at the end of the top bar.
 * Turn pages with the arrows, a swipe, or the keyboard (← next, → back, Esc closes).
 */
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  KeyRound,
  Library,
  Layers,
  LayoutPanelTop,
  NotebookPen,
  Sparkles,
  X,
} from 'lucide-react';

export const OPEN_GUIDE_EVENT = 'raqim:open-guide';
export const openGuide = () => window.dispatchEvent(new Event(OPEN_GUIDE_EVENT));

/** Same frame as the welcome screen (2674 × 2178). */
const FRAME_W = 2674;
const FRAME_H = 2178;

type GuidePage = { title: string; Icon: React.ComponentType<{ className?: string }>; lines: string[] };

const PAGES: GuidePage[] = [
  {
    title: 'أهلاً في رقيم',
    Icon: Sparkles,
    lines: [
      'رقيم دفترك الرقمي: تخططين يومك، وتكتبين، وتذكرين الله في مكان واحد.',
      'فيه ثلاث صفحات: «الصحيفة» ليومك ودفترك، و«المكتبة» للقرآن والذكر، و«مرقوم» لسجل إنجازك.',
      'كل شي فيه خاص فيك إلا اللي تختارين تشاركينه.',
    ],
  },
  {
    title: 'الدخول والحساب',
    Icon: KeyRound,
    lines: [
      'تقدرين تتجولين بدون حساب: اضغطي ✕ أو إحدى العلامات الخضراء في شاشة البداية.',
      'للحساب: يطلع لك كود من سبع خانات، تحجزينه باسمك وكلمة سر تختارينها.',
      'لو نسيتي كلمة السر، شخص تثقين فيه (جهة الاسترجاع) يوافق على تغييرها. الكود نفسه ما يسترجع، فاحفظيه.',
    ],
  },
  {
    title: 'الشريط العلوي',
    Icon: LayoutPanelTop,
    lines: [
      'أوله اسم الصفحة اللي أنتي فيها، بعدها علامات الصفحات الثلاث، وبعدها أهم أقسام الصفحة.',
      'في آخره زرين: ملء الشاشة، والتراجع عن آخر تغيير (أو Ctrl+Z).',
    ],
  },
  {
    title: 'الصحيفة',
    Icon: LayoutPanelTop,
    lines: [
      'فيها التقويم والدفتر، واللوح الزمني على اليمين لساعات يومك.',
      'سهم في طرف اللوح الزمني يطويه ويرجعه، والقلم جنب أيقونة الدفتر يعدّل عنوانه.',
      'اسحبي الطاولة يمين ويسار تشوفين جزأها الثاني، وفيه ثلاث كتب.',
    ],
  },
  {
    title: 'الدفتر',
    Icon: NotebookPen,
    lines: [
      'اكتبي في صفحاته، وقلّبيها، وضيفي صفحات لين ١٠٠ صفحة.',
      'شريط «الخطط» الأحمر: نقرة تقول لك اسمه، وسحبة لفوق تفتح صفحات الخطط داخل الدفتر — الخطط يمين ومهامها يسار.',
    ],
  },
  {
    title: 'الأشرطة والأقسام',
    Icon: Bookmark,
    lines: [
      'من «الأشرطة» ضيفي شريط لكل قسم: اسمه، ومن صفحة كم إلى كم، وصورته (تنشال خلفيتها لحالها).',
      'غيّري لونه وعمقه ولمعته وحجمه ومكانه، واختاري وين يطلع جسمه: على الغلاف، أو الغلاف وأول صفحة، أو كل صفحات القسم.',
      'برا قسمه يطلع رأسه بس. اسحبي الرأس لفوق ينفتح القسم.',
    ],
  },
  {
    title: 'الدوائر',
    Icon: CircleDot,
    lines: [
      '«أدوات»: نص، وصور، وستيكرات، ومهام، ورسم.',
      '«الإعدادات»: الخامات، والأشرطة، وملف الخامات، وتصفير التصميم.',
      '«المكتبة»: تحفظين فيها شكل دفتر كامل، أو دفتر، أو صفحة، أو ستيكرات، وتطبقينه بضغطة.',
      'اسحبي أي دائرة لتحركينها، وتصغر في الزاوية لما تروحين للكتب.',
    ],
  },
  {
    title: 'الخامات',
    Icon: Layers,
    lines: [
      'لوحة «الخامات» فيها الدفتر واللوح الزمني ولوح التقويم: لكل واحد غلاف وورق، ولكل منهم صورة وملمس.',
      'غيّري طريقة العرض والحجم، ودوّري الصورة، و«مسح» يرجع الصف للأصل.',
      '«ملف الخامات»: اسحبي صورة أو ملمس أو طبقة شفافة (مخطط، منقّط، مربعات) على أي مكان. وبـ«+» تكبّرين المكتبة بصورك.',
    ],
  },
  {
    title: 'الكتب على الطاولة',
    Icon: BookOpen,
    lines: [
      'ثلاث كتب: مربّع، وطولي، وعرضي. اسحبي اللي فوق على جنب ينزل تحت الكومة.',
      'ضغطتين تفتح الكتاب في مكانه: الطولي يفتح لفوق، والعرضي والمربع لليسار.',
      'كل كتاب له خامته، وتقدرين تكتبين في صفحاته.',
    ],
  },
  {
    title: 'المكتبة ومرقوم',
    Icon: Library,
    lines: [
      '«المكتبة»: الآيات، والقرآن، والمسبحة، والأذكار — و«القرآن بصوتك» و«المسبحة الصوتية» تجريبيات.',
      '«مرقوم»: سجل إنجازك وإحصاءاتك، وتبقى خاصة فيك دائماً.',
      'رقيم صدقة جارية — لا تنسونا من دعائكم.',
    ],
  },
];

const toAr = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);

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
          className="absolute inset-x-[7cqw] top-[11cqw] bottom-[11cqw] flex flex-col items-center text-center"
          style={{ animation: `raqim-guide-${dir === 1 ? 'next' : 'back'} 360ms cubic-bezier(0.22,1,0.36,1)` }}
        >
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
          <div className="mt-[2.2cqw] space-y-[1.4cqw] max-w-[70cqw]">
            {p.lines.map((l, i) => (
              <p
                key={i}
                className="font-alexandria text-[#3F3A33] dark:text-[#D9D4CA] leading-[1.75]"
                style={{ fontSize: '1.85cqw' }}
              >
                {l}
              </p>
            ))}
          </div>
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
