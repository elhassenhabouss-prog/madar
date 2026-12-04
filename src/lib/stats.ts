import type { FocusSession, Task } from './types';
import { addDays, toDay } from './dates';

export interface DayStat { day: string; done: number; focus: number }

export function dayStats(tasks: Task[], sessions: FocusSession[], end: string, n: number): DayStat[] {
  const rows = Array.from({ length: n }, (_, i) => ({ day: addDays(end, i - n + 1), done: 0, focus: 0 }));
  const by = new Map(rows.map((r) => [r.day, r]));
  for (const t of tasks) {
    const r = t.completedAt ? by.get(toDay(new Date(t.completedAt))) : undefined;
    if (r) r.done++;
  }
  for (const s of sessions) {
    const r = by.get(s.day);
    if (r) r.focus += s.minutes;
  }
  return rows;
}

/** Consecutive days with at least one completed task. Today does not break the streak until it is over. */
export function streak(tasks: Task[], now: string) {
  const days = new Set(tasks.filter((t) => t.completedAt).map((t) => toDay(new Date(t.completedAt!))));
  let d = days.has(now) ? now : addDays(now, -1);
  let n = 0;
  while (days.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

/** Tasks finished on or before their due day, out of those due in the range. Open tasks due today are not judged yet. */
export function onTime(tasks: Task[], from: string, to: string) {
  const due = tasks.filter((t) => t.due && t.due >= from && t.due <= to && (t.completedAt || t.due < to));
  const ok = due.filter((t) => t.completedAt && toDay(new Date(t.completedAt)) <= t.due!);
  return { total: due.length, ok: ok.length };
}

export const progress = (tasks: Task[]) => {
  const total = tasks.length;
  const done = tasks.filter((t) => t.completedAt).length;
  return { total, done, pct: total ? Math.round((done / total) * 100) : 0 };
};
