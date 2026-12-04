import fireplace from '../assets/lighting/fireplace.hdr?url';
import solitude from '../assets/lighting/solitude_interior.hdr?url';
import saloon from '../assets/lighting/cowboy_town_saloon.hdr?url';

export const STUDIO_LIGHTING = [
  { id: 1, label: 'استديو ١', url: fireplace, intensity: .33 },
  { id: 2, label: 'استديو ٢', url: solitude, intensity: .10 },
  { id: 3, label: 'استديو ٣', url: saloon, intensity: .12 },
] as const;
export type StudioLightingId = typeof STUDIO_LIGHTING[number]['id'];
