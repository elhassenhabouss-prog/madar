import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { addMonths, monthGrid, startOfWeek } from '../lib/dates';
import { nextAfter, nextDue, occurrences } from '../lib/recurrence';
import { parseQuick } from '../lib/parse';
import { fold, highlight } from '../lib/text';
import { search } from '../lib/search';
import { db } from '../lib/db';
import * as A from '../lib/actions';
import { exportBackup, importBackup, parseBackup, readBackup, restoreSafety, safetyAt } from '../lib/backup';
import { onTime, streak } from '../lib/stats';

const NOW = '2026-12-04'; // Friday
const wipe = () => Promise.all(db.tables.map((t) => t.clear()));

describe('dates', () => {
  it('clamps short months and restores the anchor day', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2027-02-28', 1, 31)).toBe('2027-03-31');
  });
  it('builds whole weeks', () => {
    expect(startOfWeek(NOW, 6)).toBe('2026-11-28');
    const g = monthGrid(NOW, 1);
    expect(g.length % 7).toBe(0);
    expect(g[0]).toBe('2026-11-30');
    expect(g).toContain('2026-12-31');
  });
});

describe('recurrence', () => {
  it('weekly on several days, every 2 weeks', () => {
    const r = { freq: 'weekly' as const, interval: 2, days: [1, 4] };
    expect(nextAfter('2026-11-30', r)).toBe('2026-12-03');
    expect(nextAfter('2026-12-03', r)).toBe('2026-12-14');
  });
  it('skips missed occurrences but never today', () => {
    expect(nextDue('2026-11-20', { freq: 'daily', interval: 1 }, NOW)).toBe(NOW);
    expect(nextDue('2026-12-10', { freq: 'daily', interval: 1 }, NOW)).toBe('2026-12-11');
  });
  it('projects future occurrences', () => {
    const t = { due: '2026-01-31', repeat: { freq: 'monthly' as const, interval: 1, anchorDay: 31 }, completedAt: null };
    expect(occurrences(t, '2026-02-01', '2026-04-30')).toEqual(['2026-02-28', '2026-03-31', '2026-04-30']);
    const d = { due: '2026-12-01', repeat: { freq: 'daily' as const, interval: 3 }, completedAt: null };
    expect(occurrences(d, '2026-12-05', '2026-12-11')).toEqual(['2026-12-07', '2026-12-10']);
  });
});

describe('quick add', () => {
  it('reads Arabic', () => {
    expect(parseQuick('اجتماع الفريق غدًا الساعة 15:30 !عالية #عمل', NOW)).toEqual({
      title: 'اجتماع الفريق', due: '2026-12-05', time: '15:30', priority: 3, tags: ['عمل'], repeat: null,
    });
    expect(parseQuick('دواء كل يوم الساعة ٨ مساءً', NOW)).toMatchObject({ title: 'دواء', time: '20:00', due: NOW, repeat: { freq: 'daily' } });
    expect(parseQuick('رياضة كل يوم الأحد', NOW)).toMatchObject({ title: 'رياضة', due: '2026-12-06', repeat: { freq: 'weekly', days: [0] } });
    expect(parseQuick('تسليم بعد غد', NOW)).toMatchObject({ title: 'تسليم', due: '2026-12-06' });
  });
  it('reads French', () => {
    expect(parseQuick('Appeler le client après-demain à 9h30 !2', NOW)).toMatchObject({ title: 'Appeler le client', due: '2026-12-06', time: '09:30', priority: 2 });
    expect(parseQuick('Rapport lundi 14h', NOW)).toMatchObject({ title: 'Rapport', due: '2026-12-07', time: '14:00' });
    expect(parseQuick('Facture 15/01', NOW)).toMatchObject({ title: 'Facture', due: '2027-01-15' });
  });
  it('leaves ordinary text alone', () => {
    expect(parseQuick('شراء 3 كتب', NOW)).toMatchObject({ title: 'شراء 3 كتب', due: null, time: null });
    expect(parseQuick('Lire le chapitre 12', NOW)).toMatchObject({ title: 'Lire le chapitre 12', time: null });
    expect(parseQuick('تاريخ 45/13', NOW)).toMatchObject({ title: 'تاريخ 45/13', due: null });
  });
});

describe('search', () => {
  beforeEach(wipe);
  it('folds Arabic variants and accents, and ranks titles first', async () => {
    expect(fold('إدارةُ المُهِمّات')).toBe(fold('اداره المهمات'));
    expect(fold('Réunion Œuvre')).toBe('reunion oeuvre');
    await A.createTask({ title: 'مراجعة الخطة' });
    await A.createNote({ title: 'أفكار', text: 'نص عن مراجعه قديمة' });
    await A.createProject({ name: 'Été à la mer' });
    const d = { tasks: await db.tasks.toArray(), notes: await db.notes.toArray(), projects: await db.projects.toArray() };
    expect(search('مراجعة', d).map((h) => h.kind)).toEqual(['task', 'note']);
    expect(search('ete mer', d)).toHaveLength(1);
    expect(search('لا يوجد', d)).toHaveLength(0);
  });
  it('highlights the original spelling', () => {
    expect(highlight('الإدارةُ اليوم', ['اداره']).find((x) => x.hit)?.t).toMatch(/^إدارة/);
  });
  it('stays fast with 10,000 records', async () => {
    const t = await A.createTask({ title: 'x' });
    const tasks = Array.from({ length: 10000 }, (_, i) => ({ ...t, id: String(i), title: `مهمة رقم ${i} للمراجعة`, notes: 'تفاصيل '.repeat(10) }));
    const d = { tasks, notes: [], projects: [] };
    search('مراجعة', d);
    const a = performance.now();
    expect(search('مهمه 9999', d)).toHaveLength(1);
    expect(performance.now() - a).toBeLessThan(60);
  });
});

describe('storage', () => {
  beforeEach(wipe);
  it('repeating task: completing creates the next one, reopening removes it', async () => {
    const t = await A.createTask({ title: 'x', due: NOW, repeat: { freq: 'daily', interval: 1 }, subtasks: [{ id: 's', title: 's', done: true }] });
    await A.toggleTask(t.id, NOW);
    const next = (await db.tasks.toArray()).find((x) => x.id !== t.id)!;
    expect(next).toMatchObject({ due: '2026-12-05', completedAt: null, subtasks: [{ done: false }] });
    await A.toggleTask(t.id, NOW);
    expect(await db.tasks.toArray()).toHaveLength(1);
    expect((await db.tasks.get(t.id))!.completedAt).toBeNull();
  });
  it('clearing the date clears time and repeat', async () => {
    const t = await A.createTask({ title: 'x', due: NOW, time: '10:00', repeat: { freq: 'daily', interval: 1 } });
    await A.updateTask(t.id, { due: null });
    expect(await db.tasks.get(t.id)).toMatchObject({ due: null, time: null, repeat: null });
  });
  it('a deleted project waits in the trash with its tasks, and comes back whole', async () => {
    const p = await A.createProject({ name: 'p' });
    await A.createTask({ title: 'x', projectId: p.id });
    const n = await A.createNote({ projectId: p.id });
    const undo = await A.removeProject(p.id);
    expect((await db.tasks.toArray()).every((t) => t.deletedAt)).toBe(true);
    expect((await db.notes.get(n.id))!.deletedAt).toBeNull();
    await undo();
    expect((await db.tasks.toArray()).map((t) => t.deletedAt)).toEqual([null]);
    expect((await db.projects.get(p.id))!.deletedAt).toBeNull();
    expect((await db.notes.get(n.id))!.projectId).toBe(p.id);
  });
  it('backup round-trips, and merge keeps the newer copy', async () => {
    const t = await A.createTask({ title: 'قديم', due: NOW, tags: ['a'] });
    await A.createNote({ title: 'n', doc: { type: 'doc', content: [] }, text: 'نص' });
    const { blob, ext } = await exportBackup(db);
    expect(ext).toBe('json');
    const b = await readBackup(blob);
    expect(b.data.tasks).toEqual(await db.tasks.toArray());
    expect(b.data.notes).toEqual(await db.notes.toArray());
    await db.tasks.update(t.id, { title: 'جديد', updatedAt: t.updatedAt + 10 });
    await importBackup(db, b, 'merge');
    expect((await db.tasks.get(t.id))!.title).toBe('جديد');
    await importBackup(db, b, 'replace');
    expect((await db.tasks.get(t.id))!.title).toBe('قديم');
    expect(await db.tasks.count()).toBe(1);
    // The state before the import is one step away, in both directions.
    expect(await safetyAt(db)).toBeGreaterThan(0);
    await restoreSafety(db);
    expect((await db.tasks.get(t.id))!.title).toBe('جديد');
  });
  it('rejects foreign files and repairs damaged records', async () => {
    await expect(parseBackup('nope')).rejects.toThrow('json');
    await expect(parseBackup('{"a":1}')).rejects.toThrow('format');
    await expect(parseBackup('{"app":"madar","version":9,"data":{}}')).rejects.toThrow('version');
    const b = await parseBackup(JSON.stringify({
      app: 'madar', version: 1,
      data: { tasks: [{ id: '1', title: 5, due: '2026-99-99', time: 'zz', priority: 77, projectId: 'ghost' }, { title: 'no id' }, null] },
    }));
    expect(b.data.tasks).toHaveLength(1);
    expect(b.data.tasks[0]).toMatchObject({ title: '', due: null, time: null, priority: 3 });
    await importBackup(db, b, 'merge');
    expect((await db.tasks.get('1'))!.projectId).toBeNull();
  });
});

describe('stats', () => {
  beforeEach(wipe);
  it('streak and punctuality', async () => {
    const at = (day: string) => new Date(day + 'T12:00').getTime();
    await A.createTask({ title: 'a', due: '2026-12-03', completedAt: at('2026-12-03') });
    await A.createTask({ title: 'b', due: '2026-12-01', completedAt: at('2026-12-02') });
    await A.createTask({ title: 'c', due: '2026-12-01' });
    const ts = await db.tasks.toArray();
    expect(streak(ts, NOW)).toBe(2);
    expect(onTime(ts, '2026-11-28', NOW)).toEqual({ total: 3, ok: 1 });
  });
});
