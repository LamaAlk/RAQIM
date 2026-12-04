import { CanvasTexture, SRGBColorSpace } from 'three';
import type { NotebookPaperStyle, NotebookSpread } from '../types';

/** The basic-mode notebook, so the 3D book can show the same spread on its two open pages. */
export type NotebookPages = {
  spreads: readonly NotebookSpread[];
  paper: NotebookPaperStyle;
  font: string;
  ink: string;
  startIndex: number;
};

// the 3D book's page is 1.44 × 1.74 scene units; the basic page is drawn about 400px wide
const W = 768, H = 928, BASE = 400, K = W / BASE;
const margin = 40 * K, line = 28 * K;
const stickyColors: Record<string, string> = { yellow: '#f7e3a1', pink: '#f4c6cf', mint: '#cfe7d4', blue: '#cfe0f2' };

function htmlLines(html: string) {
  if (!html) return [] as string[];
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const out: string[] = [];
  let current = '';
  const flush = () => { out.push(current.replace(/\s+/g, ' ').trim()); current = ''; };
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) { current += node.textContent ?? ''; return; }
    if (!(node instanceof Element)) return;
    const tag = node.tagName.toLowerCase();
    if (tag === 'br') { flush(); return; }
    const block = /^(p|div|li|h[1-6]|blockquote|section|ul|ol)$/.test(tag);
    if (block && current.trim()) flush();
    if (tag === 'li') current += '• ';
    node.childNodes.forEach(walk);
    if (block && current.trim()) flush();
  };
  doc.body.childNodes.forEach(walk);
  if (current.trim()) flush();
  while (out.length && !out[out.length - 1]) out.pop();
  return out;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number) {
  if (!text) return [''];
  const words = text.split(' '), lines: string[] = [];
  let row = '';
  for (const word of words) {
    const next = row ? row + ' ' + word : word;
    if (ctx.measureText(next).width <= width || !row) row = next; else { lines.push(row); row = word; }
  }
  if (row) lines.push(row);
  return lines;
}

async function image(url?: string) {
  if (!url) return undefined;
  const img = new Image();
  img.src = url;
  try { await img.decode(); return img; } catch { return undefined; }
}

function paperLines(ctx: CanvasRenderingContext2D, paper: NotebookPaperStyle) {
  ctx.strokeStyle = 'rgba(76,95,98,.3)'; ctx.fillStyle = 'rgba(76,95,98,.42)'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let y = margin + line; y <= H - margin; y += line) {
    if (paper === 'ruled' || paper === 'grid') { ctx.moveTo(margin, y); ctx.lineTo(W - margin, y); }
    if (paper === 'dotted') for (let x = margin; x <= W - margin; x += line) { ctx.moveTo(x + 2, y); ctx.arc(x, y, 2, 0, Math.PI * 2); }
  }
  if (paper === 'grid') for (let x = W - margin; x >= margin; x -= line) { ctx.moveTo(x, margin + line); ctx.lineTo(x, H - margin); }
  if (paper === 'dotted') ctx.fill(); else ctx.stroke();
}

/** One open page (right = first in Arabic reading) of a spread, on a transparent canvas laid over the 3D paper. */
export async function makeSpreadPage(pages: NotebookPages, index: number, side: 'left' | 'right') {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Notebook canvas unavailable');
  const spread = pages.spreads[index];
  const textFont = `${Math.round(17 * K)}px ${pages.font}`, titleFont = `700 ${Math.round(22 * K)}px ${pages.font}`;
  await Promise.all([textFont, titleFont].map(f => document.fonts.load(f, 'دفتر ٠١٢٣').catch(() => [])));
  paperLines(ctx, pages.paper);
  if (!spread) return finish(canvas);

  const drawing = await image(side === 'left' ? spread.leftDrawing : spread.rightDrawing);
  ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
  let y = margin + line - 8 * K;
  if (side === 'right' && (spread.title || spread.dateStr)) {
    ctx.font = titleFont; ctx.fillStyle = pages.ink;
    ctx.fillText(spread.title || spread.dateStr || '', W - margin, y);
    if (spread.title && spread.dateStr) {
      ctx.font = `${Math.round(13 * K)}px ${pages.font}`; ctx.globalAlpha = .65; ctx.textAlign = 'left';
      ctx.fillText(spread.dateStr, margin, y); ctx.globalAlpha = 1; ctx.textAlign = 'right';
    }
    y += line;
  }
  ctx.font = textFont; ctx.fillStyle = pages.ink;
  for (const paragraph of htmlLines(side === 'left' ? spread.leftHtml : spread.rightHtml)) {
    for (const row of wrap(ctx, paragraph, W - margin * 2)) {
      if (y > H - margin) break;
      ctx.fillText(row, W - margin, y);
      y += line;
    }
  }
  if (drawing) ctx.drawImage(drawing, 0, 0, W, H);

  // photos sit in two columns under the writing, as in the basic notebook
  const photos = (side === 'left' ? spread.leftPhotos : spread.rightPhotos) ?? [];
  const loaded = await Promise.all(photos.map(p => image(p.dataUrl)));
  const colW = (W - margin * 2 - 12 * K) / 2, photoH = 88 * K;
  let py = Math.min(y + 6 * K, H - margin - photoH);
  loaded.forEach((img, i) => {
    if (!img) return;
    const col = i % 2, x = W - margin - (col + 1) * colW - col * 12 * K;
    if (i && col === 0) py += photoH + 14 * K;
    if (py + photoH > H) return;
    ctx.fillStyle = '#faf7f0'; ctx.fillRect(x - 4, py - 4, colW + 8, photoH + 8);
    const scale = Math.max(colW / img.width, photoH / img.height), cw = colW / scale, ch = photoH / scale;
    ctx.drawImage(img, (img.width - cw) / 2, (img.height - ch) / 2, cw, ch, x, py, colW, photoH);
  });

  const stickers = (side === 'left' ? spread.leftStickers : spread.rightStickers) ?? [];
  const stickerImages = await Promise.all(stickers.map(s => image(s.imageDataUrl)));
  stickers.forEach((s, i) => {
    const img = stickerImages[i];
    if (!img) return;
    const w = s.widthPx * K, h = w * img.height / img.width;
    ctx.save();
    ctx.translate(s.xPct / 100 * W + w / 2, s.yPct / 100 * H + h / 2);
    ctx.rotate((s.rotationDeg ?? 0) * Math.PI / 180);
    ctx.shadowColor = 'rgba(0,0,0,.18)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 3;
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  });

  for (const note of (spread.stickies ?? []).filter(n => n.side === side)) {
    const x = note.x * K, ny = note.y * K, size = 130 * K;
    ctx.save();
    if (note.color !== 'plain') {
      ctx.shadowColor = 'rgba(0,0,0,.2)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4;
      ctx.fillStyle = stickyColors[note.color] ?? stickyColors.yellow; ctx.fillRect(x, ny, size, size);
      ctx.shadowColor = 'transparent';
    }
    ctx.fillStyle = pages.ink; ctx.font = `${Math.round(14 * K)}px ${pages.font}`;
    wrap(ctx, note.text, size - 20 * K).slice(0, 6).forEach((row, r) => ctx.fillText(row, x + size - 10 * K, ny + 26 * K + r * 20 * K));
    ctx.restore();
  }

  if (side === 'left' && spread.hashtags?.length) {
    ctx.font = `${Math.round(13 * K)}px ${pages.font}`; ctx.fillStyle = '#8a6a4a'; ctx.textAlign = 'left';
    ctx.fillText(spread.hashtags.map(t => '#' + t.replace(/^#/, '')).join('  '), margin, H - margin / 2);
  }
  return finish(canvas);
}

function finish(canvas: HTMLCanvasElement) {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
