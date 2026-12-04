import { CanvasTexture, SRGBColorSpace, type Vector2 } from 'three';
import type { DeskBook, NotebookPaperStyle, NotebookSpread } from '../types';
import { paperVectors } from './NotebookAgenda';

export type CalendarPrint = {
  title: string;
  selectedDate: string;
  cells: readonly { dateStr: string; dayNum: number; inCurrentMonth: boolean; marked: boolean }[];
};
export type NotebookPrint = { spreads: NotebookSpread[]; index: number; font: string };
export type DeskPreviewContent = {
  notebook: NotebookPrint;
  calendar: CalendarPrint;
  books: DeskBook[];
  onDate: (date: string) => void;
  onSpread: (index: number) => void;
  onBookChange?: (book: DeskBook) => void;
};

const digits = new Intl.NumberFormat('ar-SA', { useGrouping: false });
const grid = { left: .045, right: .955, top: .21, bottom: .93 };
const size = 1024;

function createCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw Error('تعذر رسم صفحات المكتب');
  return context;
}
function texture(context: CanvasRenderingContext2D) {
  const map = new CanvasTexture(context.canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
export function calendarDateAt(calendar: CalendarPrint, uv: Vector2) {
  const y = 1 - uv.y;
  if (uv.x < grid.left || uv.x >= grid.right || y < grid.top || y >= grid.bottom) return;
  const col = Math.floor(7 * (uv.x - grid.left) / (grid.right - grid.left));
  const row = Math.floor(6 * (y - grid.top) / (grid.bottom - grid.top));
  return calendar.cells[row * 7 + col]?.dateStr;
}
export function makeCalendarPrint(calendar: CalendarPrint) {
  const ctx = createCanvas(size, size);
  const width = size * (grid.right - grid.left) / 7;
  const height = size * (grid.bottom - grid.top) / 6;
  ctx.textAlign = 'center';
  ctx.direction = 'rtl';
  ctx.fillStyle = '#392b23';
  ctx.font = 'bold 66px Tahoma, sans-serif';
  ctx.fillText(calendar.title, size / 2, 116, size * .87);
  ctx.font = '31px Tahoma, sans-serif';
  ['أحد','إثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'].forEach((day, col) =>
    ctx.fillText(day, size * grid.left + (col + .5) * width, 185));
  calendar.cells.forEach((day, index) => {
    const x = size * grid.left + (index % 7) * width;
    const y = size * grid.top + Math.floor(index / 7) * height;
    const selected = day.dateStr === calendar.selectedDate;
    if (selected) {
      ctx.fillStyle = '#dfb682';
      ctx.fillRect(x + 2, y + 2, width - 4, height - 4);
    }
    ctx.strokeStyle = '#a89984';
    ctx.strokeRect(x, y, width, height);
    ctx.font = '46px Tahoma, sans-serif';
    ctx.fillStyle = day.inCurrentMonth || selected ? '#352b25' : '#867d72';
    ctx.fillText(digits.format(day.dayNum), x + width / 2, y + 60);
    if (day.marked) {
      ctx.beginPath();
      ctx.arc(x + width / 2, y + height - 22, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#925743';
      ctx.fill();
    }
  });
  return texture(ctx);
}

async function loadImage(url: string) {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.src = url;
  try { await image.decode(); return image; } catch { return undefined; }
}
export function spreadHasContent(spread?: NotebookSpread) {
  return !!spread && (!!(spread.leftHtml + spread.rightHtml).replace(/<[^>]+>|&nbsp;/g, '').trim() ||
    !!(spread.leftDrawing || spread.rightDrawing || spread.leftPhotos?.length || spread.rightPhotos?.length ||
       spread.leftStickers?.length || spread.rightStickers?.length || spread.stickies?.length));
}
export async function makeSpreadPrint(spread: NotebookSpread, side: 'left' | 'right', font: string, paper: NotebookPaperStyle) {
  const ctx = createCanvas(768, 1152);
  paperVectors(ctx, paper);
  const html = side === 'left' ? spread.leftHtml : spread.rightHtml;
  const doc = new DOMParser().parseFromString(html.replace(/<br\s*\/?\s*>|<\/(?:p|div|li)>/gi, '\n'), 'text/html');
  doc.querySelectorAll('script,style').forEach(element => element.remove());
  const drawing = side === 'left' ? spread.leftDrawing : spread.rightDrawing;
  const photos = side === 'left' ? spread.leftPhotos : spread.rightPhotos;
  const stickers = side === 'left' ? spread.leftStickers : spread.rightStickers;
  const assets = [...(photos ?? []), ...(stickers ?? [])];
  const [ink, images] = await Promise.all([
    drawing ? loadImage(drawing) : undefined,
    Promise.all(assets.map(asset => loadImage('dataUrl' in asset ? asset.dataUrl : asset.imageDataUrl))),
    document.fonts.load(`38px ${font}`, 'الدفتر').catch(() => []),
  ]);
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.font = `38px ${font}`;
  ctx.fillStyle = '#352b25';
  let y = 82;
  for (const paragraph of (doc.body.textContent ?? '').trim().split('\n')) {
    let line = '';
    for (const word of paragraph.trim().split(/\s+/)) {
      const candidate = line ? line + ' ' + word : word;
      if (line && ctx.measureText(candidate).width > 672) {
        ctx.fillText(line, 720, y, 672);
        y += 58;
        line = word;
      } else line = candidate;
    }
    if (line) ctx.fillText(line, 720, y, 672);
    y += 58;
  }
  if (ink) ctx.drawImage(ink, 0, 0, 768, 1152);
  assets.forEach((asset, index) => {
    const image = images[index];
    if (!image) return;
    const width = asset.widthPx ?? 160;
    ctx.drawImage(image, (asset.xPct ?? 8) * 7.68, (asset.yPct ?? 62) * 11.52, width, width * image.height / image.width);
  });
  for (const note of spread.stickies ?? []) {
    if (note.side !== side) continue;
    ctx.fillText(note.text, 720, Math.min(1080, y), 672);
    y += 58;
  }
  return texture(ctx);
}
