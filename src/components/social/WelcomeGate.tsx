/**
 * Welcome screen (shown whenever nobody is signed in).
 *   Right: the Raqim logo and sign-in with code + password.
 *   Left:  create an account (name, password, then generate the code), the pattern,
 *          a note about how data is kept, the dedication and the contact e-mail.
 *   X (and the page marks beside it) = explore without an account.
 */
import React, { useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import {
  CloudError,
  MIN_PASSWORD_LENGTH,
  loadResetTicket,
  loginAsAdmin,
  loginWithCode,
  reserveCodeAccount,
} from '../../cloud/cloud';
import { markNextAccountFresh, useCloudSession } from '../../cloud/CloudSession';
import { generateRandomUserCode, normalizeCode } from '../../utils/userCodeAuth';
import { ForgotPasswordPanel } from './AccountModal';
import { RaqimLogo, RaqimMarks, RaqimPattern } from './BrandArt';

const GREEN = '#1E5A2A';

export const DEDICATION =
  'هذا المشروع صدقةٌ جارية لي ولوالديّ ووالديهما، ولكم ولوالديكم ولكل من ساهم في نشره واستخدامه بالخير، اللهم اجعله شاهداً لنا خالصاً لوجهك الكريم، وتقبّله منّا، واجعل لنا ولوالدينا ومن نحب نصيباً من كل خيره.';

const errText = (err: unknown) => (err instanceof CloudError ? err.message : 'حدث خطأ غير متوقع، حاول مرة أخرى.');

const inputClass =
  'w-full h-10 px-6 rounded-full bg-[#F1F1F0] dark:bg-[#24211D] border-0 text-sm text-right text-[#1A1917] dark:text-[#F3EFE6] placeholder:text-[#A5A29D] dark:placeholder:text-[#7A746B] focus:outline-none focus:ring-2 focus:ring-[#1E5A2A]/40';

type Page = 'library' | 'sahifa' | 'stats';

/** Small page marks (library / stats / sahifa) — tapping one explores that page without an account. */
const PageMarks: React.FC<{ onGo: (page: Page) => void }> = ({ onGo }) => {
  const items: Array<{ id: Page; label: string; bars: React.ReactNode }> = [
    {
      id: 'library',
      label: 'المكتبة',
      bars: (
        <svg viewBox="0 0 24 24" className="w-6 h-6" fill="currentColor" aria-hidden="true">
          <rect x="15.5" y="4" width="3.2" height="16" rx="1" />
          <rect x="10.5" y="4" width="3.2" height="16" rx="1" />
          <rect x="4.2" y="4.3" width="3.2" height="16" rx="1" transform="rotate(14 5.8 12.3)" />
        </svg>
      ),
    },
    {
      id: 'stats',
      label: 'مرقوم',
      bars: (
        <svg viewBox="0 0 24 24" className="w-6 h-6" fill="currentColor" aria-hidden="true">
          <rect x="16" y="3" width="3.2" height="17" rx="1" />
          <rect x="10.5" y="8" width="3.2" height="12" rx="1" />
          <rect x="5" y="14" width="3.2" height="6" rx="1" />
        </svg>
      ),
    },
    {
      id: 'sahifa',
      label: 'الصحيفة',
      bars: (
        <svg viewBox="0 0 24 24" className="w-6 h-6" fill="currentColor" aria-hidden="true">
          <rect x="16.5" y="3" width="3.2" height="11" rx="1" />
          <rect x="10.5" y="8" width="3.2" height="13" rx="1" />
          <rect x="4.5" y="5" width="3.2" height="10" rx="1" />
        </svg>
      ),
    },
  ];
  return (
    <div className="flex items-center gap-4 text-[#1E5A2A] dark:text-[#8FC79D]">
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          onClick={() => onGo(it.id)}
          aria-label={`استكشاف ${it.label} بدون حساب`}
          title={it.label}
          className="hover:opacity-75 cursor-pointer"
        >
          {it.bars}
        </button>
      ))}
    </div>
  );
};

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

  if (!session.configured || !session.authReady || session.user || session.guest) return null;

  const explore = (page?: Page) => {
    session.setGuest(true);
    if (page) window.dispatchEvent(new CustomEvent('raqim:go', { detail: page }));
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
      setPassword('');
    } catch (err) {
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
      markNextAccountFresh();
      const prof = await reserveCodeAccount({ name, password: newPassword, preferredCode: offeredCode });
      setReservedCode(prof.code);
      await session.refreshProfile();
    } catch (err) {
      setCreateError(errText(err));
    } finally {
      setCreateBusy(false);
    }
  };

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="الدخول إلى رقيم"
      className="fixed inset-0 z-[80] bg-[#1A1917]/[0.12] dark:bg-black/40 overflow-y-auto text-[#1A1917] dark:text-[#F3EFE6]"
    >
      {/* The sahifa stays visible behind; the welcome lives in a white frame */}
      <div className="min-h-full flex flex-col items-center justify-center px-3 py-3">
      <div className="w-full max-w-[980px] rounded-[22px] bg-white dark:bg-[#141311] shadow-[0_24px_70px_-20px_rgba(0,0,0,0.35)] ring-1 ring-black/5 dark:ring-white/10">
      {/* Top: X and the page marks — explore without an account */}
      <div className="flex items-center gap-5 px-5 pt-4 pb-1">
        <button
          type="button"
          onClick={() => explore()}
          aria-label="إغلاق — الاستكشاف بدون حساب"
          title="الاستكشاف بدون حساب"
          className="hover:opacity-70 cursor-pointer"
        >
          <X className="w-6 h-6" strokeWidth={2.2} />
        </button>
        <PageMarks onGo={explore} />
      </div>

      <div className="px-6 sm:px-10 pb-5 grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-0">
        {/* ─────────────── Right: logo + sign in ─────────────── */}
        <section aria-label="تسجيل الدخول" className="md:pl-12 flex flex-col items-center">
          <RaqimLogo className="w-36 sm:w-44 aspect-[1260/927] mt-1 text-[#111111] dark:text-[#F3EFE6]" />
          <RaqimMarks className="w-36 sm:w-44 aspect-[909/234] mt-6 text-[#111111] dark:text-[#F3EFE6]" />

          <div className="w-full max-w-sm mt-8 space-y-3">
            {loginMode === 'forgot' ? (
              <ForgotPasswordPanel initialCode={code} onDone={() => setLoginMode('code')} />
            ) : (
              <form onSubmit={submitLogin} className="space-y-3">
                {loginMode === 'admin' ? (
                  <input
                    dir="ltr"
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="admin"
                    autoComplete="username"
                    aria-label="اسم دخول المشرفة"
                    className={`${inputClass} !text-center`}
                  />
                ) : (
                  <input
                    value={code}
                    onChange={(e) => setCode(normalizeCode(e.target.value).slice(0, 7))}
                    placeholder="أدخل الكود الخاص بك"
                    autoComplete="username"
                    aria-label="الكود"
                    className={`${inputClass} !text-center tracking-[0.25em] placeholder:tracking-normal`}
                  />
                )}
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="ادخل الرقم السري"
                  autoComplete="current-password"
                  aria-label="الرقم السري"
                  className={`${inputClass} !text-center`}
                />
                {loginError && <p className="text-xs text-center text-[#8E2F3C] dark:text-[#F2B8C0]">{loginError}</p>}
                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={loginBusy}
                    className="h-11 px-10 rounded-full border-[1.5px] border-[#1E5A2A] text-[#1E5A2A] dark:border-[#8FC79D] dark:text-[#8FC79D] bg-transparent text-base font-alexandria font-semibold hover:bg-[#1E5A2A]/5 disabled:opacity-50 cursor-pointer"
                  >
                    {loginBusy ? 'لحظة…' : 'تسجيل الدخول'}
                  </button>
                </div>
              </form>
            )}

            <div className="flex items-center justify-end text-[11px] text-[#8A8378] dark:text-[#9A9285]">
              <button
                type="button"
                onClick={() => {
                  setLoginMode(loginMode === 'forgot' ? 'code' : 'forgot');
                  setLoginError(null);
                }}
                className="hover:underline cursor-pointer"
              >
                {loginMode === 'forgot' ? 'رجوع لتسجيل الدخول' : 'نسيت الرقم السري؟'}
              </button>
            </div>

            {deviceHasData && (
              <p className="text-[11px] leading-relaxed text-center text-[#7A3A12] dark:text-[#E2B985]">
                على هذا الجهاز بيانات سابقة. إذا كانت لك فادخل بحسابك لتُحفظ فيه.
              </p>
            )}
          </div>
        </section>

        {/* ─────────────── Left: create an account ─────────────── */}
        <section
          aria-label="إنشاء حساب"
          className="md:pr-12 md:border-r border-[#C9C6C0] dark:border-[#3A3630] flex flex-col"
        >
          <span
            className="self-start inline-flex items-center h-9 px-6 rounded-full text-white text-base font-alexandria font-semibold"
            style={{ backgroundColor: GREEN }}
          >
            أنشئ حساب
          </span>

          {reservedCode ? (
            <div className="mt-5 space-y-3">
              <p className="text-sm font-alexandria font-semibold">تم إنشاء حسابك، وهذا كودك:</p>
              <div
                dir="ltr"
                className="h-14 rounded-full bg-[#F1F1F0] dark:bg-[#24211D] flex items-center justify-center text-2xl font-mono font-bold tracking-[0.35em] text-[#1E5A2A] dark:text-[#8FC79D]"
              >
                {reservedCode}
              </div>
              <p className="text-xs text-[#7A3A12] dark:text-[#E2B985]">
                احفظ الكود والرقم السري. لا توجد وسيلة استرجاع إلا بإضافة «مرجع استرجاع» من حسابك.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-2.5">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={40}
                placeholder="الأسم"
                aria-label="الاسم"
                className={inputClass}
              />
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="ادخل الرقم السري"
                autoComplete="new-password"
                aria-label="الرقم السري"
                className={inputClass}
              />
              <input
                type="password"
                value={newPassword2}
                onChange={(e) => setNewPassword2(e.target.value)}
                placeholder="تأكيد الرقم السري"
                autoComplete="new-password"
                aria-label="تأكيد الرقم السري"
                className={inputClass}
              />

              {/* Generate the code — tap the arrows for another one until you like it */}
              {offeredCode ? (
                <div className="w-full h-10 pl-2 pr-6 rounded-full bg-[#F1F1F0] dark:bg-[#24211D] flex items-center justify-between text-[#1E5A2A] dark:text-[#8FC79D]">
                  <span dir="ltr" className="text-xl font-mono font-bold tracking-[0.35em]">
                    {offeredCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => setOfferedCode(generateRandomUserCode())}
                    aria-label="توليد كود آخر"
                    title="كود آخر"
                    className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setOfferedCode(generateRandomUserCode())}
                  className={`${inputClass} font-alexandria font-semibold !text-[#1E5A2A] dark:!text-[#8FC79D] cursor-pointer`}
                >
                  أنقر لتوليد الكود
                </button>
              )}

              {offeredCode && (
                <button
                  type="button"
                  onClick={() => void createAccount()}
                  disabled={createBusy}
                  className="w-full h-11 rounded-full text-white text-sm font-alexandria font-semibold disabled:opacity-50 cursor-pointer hover:opacity-90"
                  style={{ backgroundColor: GREEN }}
                >
                  {createBusy ? 'لحظة…' : 'أنشئ الحساب بهذا الكود'}
                </button>
              )}
              {createError && <p className="text-xs text-[#8E2F3C] dark:text-[#F2B8C0]">{createError}</p>}
            </div>
          )}

          <RaqimPattern className="mt-6 w-full max-w-[240px] aspect-[1056/597] text-[#111111] dark:text-[#D9D4CA]" />

          <div className="mt-4 space-y-1 text-[12px] leading-relaxed text-[#2A2825] dark:text-[#D9D4CA] font-alexandria">
            <p>
              المشروع في انطلاقته الأولى: تُحفظ بياناتك وتُسترجع حالياً عبر الكود الخاص بك، أو يدوياً من خلال التحميل
              والاستدعاء.
            </p>
            <p>
              اضغط{' '}
              <button type="button" onClick={() => explore()} className="font-bold underline underline-offset-2 cursor-pointer">
                X
              </button>{' '}
              للاستكشاف.
            </p>
          </div>

          <p
            className="mt-4 text-[11px] leading-[1.75] text-[#8A8784] dark:text-[#9A9285]"
            style={{ textAlign: 'justify', textAlignLast: 'justify' }}
          >
            {DEDICATION}
          </p>

          <p dir="ltr" className="mt-3 text-left text-[11px] font-bold tracking-[0.12em] text-[#1A1917] dark:text-[#F3EFE6]">
            Lama.alkalbi@outlook.sa
          </p>
        </section>
      </div>
      </div>

      {/* Small, in English, right under the white frame */}
      <div className="w-full max-w-[980px] flex justify-start px-4 pt-2" dir="rtl">
        <button
          type="button"
          dir="ltr"
          onClick={() => {
            setLoginMode(loginMode === 'admin' ? 'code' : 'admin');
            setLoginError(null);
          }}
          className="text-[11px] text-[#5E584F] dark:text-[#B8B0A3] hover:underline cursor-pointer"
        >
          {loginMode === 'admin' ? 'Sign in with a code' : 'Sign in as admin'}
        </button>
      </div>
      </div>
    </div>
  );
};
