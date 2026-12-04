import { createContext, useContext, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { CalendarClock, ChevronLeft, ChevronRight, LayoutList, Plus, Repeat } from 'lucide-react';
import * as A from '../lib/actions';
import { addDays, addMonths, fromDay, isDay, monthGrid, toMinutes, toTime, weekDays } from '../lib/dates';
import { holdScroll } from '../lib/drag';
import { occurrences } from '../lib/recurrence';
import { go, openTask, useRoute } from '../lib/router';
import { useData, useDayLabel, useI18n } from '../lib/store';
import type { Task } from '../lib/types';
import { byDue, QuickAdd, TaskRow } from '../components/tasks';
import { colorOf, Empty, IconBtn, Modal, PROJECT_COLORS, Seg, toast } from '../components/ui';

type View = 'day' | 'week' | 'month';
/** `ghost` marks a future repeat: it opens its task but cannot be moved on its own. */
interface Ev { task: Task; day: string; ghost: boolean; /** the day it must be finished by */ limit?: boolean }
type ColorBy = 'project' | 'tag' | 'priority';
const ColorCtx = createContext<ColorBy>('project');
const pref = (k: string, v?: string) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { /* storage blocked */ } return null; };
type Create = { due: string; time?: string | null };

export const useIsPhone = () => {
  const [m] = useState(() => matchMedia('(max-width: 759px)'));
  const [v, set] = useState(m.matches);
  useEffect(() => {
    const f = () => set(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, [m]);
  return v;
};

export default function Calendar() {
  const { tasks, day, settings } = useData();
  const { t, df } = useI18n();
  const label = useDayLabel();
  const phone = useIsPhone();
  const { q } = useRoute();
  const view = (['day', 'week', 'month'].includes(q.get('view') ?? '') ? q.get('view') : phone ? 'month' : 'week') as View;
  const cur = isDay(q.get('d')) ? q.get('d')! : day;
  const [create, setCreate] = useState<Create | null>(null);
  const [colorBy, setColorBy] = useState<ColorBy>(() => (['tag', 'priority'].includes(pref('madar-color') ?? '') ? pref('madar-color') as ColorBy : 'project'));
  const [plan, setPlan] = useState(() => pref('madar-plan') === '1');
  const [held, setHeld] = useState<string | null>(null);
  const nav = (v: View, d: string) => go(`calendar?view=${v}&d=${d}`, { replace: true });

  const days = useMemo(
    () => (view === 'day' ? [cur] : view === 'week' ? weekDays(cur, settings.weekStart) : monthGrid(cur, settings.weekStart)),
    [view, cur, settings.weekStart],
  );
  const events = useMemo(() => {
    const map = new Map<string, Ev[]>(days.map((d) => [d, []]));
    for (const task of tasks) for (const d of occurrences(task, days[0], days[days.length - 1])) map.get(d)?.push({ task, day: d, ghost: d !== task.due });
    for (const task of tasks) if (task.deadline && !task.completedAt && task.deadline !== task.due) map.get(task.deadline)?.push({ task: { ...task, time: null }, day: task.deadline, ghost: true, limit: true });
    for (const l of map.values()) l.sort((a, b) => Number(!!a.task.completedAt) - Number(!!b.task.completedAt) || byDue({ ...a.task, due: null }, { ...b.task, due: null }));
    return map;
  }, [tasks, days]);

  const step = (n: number) => nav(view, view === 'day' ? addDays(cur, n) : view === 'week' ? addDays(cur, 7 * n) : addMonths(cur, n, 1));
  const move = async (id: string, patch: Partial<Task>) => {
    const x = tasks.find((y) => y.id === id);
    if (!x) return;
    const same = Object.entries(patch).every(([k, v]) => x[k as keyof Task] === v);
    if (same) return;
    const prev = { due: x.due, time: x.time, duration: x.duration, repeat: x.repeat };
    await A.updateTask(id, patch);
    if (patch.due && patch.due !== x.due) toast(t('moved', { d: label(patch.due) }), { label: t('undo'), run: () => A.updateTask(id, prev) });
  };
  const title =
    view === 'day' ? df({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(fromDay(cur))
      : view === 'month' ? df({ month: 'long', year: 'numeric' }).format(fromDay(cur))
        : [days[0], days[6]].map((d) => df({ day: 'numeric', month: 'short', ...(d.slice(0, 4) !== day.slice(0, 4) ? { year: 'numeric' } : {}) }).format(fromDay(d))).join(' – ');

  const timeGrid = view === 'day' || (view === 'week' && !phone);
  const togglePlan = () => { setPlan(!plan); setHeld(null); pref('madar-plan', plan ? '0' : '1'); };
  // A task chosen from the tray goes where the grid is pressed next.
  const place = (c: Create) => {
    if (!held) return setCreate(c);
    setHeld(null);
    void move(held, { due: c.due, time: c.time ?? null });
  };

  return (
    <ColorCtx.Provider value={colorBy}>
    <div className="page cal">
      <header className="cal-head">
        <h1 aria-live="polite">{title}</h1>
        <label className="pick"><span>{t('colorBy')}</span>
          <select value={colorBy} onChange={(e) => { setColorBy(e.target.value as ColorBy); pref('madar-color', e.target.value); }}>
            <option value="project">{t('project')}</option><option value="tag">{t('tag')}</option><option value="priority">{t('priority')}</option>
          </select>
        </label>
        {timeGrid && <button type="button" className={`btn sm${plan ? ' on' : ''}`} aria-pressed={plan} onClick={togglePlan}><LayoutList />{t('plan')}</button>}
        <div className="cal-nav">
          <IconBtn label={t('prev')} onClick={() => step(-1)}><ChevronLeft className="flip" /></IconBtn>
          <button type="button" className="btn sm" onClick={() => nav(view, day)}>{t('today')}</button>
          <IconBtn label={t('next')} onClick={() => step(1)}><ChevronRight className="flip" /></IconBtn>
        </div>
        <Seg label={t('calendar')} value={view} onChange={(v) => nav(v, cur)} options={[['day', t('dayV')], ['week', t('week')], ['month', t('month')]]} />
      </header>

      {view === 'month' ? (
        phone
          ? <PhoneMonth days={days} cur={cur} events={events} onPick={(d) => nav('month', d)} onCreate={setCreate} />
          : <Month days={days} cur={cur} events={events} onOpenDay={(d) => nav('day', d)} onCreate={setCreate} onMove={move} />
      ) : phone && view === 'week' ? (
        <Agenda days={days} events={events} onCreate={setCreate} />
      ) : (
        <div className={`cal-body${plan ? ' planning' : ''}`}>
          {plan && <Tray held={held} onHold={(id) => setHeld(id === held ? null : id)} />}
          <TimeGrid days={days} events={events} onCreate={place} onMove={move} onOpenDay={(d) => nav('day', d)} placing={!!held} />
        </div>
      )}
      {create && (
        <Modal title={t('newTask')} onClose={() => setCreate(null)} className="qa-modal">
          <QuickAdd autoFocus defaults={create} onAdded={() => { setCreate(null); toast(t('taskAdded')); }} />
        </Modal>
      )}
    </div>
    </ColorCtx.Provider>
  );
}

/** Open tasks that have no hour yet: overdue, today's, then undated. */
function Tray({ held, onHold }: { held: string | null; onHold: (id: string) => void }) {
  const { tasks, day } = useData();
  const { t } = useI18n();
  const label = useDayLabel();
  const color = useColor();
  const list = tasks.filter((x) => !x.completedAt && (!x.due || x.due < day || (!x.time && x.due <= addDays(day, 7)))).sort(byDue);
  return (
    <aside className="tray" aria-label={t('plan')}>
      <p className="muted">{t(list.length ? 'planHint' : 'planEmpty')}</p>
      <div>
        {list.slice(0, 60).map((x) => (
          <button type="button" key={x.id} className="ev" style={color(x)} aria-pressed={x.id === held} draggable onClick={() => onHold(x.id)}
            onDragStart={(e) => { e.dataTransfer.setData('text/madar-task', x.id); e.dataTransfer.effectAllowed = 'move'; }}>
            <span dir="auto">{x.title}</span>{x.due && <small className={x.due < day ? 'late' : ''}>{label(x.due)}</small>}
          </button>
        ))}
      </div>
    </aside>
  );
}

/** The same word always gets the same colour. */
const tagColor = (s: string) => PROJECT_COLORS[[...s].reduce((a, c) => (a * 31 + c.codePointAt(0)!) >>> 0, 7) % 7];
const useColor = () => {
  const { projectById } = useData();
  const by = useContext(ColorCtx);
  return (x: Task) => {
    const p = x.projectId ? projectById.get(x.projectId) : undefined;
    const c = by === 'tag' ? x.tags[0] && tagColor(x.tags[0]) : by === 'priority' ? x.priority && `var(--p${x.priority})` : p && colorOf(p.color);
    return { '--c': c || 'var(--slate)' } as React.CSSProperties;
  };
};

const ekey = (e: Ev) => e.task.id + (e.limit ? '!' : '');
function Chip({ ev, onMove }: { ev: Ev; onMove?: boolean }) {
  const { t } = useI18n();
  const style = useColor()(ev.task);
  const { task } = ev;
  return (
    <button type="button" className={`ev${task.completedAt ? ' done' : ''}${ev.ghost ? ' ghost' : ''}`} style={style} title={task.title}
      draggable={onMove && !ev.ghost && !task.completedAt} onClick={(e) => { e.stopPropagation(); openTask(task.id); }}
      onDragStart={(e) => { e.dataTransfer.setData('text/madar-task', task.id); e.dataTransfer.effectAllowed = 'move'; }}>
      {task.time && <bdi>{task.time}</bdi>}<span dir="auto">{task.title}</span>{ev.limit ? <CalendarClock aria-label={t('finalDate')} /> : task.repeat && <Repeat aria-hidden="true" />}
    </button>
  );
}

/* ---------- Month ---------- */
interface MonthProps { days: string[]; cur: string; events: Map<string, Ev[]>; onCreate: (c: Create) => void }
function Month({ days, cur, events, onOpenDay, onCreate, onMove }: MonthProps & { onOpenDay: (d: string) => void; onMove: (id: string, p: Partial<Task>) => void }) {
  const { day } = useData();
  const { t, df } = useI18n();
  const label = useDayLabel();
  const [over, setOver] = useState('');
  const max = days.length > 35 ? 2 : 3;
  return (
    <div className="month">
      <div className="month-wd">{days.slice(0, 7).map((d) => <span key={d}>{df({ weekday: 'long' }).format(fromDay(d))}</span>)}</div>
      <div className="month-grid" style={{ gridTemplateRows: `repeat(${days.length / 7}, minmax(0, 1fr))` }}>
        {days.map((d) => {
          const l = events.get(d)!;
          const shown = l.length > max + 1 ? l.slice(0, max) : l;
          return (
            <div key={d} className={`cell${d.slice(0, 7) !== cur.slice(0, 7) ? ' out' : ''}${d === day ? ' now' : ''}${over === d ? ' over' : ''}`}
              onClick={() => onCreate({ due: d })}
              onDragOver={(e) => { e.preventDefault(); if (over !== d) setOver(d); }} onDragLeave={() => setOver('')}
              onDrop={(e) => { e.preventDefault(); setOver(''); onMove(e.dataTransfer.getData('text/madar-task'), { due: d }); }}>
              <div className="cell-h">
                <button type="button" className="num" aria-label={label(d, true)} onClick={(e) => { e.stopPropagation(); onOpenDay(d); }}>{Number(d.slice(8))}</button>
                <button type="button" className="cell-add" aria-label={t('addOn', { d: label(d, true) })} onClick={(e) => { e.stopPropagation(); onCreate({ due: d }); }}><Plus /></button>
              </div>
              {shown.map((ev) => <Chip key={ekey(ev)} ev={ev} onMove />)}
              {l.length > shown.length && <button type="button" className="more" onClick={(e) => { e.stopPropagation(); onOpenDay(d); }}><bdi>+{l.length - shown.length}</bdi></button>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PhoneMonth({ days, cur, events, onPick, onCreate }: MonthProps & { onPick: (d: string) => void }) {
  const { day } = useData();
  const { t, df } = useI18n();
  const color = useColor();
  return (
    <>
      <div className="pm">
        {days.slice(0, 7).map((d) => <span key={d} className="mm-wd">{df({ weekday: 'narrow' }).format(fromDay(d))}</span>)}
        {days.map((d) => (
          <button type="button" key={d} aria-pressed={d === cur} onClick={() => onPick(d)} aria-label={df({ weekday: 'long', day: 'numeric', month: 'long' }).format(fromDay(d))}
            className={`pm-d${d.slice(0, 7) !== cur.slice(0, 7) ? ' out' : ''}${d === day ? ' now' : ''}`}>
            <span>{Number(d.slice(8))}</span>
            <i>{events.get(d)!.filter((e) => !e.task.completedAt).slice(0, 3).map((e) => <b key={ekey(e)} style={color(e.task)} />)}</i>
          </button>
        ))}
      </div>
      <DayList d={cur} list={events.get(cur) ?? []} onCreate={onCreate} empty={t('nothingDay')} />
    </>
  );
}

function DayList({ d, list, onCreate, empty }: { d: string; list: Ev[]; onCreate: (c: Create) => void; empty?: string }) {
  const { t } = useI18n();
  const label = useDayLabel();
  return (
    <section className="group">
      <header className="group-head">
        <h2 className="plain">{label(d, true)}</h2>
        <IconBtn label={t('addOn', { d: label(d, true) })} onClick={() => onCreate({ due: d })}><Plus /></IconBtn>
      </header>
      {list.length
        ? <ul className="rows">{list.map((e) => (e.ghost ? <li key={ekey(e)}><Chip ev={e} /></li> : <TaskRow key={e.task.id} task={e.task} hideDate />))}</ul>
        : empty && <Empty title={empty} />}
    </section>
  );
}

function Agenda({ days, events, onCreate }: { days: string[]; events: Map<string, Ev[]>; onCreate: (c: Create) => void }) {
  const { day } = useData();
  const root = useRef<HTMLDivElement>(null);
  const i = days.indexOf(day);
  // Open the current week at today rather than at its first day.
  useEffect(() => { if (i > 0) root.current!.children[i].scrollIntoView(); }, [days[0]]); // eslint-disable-line
  return <div className="agenda" ref={root}>{days.map((d) => <DayList key={d} d={d} list={events.get(d)!} onCreate={onCreate} />)}</div>;
}

/* ---------- Day and week time grid ---------- */
const PX = 0.9; // px per minute
const SNAP = 15;

/** Splits overlapping events into side-by-side lanes, cluster by cluster. */
export function lanes(evs: { id: string; a: number; b: number }[]) {
  const out = new Map<string, { lane: number; of: number }>();
  let cluster: { id: string; lane: number }[] = [], ends: number[] = [], until = -1;
  const close = () => {
    for (const c of cluster) out.set(c.id, { lane: c.lane, of: ends.length });
    cluster = [];
    ends = [];
  };
  for (const e of [...evs].sort((x, y) => x.a - y.a || y.b - x.b)) {
    if (e.a >= until) close();
    let l = ends.findIndex((x) => x <= e.a);
    if (l < 0) l = ends.length;
    ends[l] = e.b;
    cluster.push({ id: e.id, lane: l });
    until = Math.max(until, e.b);
  }
  close();
  return out;
}

interface Drag { id: string; mode: 'move' | 'size'; day: string; start: number; dur: number; x: number; y: number; grab: number; active: boolean }

function TimeGrid({ days, events, onCreate, onMove, onOpenDay, placing }: { days: string[]; events: Map<string, Ev[]>; onCreate: (c: Create) => void; onMove: (id: string, p: Partial<Task>) => void; onOpenDay: (d: string) => void; placing?: boolean }) {
  const { day } = useData();
  const { t, df } = useI18n();
  const label = useDayLabel();
  const color = useColor();
  const scroller = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const suppressClick = useRef(false);
  const hold = useRef(0);
  const [now, setNow] = useState(() => new Date().getHours() * 60 + new Date().getMinutes());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date().getHours() * 60 + new Date().getMinutes()), 30_000);
    return () => clearInterval(id);
  }, []);
  const key = days[0] + days.length;
  useEffect(() => {
    const first = Math.min(...days.flatMap((d) => events.get(d)!.filter((e) => e.task.time).map((e) => toMinutes(e.task.time!))), 8 * 60);
    scroller.current!.scrollTop = Math.max(0, (days.includes(day) ? Math.min(now - 90, 15 * 60) : first - 30) * PX);
    // Only when the visible range changes, never while editing.
  }, [key]); // eslint-disable-line

  const at = (e: { clientX: number; clientY: number }) => {
    const r = grid.current!.getBoundingClientRect();
    const rtl = document.documentElement.dir === 'rtl';
    const fx = (rtl ? r.right - e.clientX : e.clientX - r.left) / r.width;
    return { day: days[Math.max(0, Math.min(days.length - 1, Math.floor(fx * days.length)))], min: (e.clientY - r.top) / PX };
  };
  const down = (e: PointerEvent, ev: Ev, mode: Drag['mode']) => {
    if (e.button || ev.ghost || ev.task.completedAt) return;
    e.stopPropagation();
    const start = toMinutes(ev.task.time!);
    const el = e.currentTarget as HTMLElement, id = e.pointerId;
    const d: Drag = { id: ev.task.id, mode, day: ev.day, start, dur: ev.task.duration, x: e.clientX, y: e.clientY, grab: at(e).min - start, active: false };
    if (e.pointerType === 'mouse') {
      el.setPointerCapture(id);
      return setDrag(d);
    }
    // A finger scrolls the grid; holding still first picks the block up.
    hold.current = window.setTimeout(() => {
      hold.current = 0;
      try { el.setPointerCapture(id); } catch { return; }
      holdScroll(true);
      navigator.vibrate?.(12);
      setDrag({ ...d, active: true });
    }, 360);
  };
  const drop = () => { clearTimeout(hold.current); hold.current = 0; holdScroll(false); };
  useEffect(() => drop, []);
  const moveP = (e: PointerEvent) => {
    if (!drag) return;
    if (!drag.active && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
    const p = at(e);
    const snap = (m: number) => Math.round(m / SNAP) * SNAP;
    setDrag(drag.mode === 'move'
      ? { ...drag, active: true, day: p.day, start: Math.max(0, Math.min(1440 - SNAP, snap(p.min - drag.grab))) }
      : { ...drag, active: true, dur: Math.max(SNAP, Math.min(1440 - drag.start, snap(p.min - drag.start))) });
  };
  const up = () => {
    drop();
    if (drag?.active) {
      suppressClick.current = true;
      setTimeout(() => (suppressClick.current = false), 50);
      onMove(drag.id, drag.mode === 'move' ? { due: drag.day, time: toTime(drag.start) } : { duration: drag.dur });
    }
    setDrag(null);
  };
  const cols = { gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` };

  return (
    <div className={`tg${placing ? ' placing' : ''}`}>
      <div className="tg-top">
        <span className="tg-gut" />
        <div className="tg-days" style={cols}>
          {days.map((d) => (
            <button type="button" key={d} className={d === day ? 'now' : ''} onClick={() => onOpenDay(d)} aria-label={label(d, true)}>
              {df({ weekday: 'short' }).format(fromDay(d))}<b>{Number(d.slice(8))}</b>
            </button>
          ))}
        </div>
        <span className="tg-gut">{t('allDay')}</span>
        <div className="tg-all" style={cols}>
          {days.map((d) => (
            <div key={d} onClick={() => onCreate({ due: d })} onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); onMove(e.dataTransfer.getData('text/madar-task'), { due: d, time: null }); }}>
              {events.get(d)!.filter((e) => !e.task.time).map((ev) => <Chip key={ekey(ev)} ev={ev} onMove />)}
            </div>
          ))}
        </div>
      </div>
      <div className="tg-scroll" ref={scroller}>
        <div className="tg-gut hours" style={{ height: 1440 * PX }}>
          {Array.from({ length: 23 }, (_, h) => <bdi key={h} style={{ top: (h + 1) * 60 * PX }}>{toTime((h + 1) * 60)}</bdi>)}
        </div>
        <div className="tg-grid" ref={grid} style={{ ...cols, height: 1440 * PX, '--hour': `${60 * PX}px` } as React.CSSProperties}>
          {days.map((d) => {
            const timed = events.get(d)!.filter((e) => e.task.time && !(drag?.active && drag.id === e.task.id && !e.ghost));
            if (drag?.active && drag.day === d) {
              const x = [...events.values()].flat().find((e) => e.task.id === drag.id && !e.ghost);
              if (x) timed.push({ ...x, day: d });
            }
            const span = (e: Ev) => {
              const live = drag?.active && drag.id === e.task.id && !e.ghost;
              const a = live ? drag.start : toMinutes(e.task.time!);
              return { a, b: Math.min(1440, a + Math.max(live ? drag.dur : e.task.duration, 25)) };
            };
            const L = lanes(timed.map((e) => ({ id: e.task.id, ...span(e) })));
            return (
              <div key={d} className={`tg-col${d === day ? ' now' : ''}`}
                onClick={(e) => { if (e.target === e.currentTarget && !suppressClick.current) onCreate({ due: d, time: toTime(Math.floor(at(e).min / 30) * 30) }); }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); onMove(e.dataTransfer.getData('text/madar-task'), { due: d, time: toTime(Math.floor(at(e).min / SNAP) * SNAP) }); }}>
                {timed.map((ev) => {
                  const { a, b } = span(ev), l = L.get(ev.task.id)!;
                  const live = drag?.active && drag.id === ev.task.id && !ev.ghost;
                  return (
                    <div key={ev.task.id + (ev.ghost ? d : '')} className={`tev${ev.task.completedAt ? ' done' : ''}${ev.ghost ? ' ghost' : ''}${live ? ' live' : ''}${b - a < 40 ? ' short' : ''}`}
                      style={{ ...color(ev.task), top: a * PX, height: (b - a) * PX - 2, insetInlineStart: `${(l.lane / l.of) * 100}%`, width: `calc(${100 / l.of}% - 3px)` }}
                      onPointerDown={(e) => down(e, ev, 'move')} onPointerMove={moveP} onPointerUp={up} onPointerCancel={() => { drop(); setDrag(null); }} onContextMenu={(e) => (hold.current || drag) && e.preventDefault()}>
                      <button type="button" title={ev.task.title} onClick={(e) => { if (suppressClick.current) return; if (placing) onCreate({ due: d, time: toTime(Math.floor(at(e).min / SNAP) * SNAP) }); else openTask(ev.task.id); }}>
                        <span dir="auto">{ev.task.title}</span><bdi>{toTime(a)}–{toTime(Math.min(1439, a + (live ? drag.dur : ev.task.duration)))}</bdi>
                      </button>
                      {!ev.ghost && !ev.task.completedAt && <i className="rz" onPointerDown={(e) => down(e, ev, 'size')} />}
                    </div>
                  );
                })}
                {d === day && <span className="nowline" style={{ top: now * PX }} />}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
