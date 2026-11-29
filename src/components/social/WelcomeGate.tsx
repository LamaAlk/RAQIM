/**
 * First window a visitor sees: a freshly generated code to reserve with a name and a
 * password, or "I have a code" to sign in. Shown whenever nobody is signed in.
 */
import React from 'react';
import { useCloudSession } from '../../cloud/CloudSession';
import { SignInPanel } from './AccountModal';

export const WelcomeGate: React.FC<{ deviceHasData?: boolean }> = ({ deviceHasData }) => {
  const session = useCloudSession();
  if (!session.configured || !session.authReady || session.user || session.guest) return null;

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="الدخول إلى رقيم"
      className="fixed inset-0 z-[80] bg-[#F6F4EF]/95 dark:bg-[#141311]/95 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-md space-y-4 text-[#1A1917] dark:text-[#F3EFE6]">
        <div className="text-center space-y-1">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[#1A1917] text-[#FAF9F6] dark:bg-[#C5A572] dark:text-[#141311] flex items-center justify-center text-xl font-bold font-alexandria">
            ر
          </div>
          <h1 className="text-lg font-bold font-alexandria">رقيم</h1>
          <p className="text-xs text-[#5E584F] dark:text-[#A59D90]">صحيفتك وخططك وأورادك، في مكان واحد</p>
        </div>
        {deviceHasData && (
          <div className="text-[11px] leading-relaxed rounded-xl bg-[#FBF1E6] dark:bg-[#33261A] text-[#7A3A12] dark:text-[#E2B985] p-2.5">
            على هذا الجهاز بيانات سابقة. إذا كانت لك فادخل بحسابك (أو «دخول المشرفة») لتُحفظ فيه. أما الحساب الجديد فيبدأ
            صفحة نظيفة، وتبقى نسخة احتياطية من بيانات الجهاز محفوظة عليه.
          </div>
        )}
        <SignInPanel welcome startWithLogin={deviceHasData} />
        <button
          type="button"
          onClick={() => session.setGuest(true)}
          className="block mx-auto text-[11px] text-[#5E584F] dark:text-[#A59D90] hover:text-[#964112] dark:hover:text-[#C5A572] underline underline-offset-4 cursor-pointer"
        >
          استخدام بدون حساب (يُحفظ على هذا المتصفح فقط)
        </button>
        <div className="text-center text-[9px] leading-relaxed text-[#A59D90] dark:text-[#6F685E] pt-1">
          <p>صدقة جارية لي ولوالديّ ووالديهما</p>
          <p>نسأل الله الإخلاص والقبول، وأن يكون شاهدًا لنا، ويجعل أثرنا طيبًا وأجرنا باقيًا.</p>
          <p>أختكم لمى الكلبي · <span dir="ltr">lama.alkalbi@outlook.sa</span></p>
        </div>
      </div>
    </div>
  );
};
