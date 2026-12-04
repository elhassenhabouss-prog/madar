import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, defaults, HOME } from './db';
import { diffDays, fromDay, today } from './dates';
import { makeI18n, type I18n } from './i18n';
import type { Check, FocusSession, Folder, Goal, Habit, Note, Project, Review, Settings, Task } from './types';

export interface Data {
  tasks: Task[];
  notes: Note[];
  folders: Folder[];
  projects: Project[];
  sessions: FocusSession[];
  habits: Habit[];
  checks: Check[];
  goals: Goal[];
  reviews: Review[];
  /** everything above leaves out what is in the trash, which is here */
  trash: { tasks: Task[]; notes: Note[]; projects: Project[] };
  settings: Settings;
  /** current local day; changes at midnight */
  day: string;
  projectById: Map<string, Project>;
  taskById: Map<string, Task>;
}
const Ctx = createContext<Data | null>(null);
const I18nCtx = createContext<I18n>(makeI18n('ar'));

export async function loadSettings(): Promise<Settings> {
  const row = await db.meta.get('settings');
  const lang = navigator.language.startsWith('fr') ? 'fr' : 'ar';
  const s = { ...defaults(lang), ...(row?.value as Partial<Settings> | undefined) };
  // Home blocks introduced by an update show up for people who already arranged theirs, after the block they follow by default.
  const home = s.home.filter((h) => HOME.includes(h.k));
  HOME.forEach((k, i) => {
    if (!home.some((h) => h.k === k)) home.splice(home.findIndex((h) => h.k === HOME[i - 1]) + 1, 0, { k, on: true });
  });
  return { ...s, home };
}
export const saveSettings = (patch: Partial<Settings>) =>
  db.transaction('rw', db.meta, async () => {
    const cur = await loadSettings();
    await db.meta.put({ key: 'settings', value: { ...cur, ...patch } });
  });

let painted = false;
export function applyTheme(s: Settings) {
  const dark = s.theme === 'dark' || (s.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  const el = document.documentElement, next = dark ? 'dark' : 'light', was = el.dataset.theme;
  const paint = () => { el.dataset.theme = next; };
  // One crossfade of the whole page: hundreds of elements changing colour on their own would flicker.
  if (was && was !== next && painted && document.startViewTransition && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    el.classList.add('retheme');
    const v = document.startViewTransition(paint);
    v.ready.catch(() => {});
    void v.finished.finally(() => el.classList.remove('retheme'));
  } else paint();
  painted = true;
  el.lang = s.lang;
  el.dir = s.lang === 'ar' ? 'rtl' : 'ltr';
  // Mirrored for the pre-paint script in index.html; IndexedDB stays the source of truth.
  try {
    localStorage.setItem('madar-boot', JSON.stringify({ theme: s.theme, lang: s.lang }));
  } catch { /* storage blocked */ }
}

function useDay() {
  const [d, set] = useState(today);
  useEffect(() => {
    const tick = () => set(today());
    const id = setInterval(tick, 20_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  return d;
}

export function StoreProvider({ initial, children }: { initial: Settings; children: ReactNode }) {
  const tasks = useLiveQuery(() => db.tasks.toArray(), []);
  const notes = useLiveQuery(() => db.notes.toArray(), []);
  const folders = useLiveQuery(() => db.folders.toArray(), []);
  const projects = useLiveQuery(() => db.projects.toArray(), []);
  const sessions = useLiveQuery(() => db.sessions.toArray(), []);
  const habits = useLiveQuery(() => db.habits.toArray(), []);
  const checks = useLiveQuery(() => db.checks.toArray(), []);
  const goals = useLiveQuery(() => db.goals.toArray(), []);
  const reviews = useLiveQuery(() => db.reviews.toArray(), []);
  const settings = useLiveQuery(loadSettings, []) ?? initial;
  const day = useDay();

  useEffect(() => {
    applyTheme(settings);
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const f = () => applyTheme(settings);
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, [settings]);

  const i18n = useMemo(() => makeI18n(settings.lang), [settings.lang]);
  const value = useMemo<Data | null>(() => {
    if (!tasks || !notes || !folders || !projects || !sessions || !habits || !checks || !goals || !reviews) return null;
    const live = <T extends { deletedAt: number | null }>(l: T[]) => l.filter((x) => !x.deletedAt);
    const gone = <T extends { deletedAt: number | null }>(l: T[]) => l.filter((x) => x.deletedAt).sort((a, b) => b.deletedAt! - a.deletedAt!);
    const byAge = <T extends { createdAt: number }>(l: T[]) => [...l].sort((a, b) => a.createdAt - b.createdAt);
    const T = live(tasks), P = byAge(live(projects));
    return {
      tasks: T, notes: live(notes), sessions, checks, reviews, settings, day,
      folders: byAge(folders), projects: P, habits: byAge(habits), goals: byAge(goals),
      trash: { tasks: gone(tasks), notes: gone(notes), projects: gone(projects) },
      projectById: new Map(P.map((p) => [p.id, p])),
      taskById: new Map(T.map((t) => [t.id, t])),
    };
  }, [tasks, notes, folders, projects, sessions, habits, checks, goals, reviews, settings, day]);

  if (!value) return null;
  return (
    <I18nCtx.Provider value={i18n}>
      <Ctx.Provider value={value}>{children}</Ctx.Provider>
    </I18nCtx.Provider>
  );
}

export const useData = () => useContext(Ctx)!;
export const useI18n = () => useContext(I18nCtx);

/** "Today", "Tomorrow", a weekday, or a date, depending on distance. `long` always gives the full date beyond a day. */
export function useDayLabel() {
  const { df, t } = useI18n();
  const { day } = useData();
  return (d: string, long = false) => {
    const diff = diffDays(d, day);
    if (diff === 0) return t('today');
    if (diff === 1) return t('tomorrow');
    if (diff === -1) return t('yesterday');
    const year = d.slice(0, 4) !== day.slice(0, 4) ? ({ year: 'numeric' } as const) : {};
    if (long) return df({ weekday: 'long', day: 'numeric', month: 'long', ...year }).format(fromDay(d));
    if (diff > 1 && diff < 7) return df({ weekday: 'long' }).format(fromDay(d));
    return df({ day: 'numeric', month: 'short', ...year }).format(fromDay(d));
  };
}
