import { Fragment, useEffect, useRef, useState } from 'react';
import { deskLensRange } from '../scene/CameraManager';
import type { CameraAxis, CameraField, CameraTransform } from '../scene/SceneManager';

const axes = [
  { key: 'z', color: '#8fcaff' },
  { key: 'y', color: '#93dfa0' },
  { key: 'x', color: '#ff9f98' },
] as const;
const fields = ['position', 'rotation'] as const;
const display = (value: number) => String(Number(value.toFixed(2)));

function parseNumber(input: string) {
  const normalized = input.trim().replace(/[٠-٩۰-۹]/g, digit =>
    String(digit.charCodeAt(0) - (digit.charCodeAt(0) >= 0x6f0 ? 0x6f0 : 0x660)),
  ).replace(/[٫,]/g, '.').replace(/−/g, '-');
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

function CameraInput({ value, name, readOnly = false, inputMode = 'text', onCommit }: { value: number; name: string; readOnly?: boolean; inputMode?: 'text' | 'decimal'; onCommit: (value: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const cancel = useRef(false);
  return <input
    type="text" inputMode={inputMode} autoComplete="off" spellCheck={false}
    aria-label={name} readOnly={readOnly} value={draft ?? display(value)}
    className="min-w-0 rounded-md border border-[#ab9178]/70 bg-[#372b23] px-1.5 py-1.5 text-center font-mono text-xs text-[#fff1da] focus-visible:outline-2 focus-visible:outline-current"
    onFocus={event => event.currentTarget.select()}
    onChange={event => setDraft(event.currentTarget.value)}
    onBlur={event => {
      if (!cancel.current && draft !== null) {
        const next = parseNumber(event.currentTarget.value);
        if (next !== null) onCommit(next);
      }
      cancel.current = false;
      setDraft(null);
    }}
    onKeyDown={event => {
      if (event.key === 'Enter' || event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        cancel.current = event.key === 'Escape';
        event.currentTarget.blur();
      }
    }}
  />;
}

export function DeskCameraFields({ read, onChange, canEdit, unit }: {
  read: () => CameraTransform;
  canEdit?: (field: CameraField, axis: CameraAxis) => boolean;
  onChange: (field: CameraField, axis: CameraAxis, value: number) => void;
  unit: string;
}) {
  const reader = useRef(read);
  reader.current = read;
  const [pose, setPose] = useState(read);
  const refresh = () => setPose(previous => {
    const next = reader.current();
    return fields.every(field => axes.every(({ key }) => display(next[field][key]) === display(previous[field][key]))) ? previous : next;
  });

  useEffect(() => {
    const timer = window.setInterval(refresh, 100);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div data-sahifa-dial="" dir="ltr" role="group" aria-label="إحداثيات الكاميرا"
      className="pointer-events-auto absolute bottom-[max(12px,env(safe-area-inset-bottom))] left-[max(12px,env(safe-area-inset-left))] z-[16] grid max-w-[calc(100%-24px)] grid-cols-[auto_minmax(4.25rem,5.5rem)_minmax(4.25rem,5.5rem)] items-center gap-1 rounded-lg border border-[#a48768]/60 bg-[#211913]/95 p-2 text-[#fff1da] sm:left-[max(56px,env(safe-area-inset-left))]"
      onPointerDown={event => event.stopPropagation()}
    >
      <span aria-hidden="true" />
      <span dir="rtl" className="text-center text-[10px]">الموضع ({unit})</span>
      <span dir="rtl" className="text-center text-[10px]">الدوران (°)</span>
      {axes.map(({ key, color }) => (
        <div key={key} className="contents" style={{ color }}>
          <span className="px-1 text-center font-mono text-sm">{key.toUpperCase()}</span>
          {fields.map(field => (
            <Fragment key={field}><CameraInput value={pose[field][key]} readOnly={canEdit?.(field,key)===false}
              name={`${field === 'position' ? 'موضع' : 'دوران'} ${key.toUpperCase()}`}
              onCommit={value => {
                onChange(field, key, value);
                refresh();
              }}
            /></Fragment>
          ))}
        </div>
      ))}
    </div>
  );
}

export function DeskLensField({ read, manual, onChange }: {
  read: () => number;
  manual: number | null;
  onChange: (value: number | null) => void;
}) {
  const reader = useRef(read);
  reader.current = read;
  const [effective, setEffective] = useState(read);
  useEffect(() => {
    if (manual !== null) return;
    const refresh = () => setEffective(reader.current());
    refresh();
    const timer = window.setInterval(refresh, 100);
    return () => window.clearInterval(timer);
  }, [manual]);

  return (
    <fieldset className="grid gap-1 rounded-lg border border-[#a48768]/50 p-2">
      <legend className="px-1">البعد البؤري (مم)</legend>
      <div dir="ltr" className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <CameraInput inputMode="decimal" name="البعد البؤري (مم)" value={manual ?? effective} onCommit={value => onChange(value)} />
        <button type="button" aria-pressed={manual === null} onClick={() => onChange(null)}>تلقائي</button>
      </div>
      <small className="text-[#e6ceb0]">من {deskLensRange.min} إلى {deskLensRange.max} مم</small>
    </fieldset>
  );
}
