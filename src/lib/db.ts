import Dexie, { type Table } from 'dexie';
import type { FocusSession, Folder, Note, Project, Settings, Task } from './types';

export class MadarDB extends Dexie {
  tasks!: Table<Task, string>;
  notes!: Table<Note, string>;
  folders!: Table<Folder, string>;
  projects!: Table<Project, string>;
  sessions!: Table<FocusSession, string>;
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
  }
}
export const db = new MadarDB();

// randomUUID only exists in secure contexts; the fallback keeps plain-http LAN previews working.
export const uid = () =>
  crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

export const defaults = (lang: 'ar' | 'fr'): Settings => ({
  lang, theme: 'system', weekStart: lang === 'fr' ? 1 : 0,
  focusMin: 25, shortMin: 5, longMin: 15, sound: true, reminders: false, lastBackup: null,
});
