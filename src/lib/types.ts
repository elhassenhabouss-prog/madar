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
  createdAt: number;
  updatedAt: number;
}

export interface Folder { id: string; name: string; createdAt: number }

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
  deadline: string | null;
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
}
