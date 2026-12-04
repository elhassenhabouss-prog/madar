// End-to-end checks against the production build, in the Edge or Chrome already installed.
// Usage: npm run build && npm run preview   (then, in another terminal)   npm run test:e2e
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const URL = process.env.URL ?? 'http://localhost:5188/';
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'msedge' });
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
  await p.locator('.link', { hasText: 'أضف قسمًا' }).click();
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
  assert.equal((await rows(p, 'tasks')).length, 0);
  await p.locator('.toast button').last().click();
  await p.waitForTimeout(200);
  assert.equal((await rows(p, 'tasks')).length, 2);
});

await test('calendar: views, create on a slot, drag, resize, month drag', {}, async (p) => {
  await go(p, 'calendar?view=week');
  const col = p.locator('.tg-col').nth(2);
  await p.locator('.tg-scroll').evaluate((e) => (e.scrollTop = 480));
  const b = await col.boundingBox();
  await p.mouse.click(b.x + b.width / 2, b.y + 10 * 54 + 5);
  await p.locator('.modal .qa input').fill('موعد');
  await p.locator('.modal .qa input').press('Enter');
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
  await p.locator('.seg button', { hasText: '90' }).click();
  assert.equal(await p.locator('.chart').first().locator('.bar').count(), 13);
  await p.locator('.toolbar .link').click();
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
  await p.locator('.modal .btn.danger').click();
  await p.waitForTimeout(300);
  assert.equal((await rows(p, 'tasks')).length, 0);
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
  await p.locator('.modal input').fill('من الهاتف');
  await p.locator('.modal .qa .primary').tap();
  await row(p, 'من الهاتف').waitFor();
  await row(p, 'من الهاتف').locator('.row-main').tap();
  await p.locator('.panel').waitFor();
  await p.goBack();
  await p.locator('.panel').waitFor({ state: 'detached' });
  await p.locator('.bottom button').tap();
  await p.locator('.pop .mi', { hasText: 'الإحصائيات' }).tap();
  await p.locator('h1', { hasText: 'الإحصائيات' }).waitFor();
  for (const r of ['today', 'tasks', 'calendar?view=month', 'calendar?view=week', 'calendar?view=day', 'notes', 'projects', 'focus', 'stats', 'settings']) {
    await go(p, r);
    await p.waitForTimeout(250);
    assert.ok((await p.evaluate(() => document.querySelector('main').scrollWidth - innerWidth)) <= 0, `no sideways scroll on ${r}`);
  }
});

await test('two tabs stay in sync', {}, async (p, ctx) => {
  const q = await ctx.newPage();
  await q.goto(URL);
  await add(p, 'من النافذة الأولى');
  await row(q, 'من النافذة الأولى').waitFor();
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
if (errors.length) console.log('\nBrowser errors:\n' + [...new Set(errors)].join('\n'));
console.log(failed || errors.length ? `\n${failed} failed` : '\nAll end-to-end checks passed');
process.exit(failed || errors.length ? 1 : 0);
