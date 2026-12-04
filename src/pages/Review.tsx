import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { updateTask } from '../lib/actions';
import { db } from '../lib/db';
import { addDays, fromDay, isDay, startOfWeek, toDay } from '../lib/dates';
import { go, setParam, useRoute } from '../lib/router';
import { checksOf, habitPlan } from '../lib/stats';
import { useData, useI18n } from '../lib/store';
import { byDue, TaskGroup } from '../components/tasks';
import { AutoText, Empty, IconBtn, toast, useDraft } from '../components/ui';

export default function Review() {
  const { tasks, sessions, habits, checks, reviews, day, settings } = useData();
  const { t, df, dur } = useI18n();
  const { q } = useRoute();
  const thisWeek = startOfWeek(day, settings.weekStart);
  const from = isDay(q.get('w')) ? startOfWeek(q.get('w')!, settings.weekStart) : thisWeek;
  const to = addDays(from, 6);
  const done = tasks.filter((x) => {
    const d = x.completedAt ? toDay(new Date(x.completedAt)) : '';
    return d >= from && d <= to;
  }).sort((a, b) => b.completedAt! - a.completedAt!);
  const left = tasks.filter((x) => !x.completedAt && x.due && x.due >= from && x.due <= to).sort(byDue);
  const focus = sessions.filter((s) => s.day >= from && s.day <= to).reduce((a, s) => a + s.minutes, 0);
  const ticks = checksOf(checks);
  const kept = habits.filter((h) => !h.archived).map((h) => habitPlan(h, ticks.get(h.id), from, to, day));
  const plan = kept.reduce((a, k) => a + k.plan, 0), ok = kept.reduce((a, k) => a + k.ok, 0);
  // The first day of the week can be changed in settings; a review belongs to whichever week holds its date.
  const saved = reviews.find((r) => r.id >= from && r.id <= to);
  const short = (d: string) => df({ day: 'numeric', month: 'long' }).format(fromDay(d));
  const move = async () => {
    const prev = left.map((x) => ({ id: x.id, due: x.due, repeat: x.repeat, order: x.order }));
    const next = addDays(thisWeek, 7);
    for (const x of left) await updateTask(x.id, { due: next });
    toast(t('rvMoved'), { label: t('undo'), run: () => Promise.all(prev.map(({ id, ...p }) => db.tasks.update(id, p))) });
  };
  return (
    <div className="page narrow review">
      <header className="page-head">
        <IconBtn label={t('back')} className="back" onClick={() => go('stats')}><ArrowRight className="flip" /></IconBtn>
        <h1 className="grow">{t('review')}</h1>
      </header>
      <div className="toolbar">
        <strong aria-live="polite">{short(from)} – {short(to)}</strong>
        <div className="cal-nav">
          <IconBtn label={t('prev')} onClick={() => setParam('w', addDays(from, -7))}><ChevronLeft className="flip" /></IconBtn>
          <button type="button" className="btn sm" onClick={() => setParam('w', null)}>{t('thisWeekT')}</button>
          <IconBtn label={t('next')} disabled={from >= thisWeek} onClick={() => setParam('w', addDays(from, 7))}><ChevronRight className="flip" /></IconBtn>
        </div>
      </div>
      <dl className="figures">
        <div><dt>{t('doneTasks')}</dt><dd>{done.length}</dd></div>
        <div><dt>{t('remaining')}</dt><dd>{left.length}</dd></div>
        <div><dt>{t('focusTime')}</dt><dd>{dur(focus)}</dd></div>
        <div><dt>{t('habitsKept')}</dt><dd>{plan ? <bdi>{Math.round((ok / plan) * 100)}%</bdi> : '—'}</dd></div>
      </dl>
      <Answers key={from} id={saved?.id ?? from} wins={saved?.wins ?? ''} next={saved?.next ?? ''} />
      {left.length
        ? <TaskGroup title={t('rvLeft')} tasks={left} action={to <= addDays(thisWeek, 6) ? <button type="button" className="link" onClick={move}>{t('rvMove')}</button> : undefined} />
        : <p className="muted rv-none">{t('rvNoLeft')}</p>}
      {done.length ? <TaskGroup title={t('rvDone')} tasks={done} /> : <Empty title={t('rvNoDone')} />}
    </div>
  );
}

function Answers({ id, wins, next }: { id: string; wins: string; next: string }) {
  const { t } = useI18n();
  const save = (p: { wins?: string; next?: string }) =>
    db.transaction('rw', db.reviews, async () => {
      const old = (await db.reviews.get(id)) ?? { id, wins: '', next: '' };
      await db.reviews.put({ ...old, ...p, updatedAt: Date.now() });
    }).catch(() => toast(t('errSave')));
  const [a, setA, fa] = useDraft(wins, (v) => save({ wins: v }));
  const [b, setB, fb] = useDraft(next, (v) => save({ next: v }));
  return (
    <div className="answers form">
      <label>{t('rvWins')}<AutoText value={a} onChange={(e) => setA(e.target.value)} onBlur={fa} /></label>
      <label>{t('rvNext')}<AutoText value={b} onChange={(e) => setB(e.target.value)} onBlur={fb} /></label>
    </div>
  );
}
