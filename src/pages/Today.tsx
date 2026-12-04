import { useEffect, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, FileText, Pin, Play, SlidersHorizontal } from 'lucide-react';
import { db } from '../lib/db';
import { addDays, diffDays, fromDay, toDay, toMinutes, weekday } from '../lib/dates';
import { updateTask } from '../lib/actions';
import type { Key } from '../lib/i18n';
import { go, openTask } from '../lib/router';
import { loadSample } from '../lib/sample';
import { checksOf, isForToday, progress } from '../lib/stats';
import { saveSettings, useData, useDayLabel, useI18n } from '../lib/store';
import { useTimer } from '../lib/timer';
import type { HomeKey, Task } from '../lib/types';
import { TodayHabits } from '../components/habits';
import { byDue, byOrder, QuickAdd, TaskGroup } from '../components/tasks';
import { colorOf, Empty, IconBtn, Modal, Ring, Switch, toast } from '../components/ui';

const BLOCK: Record<HomeKey, Key> = { path: 'bPath', upcoming: 'bUpcoming', done: 'bDone', habits: 'bHabits', focus: 'bFocus', projects: 'bProjects', notes: 'bNotes' };

export default function Today() {
  const { tasks, notes, projects, sessions, habits, checks, day, settings } = useData();
  const { t, dur, tn } = useI18n();
  const label = useDayLabel();
  const { t: tm } = useTimer(settings);
  const [editing, setEditing] = useState(false);
  const open = tasks.filter((x) => !x.completedAt && isForToday(x, day));
  const isLate = (x: Task) => (x.due ? x.due < day : false) || (x.due !== day && !!x.deadline && x.deadline < day);
  const overdue = open.filter(isLate).sort(byDue);
  const todays = open.filter((x) => !isLate(x)).sort(byOrder);
  const doing = tasks.filter((x) => !x.completedAt && x.status === 'doing' && !isForToday(x, day)).sort(byDue);
  const next = tasks.filter((x) => !x.completedAt && x.due && x.due > day && x.due <= addDays(day, 7) && !isForToday(x, day) && x.status !== 'doing').sort(byDue);
  const done = tasks.filter((x) => x.completedAt && toDay(new Date(x.completedAt)) === day).sort((a, b) => b.completedAt! - a.completedAt!);
  const mine = sessions.filter((s) => s.day === day);
  const focus = mine.reduce((a, s) => a + s.minutes, 0);
  const blank = !tasks.length && !notes.length && !projects.length;
  const active = projects.filter((p) => p.status === 'active');
  const recent = notes.filter((n) => !n.archived).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt).slice(0, 5);
  const due = habits.filter((h) => !h.archived && h.days.includes(weekday(day)));
  const pct = open.length + done.length ? Math.round((done.length / (open.length + done.length)) * 100) : 0;

  const moveAll = async () => {
    const prev = overdue.map((x) => ({ id: x.id, due: x.due, repeat: x.repeat, order: x.order }));
    for (const x of overdue) await updateTask(x.id, { due: day });
    toast(t('movedToday'), { label: t('undo'), run: () => Promise.all(prev.map(({ id, ...p }) => db.tasks.update(id, p))) });
  };

  const main: Partial<Record<HomeKey, ReactNode>> = {
    upcoming: next.length > 0 && (
      <TaskGroup key="upcoming" title={t('upcoming')} tasks={next.slice(0, 6)} action={next.length > 6 ? <a className="link" href="#/tasks">{t('seeAll')}</a> : undefined} />
    ),
    done: done.length > 0 && <TaskGroup key="done" title={t('doneToday')} tasks={done} collapsed={open.length > 0} hideDate />,
  };
  const side: Partial<Record<HomeKey, ReactNode>> = {
    habits: due.length > 0 && (
      <section key="habits">
        <header className="side-head"><h2>{t('bHabits')}</h2><a className="link" href="#/habits">{t('seeAll')}</a></header>
        <TodayHabits list={due} done={checksOf(checks)} />
      </section>
    ),
    focus: !blank && (
      <section key="focus">
        <header className="side-head"><h2>{t('focus')}</h2></header>
        <div className="today-focus"><span className="two"><b>{dur(focus)}</b><small>{tn('session', mine.length)}</small></span>
          <button type="button" className="btn sm" onClick={() => go('focus')}><Play />{t(tm.startedAt ? 'resume' : 'start')}</button></div>
      </section>
    ),
    projects: active.length > 0 && (
      <section key="projects">
        <header className="side-head"><h2>{t('activeProjects')}</h2><a className="link" href="#/projects">{t('seeAll')}</a></header>
        <ul className="side-list">
          {active.slice(0, 5).map((p) => {
            const g = progress(tasks.filter((x) => x.projectId === p.id));
            const left = p.deadline ? diffDays(p.deadline, day) : null;
            return (
              <li key={p.id}>
                <button type="button" onClick={() => go(`projects/${p.id}`)}>
                  <Ring pct={g.pct} size={34} color={colorOf(p.color)} />
                  <span className="two"><b dir="auto">{p.name}</b>
                    <small className={left !== null && left < 0 ? 'late' : ''}>{left === null ? tn('task', g.total - g.done) : left < 0 ? tn('late', -left) : left === 0 ? t('today') : tn('left', left)}</small>
                  </span>
                  <bdi className="pct">{g.pct}%</bdi>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    ),
    notes: recent.length > 0 && (
      <section key="notes">
        <header className="side-head"><h2>{t('recentNotes')}</h2><a className="link" href="#/notes">{t('seeAll')}</a></header>
        <ul className="side-list">
          {recent.map((n) => (
            <li key={n.id}>
              <button type="button" onClick={() => go(`notes/${n.id}`)}>
                {n.pinned ? <Pin className="side-ic pinned" /> : <FileText className="side-ic" />}
                <span className="two"><b dir="auto">{n.title || n.text.split('\n')[0] || t('untitled')}</b><small>{label(toDay(new Date(n.updatedAt)))}</small></span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    ),
  };
  const shown = settings.home.filter((h) => h.on).map((h) => h.k);
  const sideList = shown.map((k) => side[k]).filter(Boolean);

  return (
    <div className="page today">
      <DayBand timed={[...todays, ...done].filter((x) => x.due === day && x.time)} path={shown.includes('path')} pct={pct}
        stats={[[String(open.length), t('remaining')], [String(done.length), t('done')], [dur(focus), t('focused')]]} />
      <div className="today-cols">
        <div className="today-main">
          <QuickAdd defaults={{ due: day }} />
          <TaskGroup title={t('overdue')} tone="late" tasks={overdue} drag action={<button type="button" className="link" onClick={moveAll}>{t('moveAllToday')}</button>} />
          <TaskGroup title={t('today')} tasks={todays} hideDate drop={{ patch: { due: day }, sort: true }} />
          {!open.length && (
            done.length ? <Empty title={t('allDone')} hint={t('allDoneHint')} />
              : (
                <Empty title={t('emptyToday')} hint={t('emptyTodayHint')}>
                  {blank && (
                    <div className="sample-offer">
                      <p>{t('sampleOffer')}</p>
                      <button type="button" className="btn" onClick={async () => { await loadSample(settings.lang, day); toast(t('sampleLoaded')); }}>{t('loadSample')}</button>
                    </div>
                  )}
                </Empty>
              )
          )}
          <TaskGroup title={t('sDoing')} tasks={doing} />
          {shown.map((k) => main[k])}
        </div>
        {sideList.length > 0 && <div className="today-side">{sideList}</div>}
      </div>
      {!blank && <button type="button" className="link quiet customize" onClick={() => setEditing(true)}><SlidersHorizontal />{t('customize')}</button>}
      {editing && <Customize onClose={() => setEditing(false)} />}
    </div>
  );
}

function Customize({ onClose }: { onClose: () => void }) {
  const { settings: { home } } = useData();
  const { t } = useI18n();
  const move = (i: number, by: number) => {
    const l = [...home];
    [l[i], l[i + by]] = [l[i + by], l[i]];
    void saveSettings({ home: l });
  };
  return (
    <Modal title={t('customize')} onClose={onClose}>
      <p className="muted">{t('customizeHint')}</p>
      <ul className="home-list">
        {home.map((h, i) => (
          <li key={h.k}>
            <span className="grow">{t(BLOCK[h.k])}</span>
            <IconBtn label={`${t('up')}: ${t(BLOCK[h.k])}`} disabled={!i} onClick={() => move(i, -1)}><ArrowUp /></IconBtn>
            <IconBtn label={`${t('down')}: ${t(BLOCK[h.k])}`} disabled={i === home.length - 1} onClick={() => move(i, 1)}><ArrowDown /></IconBtn>
            <Switch label={t(BLOCK[h.k])} on={h.on} onChange={(on) => saveSettings({ home: home.map((x) => (x.k === h.k ? { ...x, on } : x)) })} />
          </li>
        ))}
      </ul>
    </Modal>
  );
}

const FROM = 5 * 60, TO = 24 * 60;

/** The day drawn as an orbit: timed tasks sit on the path, the bright body is the present moment. */
function DayBand({ timed, stats, path: showPath, pct }: { timed: Task[]; stats: [string, string][]; path: boolean; pct: number }) {
  const { day } = useData();
  const { t, df, lang } = useI18n();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);
  const rtl = lang === 'ar';
  const W = 1000, H = 118, x0 = 20, x1 = 980, base = 92, lift = 70;
  const f = (min: number) => Math.max(0, Math.min(1, (min - FROM) / (TO - FROM)));
  const pt = (k: number) => {
    const x = x0 + (x1 - x0) * k;
    return { x: rtl ? W - x : x, y: base - lift * 4 * k * (1 - k) };
  };
  const path = (k: number) => Array.from({ length: 49 }, (_, i) => pt((k * i) / 48)).map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('');
  const min = now.getHours() * 60 + now.getMinutes();
  const k = f(min);
  const me = pt(k);
  const pos = (p: { x: number; y: number }) => ({ left: `${p.x / 10}%`, top: `${(p.y / H) * 100}%` });

  const upNext = timed.filter((x) => !x.completedAt && toMinutes(x.time!) + x.duration > min).sort((a, b) => a.time!.localeCompare(b.time!))[0];

  return (
    <section className={`band${showPath ? '' : ' flat'}`} aria-label={t('today')}>
      <div className="band-top">
        <h1>
          <span>{df({ weekday: 'long' }).format(fromDay(day))}</span>
          <small>{df({ day: 'numeric', month: 'long', year: 'numeric' }).format(fromDay(day))}</small>
        </h1>
        <dl className="band-stats">
          {stats.map(([v, l]) => <div key={l}><dt>{l}</dt><dd>{v}</dd></div>)}
          <div className="band-pct"><dt className="sr">{t('percentDone')}</dt><dd title={t('percentDone')}><Ring pct={pct} size={58} width={4.4} color="var(--teal-hi)"><bdi>{pct}%</bdi></Ring></dd></div>
        </dl>
      </div>
      {upNext && <button type="button" className="band-next" onClick={() => openTask(upNext.id)}>{t('nextUp')}<bdi>{upNext.time}</bdi><span className="el" dir="auto">{upNext.title}</span></button>}
      {showPath && <div className="arc" style={{ aspectRatio: `${W}/${H}` }}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <path d={path(1)} className="arc-all" vectorEffect="non-scaling-stroke" />
          <path d={path(k)} className="arc-past" vectorEffect="non-scaling-stroke" />
        </svg>
        {[6, 12, 18].map((h) => {
          const p = pt(f(h * 60));
          return <bdi key={h} className="arc-h" style={{ left: `${p.x / 10}%` }}>{h}:00</bdi>;
        })}
        {timed.map((x) => (
          <button type="button" key={x.id} className={`arc-t p${x.priority}${x.completedAt ? ' done' : ''}`} style={pos(pt(f(toMinutes(x.time!))))}
            onClick={() => openTask(x.id)} aria-label={`${x.time} ${x.title}`}>
            <span className="tip"><bdi>{x.time}</bdi> {x.title}</span>
          </button>
        ))}
        <span className="arc-now" style={pos(me)} title={t('now')} />
      </div>}
    </section>
  );
}
