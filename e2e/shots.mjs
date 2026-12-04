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
  for (const r of ['today', 'tasks', 'calendar', 'calendar?view=week', 'calendar?view=month', 'notes/sample-n1', 'notes', 'projects', 'projects/sample-p1', 'focus', 'stats', 'settings', 'tasks?task=sample-t0']) {
    await p.evaluate((h) => (location.hash = '#/' + h), r);
    await p.waitForTimeout(650);
    await p.screenshot({ path: `${out}/${tag}-${r.replace(/[/?=]/g, '_')}.png` });
    const over = await p.evaluate(() => document.querySelector('main').scrollWidth - document.querySelector('main').clientWidth);
    if (over > 0) console.log(tag, r, 'overflow', over);
  }
}
await b.close();
