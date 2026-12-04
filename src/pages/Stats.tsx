import { useState } from 'react';
import { addDays, fromDay, toDay } from '../lib/dates';
import { checksOf, dayStats, habitRate, hourStats, onTime, streak } from '../lib/stats';
import { useData, useI18n } from '../lib/store';
import { colorOf, Empty, Seg } from '../components/ui';

interface Bar { key: string; label: string; full: string; v: number }

export default function Stats() {
  const { tasks, sessions, day, projects, habits, checks } = useData();
  const { t, df, dur } = useI18n();
  const [n, setN] = useState(7);
  const [table, setTable] = useState(false);
  const rows = dayStats(tasks, sessions, day, n);
  const hours = n === 1 ? hourStats(tasks, sessions, day) : [];
  const prev = dayStats(tasks, sessions, addDays(day, -n), n);
  const sum = (l: typeof rows, k: 'done' | 'focus') => l.reduce((a, r) => a + r[k], 0);
  const done = sum(rows, 'done'), focus = sum(rows, 'focus');
  const ot = onTime(tasks, addDays(day, -n + 1), day);
  const from = rows[0].day;

  // 90 days are grouped in weeks so every bar stays wide enough to read and hit.
  const weekly = n === 90;
  const bars = (k: 'done' | 'focus'): Bar[] => {
    const short = (d: string) => df({ day: 'numeric', month: 'short' }).format(fromDay(d));
    if (n === 1) return hours.map((r, h) => ({ key: r.day, v: r[k], label: `${h}`, full: `${h}:00 – ${h + 1}:00` }));
    if (!weekly) return rows.map((r) => ({ key: r.day, v: r[k], label: n === 7 ? df({ weekday: 'short' }).format(fromDay(r.day)) : String(Number(r.day.slice(8))), full: df({ weekday: 'long', day: 'numeric', month: 'long' }).format(fromDay(r.day)) }));
    const out: Bar[] = [];
    for (let i = rows.length; i > 0; i -= 7) {
      const s = rows.slice(Math.max(0, i - 7), i);
      out.unshift({ key: s[0].day, v: sum(s, k), label: short(s[0].day), full: `${short(s[0].day)} – ${short(s[s.length - 1].day)}` });
    }
    return out;
  };
  const delta = (a: number, b: number, f: (x: number) => string) => {
    const d = a - b;
    return b || a ? <small><bdi>{t('vsPrev', { n: `${d > 0 ? '+' : d < 0 ? '−' : '±'}${f(Math.abs(d))}` })}</bdi></small> : null;
  };
  const inRange = tasks.filter((x) => x.completedAt && toDay(new Date(x.completedAt)) >= from);
  const groups = [...projects.map((p) => ({ id: p.id, name: p.name, color: colorOf(p.color), n: inRange.filter((x) => x.projectId === p.id).length })),
    { id: '-', name: t('noProject'), color: 'var(--slate)', n: inRange.filter((x) => !x.projectId || !projects.some((p) => p.id === x.projectId)).length }]
    .filter((g) => g.n).sort((a, b) => b.n - a.n);
  const ticks = checksOf(checks);
  const kept = habits.filter((h) => !h.archived).map((h) => ({ h, r: habitRate(h, ticks.get(h.id), day, n) }));
  const max = Math.max(1, ...groups.map((g) => g.n));

  return (
    <div className="page narrow stats">
      <header className="page-head"><h1>{t('stats')}</h1></header>
      <div className="toolbar">
        <Seg label={t('range')} value={n} onChange={setN} options={[[1, t('d1')], [7, t('d7')], [30, t('d30')], [90, t('d90')]]} />
        <span className="links"><a className="link" href="#/review">{t('openReview')}</a><button type="button" className="link" onClick={() => setTable(!table)}>{t(table ? 'showChart' : 'showTable')}</button></span>
      </div>
      <dl className="figures">
        <div><dt>{t('doneTasks')}</dt><dd>{done}</dd>{delta(done, sum(prev, 'done'), String)}</div>
        <div><dt>{t('focusTime')}</dt><dd>{dur(focus)}</dd>{delta(focus, sum(prev, 'focus'), dur)}</div>
        <div><dt>{t('streak')}</dt><dd>{streak(tasks, day)}</dd></div>
        <div><dt>{t('onTime')}</dt><dd>{ot.total ? <bdi>{Math.round((ot.ok / ot.total) * 100)}%</bdi> : '—'}</dd>{ot.total > 0 && <small>{t('onTimeOf', { d: ot.ok, t: ot.total })}</small>}</div>
      </dl>
      {!done && !focus ? <Empty title={t('noStats')} hint={t('noStatsHint')} /> : (
        <>
          <Chart title={t(n === 1 ? 'donePerHour' : weekly ? 'donePerWeek' : 'donePerDay')} bars={bars('done')} fmt={String} table={table} />
          <Chart title={t(n === 1 ? 'focusPerHour' : weekly ? 'focusPerWeek' : 'focusPerDay')} bars={bars('focus')} fmt={dur} table={table} />
          {groups.length > 0 && (
            <section className="chart">
              <h2>{t('byProject')}</h2>
              <ul className="hbars">
                {groups.map((g) => <li key={g.id}><span dir="auto">{g.name}</span><i><b style={{ width: `${(g.n / max) * 100}%`, background: g.color }} /></i><bdi>{g.n}</bdi></li>)}
              </ul>
            </section>
          )}
        </>
      )}
      {n > 1 && kept.length > 0 && (
        <section className="chart">
          <h2>{t('habitsKept')}</h2>
          <ul className="hbars pctbars">
            {kept.map(({ h, r }) => <li key={h.id}><span dir="auto">{h.name}</span><i><b style={{ width: `${r}%`, background: colorOf(h.color) }} /></i><bdi>{r}%</bdi></li>)}
          </ul>
        </section>
      )}
    </div>
  );
}

const nice = (m: number) => {
  if (m <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(m));
  return [1, 2, 4, 5, 6, 8, 10].map((x) => x * p).find((x) => x >= m && x % 2 === 0) ?? 10 * p;
};

function Chart({ title, bars, fmt, table }: { title: string; bars: Bar[]; fmt: (n: number) => string; table: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const top = nice(Math.max(...bars.map((b) => b.v)));
  const every = Math.ceil(bars.length / 8);
  if (table) {
    return (
      <section className="chart"><h2>{title}</h2>
        <table><tbody>{[...bars].reverse().map((b) => <tr key={b.key}><th scope="row">{b.full}</th><td>{fmt(b.v)}</td></tr>)}</tbody></table>
      </section>
    );
  }
  return (
    <section className="chart">
      <h2>{title}</h2>
      <div className="plot" onPointerLeave={() => setHover(null)}>
        {[1, 0.5, 0].map((k) => <span key={k} className="gl" style={{ bottom: `${k * 100}%` }}><b>{top * k}</b></span>)}
        <div className="bars">
          {bars.map((b, i) => (
            <button type="button" key={b.key} className="bar" aria-label={`${b.full}: ${fmt(b.v)}`} onPointerEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} onClick={() => setHover(i)}>
              <i style={{ height: `${(b.v / top) * 100}%` }} />
              {hover === i && <span className={`tip${i < 2 ? ' s' : i > bars.length - 3 ? ' e' : ''}`} style={{ bottom: `calc(${(b.v / top) * 100}% + 8px)` }}><b>{fmt(b.v)}</b>{b.full}</span>}
            </button>
          ))}
        </div>
      </div>
      <div className="xl" aria-hidden="true">{bars.map((b, i) => <span key={b.key}>{(bars.length - 1 - i) % every === 0 ? b.label : ''}</span>)}</div>
    </section>
  );
}
