import type { Check, FocusSession, Goal, Habit, Task } from './types';
import { addDays, addMonths, startOfWeek, toDay, weekday } from './dates';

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

/** Planned for today or earlier, or at its final date. */
export const isForToday = (t: Task, day: string) => (!!t.due && t.due <= day) || (!!t.deadline && t.deadline <= day);

export const progress = (tasks: Task[]) => {
  const total = tasks.length;
  const done = tasks.filter((t) => t.completedAt).length;
  return { total, done, pct: total ? Math.round((done / total) * 100) : 0 };
};

/** Finished work of one day by hour, for the daily view. */
export function hourStats(tasks: Task[], sessions: FocusSession[], day: string): DayStat[] {
  const rows = Array.from({ length: 24 }, (_, h) => ({ day: String(h), done: 0, focus: 0 }));
  for (const t of tasks) {
    const d = t.completedAt ? new Date(t.completedAt) : null;
    if (d && toDay(d) === day) rows[d.getHours()].done++;
  }
  for (const s of sessions) if (s.day === day) rows[new Date(s.startedAt).getHours()].focus += s.minutes;
  return rows;
}

/** Consecutive planned days kept. A day the habit does not apply to is skipped; today only counts once ticked. */
export function habitStreak(h: Habit, done: Set<string>, now: string) {
  let n = 0;
  let d = done.has(now) ? now : addDays(now, -1);
  for (let i = 0; i < 3660; i++, d = addDays(d, -1)) {
    if (done.has(d)) n++;
    else if (h.days.includes(weekday(d))) break;
  }
  return n;
}
/** Planned days a habit was kept in a range, from the day it began. Today only counts once ticked. */
export function habitPlan(h: Habit, done: Set<string> | undefined, from: string, to: string, now: string) {
  let plan = 0, ok = 0;
  const born = toDay(new Date(h.createdAt));
  for (let d = from; d <= to && d <= now; d = addDays(d, 1)) {
    if (done?.has(d)) { ok++; plan++; } else if (d < now && d >= born && h.days.includes(weekday(d))) plan++;
  }
  return { plan, ok };
}
export function habitRate(h: Habit, done: Set<string> | undefined, now: string, span: number) {
  const { plan, ok } = habitPlan(h, done, addDays(now, 1 - span), now, now);
  return plan ? Math.round((ok / plan) * 100) : 0;
}
export const checksOf = (checks: Check[]) => {
  const m = new Map<string, Set<string>>();
  for (const c of checks) {
    let s = m.get(c.habitId);
    if (!s) m.set(c.habitId, (s = new Set()));
    s.add(c.day);
  }
  return m;
};

/** First day a goal counts from: the current week or month, or the day it was created. */
export function goalFrom(g: Goal, now: string, weekStart: number) {
  return g.period === 'week' ? startOfWeek(now, weekStart) : g.period === 'month' ? now.slice(0, 8) + '01' : toDay(new Date(g.createdAt));
}
export function goalValue(g: Goal, tasks: Task[], sessions: FocusSession[], now: string, weekStart: number) {
  if (g.kind === 'manual') return g.current;
  const from = goalFrom(g, now, weekStart);
  return g.kind === 'tasks'
    ? tasks.filter((t) => t.completedAt && toDay(new Date(t.completedAt)) >= from).length
    : sessions.filter((s) => s.day >= from).reduce((a, s) => a + s.minutes, 0);
}
export const goalEnd = (g: Goal, now: string, weekStart: number) =>
  g.period === 'week' ? addDays(startOfWeek(now, weekStart), 6) : g.period === 'month' ? addDays(addMonths(now.slice(0, 8) + '01', 1), -1) : g.deadline;
