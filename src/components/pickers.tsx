import { useState } from 'react';
import { CalendarArrowUp, CalendarDays, CalendarOff, ChevronLeft, ChevronRight, Flag, Inbox, Minus, Plus, Sun, X } from 'lucide-react';
import { addDays, addMonths, fromDay, monthGrid, weekday, weekDays } from '../lib/dates';
import type { I18n } from '../lib/i18n';
import { useData, useI18n } from '../lib/store';
import type { Priority, Repeat, Task } from '../lib/types';
import { colorOf, IconBtn, MenuItem, Ring } from './ui';

export type Sched = Pick<Task, 'due' | 'time' | 'duration' | 'repeat'>;

export function repeatLabel(r: Repeat, { t, df }: I18n) {
  const n = r.interval;
  const base =
    r.freq === 'daily' ? (n === 1 ? t('daily') : t('everyDays', { n }))
      : r.freq === 'weekly' ? (n === 1 ? t('weekly') : t('everyWeeks', { n }))
        : n === 1 ? t('monthly') : t('everyMonths', { n });
  if (r.freq !== 'weekly' || !r.days?.length) return base;
  const ref = weekDays('2026-01-04', 0);
  return `${base} · ${[...r.days].sort().map((d) => df({ weekday: 'short' }).format(fromDay(ref[d]))).join(' ')}`;
}

export function MiniMonth({ value, onPick, marks }: { value: string | null; onPick: (d: string) => void; marks?: Set<string> }) {
  const { day, settings } = useData();
  const { t, df } = useI18n();
  const [cursor, setCursor] = useState(value ?? day);
  return (
    <div className="mm">
      <div className="mm-head">
        <strong>{df({ month: 'long', year: 'numeric' }).format(fromDay(cursor))}</strong>
        <IconBtn label={t('prev')} onClick={() => setCursor(addMonths(cursor, -1, 1))}><ChevronLeft className="flip" /></IconBtn>
        <IconBtn label={t('next')} onClick={() => setCursor(addMonths(cursor, 1, 1))}><ChevronRight className="flip" /></IconBtn>
      </div>
      <div className="mm-grid">
        {weekDays(day, settings.weekStart).map((d) => <span key={d} className="mm-wd">{df({ weekday: 'narrow' }).format(fromDay(d))}</span>)}
        {monthGrid(cursor, settings.weekStart).map((d) => (
          <button type="button" key={d} onClick={() => onPick(d)} aria-pressed={d === value}
            aria-label={df({ weekday: 'long', day: 'numeric', month: 'long' }).format(fromDay(d))}
            className={`mm-d${d.slice(0, 7) !== cursor.slice(0, 7) ? ' out' : ''}${d === day ? ' now' : ''}${marks?.has(d) ? ' dot' : ''}`}>
            {Number(d.slice(8))}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Just a day: deadlines, postponing, project dates. */
export function DateMenu({ value, onPick, clear }: { value: string | null; onPick: (d: string | null) => void; clear?: boolean }) {
  const { t } = useI18n();
  return (
    <div className="sched">
      <MiniMonth value={value} onPick={onPick} />
      {clear && value && <button type="button" className="btn ghost" onClick={() => onPick(null)}><CalendarOff />{t('noDate')}</button>}
    </div>
  );
}

export function SchedulePanel({ value, onChange, close }: { value: Sched; onChange: (p: Partial<Sched>) => void; close: () => void }) {
  const { day, settings } = useData();
  const i18n = useI18n();
  const { t, dur, df } = i18n;
  const pick = (due: string | null) => {
    onChange({ due });
    if (!due) close();
  };
  const r = value.repeat;
  const setRepeat = (freq: string) => {
    if (freq === 'none') return onChange({ repeat: null });
    const due = value.due ?? day;
    onChange({ due, repeat: { freq: freq as Repeat['freq'], interval: 1, ...(freq === 'weekly' ? { days: [weekday(due)] } : {}) } });
  };
  return (
    <div className="sched">
      <div className="sched-quick">
        <button type="button" aria-pressed={value.due === day} onClick={() => pick(day)}><Sun />{t('today')}</button>
        <button type="button" aria-pressed={value.due === addDays(day, 1)} onClick={() => pick(addDays(day, 1))}><CalendarDays />{t('tomorrow')}</button>
        <button type="button" aria-pressed={value.due === addDays(day, 7)} onClick={() => pick(addDays(day, 7))}><CalendarArrowUp />{t('nextWeek')}</button>
      </div>
      <MiniMonth value={value.due} onPick={pick} />
      <div className="sched-row">
        <label htmlFor="sc-time">{t('time')}</label>
        <input id="sc-time" type="time" value={value.time ?? ''} onChange={(e) => onChange({ due: value.due ?? day, time: e.target.value || null })} />
        {value.time && <IconBtn label={t('clearTime')} onClick={() => onChange({ time: null })}><X /></IconBtn>}
      </div>
      {value.time && (
        <div className="sched-row">
          <label htmlFor="sc-dur">{t('duration')}</label>
          <select id="sc-dur" value={value.duration} onChange={(e) => onChange({ duration: Number(e.target.value) })}>
            {[...new Set([15, 30, 45, 60, 90, 120, 180, 240, value.duration])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{dur(m)}</option>)}
          </select>
        </div>
      )}
      <div className="sched-row">
        <label htmlFor="sc-rep">{t('repeat')}</label>
        <select id="sc-rep" value={r?.freq ?? 'none'} onChange={(e) => setRepeat(e.target.value)}>
          <option value="none">{t('noRepeat')}</option>
          <option value="daily">{t('daily')}</option>
          <option value="weekly">{t('weekly')}</option>
          <option value="monthly">{t('monthly')}</option>
        </select>
      </div>
      {r && (
        <>
          <div className="sched-row">
            <span>{t('interval')}</span>
            <div className="stepper">
              <IconBtn label={t('less')} disabled={r.interval <= 1} onClick={() => onChange({ repeat: { ...r, interval: r.interval - 1 } })}><Minus /></IconBtn>
              <output>{repeatLabel({ ...r, days: undefined }, i18n)}</output>
              <IconBtn label={t('plus')} disabled={r.interval >= 99} onClick={() => onChange({ repeat: { ...r, interval: r.interval + 1 } })}><Plus /></IconBtn>
            </div>
          </div>
          {r.freq === 'weekly' && (
            <div className="sched-days" role="group" aria-label={t('onDays')}>
              {weekDays(day, settings.weekStart).map((d) => {
                const n = weekday(d), days = r.days ?? [], on = days.includes(n);
                return (
                  <button type="button" key={n} aria-pressed={on} aria-label={df({ weekday: 'long' }).format(fromDay(d))}
                    onClick={() => {
                      const next = on ? days.filter((x) => x !== n) : [...days, n];
                      if (next.length) onChange({ repeat: { ...r, days: next } });
                    }}>
                    {df({ weekday: i18n.lang === 'ar' ? 'narrow' : 'short' }).format(fromDay(d))}
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}
      <div className="sched-foot">
        {value.due && <button type="button" className="btn ghost" onClick={() => pick(null)}><CalendarOff />{t('noDate')}</button>}
        <button type="button" className="btn primary" onClick={close}>{t('save')}</button>
      </div>
    </div>
  );
}

export function PriorityMenu({ value, onChange, close }: { value: Priority; onChange: (p: Priority) => void; close: () => void }) {
  const { t } = useI18n();
  return (
    <>
      {([3, 2, 1, 0] as const).map((p) => (
        <MenuItem key={p} icon={<Flag className={`flag p${p}`} />} active={p === value} onClick={() => { onChange(p); close(); }}>
          {t(`p${p}`)}
        </MenuItem>
      ))}
    </>
  );
}

export function ProjectMenu({ value, onChange, close }: { value: string | null; onChange: (id: string | null) => void; close: () => void }) {
  const { projects } = useData();
  const { t } = useI18n();
  return (
    <>
      <MenuItem icon={<Inbox />} active={!value} onClick={() => { onChange(null); close(); }}>{t('noProject')}</MenuItem>
      {projects.filter((p) => p.status === 'active' || p.id === value).map((p) => (
        <MenuItem key={p.id} icon={<Ring pct={0} size={18} width={2.4} color={colorOf(p.color)} />} active={p.id === value}
          onClick={() => { onChange(p.id); close(); }}>
          {p.name}
        </MenuItem>
      ))}
    </>
  );
}
