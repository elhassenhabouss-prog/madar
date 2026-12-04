import type { Repeat, Task } from './types';
import { addDays, addMonths, diffDays, fromDay, startOfWeek, weekday } from './dates';

/** The first occurrence strictly after `day`. */
export function nextAfter(day: string, r: Repeat): string {
  const n = Math.max(1, r.interval);
  if (r.freq === 'daily') return addDays(day, n);
  if (r.freq === 'monthly') return addMonths(day, n, r.anchorDay ?? fromDay(day).getDate());
  const days = r.days?.length ? r.days : [weekday(day)];
  const week = startOfWeek(day, 1);
  for (let i = 1; i <= 7; i++) {
    const d = addDays(day, i);
    if (startOfWeek(d, 1) !== week) break;
    if (days.includes(weekday(d))) return d;
  }
  const target = addDays(week, 7 * n);
  for (let i = 0; i < 7; i++) if (days.includes(weekday(addDays(target, i)))) return addDays(target, i);
  return addDays(day, 7 * n);
}

/** Next due date once a task is completed: after its due date, skipping occurrences already missed. */
export function nextDue(due: string, r: Repeat, now: string): string {
  let d = nextAfter(due, r);
  while (d < now) d = nextAfter(d, r);
  return d;
}

/** Days in [from, to] on which an open task appears, including its future repeats. */
export function occurrences(t: Pick<Task, 'due' | 'repeat' | 'completedAt'>, from: string, to: string): string[] {
  if (!t.due) return [];
  if (!t.repeat || t.completedAt) return t.due >= from && t.due <= to ? [t.due] : [];
  const out: string[] = [];
  let d = t.due;
  if (t.repeat.freq === 'daily' && d < from) {
    const n = Math.max(1, t.repeat.interval);
    d = addDays(d, Math.ceil(diffDays(from, d) / n) * n);
  }
  for (; d <= to; d = nextAfter(d, t.repeat)) if (d >= from) out.push(d);
  return out;
}
