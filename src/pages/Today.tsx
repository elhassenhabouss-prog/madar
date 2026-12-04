import { useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Check, FileText, Minus, Pin, Play, Plus, SlidersHorizontal } from 'lucide-react';
import { db } from '../lib/db';
import { addDays, diffDays, fromDay, toDay, weekday } from '../lib/dates';
import { stepGoal, updateTask } from '../lib/actions';
import type { Key } from '../lib/i18n';
import { go } from '../lib/router';
import { loadSample } from '../lib/sample';
import { checksOf, dayStats, goalEnd, goalValue, isForToday, progress, streak } from '../lib/stats';
import { saveSettings, useData, useDayLabel, useI18n } from '../lib/store';
import { useTimer } from '../lib/timer';
import type { FocusSession, Goal, HomeKey, Task } from '../lib/types';
import { TodayHabits } from '../components/habits';
import { HeroCard, useDaySummary } from '../components/Hero';
import { byDue, byOrder, QuickAdd, TaskGroup } from '../components/tasks';
import { colorOf, Empty, IconBtn, Modal, Ring, Switch, toast } from '../components/ui';

const BLOCK: Record<HomeKey, Key> = { path: 'bPath', upcoming: 'bUpcoming', done: 'bDone', habits: 'bHabits', week: 'bWeek', goals: 'bGoals', focus: 'bFocus', projects: 'bProjects', notes: 'bNotes' };

export default function Today() {
  const { tasks, notes, projects, sessions, habits, checks, goals, day, settings } = useData();
  const { t, dur, tn } = useI18n();
  const label = useDayLabel();
  const { t: tm } = useTimer(settings);
  const [editing, setEditing] = useState(false);
  const { open, done: finished, mine, focus } = useDaySummary();
  const isLate = (x: Task) => (x.due ? x.due < day : false) || (x.due !== day && !!x.deadline && x.deadline < day);
  const overdue = open.filter(isLate).sort(byDue);
  const todays = open.filter((x) => !isLate(x)).sort(byOrder);
  const doing = tasks.filter((x) => !x.completedAt && x.status === 'doing' && !isForToday(x, day)).sort(byDue);
  const next = tasks.filter((x) => !x.completedAt && x.due && x.due > day && x.due <= addDays(day, 7) && !isForToday(x, day) && x.status !== 'doing').sort(byDue);
  const done = finished.sort((a, b) => b.completedAt! - a.completedAt!);
  const blank = !tasks.length && !notes.length && !projects.length;
  const active = projects.filter((p) => p.status === 'active');
  const recent = notes.filter((n) => !n.archived).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt).slice(0, 5);
  const due = habits.filter((h) => !h.archived && h.days.includes(weekday(day)));
  const ticks = checksOf(checks);
  const aims = goals.filter((g) => g.period !== 'once' || goalValue(g, tasks, sessions, day, settings.weekStart) < g.target);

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
        <header className="side-head"><h2>{t('bHabits')}<bdi className="n">{due.filter((h) => ticks.get(h.id)?.has(day)).length}/{due.length}</bdi></h2><a className="link" href="#/habits">{t('seeAll')}</a></header>
        <TodayHabits list={due} done={ticks} />
      </section>
    ),
    week: !blank && (
      <section key="week">
        <header className="side-head"><h2>{t('bWeek')}</h2><a className="link" href="#/stats">{t('stats')}</a></header>
        <Week tasks={tasks} sessions={sessions} day={day} />
      </section>
    ),
    goals: aims.length > 0 && (
      <section key="goals">
        <header className="side-head"><h2>{t('goals')}</h2><a className="link" href="#/habits">{t('seeAll')}</a></header>
        <ul className="aims">{aims.slice(0, 4).map((g) => <Aim key={g.id} g={g} />)}</ul>
      </section>
    ),
    focus: !blank && (
      <section key="focus">
        <div className="today-focus"><button type="button" className="go" aria-label={`${t('focus')}: ${t(tm.startedAt ? 'resume' : 'start')}`} onClick={() => go('focus')}><Play /></button>
          <span className="two"><h2>{t('focus')}</h2><small>{tn('session', mine.length)}</small></span><b key={focus}>{dur(focus)}</b></div>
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
      <HeroCard />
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

function Aim({ g }: { g: Goal }) {
  const { tasks, sessions, day, settings } = useData();
  const { t, tn, dur } = useI18n();
  const v = goalValue(g, tasks, sessions, day, settings.weekStart), end = goalEnd(g, day, settings.weekStart);
  const left = end ? diffDays(end, day) : null, ok = v >= g.target, f = g.kind === 'focus' ? dur : String;
  return (
    <li>
      <div><b className="el" dir="auto">{g.title}</b><bdi>{f(v)} / {f(g.target)}</bdi>
        {g.kind === 'manual' && <><IconBtn label={`${t('less')}: ${g.title}`} disabled={!v} onClick={() => stepGoal(g.id, -1)}><Minus /></IconBtn><IconBtn label={`${t('plus')}: ${g.title}`} className="step" onClick={() => stepGoal(g.id, 1)}><Plus /></IconBtn></>}</div>
      <i className={ok ? 'ok' : ''}><b style={{ width: `${Math.min(100, (v / g.target) * 100)}%` }} /></i>
      {(ok || left !== null) && <small className={!ok && left! < 0 ? 'late' : ''}>{ok ? <><Check />{t('goalReached')}</> : left! < 0 ? tn('late', -left!) : left === 0 ? t('today') : tn('left', left!)}</small>}
    </li>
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

/** Finished tasks of the last seven days. */
function Week({ tasks, sessions, day }: { tasks: Task[]; sessions: FocusSession[]; day: string }) {
  const { t, tn, df } = useI18n();
  const rows = dayStats(tasks, sessions, day, 7), max = Math.max(3, ...rows.map((r) => r.done));
  return (
    <>
      <p className="wk-sum"><b>{rows.reduce((a, r) => a + r.done, 0)}</b><span>{t('doneWeek')}</span><small>{tn('streakD', streak(tasks, day))}</small></p>
      <ul className="wk">
        {rows.map((r) => {
          const d = df({ weekday: 'long' }).format(fromDay(r.day));
          return (
            <li key={r.day} className={r.day === day ? 'now' : ''} title={`${d}: ${r.done}`}>
              <span className="sr">{d}</span><b>{r.done || ''}</b><i style={{ height: `${(r.done / max) * 100}%` }} /><small aria-hidden="true">{df({ weekday: 'narrow' }).format(fromDay(r.day))}</small>
            </li>
          );
        })}
      </ul>
    </>
  );
}
