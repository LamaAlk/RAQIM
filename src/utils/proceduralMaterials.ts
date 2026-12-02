/**
 * Materials drawn by code, so they feel real up close: fur, velvet nap (وبر) and leather.
 * Each one is drawn on a seamless tile (it repeats without a seam) from its colour, with its own
 * light and shade, and the same tile is used as a relief so the app's light plays over it.
 */

export type ProceduralKind = 'fur' | 'nap' | 'leather' | 'paper' | 'cloth' | 'wood';
export const PROCEDURAL_LABEL: Record<ProceduralKind, string> = { fur: 'فرو', nap: 'وبر', leather: 'جلد', paper: 'ورق', cloth: 'قماش', wood: 'خشب' };

/** The ones offered in the materials folder: each kind in cream, mid and dark tones. */
export const PROCEDURAL_SWATCHES: Array<{ kind: ProceduralKind; hex: string; tone: string }> = [
  { kind: 'fur', hex: '#E9DFCB', tone: 'كريمي' },
  { kind: 'fur', hex: '#7A5536', tone: 'بني' },
  { kind: 'fur', hex: '#2A2522', tone: 'أسود' },
  { kind: 'nap', hex: '#E4D8C3', tone: 'كريمي' },
  { kind: 'nap', hex: '#8E8A84', tone: 'رمادي' },
  { kind: 'nap', hex: '#2B2826', tone: 'أسود' },
  { kind: 'leather', hex: '#DCC8A4', tone: 'كريمي' },
  { kind: 'leather', hex: '#6B3E22', tone: 'بني' },
  { kind: 'leather', hex: '#1E1B19', tone: 'أسود' },
  { kind: 'paper', hex: '#FBF7EE', tone: 'عاجي' },
  { kind: 'paper', hex: '#F1E6D0', tone: 'كريمي' },
  { kind: 'paper', hex: '#C9A878', tone: 'كرافت' },
  { kind: 'paper', hex: '#E4E2DD', tone: 'رمادي فاتح' },
];

export const proceduralId = (kind: ProceduralKind, hex: string) => `gen:${kind}:${hex}`;
export const parseProceduralId = (id: string): { kind: ProceduralKind; hex: string } | null => {
  const m = /^gen:(fur|nap|leather|paper|cloth|wood):(#[0-9a-f]{6})$/i.exec(id);
  return m ? { kind: m[1] as ProceduralKind, hex: m[2] } : null;
};

const hexRgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
};
const shade = (hex: string, k: number, a = 1) => {
  const [r, g, b] = hexRgb(hex);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k))));
  return `rgba(${f(r)},${f(g)},${f(b)},${a})`;
};

/** A small seeded random, so the same material always looks the same. */
const rng = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

/** Draw something at (x, y) and again across the tile's edges, so the tile repeats seamlessly. */
const wrap = (S: number, x: number, y: number, pad: number, draw: (x: number, y: number) => void) => {
  for (const dx of [0, -S, S]) {
    for (const dy of [0, -S, S]) {
      const X = x + dx;
      const Y = y + dy;
      if (X > -pad && X < S + pad && Y > -pad && Y < S + pad) draw(X, Y);
    }
  }
};

const addGrain = (ctx: CanvasRenderingContext2D, S: number, amount: number, rand: () => number) => {
  const img = ctx.getImageData(0, 0, S, S);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * amount;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
};

/** Fur: thousands of strands that follow a soft flow, dark at the roots, light at the tips. */
const drawFur = (ctx: CanvasRenderingContext2D, S: number, hex: string, rand: () => number) => {
  ctx.fillStyle = shade(hex, -0.35);
  ctx.fillRect(0, 0, S, S);
  const flow = (x: number, y: number) =>
    Math.PI / 2 + 0.55 * Math.sin((x / S) * Math.PI * 4 + Math.sin((y / S) * Math.PI * 2) * 1.6) + 0.25 * Math.sin((y / S) * Math.PI * 6);
  ctx.lineCap = 'round';
  const layers: Array<[number, number, number]> = [
    [5200, -0.28, 0.55], // underfur
    [4200, -0.05, 0.55],
    [2600, 0.22, 0.5], // lit tips
  ];
  for (const [count, k, alpha] of layers) {
    for (let i = 0; i < count; i++) {
      const x = rand() * S;
      const y = rand() * S;
      const a = flow(x, y) + (rand() - 0.5) * 0.35;
      const len = 9 + rand() * 18;
      const bend = (rand() - 0.5) * 6;
      const col = shade(hex, k + (rand() - 0.5) * 0.18, alpha * (0.6 + rand() * 0.4));
      const w = 0.6 + rand() * 0.9;
      wrap(S, x, y, len + 4, (X, Y) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(X, Y);
        ctx.quadraticCurveTo(
          X + Math.cos(a) * len * 0.5 + Math.cos(a + Math.PI / 2) * bend,
          Y + Math.sin(a) * len * 0.5 + Math.sin(a + Math.PI / 2) * bend,
          X + Math.cos(a) * len,
          Y + Math.sin(a) * len
        );
        ctx.stroke();
      });
    }
  }
  addGrain(ctx, S, 10, rand);
};

/** Velvet nap (وبر): a dense short pile with a soft sheen that changes with the pile's direction. */
const drawNap = (ctx: CanvasRenderingContext2D, S: number, hex: string, rand: () => number) => {
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, S, S);
  // where the pile lies one way it catches the light, the other way it darkens
  for (let i = 0; i < 26; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 70 + rand() * 160;
    const light = rand() > 0.5;
    wrap(S, x, y, r, (X, Y) => {
      const g = ctx.createRadialGradient(X, Y, 0, X, Y, r);
      g.addColorStop(0, shade(hex, light ? 0.2 : -0.22, 0.7));
      g.addColorStop(1, shade(hex, 0, 0));
      ctx.fillStyle = g;
      ctx.fillRect(X - r, Y - r, r * 2, r * 2);
    });
  }
  // the pile itself: tiny fibres, all leaning a little the same way
  ctx.lineCap = 'round';
  for (let i = 0; i < 30000; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const a = Math.PI * 0.3 + (rand() - 0.5) * 0.9;
    const len = 1.5 + rand() * 2.5;
    const col = shade(hex, (rand() - 0.45) * 0.4, 0.35);
    wrap(S, x, y, 4, (X, Y) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(X, Y);
      ctx.lineTo(X + Math.cos(a) * len, Y + Math.sin(a) * len);
      ctx.stroke();
    });
  }
  addGrain(ctx, S, 16, rand);
};

/** Leather: a pebbled grain of small raised cells, fine creases, and pores. */
const drawLeather = (ctx: CanvasRenderingContext2D, S: number, hex: string, rand: () => number) => {
  ctx.fillStyle = shade(hex, -0.12);
  ctx.fillRect(0, 0, S, S);
  // the raised cells: lit on top, shaded at the rim
  for (let i = 0; i < 2600; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 3 + rand() * 6;
    const rot = rand() * Math.PI;
    wrap(S, x, y, r + 2, (X, Y) => {
      const g = ctx.createRadialGradient(X - r * 0.25, Y - r * 0.3, 0, X, Y, r);
      g.addColorStop(0, shade(hex, 0.14, 0.9));
      g.addColorStop(0.65, shade(hex, -0.04, 0.65));
      g.addColorStop(1, shade(hex, -0.34, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(X, Y, r, r * (0.7 + rand() * 0.3), rot, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  // creases: fine and few, so they read as grain, not scratches
  ctx.lineCap = 'round';
  for (let i = 0; i < 22; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const a = rand() * Math.PI * 2;
    const len = 30 + rand() * 90;
    wrap(S, x, y, len, (X, Y) => {
      ctx.strokeStyle = shade(hex, -0.35, 0.09);
      ctx.lineWidth = 0.6 + rand() * 0.5;
      ctx.beginPath();
      ctx.moveTo(X, Y);
      ctx.bezierCurveTo(
        X + Math.cos(a) * len * 0.3 + (rand() - 0.5) * 20,
        Y + Math.sin(a) * len * 0.3 + (rand() - 0.5) * 20,
        X + Math.cos(a) * len * 0.7 + (rand() - 0.5) * 20,
        Y + Math.sin(a) * len * 0.7 + (rand() - 0.5) * 20,
        X + Math.cos(a) * len,
        Y + Math.sin(a) * len
      );
      ctx.stroke();
    });
  }
  // pores
  for (let i = 0; i < 1800; i++) {
    const x = rand() * S;
    const y = rand() * S;
    ctx.fillStyle = shade(hex, -0.45, 0.35);
    ctx.fillRect(x, y, 1, 1);
  }
  addGrain(ctx, S, 12, rand);
};

/** Fine paper: a calm, slightly cloudy sheet with cotton fibres and a few flecks — like good
 *  handmade or cotton paper, never a stucco. */
const drawPaper = (ctx: CanvasRenderingContext2D, S: number, hex: string, rand: () => number) => {
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, S, S);
  // a soft, uneven cloud in the sheet (how the pulp settled)
  for (let i = 0; i < 70; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 30 + rand() * 130;
    const light = rand() > 0.5;
    wrap(S, x, y, r, (X, Y) => {
      const g = ctx.createRadialGradient(X, Y, 0, X, Y, r);
      g.addColorStop(0, shade(hex, light ? 0.06 : -0.05, 0.55));
      g.addColorStop(1, shade(hex, 0, 0));
      ctx.fillStyle = g;
      ctx.fillRect(X - r, Y - r, r * 2, r * 2);
    });
  }
  // cotton fibres: fine, short, curling a little, barely there
  ctx.lineCap = 'round';
  for (let i = 0; i < 3200; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const a = rand() * Math.PI * 2;
    const len = 5 + rand() * 16;
    const bend = (rand() - 0.5) * 8;
    const col = shade(hex, rand() > 0.5 ? 0.08 : -0.09, 0.05 + rand() * 0.08);
    const w = 0.35 + rand() * 0.45;
    wrap(S, x, y, len + 6, (X, Y) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(X, Y);
      ctx.quadraticCurveTo(
        X + Math.cos(a) * len * 0.5 + Math.cos(a + Math.PI / 2) * bend,
        Y + Math.sin(a) * len * 0.5 + Math.sin(a + Math.PI / 2) * bend,
        X + Math.cos(a) * len,
        Y + Math.sin(a) * len
      );
      ctx.stroke();
    });
  }
  // a few flecks
  for (let i = 0; i < 160; i++) {
    const x = rand() * S;
    const y = rand() * S;
    ctx.fillStyle = shade(hex, -0.25 - rand() * 0.2, 0.12 + rand() * 0.18);
    ctx.beginPath();
    ctx.arc(x, y, 0.4 + rand() * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  addGrain(ctx, S, 5, rand);
};

/** Book cloth: a fine plain weave — threads over and under, each a little uneven, with slubs. */
const drawCloth = (ctx: CanvasRenderingContext2D, S: number, hex: string, rand: () => number) => {
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, S, S);
  const step = 4; // thread spacing
  for (let y = 0; y < S; y += step) {
    for (let x = 0; x < S; x += step) {
      const over = ((x / step) + (y / step)) % 2 === 0;
      const k = (rand() - 0.5) * 0.1;
      // the thread on top catches light along its length; the one under sits in shade
      const g = over ? ctx.createLinearGradient(x, y, x, y + step) : ctx.createLinearGradient(x, y, x + step, y);
      g.addColorStop(0, shade(hex, -0.14 + k, 1));
      g.addColorStop(0.5, shade(hex, 0.1 + k, 1));
      g.addColorStop(1, shade(hex, -0.16 + k, 1));
      ctx.fillStyle = g;
      ctx.fillRect(x + 0.3, y + 0.3, step - 0.6, step - 0.6);
    }
  }
  // slubs: a few thicker bits along the weft
  for (let i = 0; i < 90; i++) {
    const x = rand() * S;
    const y = Math.floor(rand() * (S / step)) * step;
    const len = 8 + rand() * 26;
    wrap(S, x, y, len, (X, Y) => {
      ctx.fillStyle = shade(hex, (rand() - 0.4) * 0.22, 0.55);
      ctx.fillRect(X, Y + 0.6, len, step - 1.2);
    });
  }
  addGrain(ctx, S, 8, rand);
};

/** Planks of wood: a tone for each plank, long wavy grain, a few cathedral figures, dark seams. */
const drawWood = (ctx: CanvasRenderingContext2D, S: number, hex: string, rand: () => number) => {
  const PLANKS = 4;
  const H = S / PLANKS;
  for (let i = 0; i < PLANKS; i++) {
    const y0 = i * H;
    // each plank has its own tone
    ctx.fillStyle = shade(hex, (rand() - 0.5) * 0.16);
    ctx.fillRect(0, y0, S, H);
    // long grain lines running the plank's length (whole periods, so the tile repeats)
    for (let g = 0; g < 70; g++) {
      const y = y0 + rand() * H;
      const amp = 0.3 + rand() * 1.8;
      const k = 1 + Math.floor(rand() * 3);
      const ph = rand() * Math.PI * 2;
      ctx.strokeStyle = shade(hex, rand() > 0.5 ? 0.16 : -0.28, 0.07 + rand() * 0.2);
      ctx.lineWidth = 0.4 + rand() * 1.5;
      ctx.beginPath();
      for (let x = 0; x <= S; x += 8) {
        const yy = y + Math.sin((x / S) * Math.PI * 2 * k + ph) * amp;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    // cathedral figures: stretched rings where the grain bows
    for (let f = 0; f < 2; f++) {
      const cx = rand() * S;
      const cy = y0 + H * (0.25 + rand() * 0.5);
      const rx = 70 + rand() * 120;
      const ry = 5 + rand() * 9;
      for (let r = 1; r <= 5; r++) {
        wrap(S, cx, cy, rx, (X, Y) => {
          ctx.strokeStyle = shade(hex, -0.3, 0.1);
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.ellipse(X, Y, (rx * r) / 5, (ry * r) / 5, 0, 0, Math.PI * 2);
          ctx.stroke();
        });
      }
    }
    // the seam between planks: a dark line with a lit edge under it
    ctx.fillStyle = shade(hex, -0.6, 0.7);
    ctx.fillRect(0, y0, S, 1.4);
    ctx.fillStyle = shade(hex, 0.25, 0.22);
    ctx.fillRect(0, y0 + 1.4, S, 1);
  }
  addGrain(ctx, S, 7, rand);
};

const cache = new Map<string, string>();

/** The material as a picture (JPEG data URL), drawn once and kept. */
export const generateProcedural = (kind: ProceduralKind, hex: string, size = 512): string => {
  const key = `${kind}${hex}${size}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';
  const rand = rng(hexRgb(hex).reduce((a, v) => a * 31 + v, kind.length * 7919));
  if (kind === 'fur') drawFur(ctx, size, hex, rand);
  else if (kind === 'nap') drawNap(ctx, size, hex, rand);
  else if (kind === 'paper') drawPaper(ctx, size, hex, rand);
  else if (kind === 'cloth') drawCloth(ctx, size, hex, rand);
  else if (kind === 'wood') drawWood(ctx, size, hex, rand);
  else drawLeather(ctx, size, hex, rand);
  const url = c.toDataURL('image/jpeg', 0.9);
  cache.set(key, url);
  return url;
};

/** The same material as a file (for the relief layer). */
export const proceduralFile = async (kind: ProceduralKind, hex: string): Promise<File> => {
  const url = generateProcedural(kind, hex);
  const blob = await (await fetch(url)).blob();
  return new File([blob], `${kind}-${hex.slice(1)}.jpg`, { type: 'image/jpeg' });
};
