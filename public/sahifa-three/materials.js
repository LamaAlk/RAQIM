// Shared helpers for textures and materials. Units across the scene: metres.
import * as THREE from 'three';

const loader = new THREE.TextureLoader();
let maxAnisotropy = 8;
export const setMaxAnisotropy = (n) => { maxAnisotropy = n; };

/** A picture from ./tex, repeating, mipmapped and sharp at grazing angles. */
export function texture(name, { color = true, repeat = [1, 1], mirror = false } = {}) {
  const t = loader.load(new URL(`./tex/${name}`, import.meta.url).href);
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = mirror ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = maxAnisotropy;
  return t;
}

/** A canvas drawn once and used as a texture (labels, paper, the calendar sheet). */
export function canvasTexture(width, height, draw, { color = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  draw(ctx, width, height);
  const t = new THREE.CanvasTexture(canvas);
  // drawn again once the web fonts have arrived (the first drawing may use a fallback font)
  t.userData.redraw = () => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, width, height); draw(ctx, width, height); t.needsUpdate = true; };
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = maxAnisotropy;
  return t;
}

/** Soft value noise in a canvas — a fine grain for leather and paper bump maps. */
export function noiseTexture(size = 256, scale = 3, seed = 1) {
  return canvasTexture(size, size, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    let s = seed * 9301 + 49297;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const grid = Array.from({ length: scale * scale }, rnd);
    const at = (x, y) => grid[((y % scale) + scale) % scale * scale + (((x % scale) + scale) % scale)];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const fx = x / w * scale, fy = y / h * scale, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const v = (at(ix, iy) * (1 - sx) + at(ix + 1, iy) * sx) * (1 - sy) + (at(ix, iy + 1) * (1 - sx) + at(ix + 1, iy + 1) * sx) * sy;
      const g = Math.round((v * .6 + rnd() * .4) * 255), i = (y * w + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = g; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, { color: false });
}

export const FONT = 'Alexandria, sans-serif';
export const toArabic = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);
