import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { BarChart3, CalendarDays, FileText, FolderKanban, ListTodo, Menu, Moon, Plus, Search, Settings as Cog, Sun, SunMedium, Target, Timer as TimerIcon, Trash2 } from 'lucide-react';
import { purge, TRASH_DAYS } from './lib/actions';
import { fromDay, isDay, toMinutes } from './lib/dates';
import type { Key } from './lib/i18n';
import { go, setParam, useRoute } from './lib/router';
import { isSample } from './lib/sample';
import { isForToday, progress } from './lib/stats';
import { saveSettings, useData, useDayLabel, useI18n } from './lib/store';
import { chime, clock, finish, notify, useTimer } from './lib/timer';
import AddSheet, { type AddKind } from './components/AddSheet';
import { TaskPanel } from './components/tasks';
import { colorOf, IconBtn, Pop, Ring, Toaster, toast } from './components/ui';
import SearchPalette from './components/SearchPalette';
import Today from './pages/Today';
import Tasks from './pages/Tasks';
import Projects, { ProjectForm } from './pages/Projects';

const Calendar = lazy(() => import('./pages/Calendar'));
const Notes = lazy(() => import('./pages/Notes'));
const Focus = lazy(() => import('./pages/Focus'));
const Stats = lazy(() => import('./pages/Stats'));
const Settings = lazy(() => import('./pages/Settings'));
const Habits = lazy(() => import('./pages/Habits'));
const Review = lazy(() => import('./pages/Review'));
const Trash = lazy(() => import('./pages/Trash'));
const PAGES: Record<string, React.ComponentType> = { today: Today, tasks: Tasks, calendar: Calendar, notes: Notes, projects: Projects, focus: Focus, habits: Habits, stats: Stats, review: Review, trash: Trash, settings: Settings };

const NAV: [Key, ReactNode][] = [
  ['today', <Sun />], ['tasks', <ListTodo />], ['calendar', <CalendarDays />], ['notes', <FileText />],
  ['projects', <FolderKanban />], ['focus', <TimerIcon />], ['habits', <Target />], ['stats', <BarChart3 />],
];

export const Logo = () => (
  <svg className="logo" viewBox="0 0 32 32" aria-hidden="true">
    <path d="M23.3 7.6A11 11 0 1 1 16 5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    <circle cx="16" cy="16" r="3.8" fill="currentColor" /><circle cx="20.2" cy="5.6" r="2.6" fill="var(--teal-hi)" />
  </svg>
);

export default function App() {
  const { path, q } = useRoute();
  const { t } = useI18n();
  const page = PAGES[path[0]] ? path[0] : 'today';
  const Page = PAGES[page];
  const taskId = q.get('task');
  const [searching, setSearching] = useState(false);
  const [adding, setAdding] = useState<AddKind | null>(null);
  const closeAdd = useCallback(() => setAdding(null), []);
  const closeSearch = useCallback(() => setSearching(false), []);
  const { day } = useData();
  // A task added from a dated page belongs to that date, otherwise it would vanish from view.
  const due = page === 'today' ? day : page === 'calendar' ? (isDay(q.get('d')) ? q.get('d') : day) : null;
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    const k = q.get('new');
    if (k) {
      setAdding(k === 'note' || k === 'voice' ? k : 'task');
      setParam('new', null);
    }
  }, [q]);
  // Braces matter: newer browsers return a promise from scrollTo, which React would treat as a cleanup function.
  useEffect(() => { void main.current?.scrollTo(0, 0); }, [page, path[1]]);
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK') {
        e.preventDefault();
        if (!document.querySelector('.modal-wrap')) setSearching(true);
        return;
      }
      const el = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || el.closest('input,textarea,select,[contenteditable=true]') || document.querySelector('.modal-wrap,.pop-back')) return;
      // Physical keys, so shortcuts also work with an Arabic layout active.
      if (e.code === 'KeyN') { e.preventDefault(); setAdding('task'); }
      else if (e.code === 'Slash') { e.preventDefault(); setSearching(true); }
      else if (/^Digit[1-4]$/.test(e.code)) go(NAV[Number(e.code[5]) - 1][0]);
    };
    addEventListener('keydown', f);
    return () => removeEventListener('keydown', f);
  }, []);

  useEffect(() => {
    void purge(Date.now() - TRASH_DAYS * 864e5);
    // The editor is the heaviest part; having it ready makes opening a note immediate.
    const id = setTimeout(() => void import('./pages/Notes'), 1500);
    return () => clearTimeout(id);
  }, []);
  const reading = page === 'notes' && !!path[1];
  return (
    <div className={`app${taskId ? ' with-panel' : ''}${reading ? ' reading' : ''}`}>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); main.current?.focus(); }}>{t('skip')}</a>
      <Sidebar page={page} sub={path[1]} onSearch={() => setSearching(true)} />
      <main ref={main} tabIndex={-1} className={`main m-${page}`}>
        <Crash key={page}><Suspense fallback={null}><Page /></Suspense></Crash>
      </main>
      {taskId && <TaskPanel id={taskId} />}
      <BottomNav page={page} onSearch={() => setSearching(true)} />
      {!['settings', 'trash', 'focus', 'notes'].includes(page) && !taskId && !reading && (
        <button type="button" className="fab" aria-label={t('addNew')} onClick={() => setAdding('task')}><Plus /></button>
      )}
      {searching && <SearchPalette onClose={closeSearch} onAdd={setAdding} />}
      {adding && <AddSheet key={adding} kind={adding} due={due} folderId={page === 'notes' ? q.get('folder') : null} onClose={closeAdd} />}
      <Watcher />
      <Updates />
      <Toaster />
    </div>
  );
}

function Sidebar({ page, sub, onSearch }: { page: string; sub?: string; onSearch: () => void }) {
  const { tasks, projects, day, settings } = useData();
  const { t } = useI18n();
  const { t: tm, left } = useTimer(settings);
  const [creating, setCreating] = useState(false);
  const due = tasks.filter((x) => !x.completedAt && isForToday(x, day)).length;
  const toggle = () => saveSettings({ theme: document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark' });
  return (
    <nav className="side" aria-label={t('mainNav')}>
      <a className="brand" href="#/today"><Logo /><span>{t('app')}</span></a>
      <button type="button" className="side-search" onClick={onSearch}><Search /><span>{t('search')}</span><kbd>Ctrl K</kbd></button>
      <ul>
        {NAV.map(([k, icon]) => (
          <li key={k}>
            <a href={`#/${k}`} aria-current={page === k && !(k === 'projects' && sub) ? 'page' : undefined} title={t(k)}>
              {icon}<span>{t(k)}</span>
              {k === 'today' && due > 0 && <em>{due}</em>}
              {k === 'focus' && tm.startedAt && <em className="live"><bdi>{clock(left)}</bdi></em>}
            </a>
          </li>
        ))}
      </ul>
      <div className="side-proj">
        <header><span>{t('activeProjects')}</span><IconBtn label={t('newProject')} onClick={() => setCreating(true)}><Plus /></IconBtn></header>
        <ul>
          {projects.filter((p) => p.status === 'active').map((p) => (
            <li key={p.id}>
              <a href={`#/projects/${p.id}`} aria-current={page === 'projects' && sub === p.id ? 'page' : undefined}>
                <Ring pct={progress(tasks.filter((x) => x.projectId === p.id)).pct} size={20} width={2.4} color={colorOf(p.color)} /><span dir="auto">{p.name}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
      <div className="side-foot">
        <a href="#/settings" aria-current={page === 'settings' ? 'page' : undefined} title={t('settings')}><Cog /><span>{t('settings')}</span></a>
        <IconBtn label={t('toggleTheme')} onClick={toggle}><Moon className="if-light" /><SunMedium className="if-dark" /></IconBtn>
      </div>
      {creating && <ProjectForm onClose={() => setCreating(false)} />}
    </nav>
  );
}

function BottomNav({ page, onSearch }: { page: string; onSearch: () => void }) {
  const { t } = useI18n();
  const { settings } = useData();
  const { t: tm, left } = useTimer(settings);
  const inMore = !NAV.slice(0, 4).some(([k]) => k === page);
  return (
    <nav className="bottom" aria-label={t('mainNav')}>
      {NAV.slice(0, 4).map(([k, icon]) => <a key={k} href={`#/${k}`} aria-current={page === k ? 'page' : undefined}>{icon}<span>{t(k)}</span></a>)}
      <Pop label={t('more')} className="more-sheet" trigger={(b) => (
        <button type="button" className={inMore ? 'on' : ''} {...b}>{tm.startedAt ? <bdi className="nav-clock">{clock(left)}</bdi> : <Menu />}<span>{t('more')}</span></button>)}>
        {(close) => (
          <>
            <button type="button" className="mi" onClick={() => { close(); onSearch(); }}><span className="mi-ic"><Search /></span><span className="mi-tx">{t('search')}</span></button>
            {([...NAV.slice(4), ['trash', <Trash2 />], ['settings', <Cog />]] as [Key, ReactNode][]).map(([k, icon]) => (
              <button type="button" key={k} className="mi" aria-pressed={page === k} onClick={() => { close(); go(k); }}><span className="mi-ic">{icon}</span><span className="mi-tx">{t(k)}</span></button>
            ))}
          </>
        )}
      </Pop>
    </nav>
  );
}

/** Ends focus phases on time from any page, keeps the window title current, and fires task reminders. */
function Watcher() {
  const { settings, tasks, notes, day } = useData();
  const { t } = useI18n();
  const label = useDayLabel();
  const { t: tm, left } = useTimer(settings);
  const ended = useRef(0);
  useEffect(() => {
    document.title = tm.endAt ? `${clock(left)} · ${t(tm.mode === 'focus' ? 'mFocus' : tm.mode === 'short' ? 'mShort' : 'mLong')}` : 'مَدار | MADAR';
    if (!tm.endAt || left > 0 || ended.current === tm.endAt) return;
    ended.current = tm.endAt;
    const msg = t(tm.mode === 'focus' ? 'focusEnd' : 'breakEnd');
    void finish(tm, settings);
    if (settings.sound) chime();
    toast(msg);
    void notify(t('app'), msg);
  }, [tm, left, settings, t]);

  useEffect(() => {
    if (!settings.reminders) return;
    const check = () => {
      const now = Date.now();
      let seen: string[] = [];
      try { seen = JSON.parse(localStorage.getItem('madar-reminded') ?? '[]'); } catch { /* ignore */ }
      for (const x of tasks) {
        if (x.completedAt || !x.due || !x.time || x.remind === null) continue;
        // A reminder missed while the app was closed is still worth showing for a quarter of an hour.
        const late = (now - fromDay(x.due).getTime()) / 6e4 - toMinutes(x.time) + x.remind, key = `${x.id}@${x.due}T${x.time}-${x.remind}`;
        if (late < 0 || late > 15 || seen.includes(key)) continue;
        seen = [...seen.slice(-80), key];
        try { localStorage.setItem('madar-reminded', JSON.stringify(seen)); } catch { /* ignore */ }
        void notify(x.title, x.remind ? `${label(x.due)} ${x.time}` : x.time);
      }
    };
    check();
    const id = setInterval(check, 15_000);
    return () => clearInterval(id);
  }, [settings.reminders, tasks, day]); // eslint-disable-line

  // Data lives on this device only, so a missing backup is worth one quiet word a week.
  useEffect(() => {
    const mine = [...tasks, ...notes].filter((x) => !isSample(x));
    if (mine.length < 25 || !mine.some((x) => x.createdAt < Date.now() - 7 * 864e5) || Date.now() - (settings.lastBackup ?? 0) < 30 * 864e5) return;
    try {
      if (Date.now() - Number(localStorage.getItem('madar-nag') ?? 0) < 7 * 864e5) return;
      localStorage.setItem('madar-nag', String(Date.now()));
    } catch { return; }
    const id = setTimeout(() => toast(t('backupDue'), { label: t('backupNow'), run: () => go('settings') }), 4000);
    return () => clearTimeout(id);
  }, []); // eslint-disable-line
  return null;
}

function Updates() {
  const { t } = useI18n();
  const { needRefresh: [need], offlineReady: [ready], updateServiceWorker } = useRegisterSW();
  useEffect(() => { if (ready) toast(t('offlineReady')); }, [ready]); // eslint-disable-line
  useEffect(() => { if (need) toast(t('updateReady'), { label: t('reload'), run: () => updateServiceWorker(true) }, true); }, [need]); // eslint-disable-line
  return null;
}

class Crash extends Component<{ children: ReactNode }, { err: boolean }> {
  state = { err: false };
  static getDerivedStateFromError = () => ({ err: true });
  render() {
    return this.state.err ? <CrashMsg /> : this.props.children;
  }
}
function CrashMsg() {
  const { t } = useI18n();
  return <div className="page narrow empty"><p className="empty-t">{t('crash')}</p><button type="button" className="btn primary" onClick={() => location.reload()}>{t('reload')}</button></div>;
}
