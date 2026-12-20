// temporary browser check for the medal app + start screen (prints what it sees; no pictures leave the runner)
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve('site');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json' };
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!fs.existsSync(f)) { r.writeHead(404); r.end('nf'); console.log('404', q.url); return; } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8123);
const B = 'http://localhost:8123/RAQIM/sahifa/mas6or/';
const br = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const pg = await br.newPage({ viewport: { width: 1400, height: 900 } });
const errs = []; pg.on('pageerror', e => errs.push('pageerror ' + e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text().slice(0, 200)); });
const ok = (c, m) => console.log((c ? 'PASS ' : 'FAIL ') + m);
try {
  await pg.goto(B + 'medal/', { waitUntil: 'networkidle' });
  const home = await pg.locator('a[title*="شاشة البداية"]').first();
  ok(await home.count(), 'home link present'); console.log('home href', await home.getAttribute('href'));
  await pg.getByRole('button', { name: 'المجسم التفاعلي' }).first().click();
  await pg.waitForTimeout(6000);
  const save = pg.locator('[data-testid=save-project]'); ok(await save.count(), 'save button present');
  await pg.locator('[aria-label="لون الجلد: جملي طبيعي"]').click(); await pg.waitForTimeout(800);
  await pg.locator('input[aria-label="اسم المشروع"]').fill('ميدالية اختبار');
  await save.click(); await pg.waitForTimeout(2500);
  const projects = await pg.evaluate(() => new Promise(res => { const q = indexedDB.open('mawalid', 1); q.onsuccess = () => { const g = q.result.transaction('projects').objectStore('projects').getAll(); g.onsuccess = () => res(g.result.map(p => ({ id: p.id, kind: p.kind, name: p.name, thumb: (p.thumb || '').length, keys: Object.keys(p.data).length, strap: p.data.strapStyle }))); }; q.onerror = () => res('dberr'); }));
  console.log('projects', JSON.stringify(projects)); ok(projects.length === 1 && projects[0].kind === 'medal', 'medal project saved');
  console.log('url after save', pg.url());
  // change something, then open the saved project and check it comes back
  const id = projects[0].id;
  await pg.goto(B + 'mawalid.html', { waitUntil: 'networkidle' }); await pg.waitForTimeout(800);
  const cards = await pg.locator('.card[data-id]').count(); ok(cards === 1, 'start screen lists the medal project'); console.log('start screen text:', (await pg.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 400));
  await pg.locator('[data-f=medal]').first().click(); ok(await pg.locator('.card[data-id]').count() === 1, 'medal filter'); await pg.locator('[data-f=book]').first().click(); ok(await pg.locator('.card[data-id]').count() === 0, 'book filter empty');
  await pg.locator('[data-f=all]').first().click(); await pg.locator('#vList').click(); ok(await pg.locator('.list .row[data-id]').count() === 1, 'list view'); await pg.locator('#vGrid').click();
  await pg.locator('.card[data-id]').click(); await pg.waitForTimeout(9000);
  console.log('opened url', pg.url());
  const status = await pg.locator('body').innerText(); ok(/انفتح المشروع/.test(status) || /حفظ التعديلات/.test(status), 'project reopened into the studio');
  ok(await pg.locator('input[aria-label="اسم المشروع"]').inputValue() === 'ميدالية اختبار', 'project name restored');
  ok(await pg.locator('[aria-label="لون الجلد: جملي طبيعي"]').evaluate(b => b.className.includes('bg-[#1C1917]')), 'leather colour restored (جملي طبيعي)');
  await pg.goto(B + 'medal/?studio=1', { waitUntil: 'networkidle' }); await pg.waitForTimeout(3000); ok(await pg.locator('[data-testid=save-project]').count(), 'studio=1 opens the 3D studio');
  await pg.locator('[data-testid=save-project]').click(); await pg.waitForTimeout(2000);
  const n2 = await pg.evaluate(() => new Promise(res => { const q = indexedDB.open('mawalid', 1); q.onsuccess = () => { const g = q.result.transaction('projects').objectStore('projects').count(); g.onsuccess = () => res(g.result); }; }));
  ok(n2 === 1, 'saving again updates the same project (count ' + n2 + ')');
  const cv = await pg.evaluate(() => { const c = document.querySelector('canvas'); return c ? [c.width, c.height] : null; }); console.log('canvas', JSON.stringify(cv));
} catch (e) { console.log('FAIL exception', e.message); }
console.log('errors', JSON.stringify(errs.slice(0, 12)));
await br.close(); srv.close();
