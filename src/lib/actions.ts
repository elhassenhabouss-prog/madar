import { db, FOLDER_0, NOTE_0, PROJECT_0, TASK_0, uid } from './db';
import { addDays, diffDays, fromDay, today, weekday } from './dates';
import { fileIds } from './files';
import { nextDue } from './recurrence';
import type { Folder, Goal, Habit, Note, Project, Repeat, Task } from './types';

export async function createTask(p: Partial<Task> & { title: string }): Promise<Task> {
  const now = Date.now();
  const t: Task = {
    id: uid(), notes: '', priority: 0, due: null, time: null, duration: 30, projectId: null, sectionId: null,
    tags: [], subtasks: [], repeat: null, completedAt: null, nextId: null, ...TASK_0, createdAt: now, updatedAt: now, ...p,
  };
  await db.tasks.add(t);
  return t;
}

/** Keeps dependent fields consistent: no time without a day; weekly/monthly anchors follow the due date. */
export function normalize(t: Task, patch: Partial<Task>): Partial<Task> {
  const out = { ...patch };
  if ('due' in patch && !patch.due) {
    out.time = null;
    out.repeat = null;
  }
  // A place chosen by hand belongs to the list it was chosen in.
  if ('due' in patch && patch.due !== t.due && !('order' in patch)) out.order = null;
  if ('projectId' in patch && patch.projectId !== t.projectId && !('sectionId' in patch)) out.sectionId = null;
  const due = 'due' in out ? out.due : t.due;
  const rep = 'repeat' in out ? out.repeat : t.repeat;
  if (due && rep && ('due' in out || 'repeat' in out)) {
    const r: Repeat = { ...rep };
    if (r.freq === 'monthly') r.anchorDay = fromDay(due).getDate();
    if (r.freq === 'weekly' && (r.days?.length ?? 0) <= 1 && 'due' in out) r.days = [weekday(due)];
    out.repeat = r;
  }
  return out;
}

export const updateTask = (id: string, patch: Partial<Task>) =>
  db.transaction('rw', db.tasks, async () => {
    const t = await db.tasks.get(id);
    if (t) await db.tasks.update(id, { ...normalize(t, patch), updatedAt: Date.now() });
  });

/** Completes or reopens a task. Completing a repeating task creates its next occurrence; reopening removes it again. */
export const toggleTask = (id: string, now = today()) =>
  db.transaction('rw', db.tasks, async () => {
    const t = await db.tasks.get(id);
    if (!t) return;
    const ts = Date.now();
    if (!t.completedAt) {
      let nextId: string | null = null;
      if (t.repeat && t.due) {
        nextId = uid();
        const due = nextDue(t.due, t.repeat, now);
        await db.tasks.add({
          ...t, id: nextId, due, deadline: t.deadline && addDays(t.deadline, diffDays(due, t.due)), completedAt: null, nextId: null,
          status: 'todo', order: null, subtasks: t.subtasks.map((s) => ({ ...s, done: false })), createdAt: ts, updatedAt: ts,
        });
      }
      await db.tasks.update(id, { completedAt: ts, nextId, updatedAt: ts });
      return;
    }
    const next = t.nextId ? await db.tasks.get(t.nextId) : undefined;
    if (next && !next.completedAt) await db.tasks.delete(next.id);
    // The series already moved on: reopen this one as a single task rather than starting a second series.
    const repeat = next?.completedAt ? null : t.repeat;
    await db.tasks.update(id, { completedAt: null, nextId: null, repeat, updatedAt: ts });
  });

/** Writes the order of a list after a drop; `patch` is what moving into that list means (a day, a section, a status). */
export async function arrange(ids: string[], moved: string, patch: Partial<Task>, now = today()) {
  const before = (await db.tasks.bulkGet(ids)).filter((t): t is Task => !!t);
  const x = before.find((t) => t.id === moved);
  const { completedAt, ...rest } = patch;
  if (x && completedAt !== undefined && !!completedAt !== !!x.completedAt) await toggleTask(moved, now);
  await db.transaction('rw', db.tasks, async () => {
    const t = await db.tasks.get(moved);
    if (t) await db.tasks.update(moved, { ...normalize(t, rest), updatedAt: Date.now() });
    for (const [i, id] of ids.entries()) await db.tasks.update(id, { order: i });
  });
  return async () => {
    if (x && completedAt !== undefined && !!completedAt !== !!x.completedAt) await toggleTask(moved, now);
    await db.tasks.bulkPut(before);
  };
}
export const autoOrder = (ids: string[]) => db.tasks.where('id').anyOf(ids).modify({ order: null });

/* ---------- Trash ---------- */
export const TRASH_DAYS = 30;

/** Each remove function returns an undo. Tasks, notes and projects stay in the trash for 30 days. */
export async function removeTask(id: string) {
  await db.tasks.update(id, { deletedAt: Date.now() });
  return () => restoreTask(id);
}
export const restoreTask = (id: string) => db.tasks.update(id, { deletedAt: null });

export async function createNote(p: Partial<Note> = {}): Promise<Note> {
  const now = Date.now();
  const n: Note = {
    id: uid(), title: '', doc: null, text: '', folderId: null, projectId: null, pinned: false, ...NOTE_0, tags: [], createdAt: now, updatedAt: now, ...p,
  };
  await db.notes.add(n);
  return n;
}
/** A note from plain text: the first line is its title. */
export function createNoteFromText(text: string, p: Partial<Note> = {}) {
  const [title, ...rest] = text.trim().split('\n');
  const body = rest.join('\n').trim();
  const doc = body ? { type: 'doc', content: body.split('\n').map((l) => ({ type: 'paragraph', ...(l ? { content: [{ type: 'text', text: l }] } : {}) })) } : null;
  return createNote({ title: title.trim(), text: body, doc, ...p });
}
export const updateNote = (id: string, patch: Partial<Note>, touch = true) =>
  db.notes.update(id, touch ? { ...patch, updatedAt: Date.now() } : patch);
export async function removeNote(id: string) {
  await db.notes.update(id, { deletedAt: Date.now() });
  return () => restoreNote(id);
}
export const restoreNote = (id: string) => db.notes.update(id, { deletedAt: null });

/** A project goes to the trash with its tasks. Its notes stay where they are. */
export async function removeProject(id: string) {
  const at = Date.now();
  await db.transaction('rw', db.projects, db.tasks, async () => {
    await db.tasks.where('projectId').equals(id).filter((t) => !t.deletedAt).modify({ deletedAt: at });
    await db.projects.update(id, { deletedAt: at });
  });
  return () => restoreProject(id);
}
export const restoreProject = (id: string) =>
  db.transaction('rw', db.projects, db.tasks, async () => {
    const p = await db.projects.get(id);
    // Tasks deleted on their own before the project stay deleted.
    await db.tasks.where('projectId').equals(id).filter((t) => t.deletedAt === p?.deletedAt).modify({ deletedAt: null });
    await db.projects.update(id, { deletedAt: null });
  });

/** Permanently deletes what has been in the trash since before `before`, then files nothing uses any more. */
export async function purge(before: number) {
  await db.transaction('rw', db.tasks, db.notes, db.projects, async () => {
    const old = (x: { deletedAt: number | null }) => !!x.deletedAt && x.deletedAt <= before;
    const projects = (await db.projects.filter(old).primaryKeys());
    await db.tasks.filter(old).delete();
    await db.notes.filter(old).delete();
    await db.projects.bulkDelete(projects);
    await db.tasks.where('projectId').anyOf(projects).modify({ projectId: null, sectionId: null });
    await db.notes.where('projectId').anyOf(projects).modify({ projectId: null });
    const notes = new Set(await db.notes.toCollection().primaryKeys());
    await db.tasks.filter((t) => !!t.noteId && !notes.has(t.noteId)).modify({ noteId: null });
  });
  await sweepFiles();
}
export const purgeProject = (id: string) =>
  db.transaction('rw', db.projects, db.tasks, db.notes, async () => {
    await db.tasks.where('projectId').equals(id).filter((x) => !!x.deletedAt).delete();
    await db.tasks.where('projectId').equals(id).modify({ projectId: null, sectionId: null });
    await db.notes.where('projectId').equals(id).modify({ projectId: null });
    await db.projects.delete(id);
  });
export async function purgeNote(id: string) {
  await db.transaction('rw', db.notes, db.tasks, async () => {
    await db.notes.delete(id);
    await db.tasks.filter((x) => x.noteId === id).modify({ noteId: null });
  });
  await sweepFiles();
}
/** A file is kept while any note (trash and restore point included) shows it, and for a day after it was added so editor undo works. */
export async function sweepFiles(grace = 864e5) {
  const used = new Set<string>();
  await db.transaction('rw', db.files, db.notes, db.meta, async () => {
    await db.notes.each((n) => fileIds(n.doc).forEach((x) => used.add(x)));
    const safety = (await db.meta.get('safety'))?.value as { data?: { notes?: Note[] } } | undefined;
    safety?.data?.notes?.forEach((n) => fileIds(n.doc).forEach((x) => used.add(x)));
    const ids: string[] = [];
    await db.files.each((f) => { if (!used.has(f.id) && f.createdAt < Date.now() - grace) ids.push(f.id); });
    await db.files.bulkDelete(ids);
  });
}

/* ---------- Folders ---------- */
export async function createFolder(name: string, parentId: string | null = null): Promise<Folder> {
  const f = { id: uid(), name, ...FOLDER_0, parentId, createdAt: Date.now() };
  await db.folders.add(f);
  return f;
}
/** Deleting a folder keeps its notes, and moves its subfolders up one level. */
export async function removeFolder(id: string) {
  const f = await db.folders.get(id);
  const ids = await db.notes.where('folderId').equals(id).primaryKeys();
  const kids = await db.folders.filter((x) => x.parentId === id).primaryKeys();
  const parentId = f?.parentId ?? null;
  await db.transaction('rw', db.folders, db.notes, async () => {
    await db.notes.where('folderId').equals(id).modify({ folderId: parentId });
    await db.folders.where('id').anyOf(kids).modify({ parentId });
    await db.folders.delete(id);
  });
  return () =>
    db.transaction('rw', db.folders, db.notes, async () => {
      if (f) await db.folders.put(f);
      await db.folders.where('id').anyOf(kids).modify({ parentId: id });
      await db.notes.where('id').anyOf(ids).modify({ folderId: id });
    });
}
export interface Branch { folder: Folder; depth: number }
/** Folders in reading order with their depth. A folder whose parent is missing, or that is its own ancestor, shows at the top. */
export function folderTree(folders: Folder[]): Branch[] {
  const out: Branch[] = [], seen = new Set<string>(), ids = new Set(folders.map((f) => f.id));
  const walk = (f: Folder, depth: number) => {
    if (seen.has(f.id)) return;
    seen.add(f.id);
    out.push({ folder: f, depth });
    folders.filter((x) => x.parentId === f.id).forEach((x) => walk(x, depth + 1));
  };
  folders.filter((f) => !f.parentId || !ids.has(f.parentId)).forEach((f) => walk(f, 0));
  folders.forEach((f) => walk(f, 0));
  return out;
}
/** A folder with everything below it. */
export function folderScope(folders: Folder[], id: string) {
  const set = new Set([id]);
  for (let n = 0; n !== set.size; ) {
    n = set.size;
    for (const f of folders) if (f.parentId && set.has(f.parentId)) set.add(f.id);
  }
  return set;
}

/* ---------- Projects ---------- */
export async function createProject(p: Partial<Project> & { name: string }): Promise<Project> {
  const now = Date.now();
  const x: Project = {
    id: uid(), description: '', color: 0, status: 'active', deadline: null, sections: [], ...PROJECT_0, goals: [], createdAt: now, updatedAt: now, ...p,
  };
  await db.projects.add(x);
  return x;
}
export const updateProject = (id: string, patch: Partial<Project>) =>
  db.projects.update(id, { ...patch, updatedAt: Date.now() });

export async function removeSection(projectId: string, sectionId: string) {
  const p = await db.projects.get(projectId);
  const ids = await db.tasks.where('projectId').equals(projectId).and((t) => t.sectionId === sectionId).primaryKeys();
  if (!p) return async () => {};
  await db.transaction('rw', db.projects, db.tasks, async () => {
    await db.projects.update(projectId, { sections: p.sections.filter((s) => s.id !== sectionId), updatedAt: Date.now() });
    await db.tasks.where('id').anyOf(ids).modify({ sectionId: null });
  });
  return async () => {
    await updateProject(projectId, { sections: p.sections });
    await db.tasks.where('id').anyOf(ids).modify({ sectionId });
  };
}

/* ---------- Habits and goals ---------- */
export async function saveHabit(p: Pick<Habit, 'name' | 'color' | 'days'> & { id?: string }) {
  const now = Date.now();
  if (p.id) await db.habits.update(p.id, { ...p, updatedAt: now });
  else await db.habits.add({ archived: false, createdAt: now, ...p, id: uid(), updatedAt: now });
}
export const toggleCheck = (habitId: string, day: string) =>
  db.transaction('rw', db.checks, async () => {
    const id = `${habitId}@${day}`;
    if (await db.checks.get(id)) await db.checks.delete(id);
    else await db.checks.add({ id, habitId, day, at: Date.now() });
  });
export async function removeHabit(id: string) {
  const h = await db.habits.get(id);
  const checks = await db.checks.where('habitId').equals(id).toArray();
  await db.transaction('rw', db.habits, db.checks, async () => {
    await db.checks.where('habitId').equals(id).delete();
    await db.habits.delete(id);
  });
  return () => db.transaction('rw', db.habits, db.checks, async () => {
    if (h) await db.habits.put(h);
    await db.checks.bulkPut(checks);
  });
}
export async function saveGoal(p: Omit<Goal, 'id' | 'createdAt' | 'updatedAt' | 'current'> & { id?: string }) {
  const now = Date.now();
  if (p.id) await db.goals.update(p.id, { ...p, updatedAt: now });
  else await db.goals.add({ current: 0, createdAt: now, ...p, id: uid(), updatedAt: now });
}
export const stepGoal = (id: string, n: number) =>
  db.goals.where('id').equals(id).modify((g) => {
    g.current = Math.max(0, g.current + n);
    g.updatedAt = Date.now();
  });
export async function removeGoal(id: string) {
  const g = await db.goals.get(id);
  await db.goals.delete(id);
  return async () => {
    if (g) await db.goals.put(g);
  };
}
