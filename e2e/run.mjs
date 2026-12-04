// End-to-end checks against the production build, in the Edge or Chrome already installed.
// Usage: npm run build && npm run preview   (then, in another terminal)   npm run test:e2e
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const URL = process.env.URL ?? 'http://localhost:5188/';
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'msedge', args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const only = process.argv[2];
let failed = 0;
const errors = [];

async function test(name, opts, fn) {
  if (only && !name.includes(only)) return;
  const ctx = await browser.newContext({ viewport: { width: 1380, height: 860 }, locale: 'ar', acceptDownloads: true, ...opts });
  const p = await ctx.newPage();
  p.setDefaultTimeout(6000);
  p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  p.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
  try {
    await p.goto(URL);
    await p.locator('main h1').first().waitFor();
    await fn(p, ctx);
    console.log('  ok   ', name);
  } catch (e) {
    failed++;
    console.log('  FAIL ', name, '\n', e.message.split('\n').slice(0, 8).join('\n'));
    await p.screenshot({ path: `${process.env.SHOTS ?? '.'}/fail-${failed}.png` }).catch(() => {});
  }
  await ctx.close();
}
const go = (p, h) => p.evaluate((x) => (location.hash = '#/' + x), h);
const row = (p, t) => p.locator('.row', { hasText: t });
const add = async (p, text) => {
  const i = p.locator('main .qa input').first();
  await i.fill(text);
  await i.press('Enter');
};
const rows = (p, store) => p.evaluate((s) => new Promise((res, rej) => {
  const r = indexedDB.open('madar');
  r.onerror = () => rej(r.error);
  r.onsuccess = () => { const g = r.result.transaction(s).objectStore(s).getAll(); g.onsuccess = () => { r.result.close(); res(g.result); }; };
}), store);
const sample = async (p) => { await p.locator('.sample-offer button').click(); await row(p, 'الاتصال بمزوّد').waitFor(); };
const menu = async (p, scope, item) => { await p.locator(`${scope} [aria-label="خيارات"]`).click(); await p.locator('.pop .mi', { hasText: item }).click(); };

await test('task: smart add, persists after reload, complete, undo', {}, async (p) => {
  await add(p, 'اجتماع الفريق اليوم 23:45 !عالية #عمل');
  await row(p, 'اجتماع الفريق').waitFor();
  await p.reload();
  const r = row(p, 'اجتماع الفريق');
  await r.waitFor();
  assert.match(await r.innerText(), /23:45/);
  assert.match(await r.innerText(), /#عمل/);
  const [t] = await rows(p, 'tasks');
  assert.equal(t.priority, 3);
  assert.equal(t.title, 'اجتماع الفريق');
  await r.getByRole('checkbox').click();
  await p.locator('.toast button').last().click();
  await p.waitForTimeout(200);
  assert.equal((await rows(p, 'tasks'))[0].completedAt, null);
  await r.getByRole('checkbox').click();
  await p.locator('.group-head', { hasText: 'أُنجزت اليوم' }).waitFor();
  assert.ok((await rows(p, 'tasks'))[0].completedAt);
});

await test('task detail: title, date picker, priority, subtasks, tags, notes', {}, async (p) => {
  await add(p, 'مهمة مفصلة');
  await row(p, 'مهمة مفصلة').locator('.row-main').click();
  const panel = p.locator('.panel');
  await panel.locator('.panel-title').fill('عنوان معدّل');
  await panel.locator('.prop').first().click();
  await p.locator('.sched-quick button').nth(1).click();
  await p.locator('#sc-time').fill('14:30');
  await p.locator('#sc-rep').selectOption('weekly');
  await p.locator('.sched-foot .primary').click();
  await panel.locator('.prop', { hasText: 'بلا أولوية' }).click();
  await p.locator('.pop .mi', { hasText: 'متوسطة' }).click();
  const sub = panel.getByLabel('أضف مهمة فرعية');
  for (const s of ['أولى', 'ثانية', 'ثالثة']) { await sub.fill(s); await sub.press('Enter'); }
  await panel.locator('.sub').nth(1).getByRole('checkbox').click();
  await panel.getByLabel('أضف وسمًا').fill('بيت');
  await panel.getByLabel('أضف وسمًا').press('Enter');
  await panel.locator('.panel-notes').fill('تفاصيل مهمة');
  await p.keyboard.press('Escape');
  await panel.waitFor({ state: 'detached' });
  await p.waitForTimeout(300);
  const [t] = await rows(p, 'tasks');
  assert.equal(t.title, 'عنوان معدّل');
  assert.equal(t.time, '14:30');
  assert.equal(t.repeat.freq, 'weekly');
  assert.equal(t.priority, 2);
  assert.deepEqual(t.subtasks.map((s) => [s.title, s.done]), [['أولى', false], ['ثانية', true], ['ثالثة', false]]);
  assert.deepEqual(t.tags, ['بيت']);
  assert.equal(t.notes, 'تفاصيل مهمة');
});

await test('repeating task: completing schedules the next one', {}, async (p) => {
  await add(p, 'رياضة كل يوم');
  await row(p, 'رياضة').getByRole('checkbox').click();
  await p.locator('.toast', { hasText: 'غدًا' }).waitFor();
  const l = await rows(p, 'tasks');
  assert.equal(l.length, 2);
  assert.ok(l.find((t) => !t.completedAt).due > l.find((t) => t.completedAt).due);
});

await test('task: delete and undo', {}, async (p) => {
  await add(p, 'للحذف');
  await row(p, 'للحذف').locator('.row-main').click();
  await menu(p, '.panel', 'حذف');
  await row(p, 'للحذف').waitFor({ state: 'detached' });
  await p.locator('.toast button').last().click();
  await row(p, 'للحذف').waitFor();
});

await test('tasks page: grouping, inbox, tag filter, completed', {}, async (p) => {
  await sample(p);
  await go(p, 'tasks');
  await p.locator('.toolbar select').selectOption('priority');
  await p.locator('.group-head', { hasText: 'عالية' }).waitFor();
  await p.locator('.chips .chip', { hasText: 'مالية' }).click();
  assert.equal(await p.locator('.row').count(), 2);
  await p.locator('.seg button', { hasText: 'الوارد' }).click();
  await row(p, 'قراءة كتاب').waitFor();
  assert.equal(await row(p, 'ربط نموذج').count(), 0);
  await p.locator('.seg button', { hasText: 'المكتملة' }).click();
  await p.locator('.row.done').first().waitFor();
});

await test('notes: rich text, checklist, folder, autosave, reload', {}, async (p) => {
  await go(p, 'notes');
  await p.locator('.nlist .btn.primary').click();
  await p.locator('.ned-title').fill('خطة الرحلة');
  await p.locator('.ned-title').press('Enter');
  await p.keyboard.type('مقدمة ');
  await p.getByRole('button', { name: 'عريض' }).click();
  await p.keyboard.type('مهمة');
  await p.keyboard.press('Enter');
  await p.getByRole('button', { name: 'قائمة تحقق' }).click();
  await p.keyboard.type('جواز السفر');
  await p.keyboard.press('Enter');
  await p.keyboard.type('التذاكر');
  await p.locator('.prose input[type=checkbox]').first().click();
  await p.locator('.chip.dashed').click();
  await p.locator('.pop-form input').fill('سفر');
  await p.locator('.pop-form .primary').click();
  await p.locator('.ned-head .chip').first().click();
  await p.locator('.pop .mi', { hasText: 'سفر' }).click();
  await p.locator('.save-state', { hasText: 'محفوظة' }).waitFor();
  await p.reload();
  await p.locator('.prose li[data-checked=true]', { hasText: 'جواز السفر' }).waitFor();
  assert.equal(await p.locator('.prose strong').innerText(), 'مهمة');
  // Checkbox sits on the right of Arabic text.
  const box = await p.locator('.prose input[type=checkbox]').first().boundingBox();
  const text = await p.locator('.prose li p').first().boundingBox();
  assert.ok(box.x > text.x + text.width - 2, 'checkbox side');
  const [n] = await rows(p, 'notes');
  assert.equal(n.title, 'خطة الرحلة');
  assert.ok(n.folderId);
  assert.match(n.text, /التذاكر/);
});

await test('notes: last keystrokes survive leaving the page at once', {}, async (p) => {
  await go(p, 'notes');
  await p.locator('.nlist .btn.primary').click();
  await p.locator('.prose').click();
  await p.keyboard.type('آخر كلمة');
  await go(p, 'today');
  await p.waitForTimeout(900);
  assert.equal((await rows(p, 'notes'))[0]?.text, 'آخر كلمة');
});

await test('notes: link is validated, script URLs refused; empty note discarded', {}, async (p) => {
  await go(p, 'notes');
  await p.locator('.nlist .btn.primary').click();
  await p.locator('.prose').click();
  await p.getByRole('button', { name: 'رابط', exact: true }).click();
  await p.locator('.pop-form input').fill('javascript:alert(1)');
  await p.locator('.pop-form .primary').click();
  await p.locator('.err').waitFor();
  await p.locator('.pop-form input').fill('example.com');
  await p.locator('.pop-form .primary').click();
  assert.equal(await p.locator('.prose a').getAttribute('href'), 'https://example.com/');
  await p.locator('.nlist .btn.primary').click();
  await p.waitForFunction(() => document.querySelector('.ned-title')?.value === '' && !document.querySelector('.prose a'));
  await go(p, 'today');
  await p.waitForTimeout(1000);
  assert.equal((await rows(p, 'notes')).length, 1);
});

await test('projects: create, sections, progress, delete with undo', {}, async (p) => {
  await go(p, 'projects');
  await p.locator('.page-head .primary').click();
  await p.locator('.form input').first().fill('مشروع الاختبار');
  await p.locator('.form-foot .primary').click();
  await p.locator('.proj-head h1', { hasText: 'مشروع الاختبار' }).waitFor();
  await p.locator('.link', { hasText: 'أضف مرحلة' }).click();
  await p.locator('.inline-form input').fill('المرحلة الأولى');
  await p.locator('.inline-form input').press('Enter');
  await p.locator('.sect').nth(1).waitFor();
  await p.waitForTimeout(200);
  assert.equal(await p.locator('.sect').count(), 2, 'one section only');
  const i = p.locator('.sect').nth(1).locator('.qa input');
  await i.fill('أ'); await i.press('Enter');
  await row(p, 'أ').first().waitFor();
  await i.fill('ب'); await i.press('Enter');
  await p.locator('.sect').nth(1).locator('.row').nth(1).waitFor();
  await p.locator('.sect').nth(1).getByRole('checkbox').first().click();
  await p.locator('.proj-head', { hasText: '50%' }).waitFor();
  await menu(p, '.proj-head', 'حذف');
  await p.waitForTimeout(200);
  assert.equal((await rows(p, 'tasks')).filter((t) => !t.deletedAt).length, 0);
  await p.locator('.toast button').last().click();
  await p.waitForTimeout(200);
  assert.equal((await rows(p, 'tasks')).filter((t) => !t.deletedAt).length, 2);
});

await test('calendar: views, create on a slot, drag, resize, month drag', {}, async (p) => {
  await go(p, 'calendar?view=week');
  const col = p.locator('.tg-col').nth(2);
  await p.locator('.tg-scroll').evaluate((e) => (e.scrollTop = 480));
  const b = await col.boundingBox();
  await p.mouse.click(b.x + b.width / 2, b.y + 10 * 54 + 5);
  await p.locator('.modal-wrap .qa input').fill('موعد');
  await p.locator('.modal-wrap .qa input').press('Enter');
  const ev = p.locator('.tev', { hasText: 'موعد' });
  await ev.waitFor();
  let [t] = await rows(p, 'tasks');
  assert.equal(t.time, '10:00');
  const day0 = t.due;
  const e = await ev.boundingBox();
  await p.mouse.move(e.x + 30, e.y + 8);
  await p.mouse.down();
  await p.mouse.move(e.x + 30 - b.width, e.y + 8 + 54, { steps: 8 }); // next day in RTL, one hour later
  await p.mouse.up();
  await p.waitForTimeout(250);
  [t] = await rows(p, 'tasks');
  assert.equal(t.time, '11:00');
  assert.ok(t.due > day0, 'moved to the next day');
  assert.equal(await p.locator('.panel').count(), 0, 'drag does not open the task');
  const z = await ev.locator('.rz').boundingBox();
  await p.mouse.move(z.x + 20, z.y + 3);
  await p.mouse.down();
  await p.mouse.move(z.x + 20, z.y + 57, { steps: 5 });
  await p.mouse.up();
  await p.waitForTimeout(250);
  assert.equal((await rows(p, 'tasks'))[0].duration, 90);
  await p.locator('.seg button', { hasText: 'شهر' }).click();
  const chip = p.locator('.month .ev', { hasText: 'موعد' });
  await chip.dragTo(p.locator('.cell').nth(20));
  await p.waitForTimeout(250);
  assert.notEqual((await rows(p, 'tasks'))[0].due, t.due);
  assert.equal((await rows(p, 'tasks'))[0].time, '11:00');
  await p.locator('.seg button', { hasText: 'يوم' }).click();
  assert.equal(await p.locator('.tg-col').count(), 1);
});

await test('focus: start, survives reload, pause, finishes and records', {}, async (p) => {
  await go(p, 'focus');
  await p.locator('.dial-c .primary').click();
  await p.waitForTimeout(1300);
  await p.reload();
  await p.locator('.dial-c .btn', { hasText: 'إيقاف مؤقت' }).waitFor();
  assert.match(await p.title(), /^24:5\d/);
  // Pretend 25 minutes passed while the tab was asleep.
  await p.evaluate(() => {
    const t = JSON.parse(localStorage.getItem('madar-timer'));
    t.startedAt -= 25 * 60e3; t.endAt = Date.now() + 1500;
    localStorage.setItem('madar-timer', JSON.stringify(t));
  });
  await p.reload();
  await p.locator('.toast', { hasText: 'انتهت جلسة التركيز' }).waitFor();
  const s = await rows(p, 'sessions');
  assert.equal(s.length, 1);
  assert.equal(s[0].minutes, 25);
  await p.locator('.seg button[aria-pressed=true]', { hasText: 'استراحة قصيرة' }).waitFor();
});

await test('search: Ctrl+K, Arabic variants, keyboard open, create', {}, async (p) => {
  await sample(p);
  await p.keyboard.press('Control+k');
  const i = p.locator('.search input');
  await i.fill('مراجعه تصميم');
  await p.locator('.search li', { hasText: 'مراجعة تصميم' }).waitFor();
  await i.fill('القائمه العلويه'); // body text of a note
  await p.locator('.search li', { hasText: 'محضر اجتماع' }).waitFor();
  await p.keyboard.press('Enter');
  await p.locator('.ned-title').waitFor();
  assert.equal(await p.locator('.ned-title').inputValue(), 'محضر اجتماع الإطلاق');
  await p.keyboard.press('Control+k');
  await i.fill('كلمة غير موجودة إطلاقا');
  await p.locator('.search-none').waitFor();
  await p.keyboard.press('Escape');
  await p.locator('.search').waitFor({ state: 'detached' });
});

await test('statistics: figures, ranges, table', {}, async (p) => {
  await sample(p);
  await go(p, 'stats');
  const done = (await rows(p, 'tasks')).filter((t) => t.completedAt && t.completedAt >= new Date().setHours(0, 0, 0, 0) - 6 * 864e5).length;
  assert.equal(Number(await p.locator('.figures dd').first().innerText()), done);
  await p.locator('.seg button', { hasText: '3 أشهر' }).click();
  assert.equal(await p.locator('.chart').first().locator('.bar').count(), 13);
  await p.locator('.toolbar button.link').click();
  await p.locator('.chart table').first().waitFor();
});

await test('backup: export, wipe, import restores everything', {}, async (p) => {
  await sample(p);
  const before = { t: await rows(p, 'tasks'), n: await rows(p, 'notes'), s: await rows(p, 'sessions') };
  await go(p, 'settings');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('.btn', { hasText: 'تصدير' }).click()]);
  const file = await dl.path();
  assert.match(dl.suggestedFilename(), /^madar-\d{4}-\d\d-\d\d\.json$/);
  await p.locator('.btn.danger').click();
  await p.locator('.modal-wrap .btn.danger').click();
  await p.waitForTimeout(300);
  assert.equal((await rows(p, 'tasks')).filter((t) => !t.deletedAt).length, 0);
  const pick = (name, body) => p.locator('input[type=file]').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(body) });
  await pick('bad.json', '{"x":1}');
  await p.locator('.toast', { hasText: 'ليس نسخة احتياطية' }).waitFor();
  await pick('ok.json', readFileSync(file));
  await p.locator('.choice', { hasText: 'دمج' }).click();
  await p.locator('.toast', { hasText: 'اكتمل' }).waitFor();
  assert.deepEqual({ t: await rows(p, 'tasks'), n: await rows(p, 'notes'), s: await rows(p, 'sessions') }, before);
});

await test('settings: French LTR and dark theme persist; sample removal', {}, async (p) => {
  await sample(p);
  await add(p, 'مهمتي الخاصة');
  await go(p, 'settings');
  await p.locator('.btn', { hasText: 'حذف البيانات النموذجية' }).click();
  await p.waitForTimeout(300);
  assert.deepEqual((await rows(p, 'tasks')).map((t) => t.title), ['مهمتي الخاصة']);
  await p.locator('.seg button', { hasText: 'Français' }).click();
  await p.locator('.seg button', { hasText: 'Sombre' }).click();
  await p.waitForTimeout(200);
  await p.reload();
  await p.locator('h1', { hasText: 'Réglages' }).waitFor();
  assert.deepEqual(await p.evaluate(() => [document.documentElement.dir, document.documentElement.lang, document.documentElement.dataset.theme]), ['ltr', 'fr', 'dark']);
});

await test('PWA: installable manifest, works fully offline after first load', {}, async (p, ctx) => {
  await add(p, 'قبل الانقطاع');
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.locator('.toast', { hasText: 'دون إنترنت' }).waitFor({ timeout: 15000 });
  const cdp = await ctx.newCDPSession(p);
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
  assert.deepEqual(installabilityErrors.filter((e) => e.errorId !== 'in-incognito'), []);
  await ctx.setOffline(true);
  await p.reload();
  await row(p, 'قبل الانقطاع').waitFor();
  await add(p, 'أثناء الانقطاع');
  for (const r of ['calendar', 'notes', 'focus', 'stats', 'settings']) { await go(p, r); await p.locator(`.m-${r} :is(h1, .seg)`).first().waitFor(); }
  await go(p, 'today');
  await p.reload();
  await row(p, 'أثناء الانقطاع').waitFor();
  assert.ok(await p.evaluate(() => document.fonts.check('16px "IBM Plex Sans Arabic"', 'مدار')));
});

await test('phone: bottom nav, FAB, sheet, back button closes the task', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, async (p) => {
  await p.locator('.fab').tap();
  await p.locator('.modal-wrap .qa input').fill('من الهاتف');
  await p.locator('.modal-wrap .qa .primary').tap();
  await row(p, 'من الهاتف').waitFor();
  await row(p, 'من الهاتف').locator('.row-main').tap();
  await p.locator('.panel').waitFor();
  await p.goBack();
  await p.locator('.panel').waitFor({ state: 'detached' });
  await p.locator('.bottom button').tap();
  await p.locator('.pop .mi', { hasText: 'الإحصائيات' }).tap();
  await p.locator('h1', { hasText: 'الإحصائيات' }).waitFor();
  for (const r of ['today', 'tasks', 'calendar?view=month', 'calendar?view=week', 'calendar?view=day', 'notes', 'projects', 'focus', 'habits', 'review', 'trash', 'stats', 'settings']) {
    await go(p, r);
    await p.waitForTimeout(250);
    assert.ok((await p.evaluate(() => document.querySelector('main').scrollWidth - innerWidth)) <= 0, `no sideways scroll on ${r}`);
  }
});

const day = (n = 0) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const more = async (p, title, item) => { const r = row(p, title).first(); await r.hover(); await r.locator('.row-more').click(); await p.locator('.pop .mi', { hasText: item }).first().click(); };
const drag = async (p, from, to, dy = 0) => {
  const a = await from.boundingBox(), b = await to.boundingBox();
  await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await p.mouse.down();
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2 + dy, { steps: 12 });
  await p.mouse.up();
  await p.waitForTimeout(300);
};
const png = (p) => p.evaluate(() => { const c = Object.assign(document.createElement('canvas'), { width: 3000, height: 1500 }); const x = c.getContext('2d'); x.fillStyle = '#17b5a5'; x.fillRect(0, 0, 3000, 1500); x.fillStyle = '#0b1a30'; x.fillRect(900, 300, 900, 600); return c.toDataURL('image/png').split(',')[1]; }).then((s) => Buffer.from(s, 'base64'));
/** Files as stored, with their real size read back from the browser. */
const files = (p) => p.evaluate(() => new Promise((res) => {
  const r = indexedDB.open('madar');
  r.onsuccess = () => { const g = r.result.transaction('files').objectStore('files').getAll(); g.onsuccess = async () => { r.result.close(); res(await Promise.all(g.result.map(async (f) => ({ name: f.name, type: f.type, size: (await f.blob.arrayBuffer()).byteLength })))); }; };
}));

await test('notes: image, file and voice note are stored here, survive a reload, and travel in the backup', {}, async (p) => {
  await go(p, 'notes');
  await p.locator('.nlist .new').click();
  await p.locator('.ned-title').fill('رحلة');
  await p.locator('.prose').click();
  await p.keyboard.type('قبل الصورة');
  await p.locator('.tb input[type=file]').first().setInputFiles({ name: 'coast.png', mimeType: 'image/png', buffer: await png(p) });
  await p.locator('.prose .md-img img').waitFor();
  await p.locator('.tb input[type=file]').nth(1).setInputFiles({ name: 'خطة.txt', mimeType: 'text/plain', buffer: Buffer.from('محتوى الملف') });
  await p.locator('.prose .md-file', { hasText: 'خطة.txt' }).waitFor();
  await p.getByRole('button', { name: 'تسجيل صوتي' }).click();
  await p.locator('.recorder i.on').waitFor();
  await p.waitForTimeout(2300);
  await p.locator('.recorder .primary').click();
  await p.locator('.player').waitFor();
  await p.locator('.save-state', { hasText: 'محفوظة' }).waitFor();
  await p.reload();
  const img = p.locator('.prose .md-img img');
  await img.waitFor();
  await p.waitForFunction(() => document.querySelector('.prose .md-img img')?.naturalWidth > 0);
  assert.equal(await img.evaluate((e) => e.naturalWidth), 2200, 'large photos are reduced');
  const stored = await files(p);
  assert.equal(stored.length, 3);
  assert.ok(stored.every((f) => f.size > 0), JSON.stringify(stored));
  await p.locator('.player .play').click();
  await p.waitForFunction(() => document.querySelector('.player audio').currentTime > 0.4);
  const [file] = await Promise.all([p.waitForEvent('download'), p.locator('.md-file', { hasText: 'خطة' }).getByRole('button', { name: /تنزيل/ }).click()]);
  assert.equal(readFileSync(await file.path(), 'utf8'), 'محتوى الملف');
  await img.click();
  await p.locator('.lightbox img').waitFor();
  await p.keyboard.press('Escape');
  await p.locator('.lightbox').waitFor({ state: 'detached' });

  await go(p, 'settings');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('.btn', { hasText: 'تصدير' }).click()]);
  assert.match(dl.suggestedFilename(), /\.madar$/);
  const bytes = readFileSync(await dl.path());
  await p.locator('.btn.danger').click();
  await p.locator('.modal-wrap .btn.danger').click();
  await p.waitForTimeout(300);
  assert.equal((await files(p)).length, 0);
  const pick = (b) => p.locator('input[type=file]').setInputFiles({ name: 'b.madar', mimeType: 'application/octet-stream', buffer: b });
  await pick(bytes.subarray(0, 120));
  await p.locator('.toast', { hasText: /تالف|تعذّرت/ }).waitFor();
  assert.equal((await rows(p, 'notes')).length, 0, 'a damaged copy changes nothing');
  await pick(bytes);
  await p.locator('.modal', { hasText: 'اكتمل التحقق' }).waitFor();
  await p.locator('.choice', { hasText: 'استبدال' }).click();
  await p.locator('.toast', { hasText: 'اكتمل' }).waitFor();
  assert.deepEqual(await files(p), stored);
  await go(p, 'notes/' + (await rows(p, 'notes'))[0].id);
  await p.waitForFunction(() => document.querySelector('.prose .md-img img')?.naturalWidth === 2200);
});

await test('notes: subfolders, tags, favourites, archive, grid, search, trash', {}, async (p) => {
  await sample(p);
  await go(p, 'notes/sample-n3');
  await p.locator('.ned-body .tags input').fill('بيت');
  await p.locator('.ned-body .tags input').press('Enter');
  await p.locator('.fav').click();
  await p.locator('.tagrow .chip', { hasText: 'بيت' }).click();
  assert.equal(await p.locator('.nitems li').count(), 1);
  await go(p, 'notes');
  await p.locator('.nlist .chip', { hasText: 'العمل' }).click();
  await p.locator('.nlist .chip', { hasText: 'اجتماعات' }).click();
  assert.equal(await p.locator('.nitems li').count(), 1);
  await p.locator('.place').click();
  await p.locator('.places .mi', { hasText: 'المفضلة' }).click();
  await p.locator('.nitems li', { hasText: 'قائمة المشتريات' }).waitFor();
  await go(p, 'notes/sample-n3');
  await menu(p, '.ned-head', 'أرشفة');
  await go(p, 'notes');
  await p.waitForTimeout(200);
  assert.equal(await p.locator('.nitems li', { hasText: 'قائمة المشتريات' }).count(), 0);
  await go(p, 'notes?in=archive');
  await p.locator('.nitems li', { hasText: 'قائمة المشتريات' }).waitFor();
  await go(p, 'notes');
  await p.getByRole('button', { name: 'عرض شبكي' }).click();
  await p.locator('.notes.grid .nitems').waitFor();
  await p.locator('.filter input').fill('الجبل'); // only in the body
  await p.waitForTimeout(150);
  assert.equal(await p.locator('.nitems li').count(), 1);
  await p.locator('.nitems button').first().click();
  await p.locator('.ned-title').waitFor();
  await menu(p, '.ned-head', 'حذف');
  await p.locator('.ned-title').waitFor({ state: 'detached' });
  await go(p, 'trash');
  await p.locator('.trash li', { hasText: 'أفكار لعطلة' }).getByRole('button', { name: 'استعادة' }).click();
  await p.locator('.trash li').waitFor({ state: 'detached' });
  assert.equal((await rows(p, 'notes')).filter((n) => n.deletedAt).length, 0);
});

await test('notes: a note and one of its lines become tasks; export', {}, async (p) => {
  await sample(p);
  await go(p, 'notes/sample-n1');
  await p.locator('.prose li', { hasText: 'تحديد موعد النشر' }).locator('p').click();
  await p.getByRole('button', { name: 'مهمة من هذا السطر' }).click();
  await p.locator('.ned-tasks .row', { hasText: 'تحديد موعد النشر' }).waitFor();
  await menu(p, '.ned-head', 'تحويل الملاحظة إلى مهمة');
  await p.locator('.ned-tasks .row', { hasText: 'محضر اجتماع الإطلاق' }).waitFor();
  const t = (await rows(p, 'tasks')).find((x) => x.title === 'محضر اجتماع الإطلاق');
  assert.equal(t.noteId, 'sample-n1');
  assert.equal(t.subtasks.length, 3);
  for (const [item, re] of [['Markdown', /- \[x\] إرسال النصوص/], ['HTML', /<h1[^>]*>محضر/]]) {
    await p.locator('.ned-head [aria-label="خيارات"]').click();
    const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('.pop .mi', { hasText: item }).click()]);
    assert.match(readFileSync(await dl.path(), 'utf8'), re);
  }
});

await test('tasks: snooze, status, deadline, trash and restore, order by dragging', {}, async (p) => {
  for (const x of ['ألف', 'باء', 'جيم']) { await add(p, x + ' اليوم'); await row(p, x).waitFor(); }
  await more(p, 'ألف', 'بدء العمل');
  await row(p, 'ألف').locator('.orb.doing').waitFor();
  await drag(p, row(p, 'جيم').locator('.row-title'), row(p, 'ألف'), -14);
  assert.deepEqual(await p.locator('.group .row-title').allInnerTexts(), ['جيم', 'ألف', 'باء']);
  await p.reload();
  await row(p, 'جيم').waitFor();
  assert.deepEqual(await p.locator('.group .row-title').allInnerTexts(), ['جيم', 'ألف', 'باء']);
  await more(p, 'باء', 'غدًا');
  await p.waitForTimeout(250);
  const get = async (x) => (await rows(p, 'tasks')).find((y) => y.title === x);
  assert.equal((await get('باء')).due, day(1));
  await p.locator('.toast button').last().click();
  await p.waitForTimeout(250);
  assert.equal((await get('باء')).due, day());
  await row(p, 'باء').locator('.row-main').click();
  await p.locator('.prop', { hasText: 'حدّد آخر أجل' }).click();
  await p.locator('.mm-d[aria-current], .mm-d.today, .mm-d.now').first().click();
  await p.waitForTimeout(200);
  assert.equal((await get('باء')).deadline, day());
  await p.keyboard.press('Escape');
  await more(p, 'ألف', 'حذف');
  await go(p, 'trash');
  await p.locator('.trash li', { hasText: 'ألف' }).getByRole('button', { name: 'استعادة' }).click();
  await go(p, 'today');
  await row(p, 'ألف').waitFor();
  await more(p, 'ألف', 'حذف');
  await go(p, 'trash');
  await p.locator('.btn.danger', { hasText: 'إفراغ' }).click();
  await p.locator('.modal-wrap .btn.danger').click();
  await p.locator('.empty-t', { hasText: 'السلة فارغة' }).waitFor();
  assert.equal(await get('ألف'), undefined);
});

await test('projects: goals, dates, board by status', {}, async (p) => {
  await sample(p);
  await go(p, 'projects/sample-p1');
  await p.locator('.link', { hasText: 'أضف هدفًا' }).click();
  await p.locator('.pgoals .inline-form input').fill('ألف زائر');
  await p.locator('.pgoals .inline-form input').press('Enter');
  await p.locator('.pgoals li', { hasText: 'ألف زائر' }).getByRole('checkbox').click();
  await p.waitForTimeout(200);
  assert.ok((await rows(p, 'projects')).find((x) => x.id === 'sample-p1').goals.find((g) => g.title === 'ألف زائر').done);
  await p.locator('.toolbar .seg button', { hasText: 'لوحة' }).click();
  const card = (x) => p.locator('.board .row', { hasText: x });
  const st = async () => (await rows(p, 'tasks')).find((x) => x.title === 'ربط نموذج التواصل');
  const before = await p.locator('.proj-head .ring').innerText();
  await drag(p, card('ربط نموذج').locator('.row-title'), p.locator('.col.doing'));
  assert.equal((await st()).status, 'doing');
  await drag(p, card('ربط نموذج').locator('.row-title'), p.locator('.col.done h2'), 30);
  assert.ok((await st()).completedAt);
  assert.notEqual(await p.locator('.proj-head .ring').innerText(), before, 'progress follows');
});

await test('calendar: time blocking by dragging and by tapping', {}, async (p) => {
  await add(p, 'كتابة المقال اليوم'); await row(p, 'كتابة').waitFor();
  await add(p, 'قراءة التقرير'); await p.waitForTimeout(200);
  await go(p, 'calendar?view=day');
  await p.locator('.cal-head .btn', { hasText: 'تخطيط الوقت' }).click();
  await p.locator('.tg-scroll').evaluate((e) => (e.scrollTop = 8 * 54));
  const col = p.locator('.tg-col').first();
  const cb = await col.boundingBox(), top = (await p.locator('.tg-scroll').boundingBox()).y;
  const s = await p.locator('.tray [data-id]', { hasText: 'كتابة' }).boundingBox().catch(() => null) ?? await p.locator('.tray', { hasText: 'كتابة' }).getByText('كتابة المقال').boundingBox();
  await p.mouse.move(s.x + 30, s.y + 8);
  await p.mouse.down();
  await p.mouse.move(cb.x + 200, top + 2 * 54 + 4, { steps: 10 });
  await p.mouse.up();
  await p.waitForTimeout(300);
  const get = async (x) => (await rows(p, 'tasks')).find((y) => y.title.startsWith(x));
  assert.ok(['09:45', '10:00', '10:15'].includes((await get('كتابة')).time), (await get('كتابة')).time);
  await p.locator('.tray').getByText('قراءة التقرير').click();
  await p.mouse.click(cb.x + 200, top + 5 * 54 + 4);
  await p.waitForTimeout(300);
  assert.deepEqual([(await get('قراءة')).time, (await get('قراءة')).due], ['13:00', day()]);
});

await test('habits, goals and weekly review hold real data', {}, async (p) => {
  await go(p, 'habits');
  await p.locator('.link', { hasText: 'عادة جديدة' }).click();
  await p.locator('.modal-wrap input').first().fill('قراءة');
  await p.locator('.modal-wrap .primary').click();
  await p.locator('.hday.now').click();
  await p.locator('.hlist li', { hasText: 'يوم واحد' }).waitFor();
  await p.locator('.link', { hasText: 'هدف جديد' }).click();
  await p.locator('.modal-wrap input').first().fill('مهمتان كل أسبوع');
  await p.locator('.modal-wrap .seg button', { hasText: 'مهام منجزة' }).click();
  await p.locator('.modal-wrap input[type=number]').fill('2');
  await p.locator('.modal-wrap .primary').click();
  await p.locator('.glist li', { hasText: '0 / 2' }).waitFor();
  await go(p, 'today');
  await p.locator('.hb-today [aria-checked=true]').waitFor();
  for (const x of ['أولى', 'ثانية']) { await add(p, x + ' اليوم'); await row(p, x).getByRole('checkbox').click(); await p.waitForTimeout(450); }
  await go(p, 'habits');
  await p.locator('.glist li', { hasText: 'تحقّق' }).waitFor();
  await go(p, 'review');
  assert.equal(await p.locator('.figures dd').first().innerText(), '2');
  await p.locator('.answers textarea').first().fill('أنجزت ما خططت له');
  await p.locator('.answers textarea').nth(1).fill('البحث');
  await go(p, 'stats');
  await p.waitForTimeout(400);
  const [r] = await rows(p, 'reviews');
  assert.deepEqual([r.wins, r.next], ['أنجزت ما خططت له', 'البحث']);
});

await test('home: blocks can be hidden and stay hidden', {}, async (p) => {
  await sample(p);
  const h = p.locator('.side-head', { hasText: 'المشاريع الجارية' }).or(p.locator('.side-head', { hasText: 'مشاريع جارية' }));
  await h.waitFor();
  await p.getByRole('button', { name: 'تخصيص الصفحة' }).first().click();
  await p.locator('.modal').getByRole('switch', { name: 'المشاريع الجارية' }).click();
  await p.keyboard.press('Escape');
  await h.waitFor({ state: 'detached' });
  await p.reload();
  await row(p, 'الاتصال').waitFor();
  assert.equal(await h.count(), 0);
});

await test('search: filters by type and date, tags, quick actions', {}, async (p) => {
  await sample(p);
  await p.keyboard.press('Control+k');
  await p.locator('.search .chip', { hasText: 'الملاحظات' }).click();
  await p.waitForTimeout(150);
  assert.equal(await p.locator('.search li').count(), 3);
  await p.locator('.search .chip', { hasText: 'الوسوم' }).click();
  await p.locator('.search li', { hasText: 'مالية' }).click();
  await p.locator('.search li', { hasText: 'دفع الإيجار' }).waitFor();
  await p.locator('.search select').selectOption('1');
  await p.locator('.search input').fill('');
  await p.locator('.search li').first().waitFor();
  await p.keyboard.press('Escape');
  await p.keyboard.press('n');
  await p.locator('.add-kinds button', { hasText: 'ملاحظة' }).click();
  await p.locator('.quick-note textarea').fill('فكرة سريعة\nتفاصيلها');
  await p.keyboard.press('Control+Enter');
  await p.locator('.toast', { hasText: 'حُفظت الملاحظة' }).waitFor();
  assert.ok((await rows(p, 'notes')).some((n) => n.title === 'فكرة سريعة' && n.text === 'تفاصيلها'));
});

await test('focus: own length, linked task, real minutes', {}, async (p) => {
  await add(p, 'كتابة التقرير اليوم');
  await more(p, 'كتابة', 'ابدأ التركيز');
  await p.locator('.dial-c .btn', { hasText: 'إيقاف مؤقت' }).waitFor();
  await p.evaluate(() => { const t = JSON.parse(localStorage.getItem('madar-timer')); t.startedAt -= 7 * 60e3; if (t.endAt) t.endAt -= 7 * 60e3; localStorage.setItem('madar-timer', JSON.stringify(t)); });
  await p.reload();
  await p.locator('.dial-c .btn').last().waitFor();
  assert.match(await p.title(), /^1[78]:/);
});

await test('reminder: fires at its time while the app is open', { permissions: ['notifications'] }, async (p) => {
  await p.evaluate(() => { window.__n = []; const N = function (t, o) { window.__n.push([t, o?.body]); }; N.permission = 'granted'; N.requestPermission = async () => 'granted'; Object.defineProperty(window, 'Notification', { value: N }); ServiceWorkerRegistration.prototype.showNotification = async (t, o) => { window.__n.push([t, o?.body]); }; });
  await go(p, 'settings');
  await p.getByRole('switch', { name: /تنبيه المهام/ }).click();
  await go(p, 'today');
  const d = new Date(Date.now() - 60e3), hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  await add(p, 'دواء اليوم ' + hm);
  await p.waitForFunction(() => window.__n.some((x) => x[0] === 'دواء'));
  await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => window.__n.filter((x) => x[0] === 'دواء').length), 1);
});

await test('phone: hold and drag, note editor, voice from the add button', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, async (p, ctx) => {
  for (const x of ['ألف', 'باء']) { await p.locator('.fab').tap(); await p.locator('.modal-wrap .qa input').fill(x); await p.locator('.modal-wrap .qa .primary').tap(); await row(p, x).waitFor(); }
  const cdp = await ctx.newCDPSession(p);
  const a = await row(p, 'باء').boundingBox(), b = await row(p, 'ألف').boundingBox();
  const x = a.x + a.width / 2, y0 = a.y + a.height / 2, y1 = b.y + 4;
  const touch = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await touch('touchStart', y0);
  await p.waitForTimeout(480);
  for (let i = 1; i <= 8; i++) await touch('touchMove', y0 + ((y1 - y0) * i) / 8);
  await touch('touchEnd', y1);
  await p.waitForTimeout(300);
  assert.deepEqual(await p.locator('.group .row-title').allInnerTexts(), ['باء', 'ألف']);
  await p.locator('.bottom a', { hasText: 'الملاحظات' }).tap();
  await p.locator('.nlist .new').tap();
  await p.locator('.ned-title').fill('ملاحظة الهاتف');
  await p.locator('.prose').tap();
  await p.keyboard.type('نص من الهاتف');
  const tb = await p.locator('.tb').boundingBox();
  assert.ok(tb.y > 600, 'formatting stays near the thumb');
  await p.locator('.ned-head .back').tap();
  await p.locator('.nitems li', { hasText: 'ملاحظة الهاتف' }).waitFor();
  await p.locator('.bottom a', { hasText: 'اليوم' }).tap();
  await p.locator('.fab').tap();
  await p.locator('.add-kinds button', { hasText: 'تسجيل صوتي' }).tap();
  await p.locator('.recorder i.on').waitFor();
  await p.waitForTimeout(1300);
  await p.locator('.recorder .primary').tap();
  await p.locator('.neditor .player').waitFor();
  assert.equal((await files(p)).length, 1);
  const small = await p.evaluate(() => [...document.querySelectorAll('.bottom a, .bottom button, .tb button, .ned-head button')].filter((e) => e.offsetParent && e.getBoundingClientRect().height < 32).length);
  assert.equal(small, 0, 'touch sizes');
});

await test('nothing leaves the device', {}, async (p) => {
  const out = [];
  p.on('request', (r) => { if (!r.url().startsWith(URL) && !/^(blob|data):/.test(r.url())) out.push(r.url()); });
  await sample(p);
  for (const r of ['tasks', 'calendar', 'notes/sample-n1', 'projects/sample-p1', 'focus', 'habits', 'review', 'stats', 'settings']) { await go(p, r); await p.waitForTimeout(250); }
  assert.deepEqual(out, []);
});

await test('two tabs stay in sync', {}, async (p, ctx) => {
  const q = await ctx.newPage();
  await q.goto(URL);
  await add(p, 'من النافذة الأولى');
  await row(q, 'من النافذة الأولى').waitFor();
});

const studio = async (p) => { await p.locator('.band-edit').click(); await p.locator('.st-grid img').first().waitFor(); };
const photo = (p, name) => p.getByRole('button', { name, exact: true });
const shown = (p, scope = 'main') => p.locator(`${scope} .band-bg img`).last();
const settled = async (p, scope) => { await p.waitForFunction((s) => document.querySelectorAll(`${s} .band-bg img`).length === 1, scope); await p.waitForTimeout(650); };
const hero = async (p) => (await rows(p, 'meta')).find((x) => x.key === 'settings')?.value.hero;
const bigPhoto = (p) => p.evaluate(async () => {
  const c = Object.assign(document.createElement('canvas'), { width: 4000, height: 3000 }), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 4000, 3000); x.fillStyle = '#ffd400'; x.fillRect(0, 0, 4000, 900);
  const b = new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9))).arrayBuffer());
  let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return btoa(s);
});

await test('background: live preview, cancel, apply, kept after reload and offline, default restored', {}, async (p, ctx) => {
  await sample(p);
  await p.evaluate(() => navigator.serviceWorker.ready);
  const first = await shown(p).getAttribute('src');
  await studio(p);
  await photo(p, 'جبال 2').click();
  await p.waitForFunction((s) => { const l = document.querySelectorAll('.st-card .band-bg img'); return l.length && l[l.length - 1].src !== new window.URL(s, location.href).href; }, first);
  assert.equal(await shown(p).getAttribute('src'), first, 'the page changes only after applying');
  await p.keyboard.press('Escape');
  await p.locator('.modal-wrap').waitFor({ state: 'detached' });
  assert.equal((await hero(p))?.id ?? 'desert-1', 'desert-1');
  await studio(p);
  await photo(p, 'جبال 2').click();
  await p.locator('.st-slide input').first().focus();
  for (let i = 0; i < 10; i++) await p.keyboard.press('ArrowUp');
  await p.getByRole('button', { name: 'اعتماد الخلفية' }).click();
  await p.locator('.toast', { hasText: 'تغيّرت الخلفية' }).waitFor();
  const h = await hero(p);
  assert.equal(h.id, 'mountain-2');
  assert.ok(h.dim > 0.25, `dim ${h.dim}`);
  await ctx.setOffline(true);
  await p.reload();
  await p.waitForFunction(() => { const i = document.querySelector('main .band-bg img'); return i?.src.startsWith('blob:') && i.naturalWidth === 1760; });
  await studio(p);
  await photo(p, 'جبال 4').click();
  await p.locator('.toast', { hasText: 'تحتاج إلى اتصال' }).waitFor();
  await p.getByRole('button', { name: 'استعادة الافتراضية' }).click();
  await p.locator('.modal-wrap').waitFor({ state: 'detached' });
  await p.waitForFunction(() => [...document.querySelectorAll('main .band-bg img')].at(-1)?.src.endsWith('bg/desert-1.webp'));
  assert.equal((await hero(p)).id, 'desert-1');
  errors.splice(0, errors.length, ...errors.filter((e) => !/ERR_INTERNET_DISCONNECTED|Failed to fetch/.test(e)));
});

for (const [size, o] of [['desktop', {}], ['phone', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }]]) await test(`background: own photo, no photo, wrong file (${size})`, o, async (p) => {
  await studio(p);
  await p.locator('.studio input[type=file]').setInputFiles({ name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a photo') });
  await p.locator('.toast', { hasText: 'تعذّر فتح هذه الصورة' }).waitFor();
  await p.locator('.studio input[type=file]').setInputFiles({ name: 'me.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(await bigPhoto(p), 'base64') });
  await photo(p, 'صورة من جهازك').last().and(p.locator('[aria-pressed=true]')).waitFor();
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  const foot = await p.locator('.st-foot').boundingBox();
  assert.ok(foot.y + foot.height <= p.viewportSize().height, 'the buttons stay on screen');
  await p.getByRole('button', { name: 'اعتماد الخلفية' }).click();
  await p.locator('.modal-wrap').waitFor({ state: 'detached' });
  const own = (await p.evaluate(() => new Promise((res) => { const r = indexedDB.open('madar'); r.onsuccess = () => { r.result.transaction('meta').objectStore('meta').get('heroOwn').onsuccess = (e) => { r.result.close(); res([e.target.result.value.size, e.target.result.value.type]); }; }; })));
  assert.ok(own[0] < 600_000 && own[1] === 'image/webp', String(own));
  await p.reload();
  await p.waitForFunction(() => document.querySelector('main .band-bg img')?.naturalWidth === 2000);
  await studio(p);
  await p.getByRole('button', { name: 'بلا صورة' }).click();
  await p.getByRole('button', { name: 'اعتماد الخلفية' }).click();
  await p.locator('main .band.plain').waitFor();
  assert.equal(await p.locator('main .band-bg img').count(), 0);
  await studio(p);
  await photo(p, 'صورة من جهازك').last().click();
  await p.getByRole('button', { name: 'اعتماد الخلفية' }).click();
  await p.waitForFunction(() => document.querySelector('main .band-bg img')?.naturalWidth === 2000);
});

for (const [size, o] of [['light desktop', {}], ['dark phone', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, colorScheme: 'dark' }]]) await test(`background: text readable over all 36 photos, measured on screen (${size})`, o, async (p) => {
  await sample(p);
  await studio(p);
  // The slider at its lowest, and the words hidden so only what is behind them is measured.
  const s = p.locator('.st-slide input').first();
  await s.focus();
  await s.press('Home');
  await p.addStyleTag({ content: '.st-card :is(h1 > *, dt, dd, .band-pct, .arc-h) { color: transparent !important; text-shadow: none !important } .st-card .band-pct, .st-card .arc svg { visibility: hidden }' });
  const low = [];
  for (const b of await p.locator('.st-grid button:has(img)').all()) {
    const name = await b.getAttribute('aria-label');
    await b.click();
    await p.waitForFunction((x) => x.getAttribute('aria-pressed') === 'true', await b.elementHandle());
    await p.waitForTimeout(80);
    await settled(p, '.st-card');
    const card = p.locator('.st-card');
    const png = (await card.screenshot()).toString('base64');
    const worst = await card.evaluate(async (el, data) => {
      const bmp = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob());
      const c = Object.assign(document.createElement('canvas'), { width: bmp.width, height: bmp.height }), x = c.getContext('2d');
      x.drawImage(bmp, 0, 0);
      const o = el.getBoundingClientRect(), k = bmp.width / o.width;
      const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), L = (r, g, b) => 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      const out = {};
      for (const t of el.querySelectorAll('h1 > *, dt, dd, .arc-h')) {
        const q = document.createRange(); q.selectNodeContents(t);
        const r = q.getBoundingClientRect();
        if (t.closest('.band-pct') || !r.width) continue;
        const d = x.getImageData((r.left - o.left) * k, (r.top + 2 - o.top) * k, Math.max(1, r.width * k), Math.max(1, (r.height - 4) * k)).data, l = [];
        for (let i = 0; i < d.length; i += 4) l.push(L(d[i], d[i + 1], d[i + 2]));
        l.sort((a, b) => a - b);
        const ink = t.matches('h1 > span, dd') ? 1 : L(223, 232, 241);
        out[t.textContent] = (ink + 0.05) / (l[Math.floor(l.length * 0.95)] + 0.05);
      }
      return Object.entries(out).sort((a, b) => a[1] - b[1])[0];
    }, png);
    if (worst[1] < 4.5 && process.env.SHOTS) await card.screenshot({ path: `${process.env.SHOTS}/low-${size[0]}-${low.length}.png` });
    if (worst[1] < 4.5) low.push(`${name}: ${worst[0]} ${worst[1].toFixed(2)}`);
  }
  assert.deepEqual(low, []);
});

await test('theme: switches with the button, is remembered, and the photo stays', {}, async (p) => {
  await sample(p);
  await p.getByRole('button', { name: 'تبديل الوضع الليلي' }).click();
  await p.locator('html[data-theme=dark]').waitFor();
  await p.waitForFunction(() => !document.documentElement.classList.contains('retheme'));
  await p.reload();
  await p.locator('html[data-theme=dark] main .band-bg img').waitFor();
  await p.getByRole('button', { name: 'تبديل الوضع الليلي' }).click();
  await p.locator('html[data-theme=light]').waitFor();
});

await test('home: goals and week widgets follow the data', {}, async (p) => {
  await sample(p);
  const n = Number(await p.locator('.wk-sum b').innerText());
  await p.locator('.aims .step').first().click();
  await p.locator('.aims bdi', { hasText: '6 / 12' }).waitFor();
  await row(p, 'الاتصال بمزوّد').getByRole('checkbox').click();
  await p.waitForFunction((x) => Number(document.querySelector('.wk-sum b').textContent) === x, n + 1);
  await p.locator('.band-stats dd', { hasText: /^2$/ }).waitFor();
  await p.getByRole('button', { name: 'تخصيص الصفحة' }).first().click();
  await p.getByRole('switch', { name: 'إنجاز الأسبوع' }).click();
  await p.locator('.wk').waitFor({ state: 'detached' });
});

await test('5,000 tasks: page opens and search answers quickly', {}, async (p) => {
  await add(p, 'قالب');
  await row(p, 'قالب').waitFor();
  await p.evaluate(() => new Promise((res) => {
    const r = indexedDB.open('madar');
    r.onsuccess = () => {
      const tx = r.result.transaction('tasks', 'readwrite'), s = tx.objectStore('tasks');
      s.getAll().onsuccess = (e) => { for (let i = 0; i < 5000; i++) s.put({ ...e.target.result[0], id: 'x' + i, title: 'مهمة رقم ' + i, due: i % 3 ? null : '2027-05-05', completedAt: i % 2 ? Date.now() - i * 36e5 : null }); };
      tx.oncomplete = () => { r.result.close(); res(); };
    };
  }));
  const a = Date.now();
  await p.reload();
  await row(p, 'قالب').waitFor();
  const load = Date.now() - a;
  await p.keyboard.press('Control+k');
  const b = Date.now();
  await p.locator('.search input').fill('رقم 4998');
  await p.locator('.search li', { hasText: '4998' }).first().waitFor();
  const find = Date.now() - b;
  console.log(`         load ${load} ms, search ${find} ms`);
  assert.ok(load < 4000 && find < 1000);
});

await browser.close();
// The wrong file in that scenario is meant to be unreadable.
const faults = errors.filter((e) => !/ERR_FILE_NOT_FOUND/.test(e) || !e.startsWith('background: own photo'));
errors.splice(0, errors.length, ...faults);
if (errors.length) console.log('\nBrowser errors:\n' + [...new Set(errors)].join('\n'));
console.log(failed || errors.length ? `\n${failed} failed` : '\nAll end-to-end checks passed');
process.exit(failed || errors.length ? 1 : 0);
