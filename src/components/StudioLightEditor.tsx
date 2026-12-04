import { useEffect, useRef, useState } from 'react';
import { PhysicalLightPreview } from './LightingStudio';
import { SkyLightControls } from './SkyLightControls';
import { WindowLightControls } from './WindowLightControls';
import { importStudioSky, studioSkyThumbnail } from '../scene/CustomStudioSky';
import { studioBeamDefaults, type StudioBeam, type StudioLampId } from '../scene/StudioBeam';
import { readParts, useParts, writeParts } from '../utils/partsStore';

const lamps = { desk: 'لمبة الطاولة', floor: 'اللمبة الطويلة', board: 'لمبة السبورة' } as const;
const controls = [
  { field: 'length', label: 'طول الضوء', min: .35, max: 5, step: .05, unit: 'م' },
  { field: 'endWidth', label: 'اتساع نهاية الشعاع', min: .08, max: 5, step: .04, unit: 'م' },
  { field: 'tilt', label: 'زاوية ميل الضوء', min: -60, max: 60, step: 1, unit: '°' },
  { field: 'softness', label: 'نعومة حافة النهاية', min: 0, max: 100, step: 1, unit: '٪' },
] as const;

export function StudioLightEditor() {
  const parts = useParts();
  const [lamp, setLamp] = useState<StudioLampId>('desk');
  const [beam, setBeam] = useState<StudioBeam>(() => readParts().studioBeams?.desk ?? studioBeamDefaults);
  const [notice, setNotice] = useState('');
  const [uploading, setUploading] = useState(false);
  const [thumbnail, setThumbnail] = useState<string>();
  const input = useRef<HTMLInputElement>(null);
  const imageId = parts.customStudioSky?.id;
  useEffect(() => {
    let current = true;
    setThumbnail(undefined);
    if (imageId) void studioSkyThumbnail(imageId).then(url => { if (current) setThumbnail(url); }).catch(() => {});
    return () => { current = false; };
  }, [imageId]);

  const apply = () => {
    const settings = readParts();
    const saved = writeParts({
      studioBeams: { ...settings.studioBeams, [lamp]: beam },
      lampOverrides: { ...settings.lampOverrides, [lamp]: true },
    });
    setNotice(saved ? 'طُبّقت الإضاءة على المكتب' : 'طُبّقت الإضاءة لهذه الجلسة');
  };

  async function chooseSky(file: File) {
    setUploading(true);
    setNotice('');
    try {
      const customStudioSky = await importStudioSky(file);
      const saved = writeParts({ customStudioSky, studioLighting: 'custom', studioBackground: true });
      setNotice(saved ? 'طُبّقت صورة السماء وحُفظت على هذا الجهاز' : 'طُبّقت صورة السماء لهذه الجلسة');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'تعذر فتح صورة السماء');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="grid min-w-0 gap-3 text-xs">
      <section className="grid gap-3 rounded-xl border border-stone-200 p-3">
        <label className="flex flex-wrap items-center justify-between gap-2">مصباح المكتب
          <select className="rounded border p-1" value={lamp} onChange={event => {
            const id = event.target.value as StudioLampId;
            setLamp(id);
            setBeam(readParts().studioBeams?.[id] ?? studioBeamDefaults);
            setNotice('');
          }}>
            {Object.entries(lamps).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <figure className="m-0 min-w-0 overflow-hidden rounded-lg bg-[#252019] text-[#ffedcf]">
          <PhysicalLightPreview studioBeam={beam} />
          <figcaption className="p-2">معاينة الشعاع على نموذج تجريبي</figcaption>
        </figure>
        {controls.map(({ field, label, min, max, step, unit }) => (
          <label key={field} className="grid grid-cols-[1fr_auto] gap-1">
            <span>{label}</span><bdi aria-hidden="true">{beam[field]} {unit}</bdi>
            <input className="col-span-2 w-full" type="range" min={min} max={max} step={step} value={beam[field]}
              onChange={event => setBeam(value => ({ ...value, [field]: Number(event.target.value) }))} />
          </label>
        ))}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="rounded-md bg-[#30251d] px-3 py-2 text-white" onClick={apply}>تطبيق على المكتب</button>
          <button type="button" className="rounded-md border px-3 py-2" onClick={() => {
            setBeam(studioBeamDefaults);
            const studioBeams = { ...readParts().studioBeams };
            delete studioBeams[lamp];
            writeParts({ studioBeams });
            setNotice('استُعيد شعاع المصباح الأصلي');
          }}>استعادة الشعاع الأصلي</button>
        </div>
      </section>
      <section className="grid gap-3 rounded-xl border border-stone-200 p-3">
        <strong className="text-sm">ضوء النافذة</strong>
        <WindowLightControls />
      </section>
      <section className="grid gap-3 rounded-xl border border-stone-200 p-3">
        <SkyLightControls />
        <input ref={input} className="hidden" type="file" accept="image/jpeg,image/png,image/webp,.hdr,.exr"
          aria-label="صورة السماء" onChange={event => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) void chooseSky(file);
          }} />
        <button type="button" disabled={uploading} className="w-fit rounded-md border px-3 py-2" onClick={() => input.current?.click()}>
          {uploading ? 'جارٍ تجهيز الصورة…' : 'فتح صورة للسماء'}
        </button>
        {parts.customStudioSky && <span className="break-all">{parts.customStudioSky.name}</span>}
        {thumbnail && <img src={thumbnail} alt="معاينة صورة السماء" className="w-full max-w-60 rounded-md" />}
      </section>
      {notice && <p role="status">{notice}</p>}
    </div>
  );
}
