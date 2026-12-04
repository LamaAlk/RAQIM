import gearStore from '../assets/lighting/gear_store.hdr?url';
import cellar from '../assets/lighting/drachenfels_cellar.hdr?url';
import fireplace from '../assets/lighting/fireplace.hdr?url';
import solitude from '../assets/lighting/solitude_interior.hdr?url';
import saloon from '../assets/lighting/cowboy_town_saloon.hdr?url';
import hayloft from '../assets/lighting/hayloft.hdr?url';

export const STUDIO_LIGHTING = [
  { id: 1, label: 'استديو ١', url: fireplace, intensity: .95 },
  { id: 2, label: 'استديو ٢', url: solitude, intensity: .27 },
  { id: 3, label: 'استديو ٣', url: saloon, intensity: .29 },
  { id: 4, label: 'استديو ٤', url: hayloft, intensity: .32 },
  { id: 5, label: 'استديو ٥', url: gearStore, intensity: .30 },
  { id: 6, label: 'استديو ٦', url: cellar, intensity: .40 },
] as const;
export type StudioLightingId = typeof STUDIO_LIGHTING[number]['id'];

export const skyLightDefaults = { color: '#ffffff', brightness: 100, opacity: 85 };
