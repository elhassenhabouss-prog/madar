import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { beforeEach, describe, expect, it } from 'vitest';
import * as A from '../lib/actions';
import { exportBackup, importBackup, parseBackup, readBackup, restoreSafety } from '../lib/backup';
import { addDays } from '../lib/dates';
import { db, MadarDB } from '../lib/db';
import { search } from '../lib/search';
import { goalValue, habitPlan, habitStreak, hourStats } from '../lib/stats';
import type { Goal, Habit } from '../lib/types';

const NOW = '2026-12-04'; // Friday
const at = (d: string, h = '12:00') => new Date(`${d}T${h}`).getTime();
const wipe = () => Promise.all(db.tables.map((t) => t.clear()));
beforeEach(wipe);

/** Records exactly as 1.0 wrote them. */
const V1 = {
  tasks: [{ id: 't1', title: 'مهمة قديمة', notes: 'n', priority: 2, due: NOW, time: '10:00', duration: 45, projectId: 'p1', sectionId: 's1', tags: ['عمل'], subtasks: [{ id: 'a', title: 'b', done: true }], repeat: { freq: 'weekly', interval: 1, days: [5] }, completedAt: null, nextId: null, createdAt: 1, updatedAt: 2 }],
  notes: [{ id: 'n1', title: 'ملاحظة', doc: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'نص' }] }] }, text: 'نص', folderId: 'f1', projectId: 'p1', pinned: true, createdAt: 1, updatedAt: 2 }],
  folders: [{ id: 'f1', name: 'مجلد', createdAt: 1 }],
  projects: [{ id: 'p1', name: 'مشروع', description: 'd', color: 3, status: 'active', deadline: '2026-12-31', sections: [{ id: 's1', name: 'قسم' }], createdAt: 1, updatedAt: 2 }],
  sessions: [{ id: 'x1', taskId: 't1', day: NOW, startedAt: 5, minutes: 25 }],
  meta: [{ key: 'settings', value: { lang: 'fr', theme: 'dark', weekStart: 1, focusMin: 40, shortMin: 5, longMin: 15, sound: true, reminders: false, lastBackup: 7 } }],
};
const V1_STORES = { tasks: 'id, due, projectId, completedAt', notes: 'id, folderId, projectId, updatedAt', folders: 'id', projects: 'id, status', sessions: 'id, day, taskId', meta: 'key' };

describe('moving from 1.0 to 2.0', () => {
  it('opens a 1.0 database, keeps every record untouched and fills new fields when reading', async () => {
    const old = new Dexie('from-v1');
    old.version(1).stores(V1_STORES);
    for (const [k, rows] of Object.entries(V1)) await old.table(k).bulkAdd(rows);
    old.close();

    const now = new MadarDB('from-v1');
    expect(await now.tasks.get('t1')).toEqual({ ...V1.tasks[0], status: 'todo', deadline: null, remind: 0, order: null, noteId: null, deletedAt: null });
    expect(await now.notes.get('n1')).toEqual({ ...V1.notes[0], favorite: false, archived: false, tags: [], deletedAt: null });
    expect((await now.folders.get('f1'))!.parentId).toBeNull();
    expect(await now.projects.get('p1')).toMatchObject({ ...V1.projects[0], start: null, goals: [] });
    expect(await now.sessions.toArray()).toEqual(V1.sessions);
    expect(await now.meta.toArray()).toEqual(V1.meta);
    expect(await now.habits.count()).toBe(0);
    now.close();

    // What is on disk is still byte for byte what 1.0 wrote.
    const raw = new Dexie('from-v1');
    await raw.open();
    for (const [k, rows] of Object.entries(V1)) expect(await raw.table(k).toArray()).toEqual(rows);
    raw.close();
  });
  it('edits, deletes and restores old records normally', async () => {
    await db.tasks.bulkPut(V1.tasks as never);
    await db.projects.bulkPut(V1.projects as never);
    await db.notes.bulkPut(V1.notes as never);
    const undo = await A.removeProject('p1');
    expect((await db.tasks.get('t1'))!.deletedAt).toBeTruthy();
    await undo();
    expect((await db.tasks.get('t1'))!.deletedAt).toBeNull();
    await A.purge(Date.now() + 1);
    expect([await db.tasks.count(), await db.notes.count(), await db.projects.count()]).toEqual([1, 1, 1]);
    await A.toggleTask('t1', NOW);
    expect((await db.tasks.toArray()).find((t) => !t.completedAt)).toMatchObject({ due: '2026-12-11', status: 'todo', sectionId: 's1' });
  });
  it('accepts a 1.0 backup file', async () => {
    const b = await readBackup(new Blob([JSON.stringify({ app: 'madar', version: 1, exportedAt: '2026-11-01T00:00:00Z', data: V1 }, null, 1)]));
    await importBackup(db, b, 'merge');
    await importBackup(db, b, 'merge');
    expect(await db.tasks.toArray()).toHaveLength(1);
    expect(await db.tasks.get('t1')).toMatchObject(V1.tasks[0]);
    expect(await db.notes.get('n1')).toMatchObject(V1.notes[0]);
  });
});

const media = (file: string) => ({ type: 'doc', content: [{ type: 'media', attrs: { file, kind: 'image', name: 'a.png', size: 3, dur: 0 } }] });
const file = (id: string, bytes: number[], createdAt = 1) => ({ id, name: 'a.png', type: 'image/png', size: bytes.length, createdAt, blob: new Blob([new Uint8Array(bytes)], { type: 'image/png' }) });
const bytesOf = async (b: Blob) => [...new Uint8Array(await b.arrayBuffer())];

describe('backup with attachments', () => {
  // fake-indexeddb cannot clone Blob contents, so the stored files are supplied directly. The browser run covers real storage.
  const withFiles = (files: ReturnType<typeof file>[]) =>
    Object.assign(Object.create(db) as MadarDB, { files: { toArray: async () => files } as never });

  it('round-trips the bytes of every file', async () => {
    await A.createNote({ title: 'صور', doc: media('f1') });
    await A.createTask({ title: 'مهمة', deadline: NOW, remind: null, status: 'doing' });
    const { blob, ext } = await exportBackup(withFiles([file('f1', [1, 2, 3]), file('f2', [0, 255, 13, 10, 0])]));
    expect(ext).toBe('madar');
    const b = await readBackup(blob);
    expect(b.lost).toBe(0);
    expect(b.files.map((f) => f.id)).toEqual(['f1', 'f2']);
    expect(await bytesOf(b.files[1].blob)).toEqual([0, 255, 13, 10, 0]);
    expect(b.data.tasks[0]).toMatchObject({ deadline: NOW, remind: null, status: 'doing' });
  });
  it('detects damage: in a file, in the records, or a cut-off copy', async () => {
    await A.createNote({ title: 'x', doc: media('f1') });
    const { blob } = await exportBackup(withFiles([file('f1', [1, 2, 3])]));
    const raw = new Uint8Array(await blob.arrayBuffer());
    const hit = raw.slice(); hit[hit.length - 1] ^= 1;
    const bad = await readBackup(new Blob([hit]));
    expect([bad.lost, bad.files.length, bad.data.notes.length]).toEqual([1, 0, 1]);
    expect((await readBackup(new Blob([raw.slice(0, raw.length - 2)]))).lost).toBe(1);
    await expect(readBackup(new Blob([raw.slice(0, 200)]))).rejects.toThrow();
    const { blob: json } = await exportBackup(withFiles([]));
    await expect(parseBackup((await json.text()).replace('"title": "x"', '"title": "y"'))).rejects.toThrow('damaged');
  });
  it('a replaced database can be brought back, habits and goals included', async () => {
    await A.saveHabit({ name: 'قراءة', color: 1, days: [1, 2] });
    const [h] = await db.habits.toArray();
    await A.toggleCheck(h.id, NOW);
    await importBackup(db, await parseBackup('{"app":"madar","version":2,"data":{}}'), 'replace');
    expect(await db.habits.count()).toBe(0);
    await restoreSafety(db);
    expect(await db.habits.toArray()).toEqual([h]);
    expect(await db.checks.count()).toBe(1);
  });
});

describe('trash and files', () => {
  it('purges only what is old enough, and unlinks what pointed at it', async () => {
    const n = await A.createNote({ title: 'n' });
    const a = await A.createTask({ title: 'a', noteId: n.id }), b = await A.createTask({ title: 'b' });
    await A.removeNote(n.id);
    await A.removeTask(b.id);
    await db.tasks.update(b.id, { deletedAt: Date.now() + 1e6 });
    await A.purge(Date.now());
    expect((await db.tasks.toArray()).map((t) => t.title).sort()).toEqual(['a', 'b']);
    expect((await db.tasks.get(a.id))!.noteId).toBeNull();
    expect(await db.notes.count()).toBe(0);
  });
  it('a task deleted before its project stays deleted when the project returns', async () => {
    const p = await A.createProject({ name: 'p' });
    const a = await A.createTask({ title: 'a', projectId: p.id }), b = await A.createTask({ title: 'b', projectId: p.id });
    await A.removeTask(a.id);
    await db.tasks.update(a.id, { deletedAt: 5 });
    await A.removeProject(p.id);
    await A.restoreProject(p.id);
    expect([(await db.tasks.get(a.id))!.deletedAt, (await db.tasks.get(b.id))!.deletedAt]).toEqual([5, null]);
  });
  it('removes only files no note uses, trash and restore point included', async () => {
    for (const id of ['used', 'trashed', 'free', 'new']) await db.files.put(file(id, [1], id === 'new' ? Date.now() : 1));
    await A.createNote({ doc: media('used') });
    await A.removeNote((await A.createNote({ doc: media('trashed') })).id);
    await A.sweepFiles();
    expect((await db.files.toCollection().primaryKeys()).sort()).toEqual(['new', 'trashed', 'used']);
  });
});

describe('order, folders, notes', () => {
  it('a drop sets the order and the new status, and can be undone', async () => {
    const [a, b, c] = [await A.createTask({ title: 'a' }), await A.createTask({ title: 'b' }), await A.createTask({ title: 'c' })];
    const undo = await A.arrange([c.id, a.id, b.id], c.id, { status: 'doing' }, NOW);
    const l = await db.tasks.orderBy('id').toArray();
    expect(l.sort((x, y) => x.order! - y.order!).map((t) => t.title)).toEqual(['c', 'a', 'b']);
    expect((await db.tasks.get(c.id))!.status).toBe('doing');
    await undo();
    expect(await db.tasks.get(c.id)).toMatchObject({ order: null, status: 'todo' });
    const back = await A.arrange([a.id], a.id, { completedAt: 1 }, NOW);
    expect((await db.tasks.get(a.id))!.completedAt).toBeGreaterThan(1);
    await back();
    expect((await db.tasks.get(a.id))!.completedAt).toBeNull();
  });
  it('folder tree survives loops and missing parents; deleting lifts children', async () => {
    const a = await A.createFolder('a'), b = await A.createFolder('b', a.id), c = await A.createFolder('c', b.id);
    const n = await A.createNote({ folderId: b.id });
    expect(A.folderTree(await db.folders.toArray()).map((x) => [x.folder.name, x.depth])).toEqual([['a', 0], ['b', 1], ['c', 2]]);
    expect(A.folderScope(await db.folders.toArray(), a.id).size).toBe(3);
    const undo = await A.removeFolder(b.id);
    expect([(await db.folders.get(c.id))!.parentId, (await db.notes.get(n.id))!.folderId]).toEqual([a.id, a.id]);
    await undo();
    expect([(await db.folders.get(c.id))!.parentId, (await db.notes.get(n.id))!.folderId]).toEqual([b.id, b.id]);
    expect(A.folderTree([{ ...a, parentId: c.id }, b, { ...c, parentId: b.id }])).toHaveLength(3);
  });
  it('a note from plain text takes its first line as title', async () => {
    expect(await A.createNoteFromText('العنوان\nسطر\nثانٍ')).toMatchObject({ title: 'العنوان', text: 'سطر\nثانٍ', doc: { content: [{}, {}] } });
  });
  it('moving a repeating task keeps its deadline at the same distance', async () => {
    const t = await A.createTask({ title: 'x', due: NOW, deadline: addDays(NOW, 2), repeat: { freq: 'weekly', interval: 1, days: [5] } });
    await A.toggleTask(t.id, NOW);
    expect((await db.tasks.toArray()).find((x) => !x.completedAt)).toMatchObject({ due: '2026-12-11', deadline: '2026-12-13' });
  });
});

describe('search filters', () => {
  it('filters by type, date and tag', async () => {
    await A.createTask({ title: 'تقرير', tags: ['عمل'], updatedAt: at(NOW) });
    await A.createNote({ title: 'تقرير قديم', tags: ['عمل'], updatedAt: at('2026-10-01') });
    const d = { tasks: await db.tasks.toArray(), notes: await db.notes.toArray(), projects: [] };
    expect(search('تقرير', d)).toHaveLength(2);
    expect(search('تقرير', d, 40, { kind: 'note' }).map((h) => h.kind)).toEqual(['note']);
    expect(search('', d, 40, { since: at('2026-12-01'), kind: 'task' })).toHaveLength(1);
    expect(search('', d, 40, { since: at('2026-12-01'), kind: 'note' })).toHaveLength(0);
    expect(search('عمل', d, 40, { kind: 'tag' })[0].item).toMatchObject({ name: 'عمل', tasks: 1, notes: 1 });
    expect(search('#عمل', d).map((h) => h.kind).sort()).toEqual(['note', 'task']);
  });
});

describe('habits, goals, hours', () => {
  const h: Habit = { id: 'h', name: 'h', color: 0, days: [0, 1, 2, 3, 4], archived: false, createdAt: at('2026-11-29'), updatedAt: 1 };
  it('streak skips days the habit does not apply to; today counts only once ticked', () => {
    const done = new Set(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03']);
    expect(habitStreak(h, done, NOW)).toBe(4);
    expect(habitStreak({ ...h, days: [0, 1, 2, 3, 4, 5, 6] }, done, '2026-12-05')).toBe(0);
    expect(habitPlan(h, done, '2026-11-01', NOW, NOW)).toEqual({ plan: 5, ok: 4 });
  });
  it('goals count real work inside their period', async () => {
    const g: Goal = { id: 'g', title: '', kind: 'tasks', period: 'week', target: 5, current: 0, deadline: null, createdAt: 1, updatedAt: 1 };
    await A.createTask({ title: 'in', completedAt: at('2026-12-01') });
    await A.createTask({ title: 'out', completedAt: at('2026-11-27') });
    const tasks = await db.tasks.toArray();
    expect(goalValue(g, tasks, [], NOW, 0)).toBe(1);
    expect(goalValue({ ...g, period: 'month' }, tasks, [], NOW, 0)).toBe(1);
    expect(goalValue({ ...g, kind: 'focus' }, tasks, [{ id: 's', taskId: null, day: NOW, startedAt: 1, minutes: 30 }], NOW, 0)).toBe(30);
    expect(hourStats(tasks, [], '2026-12-01')[12].done).toBe(1);
  });
});
