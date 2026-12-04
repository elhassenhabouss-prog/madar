// Updates an installed 1.0 or 2.0 to this version on one address, exactly as GitHub Pages does, and checks that nothing is lost.
// Usage: node e2e/upgrade.mjs <folder with the older build> [folder with the new build]
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { chromium } from 'playwright-core';

const [old, next = 'dist'] = process.argv.slice(2);
let root = old;
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const server = createServer(async (q, r) => {
  const path = decodeURIComponent(q.url.split('?')[0]).replace('/madar/', '') || 'index.html';
  try {
    const b = await readFile(join(root, path));
    r.writeHead(200, { 'content-type': TYPE[extname(path)] ?? 'application/octet-stream', 'cache-control': 'max-age=600' }).end(b);
  } catch { r.writeHead(404).end(); }
}).listen(5189);
const URL = 'http://localhost:5189/madar/';
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'msedge' });
const p = await (await browser.newContext({ locale: 'ar', viewport: { width: 1380, height: 860 } })).newPage();
p.setDefaultTimeout(20000);
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
const dump = () => p.evaluate(() => new Promise((res) => {
  const r = indexedDB.open('madar');
  r.onsuccess = async () => {
    const d = r.result, out = { version: d.version };
    for (const s of d.objectStoreNames) out[s] = await new Promise((ok) => { d.transaction(s).objectStore(s).getAll().onsuccess = (e) => ok(e.target.result); });
    d.close(); res(out);
  };
}));
const go = (h) => p.evaluate((x) => (location.hash = '#/' + x), h);

await p.goto(URL);
await p.locator('.sample-offer button').click();
await p.locator('.row').first().waitFor();
await p.locator('main .qa input').first().fill('مهمة من الإصدار الأول غدًا 09:15 !عالية #عمل');
await p.locator('main .qa input').first().press('Enter');
await go('notes');
await p.locator('.nlist .btn.primary').click();
await p.locator('.ned-title').fill('ملاحظة قديمة');
await p.locator('.prose').click();
await p.keyboard.type('نص كُتب في الإصدار الأول');
await p.waitForTimeout(1200);
await go('settings');
await p.locator('.seg button', { hasText: 'ليلي' }).click();
await p.evaluate(() => navigator.serviceWorker.ready);
await p.waitForTimeout(1500);
await p.reload();
await p.waitForFunction(() => navigator.serviceWorker.controller);
const before = await dump();
assert.ok([10, 20].includes(before.version));
const was = before.version === 10 ? '1.0' : '2.0';
console.log(`  ${was} holds`, Object.entries(before).filter(([, v]) => Array.isArray(v)).map(([k, v]) => `${k} ${v.length}`).join(', '));

root = next; // the new version is published
await p.reload();
await p.locator('.toast', { hasText: /تحديث|إصدار/ }).waitFor();
await go('today');
await p.locator('.band').waitFor();
assert.ok(!(await p.locator('.band-edit').count()), 'still the older version until accepted');
await p.locator('.toast button', { hasText: 'تحديث' }).or(p.locator('.toast button').first()).first().click();
await p.locator('.band-edit').waitFor();
await p.locator('.band-bg img').waitFor();
await p.waitForTimeout(800);
const after = await dump();
assert.equal(after.version, 20);
for (const k of ['tasks', 'notes', 'folders', 'projects', 'sessions', 'habits', 'checks', 'goals', 'files', 'reviews']) if (before[k]) assert.deepEqual(after[k], before[k], `${k} unchanged`);
const set = (d) => d.meta.find((x) => x.key === 'settings').value;
const { home, ...rest } = set(before);
if (home) assert.deepEqual((set(after).home ?? home).filter((h) => home.some((x) => x.k === h.k)), home, 'arrangement of the home page');
for (const [k, v] of Object.entries(rest)) assert.deepEqual(set(after)[k], v, `setting ${k}`);
console.log('  new version opened: every record is identical, settings kept');

await go('notes');
await p.locator('.nitems li', { hasText: 'ملاحظة قديمة' }).locator('button').click();
await p.locator('.prose', { hasText: 'نص كُتب في الإصدار الأول' }).waitFor();
await p.locator('.prose').click();
await p.keyboard.press('Control+End');
await p.keyboard.type(' ثم أُكمل');
await p.waitForTimeout(900);
assert.match((await dump()).notes.find((n) => n.title === 'ملاحظة قديمة').text, /الأول ثم أُكمل/);
for (const r of ['today', 'tasks', 'calendar', 'projects', 'habits', 'review', 'focus', 'stats', 'trash', 'settings']) { await go(r); await p.locator('main .page, main > div').first().waitFor(); await p.waitForTimeout(250); }
assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), 'dark');
await p.context().setOffline(true);
await p.reload();
await p.locator('nav a', { hasText: 'العادات والأهداف' }).waitFor();
console.log('  old note edited, every page opens, works offline after the update');
assert.deepEqual(errors, []);
await browser.close();
server.close();
console.log(`Upgrade from ${was} passed`);
