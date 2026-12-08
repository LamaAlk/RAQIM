import React, { useState } from 'react';

/** «صحيفة» hosts an external HTML page: the Sahifa from Blender (public/sahifa/blender.html) by default,
 *  or the old Sahifa (the app's own page). The choice is remembered on this device. */
const KEY = 'raqim.sahifa.source';
type Source = 'blender' | 'old';
const SOURCES: [Source, string][] = [['blender', 'صحيفة بليندر'], ['old', 'الصحيفة القديمة']];

export function SahifaHost({ children }: { children: React.ReactNode }) {
  const [source, setSource] = useState<Source>(() => {
    const asked = new URLSearchParams(location.search).get('sahifa');
    if (asked === 'old' || asked === 'blender') return asked;
    try { return localStorage.getItem(KEY) === 'old' ? 'old' : 'blender'; } catch { return 'blender'; }
  });
  const choose = (next: Source) => { setSource(next); try { localStorage.setItem(KEY, next); } catch { /* storage blocked */ } };
  return (
    <div className="relative flex-1 min-h-0 flex flex-col">
      <div dir="rtl" role="tablist" aria-label="مصدر الصحيفة"
        className="absolute left-1/2 top-[52px] z-[60] -translate-x-1/2 flex gap-0.5 rounded-full bg-[#211913]/85 p-0.5 text-[12px] text-[#fbefdd] shadow">
        {SOURCES.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={source === id} onClick={() => choose(id)}
            className={'rounded-full px-3 py-1 ' + (source === id ? 'bg-[#fbefdd] text-[#211913]' : 'hover:bg-white/10')}>{label}</button>
        ))}
        <a href="./sahifa/blender.html" target="_blank" rel="noopener" title="فتح صحيفة بليندر في نافذة مستقلة" className="rounded-full px-2 py-1 hover:bg-white/10">↗</a>
      </div>
      {source === 'blender'
        ? <iframe title="صحيفة بليندر" src="./sahifa/blender.html" className="flex-1 min-h-0 w-full border-0" allow="fullscreen" />
        : children}
    </div>
  );
}
