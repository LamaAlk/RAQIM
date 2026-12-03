import React, { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import type { DuaReference } from '../types';
import { refUrl } from '../utils/flowVerify';

/** Arabic count words for the sources line: «مصدر واحد», «مصدران», «٣ مصادر». */
const sourcesLine = (n: number) =>
  n === 1 ? 'ذكره مصدر واحد:' : n === 2 ? 'ذكره مصدران:' : `ذكرته ${n.toLocaleString('ar-EG')} مصادر:`;

const SAGE = '#7E9A86'; // has sources
const GREY = '#B5B0A7'; // no sources

/**
 * A dua's «!»: sage green when it has sources, grey when it has none.
 * Tapping it lists the sources; each opens a Google search that shows the source itself.
 */
export const DuaRefsMark: React.FC<{ refs?: DuaReference[] }> = ({ refs }) => {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);
  const has = !!refs?.length;
  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', off);
    return () => window.removeEventListener('pointerdown', off);
  }, [open]);
  return (
    <div ref={box} className="relative inline-flex items-center gap-1.5" dir="rtl">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={has ? 'مراجع الدعاء' : 'لا توجد مراجع لهذا الدعاء'}
        title={has ? 'مراجع الدعاء' : 'بدون مراجع'}
        className="w-5 h-5 rounded-full flex items-center justify-center text-white text-[12px] font-bold leading-none cursor-pointer"
        style={{ background: has ? SAGE : GREY }}
      >
        !
      </button>
      <span className="font-alexandria text-[10.5px]" style={{ color: has ? SAGE : GREY }}>
        {has ? 'له مراجع' : 'بدون مراجع'}
      </span>
      {open && (
        <div className="absolute bottom-full mb-2 right-0 w-[250px] rounded-xl bg-[#FFFFFF] dark:bg-[#1E1C19] border border-[#E5E1D8] dark:border-[#302D28] shadow-xl p-2.5 z-50 font-alexandria">
          {has ? (
            <>
              <div className="text-[11px] font-bold text-[#4A4742] dark:text-[#CFC8BA] mb-1.5">{sourcesLine(refs!.length)}</div>
              <ul className="space-y-1">
                {refs!.map((r) => (
                  <li key={r.label}>
                    <a
                      href={refUrl(r)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block rounded-md px-2 py-1.5 text-[11px] text-[#3F5A47] dark:text-[#A9C4B0] bg-[#EEF3EF] dark:bg-[#22302A] hover:bg-[#E2EBE4] dark:hover:bg-[#2A3A32]"
                    >
                      {r.label} ↗
                    </a>
                  </li>
                ))}
              </ul>
              <div className="text-[9.5px] text-[#8A857C] mt-1.5">يفتح البحث في قوقل لتطّلع على المصدر بنفسك.</div>
            </>
          ) : (
            <div className="text-[11px] text-[#6B665E] dark:text-[#B8B0A2]">لم تُضف مراجع لهذا الدعاء بعد.</div>
          )}
        </div>
      )}
    </div>
  );
};

/**
 * A verse's check against the mushaf: a quiet sage tick when it matches; when it differs, a warning with the way to
 * put the mushaf's own text in its place. Nothing while it hasn't been checked (e.g. offline).
 */
export const VerseCheckMark: React.FC<{ verified?: boolean; onUseMushaf: () => void }> = ({ verified, onUseMushaf }) => {
  if (verified === true)
    return (
      <span title="مطابقة للمصحف" aria-label="مطابقة للمصحف" className="inline-flex items-center" style={{ color: SAGE }}>
        <Check className="w-3 h-3" strokeWidth={3} />
      </span>
    );
  if (verified === false)
    return (
      <button
        type="button"
        onClick={onUseMushaf}
        title="النص لا يطابق المصحف — اضغط لوضع نص المصحف مكانه"
        className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 bg-[#FCEFE3] text-[#A1521B] text-[9.5px] font-alexandria cursor-pointer"
        dir="rtl"
      >
        ⚠︎ لا يطابق المصحف · تصحيح
      </button>
    );
  return null;
};
