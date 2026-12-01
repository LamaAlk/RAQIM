/** The notebook's pens: an ordinary pen, an Arabic (flat-nib calligraphy) pen, and a chalk pen. */
export type PenKind = 'plain' | 'arabic' | 'chalk';
const KEY = 'RAQIM_PEN_KIND_V1';

export const getPenKind = (): PenKind => {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'arabic' || v === 'chalk' ? v : 'plain';
  } catch {
    return 'plain';
  }
};
export const setPenKind = (k: PenKind) => {
  try {
    localStorage.setItem(KEY, k);
  } catch {
    /* storage unavailable */
  }
};

/** Draw one stroke segment of the given pen on a canvas context. */
export const strokeSegment = (
  ctx: CanvasRenderingContext2D,
  kind: PenKind,
  color: string,
  x0: number,
  y0: number,
  x1: number,
  y1: number
) => {
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  if (kind === 'arabic') {
    // a flat reed nib held at a slant: thick across the slant, hairline along it
    const w = 9;
    const a = (-55 * Math.PI) / 180;
    const nx = (Math.cos(a) * w) / 2;
    const ny = (Math.sin(a) * w) / 2;
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 0.6;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x0 + nx, y0 + ny);
    ctx.lineTo(x1 + nx, y1 + ny);
    ctx.lineTo(x1 - nx, y1 - ny);
    ctx.lineTo(x0 - nx, y0 - ny);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'chalk') {
    // a soft powdery line: scattered specks along the way
    ctx.fillStyle = color;
    const len = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.ceil(len / 1.2));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const cx = x0 + (x1 - x0) * t;
      const cy = y0 + (y1 - y0) * t;
      for (let k = 0; k < 5; k++) {
        const ang = Math.random() * Math.PI * 2;
        const r = Math.random() * 3.6;
        ctx.globalAlpha = 0.25 + Math.random() * 0.4;
        const s = 0.7 + Math.random() * 1.2;
        ctx.fillRect(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, s, s);
      }
    }
  } else {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  ctx.restore();
};
