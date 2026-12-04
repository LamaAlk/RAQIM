import { generateProcedural } from '../utils/proceduralMaterials';

type Finish = 'wood' | 'paper' | 'plaster';

const cache = new Map<Finish, { normal: string; roughness: string }>();

/** Periodic height fields keep the normal and roughness channels aligned across tile seams. */
export function finishMaps(finish: Finish) {
  const cached = cache.get(finish);
  if (cached) return cached;

  const size = 128;
  const height = new Float32Array(size * size);
  const tau = 2 * Math.PI;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size * tau;
      const v = y / size * tau;
      height[y * size + x] = finish === 'wood'
        ? .65 * Math.sin(17 * v + .75 * Math.sin(2 * u)) + .22 * Math.sin(39 * v + Math.sin(3 * u))
        : .35 * Math.sin(17 * u + 23 * v) * Math.cos(13 * u - 19 * v)
          + .25 * Math.cos(31 * u + 29 * v) + .2 * Math.sin(11 * u - 7 * v);
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(size, size);
  const at = (x: number, y: number) => height[((y + size) % size) * size + (x + size) % size];
  const strength = finish === 'paper' ? .09 : .18;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const length = Math.hypot(dx, dy, 1);
      image.data.set([128 + 127 * dx / length, 128 + 127 * dy / length, 128 + 127 / length, 255], (y * size + x) * 4);
    }
  }
  ctx.putImageData(image, 0, 0);
  const normal = canvas.toDataURL();
  height.forEach((value, index) => {
    const roughness = 236 + value * (finish === 'wood' ? 19 : 10);
    image.data.set([roughness, roughness, roughness, 255], index * 4);
  });
  ctx.putImageData(image, 0, 0);
  const maps = { normal, roughness: canvas.toDataURL() };
  cache.set(finish, maps);
  return maps;
}

export function finishColor(finish: Finish, color: string) {
  return generateProcedural(finish === 'paper' ? 'paper_textured' : finish, color, 512);
}
