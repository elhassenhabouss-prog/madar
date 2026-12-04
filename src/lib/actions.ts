import { db, uid } from './db';
import { fromDay, today, weekday } from './dates';
import { nextDue } from './recurrence';
import type { Folder, Note, Project, Repeat, Task } from './types';

export async function createTask(p: Partial<Task> & { title: string }): Promise<Task> {
  const now = Date.now();
  const t: Task = {
    id: uid(), notes: '', priority: 0, due: null, time: null, duration: 30, projectId: null, sectionId: null,
    tags: [], subtasks: [], repeat: null, completedAt: null, nextId: null, createdAt: now, updatedAt: now, ...p,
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
        await db.tasks.add({
          ...t, id: nextId, due: nextDue(t.due, t.repeat, now), completedAt: null, nextId: null,
          subtasks: t.subtasks.map((s) => ({ ...s, done: false })), createdAt: ts, updatedAt: ts,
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

/** Each remove function returns an undo. */
export async function removeTask(id: string) {
  const t = await db.tasks.get(id);
  await db.tasks.delete(id);
  return async () => {
    if (t) await db.tasks.put(t);
  };
}

export async function createNote(p: Partial<Note> = {}): Promise<Note> {
  const now = Date.now();
  const n: Note = {
    id: uid(), title: '', doc: null, text: '', folderId: null, projectId: null, pinned: false, createdAt: now, updatedAt: now, ...p,
  };
  await db.notes.add(n);
  return n;
}
export const updateNote = (id: string, patch: Partial<Note>, touch = true) =>
  db.notes.update(id, touch ? { ...patch, updatedAt: Date.now() } : patch);
export async function removeNote(id: string) {
  const n = await db.notes.get(id);
  await db.notes.delete(id);
  return async () => {
    if (n) await db.notes.put(n);
  };
}

export async function createFolder(name: string): Promise<Folder> {
  const f = { id: uid(), name, createdAt: Date.now() };
  await db.folders.add(f);
  return f;
}
/** Deleting a folder keeps its notes. */
export async function removeFolder(id: string) {
  const f = await db.folders.get(id);
  const ids = await db.notes.where('folderId').equals(id).primaryKeys();
  await db.transaction('rw', db.folders, db.notes, async () => {
    await db.notes.where('folderId').equals(id).modify({ folderId: null });
    await db.folders.delete(id);
  });
  return () =>
    db.transaction('rw', db.folders, db.notes, async () => {
      if (f) await db.folders.put(f);
      await db.notes.where('id').anyOf(ids).modify({ folderId: id });
    });
}

export async function createProject(p: Partial<Project> & { name: string }): Promise<Project> {
  const now = Date.now();
  const x: Project = {
    id: uid(), description: '', color: 0, status: 'active', deadline: null, sections: [], createdAt: now, updatedAt: now, ...p,
  };
  await db.projects.add(x);
  return x;
}
export const updateProject = (id: string, patch: Partial<Project>) =>
  db.projects.update(id, { ...patch, updatedAt: Date.now() });

/** Deletes a project with its tasks. Its notes are kept and detached. */
export async function removeProject(id: string) {
  const p = await db.projects.get(id);
  const tasks = await db.tasks.where('projectId').equals(id).toArray();
  const noteIds = await db.notes.where('projectId').equals(id).primaryKeys();
  await db.transaction('rw', db.projects, db.tasks, db.notes, async () => {
    await db.tasks.where('projectId').equals(id).delete();
    await db.notes.where('projectId').equals(id).modify({ projectId: null });
    await db.projects.delete(id);
  });
  return () =>
    db.transaction('rw', db.projects, db.tasks, db.notes, async () => {
      if (p) await db.projects.put(p);
      await db.tasks.bulkPut(tasks);
      await db.notes.where('id').anyOf(noteIds).modify({ projectId: id });
    });
}

export const removeSection = (projectId: string, sectionId: string) =>
  db.transaction('rw', db.projects, db.tasks, async () => {
    const p = await db.projects.get(projectId);
    if (!p) return;
    await db.projects.update(projectId, { sections: p.sections.filter((s) => s.id !== sectionId), updatedAt: Date.now() });
    await db.tasks.where('projectId').equals(projectId).and((t) => t.sectionId === sectionId).modify({ sectionId: null });
  });
