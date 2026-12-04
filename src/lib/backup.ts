import type { MadarDB } from './db';
import { isDay, isTime } from './dates';
import type { FocusSession, Folder, Note, Project, Repeat, Task } from './types';

export interface Backup {
  app: 'madar';
  version: 1;
  exportedAt: string;
  data: { tasks: Task[]; notes: Note[]; folders: Folder[]; projects: Project[]; sessions: FocusSession[] };
}
const KEYS = ['tasks', 'notes', 'folders', 'projects', 'sessions'] as const;

export async function exportBackup(db: MadarDB): Promise<Backup> {
  return db.transaction('r', KEYS.map((k) => db.table(k)), async () => ({
    app: 'madar' as const, version: 1 as const, exportedAt: new Date().toISOString(),
    data: {
      tasks: await db.tasks.toArray(), notes: await db.notes.toArray(), folders: await db.folders.toArray(),
      projects: await db.projects.toArray(), sessions: await db.sessions.toArray(),
    },
  }));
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
export function parseBackup(text: string): Backup {
  let j: Raw;
  try {
    j = JSON.parse(text);
  } catch {
    throw new Error('json');
  }
  if (!j || j.app !== 'madar' || !j.data || typeof j.data !== 'object') throw new Error('format');
  if (num(j.version, 0) > 1) throw new Error('version');
  const d = j.data as Raw;
  const now = Date.now();
  const stamps = (x: Raw) => ({ createdAt: num(x.createdAt, now), updatedAt: num(x.updatedAt, now) });
  const ok = (x: Raw) => typeof x.id === 'string' && x.id !== '';

  const projects: Project[] = list(d.projects).filter(ok).map((x) => ({
    id: x.id as string, name: str(x.name, 500), description: str(x.description), color: clamp(x.color, 0, 7, 0),
    status: x.status === 'done' || x.status === 'archived' ? x.status : 'active',
    deadline: isDay(x.deadline) ? x.deadline : null,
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
      tags: Array.isArray(x.tags) ? x.tags.filter((t): t is string => typeof t === 'string').slice(0, 50) : [],
      subtasks: list(x.subtasks).filter(ok).map((s) => ({ id: s.id as string, title: str(s.title, 2000), done: s.done === true })),
      repeat: due ? repeat(x.repeat) : null,
      completedAt: typeof x.completedAt === 'number' ? x.completedAt : null,
      nextId: idOr(x.nextId), ...stamps(x),
    };
  });
  const notes: Note[] = list(d.notes).filter(ok).map((x) => ({
    id: x.id as string, title: str(x.title, 2000),
    doc: x.doc && typeof x.doc === 'object' && (x.doc as Raw).type === 'doc' ? x.doc : null,
    text: str(x.text), folderId: idOr(x.folderId), projectId: idOr(x.projectId), pinned: x.pinned === true, ...stamps(x),
  }));
  const folders: Folder[] = list(d.folders).filter(ok).map((x) => ({
    id: x.id as string, name: str(x.name, 200), createdAt: num(x.createdAt, now),
  }));
  const sessions: FocusSession[] = list(d.sessions).filter((x) => ok(x) && isDay(x.day)).map((x) => ({
    id: x.id as string, taskId: idOr(x.taskId), day: x.day as string, startedAt: num(x.startedAt, now),
    minutes: clamp(x.minutes, 0, 1440, 0),
  }));
  return { app: 'madar', version: 1, exportedAt: str(j.exportedAt, 40), data: { tasks, notes, folders, projects, sessions } };
}

/** `replace` swaps everything atomically; `merge` adds missing records and keeps whichever copy was edited last. */
export async function importBackup(db: MadarDB, b: Backup, mode: 'merge' | 'replace') {
  await db.transaction('rw', KEYS.map((k) => db.table(k)), async () => {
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
    // A record must never point at a project or folder that does not exist.
    const pids = new Set(await db.projects.toCollection().primaryKeys());
    const fids = new Set(await db.folders.toCollection().primaryKeys());
    await db.tasks.filter((t) => !!t.projectId && !pids.has(t.projectId)).modify({ projectId: null, sectionId: null });
    await db.notes.filter((n) => !!n.projectId && !pids.has(n.projectId)).modify({ projectId: null });
    await db.notes.filter((n) => !!n.folderId && !fids.has(n.folderId)).modify({ folderId: null });
  });
}
