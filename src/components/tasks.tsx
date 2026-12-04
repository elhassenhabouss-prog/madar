import { memo, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { AlarmClock, CalendarDays, ChevronDown, Flag, Folder, Hash, Inbox, Layers, ListTree, MoreHorizontal, Plus, Repeat, Timer as TimerIcon, Trash2, X } from 'lucide-react';
import * as A from '../lib/actions';
import { db, uid } from '../lib/db';
import { nextDue } from '../lib/recurrence';
import { toDay } from '../lib/dates';
import { parseQuick } from '../lib/parse';
import { closeTask, go, openTask } from '../lib/router';
import { useData, useDayLabel, useI18n } from '../lib/store';
import { armSound, timer } from '../lib/timer';
import type { Priority, Subtask, Task } from '../lib/types';
import { PriorityMenu, ProjectMenu, repeatLabel, SchedulePanel, type Sched } from './pickers';
import { AutoText, colorOf, IconBtn, MenuItem, Pop, toast, useDraft, useLayer } from './ui';

/* ---------- Completing and deleting ---------- */
export function useTaskActions() {
  const { t } = useI18n();
  const { day } = useData();
  const label = useDayLabel();
  return {
    toggle: async (x: Task) => {
      await A.toggleTask(x.id, day);
      if (x.completedAt) return;
      const text = x.repeat && x.due ? t('taskDoneNext', { d: label(nextDue(x.due, x.repeat, day)) }) : t('taskDone');
      toast(text, { label: t('undo'), run: () => A.toggleTask(x.id, day) });
    },
    remove: async (x: Task) => {
      const undo = await A.removeTask(x.id);
      toast(t('taskDeleted'), { label: t('undo'), run: undo });
    },
  };
}

export function CheckOrb({ task, onToggle, small }: { task: Pick<Task, 'title' | 'priority'> & { done: boolean }; onToggle: () => void; small?: boolean }) {
  const { t } = useI18n();
  return (
    <button type="button" role="checkbox" aria-checked={task.done} className={`orb p${task.priority}${small ? ' sm' : ''}`}
      aria-label={t(task.done ? 'reopen' : 'complete', { t: task.title })} onClick={(e) => { e.stopPropagation(); onToggle(); }}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M7.8 12.4l2.9 2.8 5.6-6" /></svg>
    </button>
  );
}

/* ---------- Row ---------- */
export const TaskRow = memo(function TaskRow({ task, hideDate, hideProject, draggable }: { task: Task; hideDate?: boolean; hideProject?: boolean; draggable?: boolean }) {
  const { day, projectById } = useData();
  const i18n = useI18n();
  const label = useDayLabel();
  const { toggle } = useTaskActions();
  const [leaving, setLeaving] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => void (alive.current = false);
  }, []);
  const project = task.projectId ? projectById.get(task.projectId) : undefined;
  const done = !!task.completedAt || leaving;
  const late = !task.completedAt && !!task.due && task.due < day;
  const subDone = task.subtasks.filter((s) => s.done).length;

  const onToggle = () => {
    if (leaving) return;
    if (task.completedAt) return void toggle(task);
    // Let the check land before the row leaves the list.
    setLeaving(true);
    setTimeout(async () => {
      await toggle(task);
      if (alive.current) setLeaving(false);
    }, 260);
  };
  const open = () => openTask(task.id);
  const meta: ReactNode[] = [];
  if (task.due && !hideDate) meta.push(<span key="d" className={late ? 'late' : task.due === day ? 'now' : ''}><CalendarDays />{label(task.due)}</span>);
  if (task.time) meta.push(<span key="t"><AlarmClock /><bdi>{task.time}</bdi></span>);
  if (task.repeat) meta.push(<span key="r" title={repeatLabel(task.repeat, i18n)}><Repeat /></span>);
  if (task.subtasks.length) meta.push(<span key="s"><ListTree /><bdi>{subDone}/{task.subtasks.length}</bdi></span>);
  if (project && !hideProject) meta.push(<span key="p"><i className="pdot" style={{ background: colorOf(project.color) }} />{project.name}</span>);
  for (const g of task.tags) meta.push(<span key={'#' + g} className="tag">#{g}</span>);

  return (
    <li className={`row${done ? ' done' : ''}`} data-id={task.id} draggable={draggable}
      onDragStart={(e) => { e.dataTransfer.setData('text/madar-task', task.id); e.dataTransfer.effectAllowed = 'move'; }}>
      <CheckOrb task={{ ...task, done }} onToggle={onToggle} />
      <button type="button" className="row-main" onClick={open}>
        <span className="row-title" dir="auto">{task.title}</span>
        {meta.length > 0 && <span className="row-meta">{meta}</span>}
      </button>
    </li>
  );
});

export function TaskGroup({ title, tasks, action, collapsed, tone, ...rowProps }: { title?: string; tasks: Task[]; action?: ReactNode; collapsed?: boolean; tone?: 'late'; hideDate?: boolean; hideProject?: boolean }) {
  const [open, setOpen] = useState(!collapsed);
  if (!tasks.length) return null;
  return (
    <section className="group">
      {title && (
        <header className="group-head">
          <h2>
            <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={tone}>
              <ChevronDown className="chev" />{title}<span className="n">{tasks.length}</span>
            </button>
          </h2>
          {action}
        </header>
      )}
      {open && <ul className="rows">{tasks.map((x) => <TaskRow key={x.id} task={x} {...rowProps} />)}</ul>}
    </section>
  );
}

export const byDue = (a: Task, b: Task) =>
  (a.due ?? '9').localeCompare(b.due ?? '9') || (a.time ?? '99').localeCompare(b.time ?? '99') || b.priority - a.priority || a.createdAt - b.createdAt;

/* ---------- Quick add ---------- */
type Defaults = Partial<Pick<Task, 'due' | 'time' | 'projectId' | 'sectionId' | 'duration'>>;
export function QuickAdd({ defaults = {}, autoFocus, onAdded, compact }: { defaults?: Defaults; autoFocus?: boolean; onAdded?: (t: Task) => void; compact?: boolean }) {
  const { day, projectById } = useData();
  const i18n = useI18n();
  const { t } = i18n;
  const label = useDayLabel();
  const [text, setText] = useState('');
  // What the person picked by hand wins over what was read from the text.
  const [over, setOver] = useState<Partial<Sched & { priority: Priority; projectId: string | null }>>({});
  const [active, setActive] = useState(!!autoFocus);
  const input = useRef<HTMLInputElement>(null);

  const p = parseQuick(text, day);
  const eff = {
    due: p.due ?? defaults.due ?? null, time: p.time ?? defaults.time ?? null, duration: defaults.duration ?? 30,
    repeat: p.repeat, priority: p.priority, projectId: defaults.projectId ?? null, ...over,
  };
  if (!eff.due) {
    eff.time = null;
    eff.repeat = null;
  }
  const project = eff.projectId ? projectById.get(eff.projectId) : undefined;

  const submit = async () => {
    if (!p.title) return;
    try {
      const x = await A.createTask({ title: p.title, tags: p.tags, ...eff, sectionId: eff.projectId === defaults.projectId ? defaults.sectionId ?? null : null });
      setText('');
      setOver({});
      input.current?.focus();
      onAdded?.(x);
    } catch {
      toast(t('errSave'));
    }
  };
  const setSched = (s: Partial<Sched>) => setOver((o) => ({ ...o, ...s }));

  return (
    <form className={`qa${active ? ' on' : ''}`} onSubmit={(e) => { e.preventDefault(); void submit(); }}
      onFocus={() => setActive(true)}
      onBlur={(e) => {
        // React focus events bubble through portals, so an open picker still counts as inside.
        const to = e.relatedTarget;
        if (autoFocus || text || !to || e.currentTarget.contains(to) || to.closest('.pop-back')) return;
        // Collapsing mid-press would move the list under the pointer and lose the click, so wait for the release.
        if (document.querySelector(':active')) addEventListener('pointerup', () => setTimeout(() => setActive(false)), { once: true });
        else setActive(false);
      }}>
      <div className="qa-line">
        <Plus className="qa-plus" aria-hidden="true" />
        <input ref={input} data-autofocus={autoFocus || undefined} value={text} onChange={(e) => setText(e.target.value)} dir="auto" enterKeyHint="done"
          aria-label={t('newTask')} placeholder={t(compact ? 'addTaskShort' : 'addTaskPh')} />
        {text && <button type="submit" className="btn primary sm" disabled={!p.title}>{t('add')}</button>}
      </div>
      {active && (
        <div className="qa-tools">
          <Pop label={t('date')} trigger={(b) => (
            <button type="button" className={`chip${eff.due ? ' set' : ''}`} {...b}>
              <CalendarDays />{eff.due ? <>{label(eff.due)}{eff.time && <bdi>{eff.time}</bdi>}</> : t('date')}{eff.repeat && <Repeat />}
            </button>)}>
            {(close) => <SchedulePanel value={eff} onChange={setSched} close={close} />}
          </Pop>
          <Pop label={t('priority')} trigger={(b) => (
            <button type="button" className={`chip${eff.priority ? ' set' : ''}`} {...b}><Flag className={`flag p${eff.priority}`} />{eff.priority ? t(`p${eff.priority}`) : t('priority')}</button>)}>
            {(close) => <PriorityMenu value={eff.priority} onChange={(v) => setOver((o) => ({ ...o, priority: v }))} close={close} />}
          </Pop>
          <Pop label={t('project')} trigger={(b) => (
            <button type="button" className={`chip${project ? ' set' : ''}`} {...b}>
              {project ? <i className="pdot" style={{ background: colorOf(project.color) }} /> : <Inbox />}{project?.name ?? t('project')}
            </button>)}>
            {(close) => <ProjectMenu value={eff.projectId} onChange={(v) => setOver((o) => ({ ...o, projectId: v }))} close={close} />}
          </Pop>
          {p.tags.map((g) => <span key={g} className="chip set"><Hash />{g}</span>)}
        </div>
      )}
    </form>
  );
}

/* ---------- Detail panel ---------- */
export function TaskPanel({ id }: { id: string }) {
  const { taskById } = useData();
  const task = taskById.get(id);
  useEffect(() => {
    if (!task) closeTask();
  }, [task]);
  return task ? <Detail key={task.id} task={task} /> : null;
}

function Detail({ task }: { task: Task }) {
  const { projectById, settings, tasks } = useData();
  const i18n = useI18n();
  const { t } = i18n;
  const label = useDayLabel();
  const act = useTaskActions();
  useLayer(closeTask);
  const up = (p: Partial<Task>) => A.updateTask(task.id, p).catch(() => toast(t('errSave')));
  const [title, setTitle, flushTitle] = useDraft(task.title, (v) => v.trim() && up({ title: v.trim() }));
  const [notes, setNotes, flushNotes] = useDraft(task.notes, (v) => up({ notes: v }));
  const project = task.projectId ? projectById.get(task.projectId) : undefined;
  const section = project?.sections.find((s) => s.id === task.sectionId);
  const stamp = (ms: number) => label(toDay(new Date(ms)), true);
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    if (matchMedia('(max-width: 1023px)').matches) root.current?.focus({ preventScroll: true });
  }, []);

  return (
    <aside className="panel" aria-label={t('taskDetails')} ref={root} tabIndex={-1}>
      <header className="panel-head">
        <CheckOrb task={{ ...task, done: !!task.completedAt }} onToggle={() => void act.toggle(task)} />
        <span className="grow" />
        <Pop label={t('menu')} trigger={(b) => <IconBtn label={t('menu')} {...b}><MoreHorizontal /></IconBtn>}>
          {(close) => (
            <>
              <MenuItem icon={<TimerIcon />} onClick={() => { close(); armSound(); timer.focusOn(task.id, settings); go('focus'); }}>{t('startFocus')}</MenuItem>
              <MenuItem icon={<Trash2 />} danger onClick={() => { close(); closeTask(); void act.remove(task); }}>{t('del')}</MenuItem>
            </>
          )}
        </Pop>
        <IconBtn label={t('close')} onClick={closeTask}><X /></IconBtn>
      </header>
      <div className="panel-body">
        <AutoText className="panel-title" aria-label={t('title')} value={title} onChange={(e) => setTitle(e.target.value.replace(/\n/g, ' '))}
          onBlur={() => { flushTitle(); if (!title.trim()) setTitle(task.title); }}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }} />

        <dl className="props">
          <dt><CalendarDays />{t('date')}</dt>
          <dd>
            <Pop label={t('date')} trigger={(b) => (
              <button type="button" className="prop" {...b}>{task.due ? <>{label(task.due, true)}{task.time && <> · <bdi>{task.time}</bdi></>}</> : <em>{t('setDate')}</em>}</button>)}>
              {(close) => <SchedulePanel value={task} onChange={up} close={close} />}
            </Pop>
          </dd>
          {task.repeat && <><dt><Repeat />{t('repeat')}</dt><dd><span className="prop static">{repeatLabel(task.repeat, i18n)}</span></dd></>}
          <dt><Flag />{t('priority')}</dt>
          <dd>
            <Pop label={t('priority')} trigger={(b) => <button type="button" className="prop" {...b}>{task.priority ? <><Flag className={`flag p${task.priority}`} />{t(`p${task.priority}`)}</> : <em>{t('p0')}</em>}</button>}>
              {(close) => <PriorityMenu value={task.priority} onChange={(priority) => up({ priority })} close={close} />}
            </Pop>
          </dd>
          <dt><Folder />{t('project')}</dt>
          <dd>
            <Pop label={t('project')} trigger={(b) => <button type="button" className="prop" {...b}>{project ? <><i className="pdot" style={{ background: colorOf(project.color) }} />{project.name}</> : <em>{t('noProject')}</em>}</button>}>
              {(close) => <ProjectMenu value={task.projectId} onChange={(projectId) => up({ projectId })} close={close} />}
            </Pop>
          </dd>
          {project && project.sections.length > 0 && (
            <>
              <dt><Layers />{t('section')}</dt>
              <dd>
                <Pop label={t('section')} trigger={(b) => <button type="button" className="prop" {...b}>{section?.name ?? <em>{t('noSection')}</em>}</button>}>
                  {(close) => [null, ...project.sections].map((s) => (
                    <MenuItem key={s?.id ?? '-'} active={(s?.id ?? null) === (section?.id ?? null)} onClick={() => { void up({ sectionId: s?.id ?? null }); close(); }}>{s?.name ?? t('noSection')}</MenuItem>
                  ))}
                </Pop>
              </dd>
            </>
          )}
          <dt><Hash />{t('tags')}</dt>
          <dd><TagEditor tags={task.tags} all={tasks} onChange={(tags) => up({ tags })} /></dd>
        </dl>

        <Subtasks task={task} />

        <h3 className="lbl">{t('details')}</h3>
        <AutoText className="panel-notes" aria-label={t('details')} placeholder={t('detailsPh')} value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={flushNotes} />
      </div>
      <footer className="panel-foot">
        {task.completedAt ? t('completedOn', { d: stamp(task.completedAt) }) : t('createdOn', { d: stamp(task.createdAt) })}
      </footer>
    </aside>
  );
}

function TagEditor({ tags, all, onChange }: { tags: string[]; all: Task[]; onChange: (t: string[]) => void }) {
  const { t } = useI18n();
  const [v, setV] = useState('');
  const known = [...new Set(all.flatMap((x) => x.tags))].filter((x) => !tags.includes(x));
  const add = () => {
    const x = v.trim().replace(/^#/, '').replace(/\s+/g, '-');
    if (x && !tags.includes(x)) onChange([...tags, x]);
    setV('');
  };
  return (
    <span className="tags">
      {tags.map((g) => (
        <span key={g} className="chip set">#{g}<button type="button" aria-label={t('removeTag', { t: g })} onClick={() => onChange(tags.filter((x) => x !== g))}><X /></button></span>
      ))}
      <input list="all-tags" value={v} dir="auto" placeholder={t('addTag')} aria-label={t('addTag')} onChange={(e) => setV(e.target.value)} onBlur={add}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',' || e.key === '،') { e.preventDefault(); add(); }
          if (e.key === 'Backspace' && !v && tags.length) onChange(tags.slice(0, -1));
        }} />
      <datalist id="all-tags">{known.map((x) => <option key={x} value={x} />)}</datalist>
    </span>
  );
}

function Subtasks({ task }: { task: Task }) {
  const { t } = useI18n();
  const [v, setV] = useState('');
  // Read-modify-write inside a transaction so fast edits never overwrite each other.
  const change = (f: (s: Subtask[]) => Subtask[]) =>
    db.tasks.where('id').equals(task.id).modify((x) => {
      x.subtasks = f(x.subtasks);
      x.updatedAt = Date.now();
    });
  const add = () => {
    const title = v.trim();
    if (!title) return;
    setV('');
    void change((s) => [...s, { id: uid(), title, done: false }]);
  };
  const done = task.subtasks.filter((s) => s.done).length;
  return (
    <section>
      <h3 className="lbl">{t('subtasks')}{task.subtasks.length > 0 && <bdi className="n">{done}/{task.subtasks.length}</bdi>}</h3>
      <ul className="subs">
        {task.subtasks.map((s) => (
          <SubRow key={s.id} s={s} onToggle={() => change((l) => l.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)))}
            onRename={(title) => change((l) => l.map((x) => (x.id === s.id ? { ...x, title } : x)))}
            onRemove={() => change((l) => l.filter((x) => x.id !== s.id))} />
        ))}
      </ul>
      <div className="sub add">
        <Plus aria-hidden="true" />
        <input value={v} dir="auto" placeholder={t('addSubtask')} aria-label={t('addSubtask')} enterKeyHint="enter"
          onChange={(e) => setV(e.target.value)} onBlur={add} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
      </div>
    </section>
  );
}

function SubRow({ s, onToggle, onRename, onRemove }: { s: Subtask; onToggle: () => void; onRename: (v: string) => void; onRemove: () => void }) {
  const { t } = useI18n();
  const [v, setV, flush] = useDraft(s.title, (x) => x.trim() && onRename(x.trim()));
  const key = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') e.currentTarget.blur();
    if (e.key === 'Backspace' && !v) { e.preventDefault(); onRemove(); }
  };
  return (
    <li className={`sub${s.done ? ' done' : ''}`}>
      <CheckOrb small task={{ title: s.title, priority: 0, done: s.done }} onToggle={onToggle} />
      <input value={v} dir="auto" aria-label={t('title')} onChange={(e) => setV(e.target.value)} onBlur={() => { flush(); if (!v.trim()) onRemove(); }} onKeyDown={key} />
      <IconBtn label={`${t('del')}: ${s.title}`} onClick={onRemove}><X /></IconBtn>
    </li>
  );
}
