import { skyLightDefaults } from '../scene/StudioLighting';
import { useParts, writeParts } from '../utils/partsStore';
import { DEFAULT_WINDOW_SKY, WINDOW_SKIES, windowSkyOf } from '../scene/WindowDaylight';

export function SkyLightControls() {
  const parts = useParts();
  const opacity = parts.studioBackground === false ? 0 : parts.studioSkyOpacity ?? skyLightDefaults.opacity;
  const brightness = parts.studioExposure ?? skyLightDefaults.brightness;
  return <div className="grid gap-2 text-xs">
    <label className="flex items-center justify-between gap-2">نمط السماء
      <select className="min-w-24 rounded border border-current/30 bg-transparent px-2 py-1 [color-scheme:light]"
        value={windowSkyOf(parts.studioLighting)?.id ?? (parts.studioLighting === 'custom' && parts.customStudioSky ? 'custom' : DEFAULT_WINDOW_SKY)}
        onChange={event => {
          const value = event.target.value;
          writeParts({ studioLighting: windowSkyOf(value)?.id ?? 'custom' });
        }}>
        {parts.customStudioSky && <option className="text-black" value="custom">صورة السماء الخاصة</option>}
        <optgroup className="text-black" label="ضوء نافذة">
          {WINDOW_SKIES.map(sky => <option className="text-black" key={sky.id} value={sky.id}>{sky.label}</option>)}
        </optgroup>
      </select>
    </label>
    <label className="flex items-center justify-between gap-2">لون ضوء السماء
      <input type="color" value={parts.studioLightColor ?? skyLightDefaults.color}
        onChange={event => writeParts({ studioLightColor: event.target.value })} />
    </label>
    <label className="grid grid-cols-[1fr_auto] items-center gap-x-2">سطوع ضوء السماء
      <span aria-hidden="true">{brightness}٪</span>
      <input className="col-span-2 w-full" type="range" min={0} max={250} value={brightness}
        onChange={event => writeParts({ studioExposure: Number(event.target.value) })} />
    </label>
    <label className="grid grid-cols-[1fr_auto] items-center gap-x-2">شفافية خلفية السماء
      <span aria-hidden="true">{100 - opacity}٪</span>
      <input className="col-span-2 w-full" type="range" min={0} max={100} value={100-opacity}
        onChange={event => writeParts({ studioBackground: true, studioSkyOpacity: 100 - Number(event.target.value) })} />
    </label>
  </div>;
}
