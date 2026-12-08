import { DEFAULT_WINDOW_SKY, WINDOW_SKIES, windowLightDefaults, windowSkyOf, type WindowLightSettings } from '../scene/WindowDaylight';
import { useParts, writeParts } from '../utils/partsStore';

const sliders: { field: keyof WindowLightSettings; label: string; min: number; max: number; unit: string }[] = [
  { field: 'sun', label: 'قوة الشمس', min: 0, max: 200, unit: '٪' },
  { field: 'beam', label: 'شعاع الضوء في الغرفة', min: 0, max: 200, unit: '٪' },
  { field: 'glow', label: 'الوهج', min: 0, max: 200, unit: '٪' },
  { field: 'softness', label: 'نعومة الظل', min: 0, max: 100, unit: '٪' },
  { field: 'heading', label: 'اتجاه النافذة', min: 0, max: 359, unit: '°' },
];

/** Studio card: daylight through a window, with sky colours, pane shadows, a light shaft and glow. */
export function WindowLightControls() {
  const parts = useParts();
  const custom = parts.studioLighting === 'custom' && !!parts.customStudioSky;
  const sky = custom ? undefined : windowSkyOf(parts.studioLighting) ?? windowSkyOf(DEFAULT_WINDOW_SKY);
  const look = { ...windowLightDefaults, ...parts.windowLight };
  const set = (field: keyof WindowLightSettings, value: number) =>
    writeParts({ windowLight: { ...parts.windowLight, [field]: value } });
  return <div className="grid gap-2 text-xs">
    <label className="flex items-center gap-2">
      <input type="checkbox" checked={!!sky} disabled={!parts.customStudioSky}
        onChange={event => writeParts({ studioLighting: event.target.checked ? DEFAULT_WINDOW_SKY : 'custom' })} />
      تشغيل ضوء النافذة في المكتب{parts.customStudioSky ? ' (بدونه: صورة السماء الخاصة)' : ''}
    </label>
    <label className="flex items-center justify-between gap-2">وقت اليوم
      <select className="min-w-24 rounded border border-current/30 bg-transparent px-2 py-1 [color-scheme:light]"
        value={sky?.id ?? DEFAULT_WINDOW_SKY}
        onChange={event => writeParts({ studioLighting: windowSkyOf(event.target.value)?.id ?? DEFAULT_WINDOW_SKY })}>
        {WINDOW_SKIES.map(item => <option className="text-black" key={item.id} value={item.id}>{item.label.replace('نافذة · ', '')}</option>)}
      </select>
    </label>
    {sliders.map(({ field, label, min, max, unit }) => (
      <label key={field} className="grid grid-cols-[1fr_auto] items-center gap-x-2">{label}
        <bdi aria-hidden="true">{look[field]}{unit}</bdi>
        <input className="col-span-2 w-full" type="range" min={min} max={max} value={look[field]}
          onChange={event => set(field, Number(event.target.value))} />
      </label>
    ))}
    {!sky && <p className="opacity-70">الوهج يعمل مع كل أنماط الضوء، وبقية الأدوات تظهر أثرها عند تشغيل ضوء النافذة.</p>}
    <button type="button" className="w-fit rounded-md border px-3 py-1.5" onClick={() => writeParts({ windowLight: {} })}>
      استعادة القيم الأصلية
    </button>
  </div>;
}
