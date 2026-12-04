import { useState } from 'react';
import { Archive, ArchiveRestore, Check, Minus, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import * as A from '../lib/actions';
import { db } from '../lib/db';
import { diffDays, fromDay, weekday, weekDays } from '../lib/dates';
import { checksOf, goalEnd, goalValue, habitRate, habitStreak } from '../lib/stats';
import { useData, useDayLabel, useI18n } from '../lib/store';
import type { Goal, Habit } from '../lib/types';
import { HabitDay } from '../components/habits';
import { DateMenu } from '../components/pickers';
import { Empty, IconBtn, MenuItem, Modal, Pop, PROJECT_COLORS, Ring, Seg, toast } from '../components/ui';

export default function Habits() {
  const { habits, checks, goals, day, settings } = useData();
  const { t, tn, df } = useI18n();
  const [habit, setHabit] = useState<Habit | 'new' | null>(null);
  const [goal, setGoal] = useState<Goal | 'new' | null>(null);
  const [old, setOld] = useState(false);
  const done = checksOf(checks);
  const week = weekDays(day, settings.weekStart);
  const list = habits.filter((h) => old || !h.archived);
  const hidden = habits.filter((h) => h.archived).length;
  return (
    <div className="page narrow habits">
      <header className="page-head"><h1>{t('habits')}</h1></header>
      <section>
        <header className="group-head"><h2>{t('myHabits')}</h2><button type="button" className="link" onClick={() => setHabit('new')}><Plus />{t('newHabit')}</button></header>
        {list.length ? (
          <ul className="hlist">
            {list.map((h) => {
              const s = done.get(h.id) ?? new Set<string>();
              return (
                <li key={h.id} className={h.archived ? 'off' : ''}>
                  <span className="two"><b dir="auto">{h.name}</b><small>{tn('streakD', habitStreak(h, s, day))} · {t('last30', { n: habitRate(h, s, day, 30) })}</small></span>
                  <span className="hweek">{week.map((d) => <HabitDay key={d} h={h} d={d} on={s.has(d)} label={df({ weekday: 'narrow' }).format(fromDay(d))} />)}</span>
                  <Pop label={t('rowMenu', { t: h.name })} trigger={(b) => <IconBtn label={t('rowMenu', { t: h.name })} {...b}><MoreHorizontal /></IconBtn>}>
                    {(close) => (
                      <>
                        <MenuItem icon={<Pencil />} onClick={() => { close(); setHabit(h); }}>{t('edit')}</MenuItem>
                        <MenuItem icon={h.archived ? <ArchiveRestore /> : <Archive />} onClick={() => { close(); void db.habits.update(h.id, { archived: !h.archived, updatedAt: Date.now() }); }}>{t(h.archived ? 'reactivate' : 'archive')}</MenuItem>
                        <MenuItem icon={<Trash2 />} danger onClick={async () => { close(); const undo = await A.removeHabit(h.id); toast(t('habitDeleted'), { label: t('undo'), run: undo }); }}>{t('del')}</MenuItem>
                      </>
                    )}
                  </Pop>
                </li>
              );
            })}
          </ul>
        ) : <Empty title={t('noHabits')} hint={t('noHabitsHint')} />}
        {hidden > 0 && <button type="button" className="link pad" aria-expanded={old} onClick={() => setOld(!old)}>{t('archived')} ({hidden})</button>}
      </section>
      <section>
        <header className="group-head"><h2>{t('goals')}</h2><button type="button" className="link" onClick={() => setGoal('new')}><Plus />{t('newGoal')}</button></header>
        {goals.length ? <ul className="glist">{goals.map((g) => <GoalRow key={g.id} g={g} onEdit={() => setGoal(g)} />)}</ul> : <Empty title={t('noGoals')} hint={t('noGoalsHint')} />}
      </section>
      {habit && <HabitForm habit={habit === 'new' ? undefined : habit} onClose={() => setHabit(null)} />}
      {goal && <GoalForm goal={goal === 'new' ? undefined : goal} onClose={() => setGoal(null)} />}
    </div>
  );
}

function GoalRow({ g, onEdit }: { g: Goal; onEdit: () => void }) {
  const { tasks, sessions, day, settings } = useData();
  const { t, tn, dur } = useI18n();
  const v = goalValue(g, tasks, sessions, day, settings.weekStart), end = goalEnd(g, day, settings.weekStart);
  const left = end ? diffDays(end, day) : null, ok = v >= g.target;
  const f = g.kind === 'focus' ? dur : String;
  return (
    <li>
      <Ring pct={(v / g.target) * 100} size={46} width={3.6}>{ok ? <Check /> : <bdi>{Math.floor((v / g.target) * 100)}</bdi>}</Ring>
      <span className="two">
        <b dir="auto">{g.title}</b>
        <small><bdi>{f(v)} / {f(g.target)}</bdi>{g.period !== 'once' && ` · ${t(g.period === 'week' ? 'gWeek' : 'gMonth')}`}{ok ? ` · ${t('goalReached')}` : left !== null && ` · ${left < 0 ? tn('late', -left) : left === 0 ? t('today') : tn('left', left)}`}</small>
      </span>
      {g.kind === 'manual' && (
        <>
          <IconBtn label={`${t('less')}: ${g.title}`} disabled={!v} onClick={() => A.stepGoal(g.id, -1)}><Minus /></IconBtn>
          <IconBtn label={`${t('plus')}: ${g.title}`} className="step" onClick={() => A.stepGoal(g.id, 1)}><Plus /></IconBtn>
        </>
      )}
      <Pop label={t('rowMenu', { t: g.title })} trigger={(b) => <IconBtn label={t('rowMenu', { t: g.title })} {...b}><MoreHorizontal /></IconBtn>}>
        {(close) => (
          <>
            <MenuItem icon={<Pencil />} onClick={() => { close(); onEdit(); }}>{t('edit')}</MenuItem>
            <MenuItem icon={<Trash2 />} danger onClick={async () => { close(); const undo = await A.removeGoal(g.id); toast(t('goalDeleted'), { label: t('undo'), run: undo }); }}>{t('del')}</MenuItem>
          </>
        )}
      </Pop>
    </li>
  );
}

function HabitForm({ habit, onClose }: { habit?: Habit; onClose: () => void }) {
  const { habits, day, settings } = useData();
  const { t, df, lang } = useI18n();
  const [name, setName] = useState(habit?.name ?? '');
  const [color, setColor] = useState(habit?.color ?? habits.length % PROJECT_COLORS.length);
  const [days, setDays] = useState(habit?.days ?? [0, 1, 2, 3, 4, 5, 6]);
  const submit = async () => {
    if (!name.trim()) return;
    await A.saveHabit({ ...(habit && { id: habit.id }), name: name.trim(), color, days });
    onClose();
  };
  return (
    <Modal title={t(habit ? 'editHabit' : 'newHabit')} onClose={onClose}>
      <form className="form" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <label>{t('habitName')}<input data-autofocus required dir="auto" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <fieldset>
          <legend>{t('habitDays')}</legend>
          <div className="sched-days">
            {weekDays(day, settings.weekStart).map((d) => {
              const n = weekday(d), on = days.includes(n);
              return (
                <button type="button" key={n} aria-pressed={on} aria-label={df({ weekday: 'long' }).format(fromDay(d))}
                  onClick={() => { const x = on ? days.filter((y) => y !== n) : [...days, n]; if (x.length) setDays(x); }}>
                  {df({ weekday: lang === 'ar' ? 'narrow' : 'short' }).format(fromDay(d))}
                </button>
              );
            })}
          </div>
        </fieldset>
        <fieldset>
          <legend>{t('color')}</legend>
          <div className="swatches">{PROJECT_COLORS.map((c, i) => <button type="button" key={c} style={{ '--c': c } as React.CSSProperties} aria-pressed={i === color} aria-label={`${t('color')} ${i + 1}`} onClick={() => setColor(i)} />)}</div>
        </fieldset>
        <footer className="form-foot"><button type="button" className="btn ghost" onClick={onClose}>{t('cancel')}</button><button type="submit" className="btn primary" disabled={!name.trim()}>{t('save')}</button></footer>
      </form>
    </Modal>
  );
}

function GoalForm({ goal, onClose }: { goal?: Goal; onClose: () => void }) {
  const { t } = useI18n();
  const label = useDayLabel();
  const [title, setTitle] = useState(goal?.title ?? '');
  const [kind, setKind] = useState<Goal['kind']>(goal?.kind ?? 'manual');
  const [period, setPeriod] = useState<Goal['period']>(goal?.period ?? 'week');
  const [target, setTarget] = useState(String(goal?.target ?? 10));
  const [deadline, setDeadline] = useState<string | null>(goal?.deadline ?? null);
  const n = Math.round(Number(target));
  // A hand-counted goal has no periods: nothing would reset the count.
  const p = kind === 'manual' ? 'once' : period;
  const submit = async () => {
    if (!title.trim() || !(n >= 1)) return;
    await A.saveGoal({ ...(goal && { id: goal.id }), title: title.trim(), kind, period: p, target: n, deadline: p === 'once' ? deadline : null });
    onClose();
  };
  return (
    <Modal title={t(goal ? 'editGoal' : 'newGoal')} onClose={onClose}>
      <form className="form" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <label>{t('goalTitle')}<input data-autofocus required dir="auto" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <fieldset><legend>{t('goalKind')}</legend><Seg label={t('goalKind')} value={kind} onChange={setKind} options={[['manual', t('gManual')], ['tasks', t('gTasks')], ['focus', t('gFocus')]]} /></fieldset>
        {kind !== 'manual' && <fieldset><legend>{t('goalPeriod')}</legend><Seg label={t('goalPeriod')} value={period} onChange={setPeriod} options={[['week', t('gWeek')], ['month', t('gMonth')], ['once', t('gOnce')]]} /></fieldset>}
        <label>{t('goalTarget')}<input type="number" inputMode="numeric" min={1} required value={target} onChange={(e) => setTarget(e.target.value)} /></label>
        {p === 'once' && (
          <div className="form-row"><span>{t('finalDate')}</span>
            <Pop label={t('finalDate')} trigger={(b) => <button type="button" className="prop" {...b}>{deadline ? label(deadline, true) : <em>{t('noDate')}</em>}</button>}>
              {(close) => <DateMenu clear value={deadline} onPick={(d) => { setDeadline(d); close(); }} />}
            </Pop>
          </div>
        )}
        <footer className="form-foot"><button type="button" className="btn ghost" onClick={onClose}>{t('cancel')}</button><button type="submit" className="btn primary" disabled={!title.trim() || !(n >= 1)}>{t('save')}</button></footer>
      </form>
    </Modal>
  );
}
