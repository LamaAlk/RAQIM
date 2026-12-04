import { CanvasTexture, SRGBColorSpace } from 'three';

/** One month of the basic-mode calendar, drawn on the 3D calendar's top sheet. */
export type CalendarSheetCell = {
  date: string; day: number; inMonth: boolean; today: boolean; selected: boolean;
  plans: readonly string[]; sessions: number;
};
export type CalendarSheet = {
  title: string;
  weekdays: readonly string[]; // Sunday first
  cells: readonly CalendarSheetCell[];
  font: string;
};

// the paper's top face is 1.9 × 1.55 scene units
export const SHEET_WIDTH = 1520, SHEET_HEIGHT = 1240;
const pad = 54, titleBand = 150, headBand = 58;
const digits = (n: number) => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
const planTones = ['#c9b79c', '#b9c7ad', '#b7c3cc', '#d4b3a6', '#c4b8d0'];

function toneOf(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return planTones[h % planTones.length];
}

function fit(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, width: number) {
  const chars = Array.from(text.replace(/\s+/g, ' ').trim());
  if (ctx.measureText(chars.join('')).width <= width) { ctx.fillText(chars.join(''), x, y); return; }
  let lo = 0, hi = chars.length;
  while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (ctx.measureText(chars.slice(0, mid).join('') + '…').width <= width) lo = mid; else hi = mid - 1; }
  if (lo > 0) ctx.fillText(chars.slice(0, lo).join('') + '…', x, y);
}

function round(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export async function makeCalendarSheet(sheet: CalendarSheet) {
  const canvas = document.createElement('canvas');
  canvas.width = SHEET_WIDTH; canvas.height = SHEET_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Calendar canvas unavailable');
  await Promise.all([`700 64px ${sheet.font}`, `30px ${sheet.font}`, `24px ${sheet.font}`]
    .map(font => document.fonts.load(font, 'ديسمبر ٠١٢٣٤٥٦٧٨٩').catch(() => [])));
  ctx.direction = 'rtl';

  // month title
  ctx.fillStyle = '#3a2c22'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `700 64px ${sheet.font}`;
  ctx.fillText(sheet.title, SHEET_WIDTH / 2, pad + 52);
  ctx.strokeStyle = 'rgba(90,70,50,.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(SHEET_WIDTH / 2 - 160, pad + 104); ctx.lineTo(SHEET_WIDTH / 2 + 160, pad + 104); ctx.stroke();

  const rows = Math.max(5, Math.ceil(sheet.cells.length / 7));
  const gridTop = pad + titleBand, gridW = SHEET_WIDTH - pad * 2;
  const cellW = gridW / 7, cellH = (SHEET_HEIGHT - gridTop - headBand - pad) / rows;
  // columns run right to left: Sunday on the right
  const colX = (col: number) => SHEET_WIDTH - pad - (col + 1) * cellW;

  ctx.font = `30px ${sheet.font}`; ctx.fillStyle = '#6b5646';
  sheet.weekdays.forEach((name, col) => ctx.fillText(name, colX(col) + cellW / 2, gridTop + headBand / 2));

  const top = gridTop + headBand;
  ctx.strokeStyle = 'rgba(96,78,58,.28)'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let r = 0; r <= rows; r++) { ctx.moveTo(pad, top + r * cellH); ctx.lineTo(SHEET_WIDTH - pad, top + r * cellH); }
  for (let c = 0; c <= 7; c++) { ctx.moveTo(pad + c * cellW, top); ctx.lineTo(pad + c * cellW, top + rows * cellH); }
  ctx.stroke();

  sheet.cells.forEach((cell, index) => {
    const col = index % 7, row = Math.floor(index / 7);
    const x = colX(col), y = top + row * cellH;
    if (cell.selected) { ctx.fillStyle = 'rgba(184,140,84,.16)'; ctx.fillRect(x + 2, y + 2, cellW - 4, cellH - 4); }
    ctx.globalAlpha = cell.inMonth ? 1 : .32;
    const numX = x + cellW - 30, numY = y + 32;
    if (cell.today) {
      ctx.fillStyle = '#7a4a2b';
      ctx.beginPath(); ctx.arc(numX, numY, 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff6e8';
    } else ctx.fillStyle = '#3a2c22';
    ctx.font = `30px ${sheet.font}`; ctx.textAlign = 'center';
    ctx.fillText(digits(cell.day), numX, numY + 1);
    // plans running on this day
    ctx.font = `22px ${sheet.font}`; ctx.textAlign = 'right';
    const room = Math.max(0, Math.floor((cellH - 66) / 30));
    cell.plans.slice(0, room).forEach((name, i) => {
      const by = y + 60 + i * 30;
      ctx.fillStyle = toneOf(name);
      round(ctx, x + 8, by, cellW - 16, 25, 7); ctx.fill();
      ctx.fillStyle = '#3a2c22';
      fit(ctx, name, x + cellW - 16, by + 13, cellW - 32);
    });
    if (cell.plans.length > room && room > 0) {
      ctx.fillStyle = '#6b5646'; ctx.textAlign = 'left';
      ctx.fillText('+' + digits(cell.plans.length - room), x + 10, y + 32);
    }
    // recorded sessions as small dots
    ctx.fillStyle = '#8a5a33';
    for (let i = 0; i < Math.min(cell.sessions, 6); i++) {
      ctx.beginPath(); ctx.arc(x + 16 + i * 14, y + cellH - 16, 4.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  });

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
