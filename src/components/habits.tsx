import { Check } from 'lucide-react';
import { toggleCheck } from '../lib/actions';
import { fromDay, weekday, weekDays } from '../lib/dates';
import { useData, useI18n } from '../lib/store';
import type { Habit } from '../lib/types';
import { colorOf } from './ui';

export function HabitDay({ h, d, on, label }: { h: Habit; d: string; on: boolean; label?: string }) {
  const { day } = useData();
  const { t, df } = useI18n();
  return (
    <button type="button" role="checkbox" aria-checked={on} className={`hday${d === day ? ' now' : ''}`} disabled={d > day || (!on && !h.days.includes(weekday(d)))}
      style={{ '--c': colorOf(h.color) } as React.CSSProperties} onClick={() => toggleCheck(h.id, d)}
      aria-label={t('checkOn', { h: h.name, d: df({ weekday: 'long', day: 'numeric', month: 'long' }).format(fromDay(d)) })}>
      {label && <small>{label}</small>}<i>{on && <Check />}</i>
    </button>
  );
}

/** Today's habits on the home page, with how much of this week is kept. */
export function TodayHabits({ list, done }: { list: Habit[]; done: Map<string, Set<string>> }) {
  const { day, settings } = useData();
  const week = weekDays(day, settings.weekStart);
  return (
    <ul className="hb-today">
      {list.map((h) => {
        const s = done.get(h.id), kept = week.filter((d) => s?.has(d)).length;
        return <li key={h.id}><HabitDay h={h} d={day} on={!!s?.has(day)} /><span className="two"><b dir="auto">{h.name}</b>
          <span className="hb-week" style={{ '--c': colorOf(h.color) } as React.CSSProperties} aria-hidden="true">{week.map((d) => <i key={d} className={s?.has(d) ? 'on' : h.days.includes(weekday(d)) ? '' : 'off'} />)}</span></span>
          <bdi className="pct">{kept}/{h.days.length}</bdi></li>;
      })}
    </ul>
  );
}
