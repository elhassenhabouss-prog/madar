import { useSyncExternalStore } from 'react';

export interface Route { path: string[]; q: URLSearchParams; raw: string }

const safeDecode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};
const parse = (): Route => {
  const raw = location.hash.replace(/^#\/?/, '') || 'today';
  const [p, q = ''] = raw.split('?');
  return { path: p.split('/').filter(Boolean).map(safeDecode), q: new URLSearchParams(q), raw };
};
let current = parse();
const subs = new Set<() => void>();
const sync = () => {
  current = parse();
  subs.forEach((f) => f());
};
addEventListener('popstate', sync);
addEventListener('hashchange', sync);

export function go(to: string, opts: { replace?: boolean; state?: unknown } = {}) {
  const url = '#/' + to.replace(/^\//, '');
  if (url === location.hash) return;
  history[opts.replace ? 'replaceState' : 'pushState'](opts.state ?? null, '', url);
  sync();
}

const withParam = (k: string, v: string | null) => {
  const q = new URLSearchParams(current.q);
  if (v === null) q.delete(k);
  else q.set(k, v);
  const s = q.toString();
  return current.path.map(encodeURIComponent).join('/') + (s ? '?' + s : '');
};
export const setParam = (k: string, v: string | null) => go(withParam(k, v), { replace: true, state: history.state });

/** The open task lives in the URL, so the phone's back button closes it. */
export function openTask(id: string) {
  const already = current.q.has('task');
  go(withParam('task', id), { replace: already, state: already ? history.state : { sheet: true } });
}
export function closeTask() {
  if (!current.q.has('task')) return;
  if (history.state?.sheet) history.back();
  else go(withParam('task', null), { replace: true });
}

const subscribe = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
export const useRoute = () => useSyncExternalStore(subscribe, () => current);
