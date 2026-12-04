import { db as main, TASK_0, NOTE_0, FOLDER_0, PROJECT_0, type MadarDB } from './db';
import { isDay, isTime } from './dates';
import { fileIds } from './files';
import type { Check, FocusSession, Folder, Goal, Habit, Note, Project, Repeat, Review, StoredFile, Subtask, Task } from './types';

export interface Data {
  tasks: Task[]; notes: Note[]; folders: Folder[]; projects: Project[]; sessions: FocusSession[];
  habits: Habit[]; checks: Check[]; goals: Goal[]; reviews: Review[];
}
export interface Backup {
  app: 'madar';
  version: 2;
  exportedAt: string;
  data: Data;
  /** images, recordings and attachments that came with the backup */
  files: StoredFile[];
  /** files the backup lists but that are damaged or missing */
  lost: number;
}
const KEYS = ['tasks', 'notes', 'folders', 'projects', 'sessions', 'habits', 'checks', 'goals', 'reviews'] as const;

export const snapshot = (db: MadarDB): Promise<Data> =>
  db.transaction('r', KEYS.map((k) => db.table(k)), async () =>
    Object.fromEntries(await Promise.all(KEYS.map(async (k) => [k, await db.table(k).toArray()]))) as unknown as Data);

const hex = async (b: BufferSource) => {
  const h = await crypto.subtle?.digest('SHA-256', b);
  return h ? [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, '0')).join('') : '';
};
const sum = (s: string) => hex(new TextEncoder().encode(s));

const MAGIC = 'MADAR2\n';
/**
 * Without attachments a backup is a readable JSON file. With attachments it is a single .madar file:
 * the signature, the length of the JSON, the JSON, then each file's bytes. Nothing is inflated to text, so large libraries stay exportable.
 */
export async function exportBackup(db: MadarDB): Promise<{ blob: Blob; ext: 'json' | 'madar' }> {
  const data = await snapshot(db);
  const files = await db.files.toArray();
  const list = [];
  for (const { blob, ...f } of files) list.push({ ...f, hash: await hex(await blob.arrayBuffer()) });
  const head = { app: 'madar', version: 2, exportedAt: new Date().toISOString(), checksum: await sum(JSON.stringify(data)), data, files: list };
  if (!files.length) return { blob: new Blob([JSON.stringify(head, null, 1)], { type: 'application/json' }), ext: 'json' };
  const json = new TextEncoder().encode(JSON.stringify(head));
  const len = new Uint8Array(4);
  new DataView(len.buffer).setUint32(0, json.length);
  return { blob: new Blob([MAGIC, len, json, ...files.map((f) => f.blob)], { type: 'application/octet-stream' }), ext: 'madar' };
}

/** Reads either format, checks it was not damaged, and validates every field. Throws json, format, version or damaged. */
export async function readBackup(src: Blob): Promise<Backup> {
  const n = MAGIC.length;
  if ((await src.slice(0, n).text()) !== MAGIC) return parseBackup(await src.text());
  const len = new DataView(await src.slice(n, n + 4).arrayBuffer()).getUint32(0);
  if (n + 4 + len > src.size) throw new Error('damaged');
  const text = await src.slice(n + 4, n + 4 + len).text();
  const b = await parseBackup(text);
  let at = n + 4 + len;
  for (const f of list((JSON.parse(text) as Raw).files)) {
    const size = num(f.size, -1);
    if (size < 0 || typeof f.id !== 'string') throw new Error('damaged');
    const buf = await src.slice(at, at + size).arrayBuffer();
    at += size;
    if (buf.byteLength !== size || (f.hash && (await hex(buf)) !== f.hash && crypto.subtle)) { b.lost++; continue; }
    const type = str(f.type, 200) || 'application/octet-stream';
    b.files.push({ id: f.id, name: str(f.name, 300) || 'file', type, size, createdAt: num(f.createdAt, Date.now()), blob: new Blob([buf], { type }) });
  }
  return b;
}

type Raw = Record<string, unknown>;
const str = (v: unknown, max = 1e6) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const idOr = (v: unknown) => (typeof v === 'string' && v ? v : null);
const list = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const clamp = (v: unknown, a: number, b: number, d: number) => Math.min(b, Math.max(a, Math.round(num(v, d))));

function repeat(v: unknown): Repeat | null {
  const r = v as Raw | null;
  if (!r || typeof r !== 'object' || !['daily', 'weekly', 'monthly'].includes(r.freq as string)) return null;
  const out: Repeat = { freq: r.freq as Repeat['freq'], interval: clamp(r.interval, 1, 365, 1) };
  if (Array.isArray(r.days)) out.days = r.days.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6);
  if (r.anchorDay != null) out.anchorDay = clamp(r.anchorDay, 1, 31, 1);
  return out;
}

/** Validates a backup field by field, so a damaged or foreign file can never put broken records in the database. */
export async function parseBackup(text: string): Promise<Backup> {
  let j: Raw;
  try {
    j = JSON.parse(text);
  } catch {
    throw new Error('json');
  }
  if (!j || j.app !== 'madar' || !j.data || typeof j.data !== 'object') throw new Error('format');
  if (num(j.version, 0) > 2) throw new Error('version');
  const d = j.data as Raw;
  if (typeof j.checksum === 'string' && j.checksum && crypto.subtle && (await sum(JSON.stringify(d))) !== j.checksum) throw new Error('damaged');
  const now = Date.now();
  const stamps = (x: Raw) => ({ createdAt: num(x.createdAt, now), updatedAt: num(x.updatedAt, now) });
  const ok = (x: Raw) => typeof x.id === 'string' && x.id !== '';
  const tagsOf = (v: unknown) => (Array.isArray(v) ? v.filter((t): t is string => typeof t === 'string' && !!t).slice(0, 50) : []);
  const steps = (v: unknown): Subtask[] => list(v).filter(ok).map((s) => ({ id: s.id as string, title: str(s.title, 2000), done: s.done === true }));
  const when = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

  const projects: Project[] = list(d.projects).filter(ok).map((x) => ({
    id: x.id as string, name: str(x.name, 500), description: str(x.description), color: clamp(x.color, 0, 7, 0),
    status: x.status === 'done' || x.status === 'archived' ? x.status : 'active',
    ...PROJECT_0, start: isDay(x.start) ? x.start : null, deadline: isDay(x.deadline) ? x.deadline : null, goals: steps(x.goals), deletedAt: when(x.deletedAt),
    sections: list(x.sections).filter(ok).map((s) => ({ id: s.id as string, name: str(s.name, 200) })),
    ...stamps(x),
  }));
  const tasks: Task[] = list(d.tasks).filter(ok).map((x) => {
    const due = isDay(x.due) ? x.due : null;
    return {
      id: x.id as string, title: str(x.title, 2000), notes: str(x.notes),
      priority: clamp(x.priority, 0, 3, 0) as Task['priority'],
      due, time: due && isTime(x.time) ? x.time : null, duration: clamp(x.duration, 5, 1440, 30),
      projectId: idOr(x.projectId), sectionId: idOr(x.sectionId),
      tags: tagsOf(x.tags), subtasks: steps(x.subtasks),
      repeat: due ? repeat(x.repeat) : null,
      completedAt: typeof x.completedAt === 'number' ? x.completedAt : null,
      nextId: idOr(x.nextId), ...TASK_0, status: x.status === 'doing' ? 'doing' : 'todo', deadline: isDay(x.deadline) ? x.deadline : null,
      remind: x.remind === null ? null : clamp(x.remind, 0, 10080, 0), order: when(x.order), noteId: idOr(x.noteId), deletedAt: when(x.deletedAt), ...stamps(x),
    };
  });
  const notes: Note[] = list(d.notes).filter(ok).map((x) => ({
    id: x.id as string, title: str(x.title, 2000),
    doc: x.doc && typeof x.doc === 'object' && (x.doc as Raw).type === 'doc' ? x.doc : null,
    text: str(x.text), folderId: idOr(x.folderId), projectId: idOr(x.projectId), pinned: x.pinned === true,
    ...NOTE_0, favorite: x.favorite === true, archived: x.archived === true, tags: tagsOf(x.tags), deletedAt: when(x.deletedAt), ...stamps(x),
  }));
  const folders: Folder[] = list(d.folders).filter(ok).map((x) => ({
    id: x.id as string, name: str(x.name, 200), ...FOLDER_0, parentId: idOr(x.parentId), createdAt: num(x.createdAt, now),
  }));
  const sessions: FocusSession[] = list(d.sessions).filter((x) => ok(x) && isDay(x.day)).map((x) => ({
    id: x.id as string, taskId: idOr(x.taskId), day: x.day as string, startedAt: num(x.startedAt, now),
    minutes: clamp(x.minutes, 0, 1440, 0),
  }));
  const days = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is number => Number.isInteger(x) && x >= 0 && x <= 6))] : []);
  const habits: Habit[] = list(d.habits).filter(ok).map((x) => ({
    id: x.id as string, name: str(x.name, 200), color: clamp(x.color, 0, 7, 0), days: days(x.days).length ? days(x.days) : [0, 1, 2, 3, 4, 5, 6], archived: x.archived === true, ...stamps(x),
  }));
  const checks: Check[] = list(d.checks).filter((x) => typeof x.habitId === 'string' && isDay(x.day)).map((x) => ({
    id: `${x.habitId}@${x.day}`, habitId: x.habitId as string, day: x.day as string, at: num(x.at, now),
  }));
  const goals: Goal[] = list(d.goals).filter(ok).map((x) => ({
    id: x.id as string, title: str(x.title, 500), kind: x.kind === 'tasks' || x.kind === 'focus' ? x.kind : 'manual',
    period: x.period === 'week' || x.period === 'month' ? x.period : 'once', target: Math.max(1, num(x.target, 1)), current: Math.max(0, num(x.current, 0)),
    deadline: isDay(x.deadline) ? x.deadline : null, ...stamps(x),
  }));
  const reviews: Review[] = list(d.reviews).filter((x) => isDay(x.id)).map((x) => ({ id: x.id as string, wins: str(x.wins), next: str(x.next), updatedAt: num(x.updatedAt, now) }));
  return {
    app: 'madar', version: 2, exportedAt: str(j.exportedAt, 40), files: [], lost: 0,
    data: { tasks, notes, folders, projects, sessions, habits, checks, goals, reviews },
  };
}

/** `replace` swaps everything atomically; `merge` adds missing records and keeps whichever copy was edited last. */
export async function importBackup(db: MadarDB, b: Pick<Backup, 'data' | 'files'>, mode: 'merge' | 'replace') {
  const before = await snapshot(db);
  await db.transaction('rw', [...KEYS.map((k) => db.table(k)), db.files, db.meta], async () => {
    // The state before any import is kept as a restore point. Files are never removed here, so it stays complete.
    await db.meta.put({ key: 'safety', value: { at: Date.now(), data: before } });
    for (const key of KEYS) {
      const table = db.table(key);
      const rows = b.data[key] as { id: string; updatedAt?: number }[];
      if (mode === 'replace') {
        await table.clear();
        await table.bulkPut(rows);
        continue;
      }
      const have = new Map((await table.bulkGet(rows.map((r) => r.id))).filter(Boolean).map((r) => [r.id, r]));
      await table.bulkPut(rows.filter((r) => {
        const h = have.get(r.id);
        return !h || (r.updatedAt ?? 0) > (h.updatedAt ?? 0);
      }));
    }
    const got = new Set(await db.files.toCollection().primaryKeys());
    await db.files.bulkPut(b.files.filter((f) => !got.has(f.id)));
    // A record must never point at something that does not exist.
    const pids = new Set(await db.projects.toCollection().primaryKeys());
    const fids = new Set(await db.folders.toCollection().primaryKeys());
    const nids = new Set(await db.notes.toCollection().primaryKeys());
    const hids = new Set(await db.habits.toCollection().primaryKeys());
    await db.tasks.filter((t) => !!t.projectId && !pids.has(t.projectId)).modify({ projectId: null, sectionId: null });
    await db.tasks.filter((t) => !!t.noteId && !nids.has(t.noteId)).modify({ noteId: null });
    await db.notes.filter((n) => !!n.projectId && !pids.has(n.projectId)).modify({ projectId: null });
    await db.notes.filter((n) => !!n.folderId && !fids.has(n.folderId)).modify({ folderId: null });
    await db.folders.filter((f) => !!f.parentId && !fids.has(f.parentId)).modify({ parentId: null });
    await db.checks.filter((c) => !hids.has(c.habitId)).delete();
  });
}

export const safetyAt = async (db = main) => ((await db.meta.get('safety'))?.value as { at: number } | undefined)?.at ?? null;
/** Goes back to the state before the last import. The current state becomes the new restore point, so this can be reversed too. */
export async function restoreSafety(db = main) {
  const s = (await db.meta.get('safety'))?.value as { data: Data } | undefined;
  if (s) await importBackup(db, { data: s.data, files: [] }, 'replace');
}

/** How many files notes refer to that are not stored here. */
export async function missingFiles(db = main) {
  const ids = new Set(await db.files.toCollection().primaryKeys());
  let n = 0;
  await db.notes.each((x) => { n += fileIds(x.doc).filter((i) => !ids.has(i)).length; });
  return n;
}
