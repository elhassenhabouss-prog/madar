import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, defaults } from './db';
import { diffDays, fromDay, today } from './dates';
import { makeI18n, type I18n } from './i18n';
import type { FocusSession, Folder, Note, Project, Settings, Task } from './types';

export interface Data {
  tasks: Task[];
  notes: Note[];
  folders: Folder[];
  projects: Project[];
  sessions: FocusSession[];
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
  return { ...defaults(lang), ...(row?.value as Partial<Settings> | undefined) };
}
export const saveSettings = (patch: Partial<Settings>) =>
  db.transaction('rw', db.meta, async () => {
    const cur = await loadSettings();
    await db.meta.put({ key: 'settings', value: { ...cur, ...patch } });
  });

export function applyTheme(s: Settings) {
  const dark = s.theme === 'dark' || (s.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  const el = document.documentElement;
  el.dataset.theme = dark ? 'dark' : 'light';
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
    if (!tasks || !notes || !folders || !projects || !sessions) return null;
    return {
      tasks, notes, sessions, settings, day,
      folders: [...folders].sort((a, b) => a.createdAt - b.createdAt),
      projects: [...projects].sort((a, b) => a.createdAt - b.createdAt),
      projectById: new Map(projects.map((p) => [p.id, p])),
      taskById: new Map(tasks.map((t) => [t.id, t])),
    };
  }, [tasks, notes, folders, projects, sessions, settings, day]);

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
