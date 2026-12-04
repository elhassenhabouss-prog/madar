import type { Note, Project, Task } from './types';
import { fold } from './text';

export type Hit =
  | { kind: 'task'; item: Task; score: number; snippet: string }
  | { kind: 'note'; item: Note; score: number; snippet: string }
  | { kind: 'project'; item: Project; score: number; snippet: string };

interface Entry { title: string; body: string; raw: string }
const cache = new WeakMap<object, Entry>();

/** Folded text is computed once per record version; every keystroke after that is a plain string scan. */
function entry(item: object, title: string, raw: () => string): Entry {
  let e = cache.get(item);
  if (!e) {
    const r = raw();
    e = { title: fold(title), body: fold(r), raw: r };
    cache.set(item, e);
  }
  return e;
}

export const terms = (q: string) => fold(q).split(/\s+/).filter(Boolean);

function score(e: Entry, ts: string[]) {
  let s = 0;
  for (const t of ts) {
    const i = e.title.indexOf(t);
    if (i === 0) s += 12;
    else if (i > 0) s += e.title[i - 1] === ' ' ? 9 : 6;
    else if (e.body.includes(t)) s += 2;
    else return 0;
  }
  return s;
}

function snippet(raw: string, ts: string[]) {
  const flat = raw.replace(/\s+/g, ' ').trim();
  const f = fold(flat);
  const i = Math.min(...ts.map((t) => f.indexOf(t)).filter((x) => x >= 0), Infinity);
  if (i === Infinity) return flat.slice(0, 110);
  const a = Math.max(0, i - 36);
  return (a ? '…' : '') + flat.slice(a, a + 120);
}

export function search(q: string, d: { tasks: Task[]; notes: Note[]; projects: Project[] }, limit = 40): Hit[] {
  const ts = terms(q);
  if (!ts.length) return [];
  const hits: Hit[] = [];
  for (const item of d.tasks) {
    const e = entry(item, item.title, () =>
      [item.notes, ...item.subtasks.map((s) => s.title), ...item.tags.map((x) => '#' + x)].join(' '),
    );
    const s = score(e, ts);
    if (s) hits.push({ kind: 'task', item, score: s + (item.completedAt ? -1.5 : 1), snippet: snippet(e.raw, ts) });
  }
  for (const item of d.notes) {
    const e = entry(item, item.title, () => item.text);
    const s = score(e, ts);
    if (s) hits.push({ kind: 'note', item, score: s, snippet: snippet(e.raw, ts) });
  }
  for (const item of d.projects) {
    const e = entry(item, item.name, () => item.description);
    const s = score(e, ts);
    if (s) hits.push({ kind: 'project', item, score: s + 2, snippet: snippet(e.raw, ts) });
  }
  return hits.sort((a, b) => b.score - a.score || b.item.updatedAt - a.item.updatedAt).slice(0, limit);
}
