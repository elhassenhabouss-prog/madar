export type Priority = 0 | 1 | 2 | 3; // 0 none · 1 low · 2 medium · 3 high

export interface Repeat {
  freq: 'daily' | 'weekly' | 'monthly';
  interval: number;
  /** weekly only: 0 = Sunday … 6 = Saturday */
  days?: number[];
  /** monthly only: keeps "the 31st" stable across short months */
  anchorDay?: number;
}

export interface Subtask { id: string; title: string; done: boolean }

export interface Task {
  id: string;
  title: string;
  notes: string;
  priority: Priority;
  /** local calendar day, YYYY-MM-DD */
  due: string | null;
  /** HH:mm */
  time: string | null;
  duration: number;
  projectId: string | null;
  sectionId: string | null;
  tags: string[];
  subtasks: Subtask[];
  repeat: Repeat | null;
  completedAt: number | null;
  /** occurrence generated when this repeating task was completed */
  nextId: string | null;
  /** only meaningful while the task is open; "done" is completedAt */
  status: 'todo' | 'doing';
  /** the day it must be finished by, independent of the day it is planned for */
  deadline: string | null;
  /** minutes before `time`; null = no reminder */
  remind: number | null;
  /** place chosen by dragging; null = automatic order */
  order: number | null;
  noteId: string | null;
  /** in the trash since */
  deletedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface Folder { id: string; name: string; parentId: string | null; createdAt: number }

export interface Note {
  id: string;
  title: string;
  /** TipTap/ProseMirror JSON document */
  doc: unknown;
  /** plain text mirror used by search and previews */
  text: string;
  folderId: string | null;
  projectId: string | null;
  pinned: boolean;
  favorite: boolean;
  archived: boolean;
  tags: string[];
  deletedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface Section { id: string; name: string }

export interface Project {
  id: string;
  name: string;
  description: string;
  color: number;
  status: 'active' | 'done' | 'archived';
  start: string | null;
  deadline: string | null;
  goals: Subtask[];
  deletedAt: number | null;
  sections: Section[];
  createdAt: number;
  updatedAt: number;
}

export interface FocusSession {
  id: string;
  taskId: string | null;
  day: string;
  startedAt: number;
  minutes: number;
}

/** An image, recording or document used by a note. Kept out of the note itself so lists stay fast. */
export interface StoredFile { id: string; name: string; type: string; size: number; blob: Blob; createdAt: number }

export interface Habit {
  id: string;
  name: string;
  color: number;
  /** weekdays it applies to, 0 = Sunday … 6 = Saturday */
  days: number[];
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}
/** One ticked day. The id is `habit@day`, so a day can never be counted twice. */
export interface Check { id: string; habitId: string; day: string; at: number }

export interface Goal {
  id: string;
  title: string;
  /** `manual` is counted by hand; the others are measured from finished tasks and focus sessions */
  kind: 'manual' | 'tasks' | 'focus';
  period: 'once' | 'week' | 'month';
  target: number;
  current: number;
  deadline: string | null;
  createdAt: number;
  updatedAt: number;
}

/** Weekly review; the id is the first day of that week. */
export interface Review { id: string; wins: string; next: string; updatedAt: number }

export type HomeKey = 'path' | 'upcoming' | 'done' | 'habits' | 'week' | 'goals' | 'focus' | 'projects' | 'notes';
/** Background of the main card. id: a library photo, 'custom' (uploaded) or 'none'; dim: 0–1 above the readable minimum; y: vertical position in %; v: changes with each upload */
export interface Hero { id: string; dim: number; y: number; v: number }
export type Lang = 'ar' | 'fr';

export interface Settings {
  lang: Lang;
  theme: 'light' | 'dark' | 'system';
  weekStart: 0 | 1 | 6;
  focusMin: number;
  shortMin: number;
  longMin: number;
  sound: boolean;
  reminders: boolean;
  lastBackup: number | null;
  home: { k: HomeKey; on: boolean }[];
  notesView: 'list' | 'grid';
  hero: Hero;
}

declare global { const __VERSION__: string }
