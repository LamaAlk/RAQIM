import fireplace from '../assets/lighting/fireplace.hdr?url';
import solitude from '../assets/lighting/solitude_interior.hdr?url';
import saloon from '../assets/lighting/cowboy_town_saloon.hdr?url';
import hayloft from '../assets/lighting/hayloft.hdr?url';

export const STUDIO_LIGHTING = [
  { id: 1, label: 'استديو ١', url: fireplace, intensity: .95 },
  { id: 2, label: 'استديو ٢', url: solitude, intensity: .27 },
  { id: 3, label: 'استديو ٣', url: saloon, intensity: .29 },
  { id: 4, label: 'استديو ٤', url: hayloft, intensity: .32 },
] as const;
export type StudioLightingId = typeof STUDIO_LIGHTING[number]['id'];
