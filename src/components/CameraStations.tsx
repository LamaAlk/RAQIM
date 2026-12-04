import { useState } from 'react';

export type CameraStation = { id: string; label: string; position: [number, number, number]; rotation: [number, number, number] };

/** Stations built into the app, in order. Position in scene units, rotation in degrees (as the camera fields show them). */
export const CAMERA_STATIONS: CameraStation[] = [
  { id: 'station-1', label: 'محطة ١', position: [0, 5, 0], rotation: [-85, 0, 0] },
];

const storageKey = 'raqim.camera.stations.v1';
const toAr = (n: number) => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
const triple = (v: unknown): v is [number, number, number] => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);

function loadSaved(): CameraStation[] {
  try {
    const list = JSON.parse(localStorage.getItem(storageKey) || '[]');
    return Array.isArray(list) ? list.filter(s => s && typeof s.id === 'string' && typeof s.label === 'string' && triple(s.position) && triple(s.rotation)) : [];
  } catch { return []; }
}

export function CameraStations({ go, current }: {
  go: (station: CameraStation) => void;
  current: () => { position: [number, number, number]; rotation: [number, number, number] } | null;
}) {
  const [saved, setSaved] = useState(loadSaved);
  const [notice, setNotice] = useState('');
  const store = (list: CameraStation[]) => {
    setSaved(list);
    try { localStorage.setItem(storageKey, JSON.stringify(list)); setNotice(''); }
    catch { setNotice('تعذر حفظ المحطات على هذا الجهاز'); }
  };
  const all = [...CAMERA_STATIONS, ...saved];
  return <div className="grid gap-2">
    <div className="flex flex-wrap gap-1.5">
      {all.map(station => <span key={station.id} className="inline-flex items-center overflow-hidden rounded bg-[#3b3028]">
        <button type="button" className="px-2 py-1" title={`الموضع ${station.position.join('، ')} · الدوران ${station.rotation.join('، ')}°`}
          onClick={() => go(station)}>{station.label}</button>
        {saved.includes(station) && <button type="button" aria-label={`حذف ${station.label}`} className="border-r border-white/15 px-1.5 py-1 text-white/70"
          onClick={() => store(saved.filter(s => s !== station))}>×</button>}
      </span>)}
    </div>
    <button type="button" className="w-fit rounded border border-white/25 px-2 py-1" onClick={() => {
      const pose = current();
      if (!pose) return;
      const round = (v: [number, number, number]) => v.map(n => Number(n.toFixed(2))) as [number, number, number];
      store([...saved, { id: 'saved-' + Date.now(), label: 'محطة ' + toAr(all.length + 1), position: round(pose.position), rotation: round(pose.rotation) }]);
    }}>حفظ موضع الكاميرا الحالي كمحطة</button>
    {notice && <p role="status">{notice}</p>}
  </div>;
}
