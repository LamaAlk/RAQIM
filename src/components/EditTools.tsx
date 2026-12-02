import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { MARGIN_LABELS, type ScreenMargins } from '../utils/screenFrame';
import { BOOKS_FRAME_DEFAULT, PARTS, readParts, resetParts, useParts, writeParts } from '../utils/partsStore';

/**
 * «أدوات التعديل»: every editable value of the scene on one floating panel —
 * the one colour of each part, and each element's space as margins taken off the screen.
 */
export const CALENDAR_FRAME_DEFAULT: ScreenMargins = { t: 10, r: 15, b: 20, l: 35 };
export const TIMELINE_FRAME_DEFAULT: ScreenMargins = { t: 15, r: 1.5, b: 4, l: 80 };

interface Props {
  calendarFrame?: ScreenMargins;
  timelineFrame?: ScreenMargins;
  wallGapVh?: number;
  onUpdate: (patch: { calendarFrame?: ScreenMargins; timelineMargins?: ScreenMargins; wallGapVh?: number }) => void;
}

const glass =
  'bg-[rgba(16,15,14,0.62)] text-white border border-white/15 shadow-[0_10px_30px_rgba(0,0,0,0.3)] [backdrop-filter:blur(40px)_saturate(1.2)] [-webkit-backdrop-filter:blur(40px)_saturate(1.2)]';

const Margins: React.FC<{ title: string; value: ScreenMargins; onChange: (m: ScreenMargins) => void; note?: string }> = ({ title, value, onChange, note }) => (
  <div className="rounded-xl border border-white/12 p-2.5 space-y-1.5">
    <div className="flex items-center justify-between">
      <span className="text-[11.5px] font-bold">{title}</span>
      <span className="text-[10px] font-mono text-white/75">
        {Math.max(5, 100 - value.l - value.r).toFixed(1)}% × {Math.max(5, 100 - value.t - value.b).toFixed(1)}%
      </span>
    </div>
    <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
      {MARGIN_LABELS.map(([k, label]) => (
        <label key={k} className="block space-y-0.5">
          <span className="flex items-center justify-between text-[10px]">
            <span>{label}</span>
            <input
              type="number"
              min={0}
              max={90}
              step={0.5}
              value={value[k]}
              onChange={(e) => onChange({ ...value, [k]: Math.max(0, Math.min(90, Number(e.target.value) || 0)) })}
              className="w-12 bg-white/10 rounded px-1 text-[10px] font-mono text-white text-left outline-none"
            />
          </span>
          <input
            type="range"
            min={0}
            max={90}
            step={0.5}
            value={value[k]}
            onChange={(e) => onChange({ ...value, [k]: Number(e.target.value) })}
            className="w-full accent-white cursor-pointer"
          />
        </label>
      ))}
    </div>
    {note && <div className="text-[9.5px] text-white/60">{note}</div>}
  </div>
);

/** Dashed outlines of each element's space, drawn over the screen while editing. */
const FrameOverlay: React.FC<{ frames: Array<{ label: string; m: ScreenMargins; color: string }> }> = ({ frames }) => (
  <div className="fixed inset-0 z-[9998] pointer-events-none" aria-hidden="true">
    {frames.map((f) => (
      <div
        key={f.label}
        className="absolute rounded-md"
        style={{
          left: `${f.m.l}vw`,
          top: `${f.m.t}vh`,
          width: `${Math.max(5, 100 - f.m.l - f.m.r)}vw`,
          height: `${Math.max(5, 100 - f.m.t - f.m.b)}vh`,
          border: `2px dashed ${f.color}`,
          background: `${f.color}14`,
        }}
      >
        <span className="absolute top-1 right-1 text-[11px] font-bold px-1.5 py-0.5 rounded text-white" style={{ background: f.color }}>
          {f.label}
        </span>
      </div>
    ))}
  </div>
);

export const EditTools: React.FC<Props> = ({ calendarFrame, timelineFrame, wallGapVh, onUpdate }) => {
  const parts = useParts();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'colors' | 'spaces'>('colors');
  const cal = calendarFrame ?? CALENDAR_FRAME_DEFAULT;
  const tl = timelineFrame ?? TIMELINE_FRAME_DEFAULT;
  const books = parts.booksFrame ?? BOOKS_FRAME_DEFAULT;
  const colorOf = (k: string) => parts.colors[k] || PARTS.find((p) => p.key === k)!.def;

  if (typeof document === 'undefined') return null;
  return createPortal(
    <>
      {parts.showFrames && (
        <FrameOverlay
          frames={[
            { label: 'التقويم', m: cal, color: '#FF3B6B' },
            { label: 'اللوح الزمني', m: tl, color: '#FFB020' },
            { label: 'الكتب الجانبية', m: books, color: '#3BA7FF' },
          ]}
        />
      )}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`fixed bottom-4 left-[64px] z-[9999] h-9 px-3.5 rounded-full text-[12px] font-bold cursor-pointer ${glass}`}
        title="أدوات التعديل: الألوان والمساحات"
      >
        {open ? 'إغلاق الأدوات' : 'أدوات التعديل'}
      </button>
      {open && (
        <div
          dir="rtl"
          className={`fixed bottom-16 left-[64px] z-[9999] w-[330px] max-h-[78vh] overflow-y-auto rounded-[22px] p-3 space-y-2.5 ${glass}`}
        >
          <div className="flex gap-1.5">
            {(
              [
                ['colors', 'الألوان'],
                ['spaces', 'المساحات (الهوامش)'],
              ] as const
            ).map(([k, l]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`flex-1 h-8 rounded-full text-[11.5px] font-bold cursor-pointer ${tab === k ? 'bg-white text-black' : 'bg-white/10 text-white'}`}
              >
                {l}
              </button>
            ))}
          </div>

          {tab === 'colors' && (
            <div className="space-y-1.5">
              {PARTS.map((p) => (
                <label key={p.key} className="flex items-center gap-2 rounded-lg bg-white/5 px-2 py-1.5">
                  <input
                    type="color"
                    value={colorOf(p.key)}
                    onChange={(e) => writeParts({ colors: { ...readParts().colors, [p.key]: e.target.value } })}
                    className="w-8 h-8 rounded-md border-0 bg-transparent cursor-pointer"
                  />
                  <span className="flex-1 text-[12px] font-semibold">{p.label}</span>
                  <input
                    type="text"
                    value={colorOf(p.key)}
                    onChange={(e) => {
                      const v = e.target.value.trim();
                      if (/^#[0-9a-fA-F]{6}$/.test(v)) writeParts({ colors: { ...readParts().colors, [p.key]: v } });
                    }}
                    className="w-[74px] bg-white/10 rounded px-1.5 py-0.5 text-[10.5px] font-mono text-white outline-none"
                    dir="ltr"
                  />
                </label>
              ))}
            </div>
          )}

          {tab === 'spaces' && (
            <div className="space-y-2">
              <label className="flex items-center justify-between rounded-xl bg-white/5 px-2.5 py-2 cursor-pointer">
                <span className="text-[11.5px] font-bold">إظهار المساحات على الشاشة</span>
                <input
                  type="checkbox"
                  checked={!!parts.showFrames}
                  onChange={(e) => writeParts({ showFrames: e.target.checked })}
                  className="w-4 h-4 accent-white"
                />
              </label>
              <div className="text-[9.5px] text-white/65 leading-relaxed">
                الشاشة كاملة هي المرجع: يُطرح من كل جهة النسبة المكتوبة، والباقي هو حجم العنصر وموضعه.
              </div>
              <Margins title="التقويم" value={cal} onChange={(m) => onUpdate({ calendarFrame: m })} note="في المنظور الرأسي" />
              <Margins title="اللوح الزمني" value={tl} onChange={(m) => onUpdate({ timelineMargins: m })} />
              <Margins title="الكتب الجانبية" value={books} onChange={(m) => writeParts({ booksFrame: m })} />
              <div className="rounded-xl border border-white/12 p-2.5 space-y-1">
                <div className="flex items-center justify-between text-[11.5px] font-bold">
                  <span>الجدار: فجوة الظل عن الطاولة (أسفل)</span>
                  <span className="font-mono text-[10px]">{wallGapVh ?? 2.5}%</span>
                </div>
                <div className="text-[9.5px] text-white/60">يمين ويسار وأعلى: كامل بلا طرح.</div>
                <input
                  type="range"
                  min={0}
                  max={12}
                  step={0.5}
                  value={wallGapVh ?? 2.5}
                  onChange={(e) => onUpdate({ wallGapVh: Number(e.target.value) })}
                  className="w-full accent-white cursor-pointer"
                />
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              resetParts();
              onUpdate({ calendarFrame: CALENDAR_FRAME_DEFAULT, wallGapVh: 2.5 });
            }}
            className="w-full h-8 rounded-full bg-white/10 text-[11px] font-bold cursor-pointer hover:bg-white/20"
          >
            إرجاع الافتراضي
          </button>
        </div>
      )}
    </>,
    document.body,
  );
};
