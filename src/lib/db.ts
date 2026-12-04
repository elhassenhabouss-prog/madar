import Dexie, { type Table } from 'dexie';
import type { Check, FocusSession, Folder, Goal, Habit, Hero, HomeKey, Note, Project, Review, Settings, StoredFile, Task } from './types';

/**
 * Fields added after 1.0. They are supplied when a record is read, so moving to 2.0 never rewrites existing data:
 * old records stay byte for byte as they were until the person edits them.
 */
export const TASK_0 = { status: 'todo', deadline: null, remind: 0, order: null, noteId: null, deletedAt: null } as const;
export const NOTE_0 = { favorite: false, archived: false, tags: [] as string[], deletedAt: null };
export const FOLDER_0 = { parentId: null };
export const PROJECT_0 = { start: null, goals: [], deletedAt: null };

export class MadarDB extends Dexie {
  tasks!: Table<Task, string>;
  notes!: Table<Note, string>;
  folders!: Table<Folder, string>;
  projects!: Table<Project, string>;
  sessions!: Table<FocusSession, string>;
  files!: Table<StoredFile, string>;
  habits!: Table<Habit, string>;
  checks!: Table<Check, string>;
  goals!: Table<Goal, string>;
  reviews!: Table<Review, string>;
  meta!: Table<{ key: string; value: unknown }, string>;
  constructor(name = 'madar') {
    super(name);
    this.version(1).stores({
      tasks: 'id, due, projectId, completedAt',
      notes: 'id, folderId, projectId, updatedAt',
      folders: 'id',
      projects: 'id, status',
      sessions: 'id, day, taskId',
      meta: 'key',
    });
    // Only adds tables. Never edit a released version: add the next one.
    this.version(2).stores({ files: 'id', habits: 'id', checks: 'id, habitId, day', goals: 'id', reviews: 'id' });
    const fill = (table: Table, extra: object) => table.hook('reading', (x) => x && { ...extra, ...x });
    fill(this.tasks, TASK_0);
    fill(this.notes, NOTE_0);
    fill(this.folders, FOLDER_0);
    fill(this.projects, PROJECT_0);
  }
}
export const db = new MadarDB();

// randomUUID only exists in secure contexts; the fallback keeps plain-http LAN previews working.
export const uid = () =>
  crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

export const HOME: HomeKey[] = ['path', 'upcoming', 'done', 'habits', 'week', 'goals', 'focus', 'projects', 'notes'];
export const HERO_0: Hero = { id: 'desert-1', dim: 0.1, y: 50, v: 0 };
export const defaults = (lang: 'ar' | 'fr'): Settings => ({
  lang, theme: 'system', weekStart: lang === 'fr' ? 1 : 0,
  focusMin: 25, shortMin: 5, longMin: 15, sound: true, reminders: false, lastBackup: null,
  home: HOME.map((k) => ({ k, on: true })), notesView: 'list', hero: HERO_0,
});
