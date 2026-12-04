// Screenshots of every page with example data. Usage: node e2e/shots.mjs <outDir>
import { chromium } from 'playwright-core';
const out = process.argv[2] ?? 'shots';
const b = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'msedge' });
for (const [tag, o] of Object.entries({
  desk: { viewport: { width: 1380, height: 860 }, locale: 'ar', colorScheme: 'light' },
  dark: { viewport: { width: 1380, height: 860 }, locale: 'fr-FR', colorScheme: 'dark' },
  phone: { viewport: { width: 390, height: 844 }, locale: 'ar', colorScheme: 'light', hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
})) {
  const p = await (await b.newContext(o)).newPage();
  p.on('pageerror', (e) => console.log(tag, 'ERROR', e.message));
  p.on('console', (m) => m.type() === 'error' && console.log(tag, 'console', m.text()));
  await p.goto('http://localhost:5188/');
  await p.locator('.sample-offer button').click();
  await p.locator('.row').first().waitFor();
  // A photo and a voice note, so media is visible too.
  await p.evaluate(() => new Promise((ok) => {
    const c = Object.assign(document.createElement('canvas'), { width: 1200, height: 760 }), x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 760); g.addColorStop(0, '#9fd3e8'); g.addColorStop(.55, '#e9d9b8'); g.addColorStop(1, '#2f6f73');
    x.fillStyle = g; x.fillRect(0, 0, 1200, 760); x.fillStyle = '#fff6da'; x.beginPath(); x.arc(860, 250, 70, 0, 7); x.fill(); x.fillStyle = '#24535c'; x.beginPath(); x.moveTo(0, 560); x.lineTo(330, 300); x.lineTo(640, 560); x.fill();
    c.toBlob((blob) => {
      const r = indexedDB.open('madar');
      r.onsuccess = () => {
        const tx = r.result.transaction(['files', 'notes'], 'readwrite'), now = Date.now();
        tx.objectStore('files').put({ id: 'f-img', name: 'coast.png', type: 'image/png', size: blob.size, blob, createdAt: now });
        tx.objectStore('files').put({ id: 'f-aud', name: 'voice', type: 'audio/webm', size: 10, blob: new Blob(['0123456789'], { type: 'audio/webm' }), createdAt: now });
        const notes = tx.objectStore('notes'), q = notes.get('sample-n2');
        q.onsuccess = () => { const n = q.result; n.doc.content.push({ type: 'media', attrs: { file: 'f-img', kind: 'image', name: 'coast.png', size: 1, dur: 0 } }, { type: 'media', attrs: { file: 'f-aud', kind: 'audio', name: '4 ديسمبر 10:20', size: 1, dur: 47 } }, { type: 'media', attrs: { file: 'f-aud', kind: 'file', name: 'itinerary.pdf', size: 245000, dur: 0 } }, { type: 'paragraph' }); notes.put(n); };
        tx.oncomplete = () => { r.result.close(); ok(); };
      };
    });
  }));
  await p.reload();
  await p.locator('.row').first().waitFor();
  for (const r of ['today', 'tasks', 'calendar', 'calendar?view=week', 'calendar?view=month', 'calendar?view=day', 'notes/sample-n1', 'notes/sample-n2', 'notes', 'habits', 'review', 'trash', 'projects', 'projects/sample-p1', 'focus', 'stats', 'settings', 'tasks?task=sample-t0']) {
    await p.evaluate((h) => (location.hash = '#/' + h), r);
    await p.waitForTimeout(650);
    await p.screenshot({ path: `${out}/${tag}-${r.replace(/[/?=]/g, '_')}.png` });
    const over = await p.evaluate(() => document.querySelector('main').scrollWidth - document.querySelector('main').clientWidth);
    if (over > 0) console.log(tag, r, 'overflow', over);
  }
  const shot = async (n) => { await p.waitForTimeout(500); await p.screenshot({ path: `${out}/${tag}-${n}.png` }); };
  const hash = async (h) => { await p.evaluate((x) => (location.hash = '#/' + x), h); await p.waitForTimeout(500); };
  await hash('projects/sample-p1');
  await p.locator('.toolbar .seg button').nth(1).click();
  await shot('board');
  await hash('notes');
  await p.locator('.nlist .page-head .ib').first().click();
  await shot('notes_grid');
  await p.locator('.place').click();
  await shot('places');
  await p.keyboard.press('Escape');
  await hash('calendar?view=day');
  await p.locator('.cal-head .btn').first().click();
  await shot('plan');
  await p.keyboard.press('n');
  await shot('add');
  await p.keyboard.press('Escape');
  await p.keyboard.press('Control+k');
  await p.locator('.search input').fill(tag === 'dark' ? 'site' : 'ال');
  await shot('search');
  await p.keyboard.press('Escape');
  await hash('tasks');
  await p.locator('.row .row-more').first().click();
  await shot('rowmenu');
}
await b.close();
