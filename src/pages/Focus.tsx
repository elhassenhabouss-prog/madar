import { useEffect, useState } from 'react';
import { Check, Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { saveSettings, useData, useI18n } from '../lib/store';
import { armSound, clock, finish, timer, useTimer, type Mode } from '../lib/timer';
import { byDue } from '../components/tasks';
import { Ring, Seg, toast } from '../components/ui';

const PRESETS: Record<Mode, number[]> = { focus: [15, 25, 45, 60], short: [3, 5, 10], long: [15, 20, 30] };
const FIELD = { focus: 'focusMin', short: 'shortMin', long: 'longMin' } as const;

/** Length of the next session, chosen where it is started. */
function Length({ mode }: { mode: Mode }) {
  const { settings } = useData();
  const { t } = useI18n();
  const cur = settings[FIELD[mode]];
  const [v, setV] = useState(String(cur));
  useEffect(() => setV(String(cur)), [cur]);
  const set = (n: number) => saveSettings({ [FIELD[mode]]: n });
  const commit = () => { const n = Math.round(Math.min(180, Math.max(1, Number(v) || cur))); setV(String(n)); if (n !== cur) void set(n); };
  return (
    <div className="lengths" role="group" aria-label={t('duration')}>
      {PRESETS[mode].map((m) => <button type="button" key={m} className="chip" aria-pressed={m === cur} onClick={() => set(m)}>{m}</button>)}
      <label className="num-in"><input type="number" inputMode="numeric" min={1} max={180} value={v} aria-label={t('customMin')} onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()} />{t('minutes')}</label>
    </div>
  );
}

export default function Focus() {
  const { settings, tasks, taskById, sessions, day } = useData();
  const { t, df, dur, tn } = useI18n();
  const { t: tm, left } = useTimer(settings);
  const running = !!tm.endAt;
  const touched = !!tm.startedAt;
  const open = tasks.filter((x) => !x.completedAt).sort(byDue);
  const mine = sessions.filter((s) => s.day === day).sort((a, b) => b.startedAt - a.startedAt);
  const total = mine.reduce((a, s) => a + s.minutes, 0);

  const done = async () => {
    const wasFocus = tm.mode === 'focus';
    const m = await finish(tm, settings);
    if (wasFocus) toast(m ? t('focusSaved', { d: dur(m) }) : t('focusDiscard'));
  };
  return (
    <div className="page focus">
      <h1 className="sr">{t('focus')}</h1>
      <Seg<Mode> label={t('focus')} value={tm.mode} onChange={(m) => timer.mode(m, settings, tm)}
        options={[['focus', t('mFocus')], ['short', t('mShort')], ['long', t('mLong')]]} />
      <div className={`dial${running ? ' run' : ''} ${tm.mode}`}>
        <Ring size={300} width={6} pct={((tm.total - left) / tm.total) * 100} color={tm.mode === 'focus' ? 'var(--teal)' : 'var(--slate)'}>
          <bdi className="dial-n" role="timer">{clock(left)}</bdi>
          <span className="dial-r" aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i} className={i < tm.round % 4 ? 'on' : ''} />)}</span>
        </Ring>
      </div>
      {!touched && <Length key={tm.mode} mode={tm.mode} />}
      <div className="dial-c">
        {running
          ? <button type="button" className="btn big" onClick={() => timer.pause(tm)}><Pause />{t('pause')}</button>
          : <button type="button" className="btn primary big" onClick={() => { armSound(); timer.start(tm); }}><Play />{t(touched ? 'resume' : 'start')}</button>}
        {touched && (
          <>
            <button type="button" className="btn ghost" onClick={done}>{tm.mode === 'focus' ? <><Check />{t('finish')}</> : <><SkipForward />{t('skipBreak')}</>}</button>
            <button type="button" className="btn ghost" onClick={() => timer.mode(tm.mode, settings, tm)}><RotateCcw />{t('reset')}</button>
          </>
        )}
      </div>
      <label className="focus-task">{t('focusOn')}
        <select value={tm.taskId && taskById.has(tm.taskId) ? tm.taskId : ''} onChange={(e) => timer.task(tm, e.target.value || null)}>
          <option value="">{t('noTask')}</option>
          {tm.taskId && taskById.get(tm.taskId)?.completedAt && <option value={tm.taskId}>{taskById.get(tm.taskId)!.title}</option>}
          {open.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
        </select>
      </label>
      <section className="focus-log">
        <header className="group-head"><h2 className="plain">{t('sessionsToday')}</h2>{mine.length > 0 && <span className="muted">{tn('session', mine.length)} · {dur(total)}</span>}</header>
        {mine.length ? (
          <ul>{mine.map((s) => (
            <li key={s.id}><bdi>{df({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(s.startedAt)}</bdi><span dir="auto">{(s.taskId && taskById.get(s.taskId)?.title) || t('noTask')}</span><b>{dur(s.minutes)}</b></li>
          ))}</ul>
        ) : <p className="muted">{t('noSessions')}</p>}
      </section>
    </div>
  );
}
