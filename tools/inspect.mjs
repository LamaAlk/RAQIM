// Opens the site, takes screenshots and writes a paint audit: every visible element that paints a
// colour or an image, plus the topmost painted element at a grid of points.
import { chromium } from 'playwright';
import fs from 'node:fs';

const [url, out = 'out'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const sizes = [
  [1440, 900],
  [1920, 1080],
];
for (const [w, h] of sizes) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(url, { waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForTimeout(8000);
  await page.screenshot({ path: `${out}/shot-${w}x${h}.png` });
  const audit = await page.evaluate(() => {
    const desc = (e) => {
      const cls = typeof e.className === 'string' ? e.className : e.getAttribute('class') || '';
      const surf = e.closest('[data-material-surface]')?.getAttribute('data-material-surface') || '';
      const own = e.getAttribute('data-material-surface') || '';
      return `${e.tagName.toLowerCase()}${own ? `[surface=${own}]` : ''}${surf && !own ? `{in:${surf}}` : ''} .${cls.trim().split(/\s+/).slice(0, 8).join('.')}`;
    };
    const painters = [];
    for (const e of document.querySelectorAll('body *')) {
      const r = e.getBoundingClientRect();
      if (r.width * r.height < 4000) continue;
      if (r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) continue;
      const cs = getComputedStyle(e);
      if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;
      const bg = cs.backgroundColor;
      const img = cs.backgroundImage;
      const paints = (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') || (img && img !== 'none');
      if (!paints) continue;
      painters.push({
        el: desc(e),
        rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
        bg,
        img: img === 'none' ? '' : img.slice(0, 140),
        opacity: cs.opacity,
        blend: cs.mixBlendMode,
        z: cs.zIndex,
      });
    }
    const grid = [];
    for (let y = 0.1; y < 1; y += 0.2)
      for (let x = 0.1; x < 1; x += 0.2) {
        const px = Math.round(x * innerWidth), py = Math.round(y * innerHeight);
        const stack = document.elementsFromPoint(px, py).slice(0, 6).map(desc);
        grid.push({ at: [px, py], stack });
      }
    const parts = {};
    const q = {
      table: '[data-material-surface="workspace"]',
      calendar_paper: '[data-material-surface="calendar_paper"]',
      calendar_leather: '[data-material-surface="desk_pad"]',
      wall: '[data-desk-wall="near"]',
      notebook_paper: '.paper-flat',
      notebook_cover: '.cover-flat',
      notebook_binding: '.stitched-leather-spine',
      timeline: '.timeline-leather-outer',
    };
    for (const [k, s] of Object.entries(q)) {
      const els = [...document.querySelectorAll(s)];
      parts[k] = els.map((e) => {
        const r = e.getBoundingClientRect();
        const cs = getComputedStyle(e);
        return { rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], bg: cs.backgroundColor, img: cs.backgroundImage.slice(0, 80) };
      });
    }
    return { vw: innerWidth, vh: innerHeight, parts, grid, painters };
  });
  fs.writeFileSync(`${out}/audit-${w}x${h}.json`, JSON.stringify(audit, null, 1));
  fs.writeFileSync(`${out}/console-${w}x${h}.txt`, logs.join('\n'));
  // the edit tools: open the panel on both tabs, with the spaces drawn on the screen
  const btn = page.getByText('أدوات التعديل', { exact: true });
  if (await btn.count()) {
    await btn.first().click();
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${out}/tools-colors-${w}x${h}.png` });
    await page.getByText('المساحات (الهوامش)').first().click();
    await page.locator('input[type=checkbox]').first().check().catch(() => {});
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${out}/tools-spaces-${w}x${h}.png` });
  } else fs.writeFileSync(`${out}/tools-missing-${w}x${h}.txt`, 'no edit tools button');
  // the studio (opened by #studio on the edit copy)
  await page.goto(url + '#studio', { waitUntil: 'networkidle', timeout: 90000 });
  await page.reload({ waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForTimeout(7000);
  await page.screenshot({ path: `${out}/studio-coords-${w}x${h}.png` });
  for (const [tab, name] of [['الخامة', 'texture'], ['الاضافات', 'addons']]) {
    const b = page.getByRole('button', { name: tab, exact: true });
    if (await b.count()) {
      await b.first().click();
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${out}/studio-${name}-${w}x${h}.png` });
    }
  }
  const tb = page.getByRole('button', { name: 'الطاولة', exact: true });
  if (await tb.count()) {
    await tb.first().click();
    await page.getByRole('button', { name: 'الخامة', exact: true }).first().click();
    await page.waitForTimeout(300);
    const n = await page.locator('aside input[type=color]').count();
    fs.writeFileSync(`${out}/studio-colour-inputs.txt`, String(n));
    await page.locator('aside input[type=color]').first().fill('#ff00aa', { timeout: 8000 }).catch((e) => fs.writeFileSync(`${out}/studio-colour-error.txt`, String(e)));
    await page.waitForTimeout(500);
    const bg = await page.evaluate(() => getComputedStyle(document.querySelector('[data-part="table"]') || document.body).backgroundColor);
    fs.writeFileSync(`${out}/studio-table-colour-${w}x${h}.txt`, bg);
    await page.screenshot({ path: `${out}/studio-table-pink-${w}x${h}.png` });
  }
  await page.close();
}
await browser.close();
