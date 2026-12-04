import { useEffect, useState } from 'react';
import { FileText } from 'lucide-react';
import { db } from '../lib/db';
import { diffDays, fromDay, toDay, toMinutes } from '../lib/dates';
import { updateTask } from '../lib/actions';
import { go, openTask } from '../lib/router';
import { loadSample } from '../lib/sample';
import { progress } from '../lib/stats';
import { useData, useDayLabel, useI18n } from '../lib/store';
import type { Task } from '../lib/types';
import { byDue, QuickAdd, TaskGroup } from '../components/tasks';
import { colorOf, Empty, Ring, toast } from '../components/ui';

export default function Today() {
  const { tasks, notes, projects, sessions, day, settings } = useData();
  const { t, dur, tn } = useI18n();
  const label = useDayLabel();
  const open = tasks.filter((x) => !x.completedAt && x.due && x.due <= day).sort(byDue);
  const overdue = open.filter((x) => x.due! < day);
  const todays = open.filter((x) => x.due === day);
  const done = tasks.filter((x) => x.completedAt && toDay(new Date(x.completedAt)) === day).sort((a, b) => b.completedAt! - a.completedAt!);
  const focus = sessions.filter((s) => s.day === day).reduce((a, s) => a + s.minutes, 0);
  const blank = !tasks.length && !notes.length && !projects.length;
  const active = projects.filter((p) => p.status === 'active');
  const recent = [...notes].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 4);

  const moveAll = async () => {
    const prev = overdue.map((x) => ({ id: x.id, due: x.due, repeat: x.repeat }));
    for (const x of overdue) await updateTask(x.id, { due: day });
    toast(t('movedToday'), { label: t('undo'), run: () => Promise.all(prev.map(({ id, ...p }) => db.tasks.update(id, p))) });
  };

  return (
    <div className="page today">
      <DayBand timed={[...todays, ...done.filter((x) => x.due === day)].filter((x) => x.time)}
        stats={[[String(open.length), t('remaining')], [String(done.length), t('done')], [dur(focus), t('focused')]]} />
      <div className="today-cols">
        <div className="today-main">
          <QuickAdd defaults={{ due: day }} />
          <TaskGroup title={t('overdue')} tone="late" tasks={overdue} action={<button type="button" className="link" onClick={moveAll}>{t('moveAllToday')}</button>} />
          <TaskGroup title={t('today')} tasks={todays} hideDate />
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
          <TaskGroup title={t('doneToday')} tasks={done} collapsed={open.length > 0} hideDate />
        </div>
        {(active.length > 0 || recent.length > 0) && (
          <div className="today-side">
            {active.length > 0 && (
              <section>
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
            )}
            {recent.length > 0 && (
              <section>
                <header className="side-head"><h2>{t('recentNotes')}</h2><a className="link" href="#/notes">{t('seeAll')}</a></header>
                <ul className="side-list">
                  {recent.map((n) => (
                    <li key={n.id}>
                      <button type="button" onClick={() => go(`notes/${n.id}`)}>
                        <FileText className="side-ic" />
                        <span className="two"><b dir="auto">{n.title || t('untitled')}</b><small>{label(toDay(new Date(n.updatedAt)))}</small></span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

const FROM = 5 * 60, TO = 24 * 60;

/** The day drawn as an orbit: timed tasks sit on the path, the bright body is the present moment. */
function DayBand({ timed, stats }: { timed: Task[]; stats: [string, string][] }) {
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

  return (
    <section className="band" aria-label={t('dayPath')}>
      <div className="band-top">
        <h1>
          <span>{df({ weekday: 'long' }).format(fromDay(day))}</span>
          <small>{df({ day: 'numeric', month: 'long', year: 'numeric' }).format(fromDay(day))}</small>
        </h1>
        <dl className="band-stats">
          {stats.map(([v, l]) => <div key={l}><dt>{l}</dt><dd>{v}</dd></div>)}
        </dl>
      </div>
      <div className="arc" style={{ aspectRatio: `${W}/${H}` }}>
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
      </div>
    </section>
  );
}
