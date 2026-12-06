/**
 * Welcome screen (shown whenever nobody is signed in) — Lama's frame image with live controls on it.
 *   Right: the Raqim logo and sign-in with code + password.
 *   Left:  create an account (name, password, then generate the code), the pattern,
 *          a note about how data is kept, the dedication and the contact e-mail.
 *   X (and the page marks beside it) = explore without an account.
 */
import React, { useState, useEffect, useRef } from 'react';
import { RefreshCw, X } from 'lucide-react';
import {
  CloudError,
  MIN_PASSWORD_LENGTH,
  loadResetTicket,
  loginAsAdmin,
  loginWithCode,
  loginWithGoogleEmail,
  reserveCodeAccount,
} from '../../cloud/cloud';
import { markNextAccountFresh, useCloudSession } from '../../cloud/CloudSession';
import { generateRandomUserCode, normalizeCode } from '../../utils/userCodeAuth';
import { ForgotPasswordPanel } from './AccountModal';
import frameUrl from '../../assets/brand/welcome-frame.webp';

const GREEN = '#1E5A2A';
const CONTACT_EMAIL = 'Lama.alkalbi@outlook.sa';

export const DEDICATION =
  'هذا المشروع صدقةٌ جارية لي ولوالديّ ووالديهما، ولكم ولوالديكم ولكل من ساهم في نشره واستخدامه بالخير، اللهم اجعله شاهداً لنا خالصاً لوجهك الكريم، وتقبّله منّا، واجعل لنا ولوالدينا ومن نحب نصيباً من كل خيره.';

const errText = (err: unknown) => (err instanceof CloudError ? err.message : 'حدث خطأ غير متوقع، حاول مرة أخرى.');

type Page = 'library' | 'sahifa' | 'stats';

/** Lama's welcome frame (Raqim_20.png), 2674×2178 = 6.14 : 5. Controls are placed in its pixel coordinates. */
const FRAME_W = 2674;
const FRAME_H = 2178;
const box = (x0: number, y0: number, x1: number, y1: number): React.CSSProperties => ({
  left: `${(x0 / FRAME_W) * 100}%`,
  top: `${(y0 / FRAME_H) * 100}%`,
  width: `${((x1 - x0) / FRAME_W) * 100}%`,
  height: `${((y1 - y0) / FRAME_H) * 100}%`,
});

/** The three green marks beside the X: tapping one explores that page without an account. */
const MARKS: Array<{ id: Page; label: string; box: [number, number, number, number] }> = [
  { id: 'library', label: 'المكتبة', box: [2455, 45, 2540, 128] },
  { id: 'stats', label: 'مرقوم', box: [2360, 45, 2440, 128] },
  { id: 'sahifa', label: 'الصحيفة', box: [2263, 45, 2343, 128] },
];

export const WelcomeGate: React.FC<{ deviceHasData?: boolean }> = ({ deviceHasData }) => {
  const session = useCloudSession();

  // ── sign in ──
  const [loginMode, setLoginMode] = useState<'code' | 'admin' | 'forgot'>(() =>
    loadResetTicket() ? 'forgot' : 'code'
  );
  const [code, setCode] = useState('');
  const [adminName, setAdminName] = useState('');
  const [password, setPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // ── create ──
  const [name, setName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPassword2, setNewPassword2] = useState('');
  const [offeredCode, setOfferedCode] = useState<string | null>(null);
  const [createBusy, setCreateBusy] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [reservedCode, setReservedCode] = useState<string | null>(null);
  const [emailCopied, setEmailCopied] = useState(false);

  const [intro,setIntro]=useState(false);
  const [slide,setSlide]=useState(0);
  const [visitedLast,setVisitedLast]=useState(false);
  const [tip,setTip]=useState(false);
  const touch=useRef(0);
  const pendingPage=useRef<Page|undefined>(undefined);
  useEffect(()=>{if(!intro||slide===2)return;const timer=window.setTimeout(()=>setSlide(s=>Math.min(2,s+1)),8000);return()=>clearTimeout(timer)},[intro,slide]);
  useEffect(()=>{if(slide===2)setVisitedLast(true)},[slide]);
  const pages=[{title:'رقيم RAQIM',sections:[['تصنيف الخطط','ختم القرآن • التحصين • الاستغفار'],['تحليل السلوك والتنبؤ','تحليل نمط النشاط الزمني • نقاط ذروة النشاط والانقطاع • مؤشرات الالتزام والاتزان • مناطق النمو والتراجع'],['التسجيل التلقائي','المنجز والمتبقي نسبة وعدداً • متوسط مدة قراءة الصفحة • متوسط القراءة اليومية • سجل النشاط الزمني الكامل']]},{title:'تصنيف الاستيراد والتحقق',sections:[['الاستيراد الذكي','رفع لقطات الشاشة وتحويلها إلى نصوص مصنفة: دعاء، آية، سورة، ذكر، ملاحظات'],['التحقق','المراجع البحثية والمطابقة مع القرآن والربط بالمحتوى السمعي للقراء'],['آية فلو — تحفيز الذاكرة الصوتية','التكرار بصوت قارئ محدد • كل كرة بصوت قارئ مختلف • كل آية بصوت قارئ مختلف']]},{title:'رقيم RAQIM',sections:[['المفكرة الرقمية','المخطط الزمني للمهام • مخطط جانت • التقويم الرقمي'],['قرآن','سبحة • آية فلو • الراصد الصوتي للقراءة والذكر • المكتبة الصوتية للقرآن'],['أدوات رقيم','الملاحظات • البطاقات • الملصقات • السبورة • المشاركة والتفاعل • إدارة الخصوصية • الرسم']]}];
  if(intro||tip)return <div dir="rtl" role="dialog" aria-modal="true" className="fixed inset-0 z-[90] bg-white text-black flex flex-col items-center justify-center p-6">{tip?<><h2 className="text-2xl font-bold">نصيحة</h2><p className="my-5 text-center">ضع رقيم على الشاشة الرئيسية حتى لا تواجه مشاكل في وضع ملء الشاشة.</p><button className="rounded bg-[#1E5A2A] text-white p-3" onClick={()=>{setTip(false);if(pendingPage.current)window.dispatchEvent(new CustomEvent('raqim:go',{detail:pendingPage.current}))}}>متابعة إلى رقيم</button></>:<><div className="w-full max-w-5xl flex-1 flex flex-col justify-center overflow-y-auto" onTouchStart={e=>{touch.current=e.touches[0].clientX}} onTouchEnd={e=>{const d=e.changedTouches[0].clientX-touch.current;if(Math.abs(d)>35)setSlide(s=>Math.max(0,Math.min(2,s+(d>0?1:-1))))}}><h1 className="text-4xl font-bold mb-10">{pages[slide].title}</h1><div className="grid grid-cols-1 md:grid-cols-3 gap-8">{pages[slide].sections.map(([h,t])=><section key={h}><h2 className="font-bold text-xl mb-3">{h}</h2><p>{t}</p></section>)}</div></div>{visitedLast&&<button className="absolute top-4 right-4 text-red-700" aria-label="إغلاق التعريف" onClick={()=>{setIntro(false);setTip(true)}}><X/></button>}<div className="flex items-center gap-5 p-4"><button disabled={slide===0} onClick={()=>setSlide(s=>s-1)}>السابق</button>{pages.map((_,i)=><button key={i} aria-label={`صفحة ${i+1}`} onClick={()=>setSlide(i)} className={`w-3 h-3 rounded-full ${slide===i?'bg-black':'bg-gray-300'}`}/>)}<button disabled={slide===2} onClick={()=>setSlide(s=>s+1)}>التالي</button></div></>}</div>;
  if (!session.configured || !session.authReady || session.user || session.guest) return null;

  const explore = (page?: Page) => {
    pendingPage.current=page;
    setIntro(true);
    session.setGuest(true);
  };

  const submitLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginBusy(true);
    try {
      if (loginMode === 'admin') {
        await loginAsAdmin(adminName, password);
        await session.refreshProfile();
      } else {
        await loginWithCode(code, password);
      }
      setIntro(true);
      setPassword('');
    } catch (err) {
      setIntro(false);
      setLoginError(errText(err));
    } finally {
      setLoginBusy(false);
    }
  };

  const createAccount = async () => {
    setCreateError(null);
    if (name.trim().length < 2) return setCreateError('اكتب اسمك (حرفان على الأقل).');
    if (newPassword.length < MIN_PASSWORD_LENGTH)
      return setCreateError(`الرقم السري ${MIN_PASSWORD_LENGTH} خانات على الأقل.`);
    if (newPassword !== newPassword2) return setCreateError('الرقمان السريان غير متطابقين.');
    if (!offeredCode) return setCreateError('انقر لتوليد الكود أولًا.');
    setCreateBusy(true);
    try {
      // A newcomer starts clean (plus the basic plans and the public library).
      setIntro(true);
      markNextAccountFresh();
      const prof = await reserveCodeAccount({ name, password: newPassword, preferredCode: offeredCode });
      setReservedCode(prof.code);
      await session.refreshProfile();
    } catch (err) {
      setIntro(false);
      setCreateError(errText(err));
    } finally {
      setCreateBusy(false);
    }
  };

  const field =
    'absolute rounded-full bg-[#F1F1F0] border-0 text-[#1A1917] placeholder:text-[#A5A29D] focus:outline-none focus:ring-2 focus:ring-[#1E5A2A]/40';
  const fieldText = { fontSize: '1.55cqw', paddingInline: '2.2cqw' } as React.CSSProperties;

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="الدخول إلى رقيم"
      className="fixed inset-0 z-[80] bg-[#1A1917]/[0.12] dark:bg-black/40 overflow-y-auto"
    >
      {/* The sahifa stays visible behind; the welcome is Lama's frame image with live controls on it */}
      <div className="min-h-full flex flex-col items-center justify-center px-2 py-3">
        <div
          className="relative select-none"
          style={{
            width: `min(96vw, calc((100dvh - 48px) * ${FRAME_W / FRAME_H}))`,
            aspectRatio: `${FRAME_W} / ${FRAME_H}`,
            containerType: 'inline-size',
          }}
        >
          <img
            src={frameUrl}
            alt=""
            draggable={false}
            className="absolute inset-0 w-full h-full pointer-events-none"
            style={{ filter: 'drop-shadow(0 18px 40px rgba(0,0,0,0.25))' }}
          />

          {/* X and the page marks — explore without an account */}
          <button
            type="button"
            onClick={() => explore()}
            aria-label="إغلاق — الاستكشاف بدون حساب"
            title="الاستكشاف بدون حساب"
            className="absolute rounded-md hover:bg-black/5 cursor-pointer"
            style={box(2555, 45, 2625, 130)}
          />
          {MARKS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => explore(m.id)}
              aria-label={`استكشاف ${m.label} بدون حساب`}
              title={m.label}
              className="absolute rounded-md hover:bg-[#1E5A2A]/10 cursor-pointer"
              style={box(...m.box)}
            />
          ))}
          {/* the X inside the note */}
          <button
            type="button"
            onClick={() => explore()}
            aria-label="الاستكشاف بدون حساب"
            className="absolute rounded hover:bg-black/5 cursor-pointer"
            style={box(1088, 1722, 1145, 1772)}
          />

          {/* Lama's e-mail: tap to copy */}
          <button
            type="button"
            onClick={() => {
              const done = () => {
                setEmailCopied(true);
                window.setTimeout(() => setEmailCopied(false), 1800);
              };
              navigator.clipboard?.writeText(CONTACT_EMAIL).then(done, () => {
                const t = document.createElement('textarea');
                t.value = CONTACT_EMAIL;
                document.body.appendChild(t);
                t.select();
                try {
                  document.execCommand('copy');
                  done();
                } finally {
                  t.remove();
                }
              });
            }}
            aria-label={`نسخ البريد ${CONTACT_EMAIL}`}
            title="انقر للنسخ"
            className="absolute rounded hover:bg-black/5 cursor-copy"
            style={box(125, 2078, 470, 2136)}
          >
            {emailCopied && (
              <span
                className="absolute left-full top-1/2 -translate-y-1/2 ml-2 whitespace-nowrap rounded-full bg-[#1E5A2A] text-white px-2 py-0.5"
                style={{ fontSize: '0.9cqw' }}
              >
                تم النسخ ✓
              </span>
            )}
          </button>

          {/* ───────── Create an account (left) ───────── */}
          <span
            className="absolute flex items-center justify-center text-white font-alexandria font-semibold pointer-events-none"
            style={{ ...box(807, 331, 1162, 398), fontSize: '1.55cqw' }}
          >
            أنشئ حساب
          </span>

          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            placeholder="الأسم"
            aria-label="الاسم"
            className={`${field} text-right`}
            style={{ ...box(111, 444, 1152, 547), ...fieldText }}
          />
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="ادخل الرقم السري"
            autoComplete="new-password"
            aria-label="الرقم السري"
            className={`${field} text-right`}
            style={{ ...box(111, 568, 1152, 671), ...fieldText }}
          />
          <input
            type="password"
            value={newPassword2}
            onChange={(e) => setNewPassword2(e.target.value)}
            placeholder="تأكيد الرقم السري"
            autoComplete="new-password"
            aria-label="تأكيد الرقم السري"
            className={`${field} text-right`}
            style={{ ...box(111, 703, 1156, 806), ...fieldText }}
          />

          {offeredCode ? (
            <div
              className="absolute rounded-full bg-[#F1F1F0] flex items-center justify-between text-[#1E5A2A]"
              style={{ ...box(118, 840, 1156, 943), paddingInline: '0.7cqw 2.2cqw' }}
            >
              <span dir="ltr" className="font-mono font-bold" style={{ fontSize: '1.8cqw', letterSpacing: '0.35em' }}>
                {offeredCode}
              </span>
              <span className="flex items-center" style={{ gap: '0.6cqw' }}>
                <button
                  type="button"
                  onClick={() => setOfferedCode(generateRandomUserCode())}
                  aria-label="توليد كود آخر"
                  title="كود آخر"
                  className="rounded-full flex items-center justify-center hover:bg-black/5 cursor-pointer"
                  style={{ width: '3cqw', height: '3cqw' }}
                >
                  <RefreshCw style={{ width: '1.4cqw', height: '1.4cqw' }} />
                </button>
                <button
                  type="button"
                  onClick={() => void createAccount()}
                  disabled={createBusy}
                  className="rounded-full text-white font-alexandria font-semibold disabled:opacity-50 cursor-pointer hover:opacity-90"
                  style={{ backgroundColor: GREEN, fontSize: '1.15cqw', height: '2.8cqw', paddingInline: '1.6cqw' }}
                >
                  {createBusy ? 'لحظة…' : 'أنشئ الحساب'}
                </button>
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setOfferedCode(generateRandomUserCode())}
              aria-label="أنقر لتوليد الكود"
              className="absolute rounded-full hover:bg-[#1E5A2A]/[0.04] cursor-pointer"
              style={box(118, 840, 1156, 943)}
            />
          )}
          {createError && (
            <p className="absolute text-[#8E2F3C] text-right" style={{ ...box(118, 952, 1156, 1000), fontSize: '1.2cqw' }}>
              {createError}
            </p>
          )}

          {reservedCode && (
            <div
              className="absolute bg-white flex flex-col justify-center text-right"
              style={{ ...box(95, 320, 1175, 1000), gap: '1.2cqw' }}
            >
              <p className="font-alexandria font-semibold text-[#1A1917]" style={{ fontSize: '1.5cqw' }}>
                تم إنشاء حسابك، وهذا كودك:
              </p>
              <div
                dir="ltr"
                className="rounded-full bg-[#F1F1F0] flex items-center justify-center font-mono font-bold text-[#1E5A2A]"
                style={{ height: '4.4cqw', fontSize: '2.4cqw', letterSpacing: '0.35em' }}
              >
                {reservedCode}
              </div>
              <p className="text-[#7A3A12]" style={{ fontSize: '1.15cqw' }}>
                احفظ الكود والرقم السري. لا توجد وسيلة استرجاع إلا بإضافة «مرجع استرجاع» من حسابك.
              </p>
            </div>
          )}

          {/* ───────── Sign in (right) ───────── */}
          {loginMode === 'forgot' ? (
            <div
              className="absolute bg-white overflow-y-auto text-[#1A1917]"
              style={box(1420, 1180, 2560, 2140)}
            >
              <ForgotPasswordPanel initialCode={code} onDone={() => setLoginMode('code')} />
              <button
                type="button"
                onClick={() => setLoginMode('code')}
                className="mt-2 text-[11px] text-[#8A8378] hover:underline cursor-pointer"
              >
                رجوع لتسجيل الدخول
              </button>
            </div>
          ) : (
            <form onSubmit={submitLogin}>
              {loginMode === 'admin' ? (
                <input
                  dir="ltr"
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  placeholder="admin"
                  autoComplete="username"
                  aria-label="اسم دخول المشرفة"
                  className={`${field} text-center`}
                  style={{ ...box(1449, 1644, 2521, 1761), ...fieldText }}
                />
              ) : (
                <input
                  value={code}
                  onChange={(e) => setCode(normalizeCode(e.target.value).slice(0, 7))}
                  placeholder="أدخل الكود الخاص بك"
                  autoComplete="username"
                  aria-label="الكود"
                  className={`${field} text-center tracking-[0.25em] placeholder:tracking-normal`}
                  style={{ ...box(1449, 1644, 2521, 1761), ...fieldText }}
                />
              )}
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="ادخل الرقم السري"
                autoComplete="current-password"
                aria-label="الرقم السري"
                className={`${field} text-center`}
                style={{ ...box(1449, 1791, 2521, 1921), ...fieldText }}
              />
              <button
                type="submit"
                disabled={loginBusy}
                className="absolute rounded-full flex items-center justify-center text-[#1E5A2A] font-alexandria font-semibold hover:bg-[#1E5A2A]/5 disabled:opacity-50 cursor-pointer"
                style={{ ...box(2161, 1953, 2503, 2069), fontSize: '1.75cqw' }}
              >
                {loginBusy ? 'لحظة…' : 'تسجيل الدخول'}
              </button>
              <div
                className="absolute flex flex-col items-start justify-center text-right"
                style={{ ...box(1449, 1950, 2130, 2120), gap: '0.4cqw' }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setLoginMode('forgot');
                    setLoginError(null);
                  }}
                  className="text-[#8A8378] hover:underline cursor-pointer"
                  style={{ fontSize: '1.3cqw' }}
                >
                  نسيت الرقم السري؟
                </button>
                {loginError && (
                  <p className="text-[#8E2F3C]" style={{ fontSize: '1.3cqw' }}>
                    {loginError}
                  </p>
                )}
              </div>
            </form>
          )}
        </div>

        {/* Small, in English, right under the white frame */}
        <div
          className="flex items-center justify-between pt-1.5"
          style={{ width: `min(96vw, calc((100dvh - 48px) * ${FRAME_W / FRAME_H}))` }}
        >
          <button
            type="button"
            dir="ltr"
            onClick={() => {
              setLoginMode(loginMode === 'admin' ? 'code' : 'admin');
              setLoginError(null);
            }}
            className="px-3 text-[11px] text-[#3F3A33] dark:text-[#D9D4CA] hover:underline cursor-pointer"
          >
            {loginMode === 'admin' ? 'Sign in with a code' : 'Sign in as admin'}
          </button>
          <button type="button" style={{...box(1730,1900,2450,2010),fontSize:'1.4cqw'}} className="absolute rounded-full border bg-white text-[#1E5A2A] font-bold" disabled={loginBusy} onClick={async()=>{setLoginError(null);setLoginBusy(true);try{await loginWithGoogleEmail()}catch{setLoginError('تعذر الدخول بـ Google. اربطي بريدك من الحساب أولاً.');setLoginBusy(false)}}}>الدخول ببريد Google المرتبط</button>
          {deviceHasData && (
            <p className="px-3 text-[11px] text-[#7A3A12] dark:text-[#E2B985]">
              على هذا الجهاز بيانات سابقة. إذا كانت لك فادخل بحسابك لتُحفظ فيه.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
