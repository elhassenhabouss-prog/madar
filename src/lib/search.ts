import type { Note, Project, Task } from './types';
import { fold } from './text';

export type Hit =
  | { kind: 'task'; item: Task; score: number; snippet: string }
  | { kind: 'note'; item: Note; score: number; snippet: string }
  | { kind: 'project'; item: Project; score: number; snippet: string }
  | { kind: 'tag'; item: { id: string; name: string; tasks: number; notes: number; updatedAt: number }; score: number; snippet: string };
export interface Filter { kind?: Hit['kind'] | null; /** epoch ms: only what changed since */ since?: number }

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
  let s = ts.length ? 0 : 1; // filters alone list everything that matches them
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

export function search(q: string, d: { tasks: Task[]; notes: Note[]; projects: Project[] }, limit = 40, f: Filter = {}): Hit[] {
  const ts = terms(q);
  if (!ts.length && !f.kind && !f.since) return [];
  const hits: Hit[] = [];
  const want = (k: Hit['kind']) => !f.kind || f.kind === k;
  const fresh = (x: { updatedAt: number }) => !f.since || x.updatedAt >= f.since;
  if (want('tag')) {
    const tags = new Map<string, { id: string; name: string; tasks: number; notes: number; updatedAt: number }>();
    const count = (l: { tags: string[]; updatedAt: number }[], k: 'tasks' | 'notes') => {
      for (const x of l) for (const g of x.tags) {
        const e = tags.get(g) ?? { id: '#' + g, name: g, tasks: 0, notes: 0, updatedAt: 0 };
        e[k]++;
        e.updatedAt = Math.max(e.updatedAt, x.updatedAt);
        tags.set(g, e);
      }
    };
    count(d.tasks, 'tasks');
    count(d.notes, 'notes');
    for (const item of tags.values()) {
      const s = fresh(item) ? score({ title: fold(item.name), body: '', raw: '' }, ts.map((x) => x.replace(/^#/, '')).filter(Boolean)) : 0;
      // Once a whole tag is typed, what carries it is the result, not the tag itself.
      if (ts.length === 1 && ts[0] === '#' + fold(item.name)) continue;
      if (s) hits.push({ kind: 'tag', item, score: s + (ts[0]?.[0] === '#' ? 20 : -1), snippet: '' });
    }
  }
  if (want('task')) for (const item of d.tasks) {
    if (!fresh(item)) continue;
    const e = entry(item, item.title, () =>
      [item.notes, ...item.subtasks.map((s) => s.title), ...item.tags.map((x) => '#' + x)].join(' '),
    );
    const s = score(e, ts);
    if (s) hits.push({ kind: 'task', item, score: s + (item.completedAt ? -1.5 : 1), snippet: snippet(e.raw, ts) });
  }
  if (want('note')) for (const item of d.notes) {
    if (!fresh(item)) continue;
    const e = entry(item, item.title, () => [item.text, ...item.tags.map((x) => '#' + x)].join('\n'));
    const s = score(e, ts);
    if (s) hits.push({ kind: 'note', item, score: s - (item.archived ? 1.5 : 0), snippet: snippet(e.raw, ts) });
  }
  if (want('project')) for (const item of d.projects) {
    if (!fresh(item)) continue;
    const e = entry(item, item.name, () => [item.description, ...item.goals.map((g) => g.title)].join(' '));
    const s = score(e, ts);
    if (s) hits.push({ kind: 'project', item, score: s + 2, snippet: snippet(e.raw, ts) });
  }
  return hits.sort((a, b) => b.score - a.score || b.item.updatedAt - a.item.updatedAt).slice(0, limit);
}
