import { useState } from 'react';
import { Archive, ArrowRight, CalendarClock, CheckCheck, FileText, MoreHorizontal, Pencil, Plus, RotateCcw, Target, Trash2, X } from 'lucide-react';
import * as A from '../lib/actions';
import { uid } from '../lib/db';
import { diffDays } from '../lib/dates';
import { go, useRoute } from '../lib/router';
import { progress } from '../lib/stats';
import { useData, useDayLabel, useI18n } from '../lib/store';
import type { Project, Task } from '../lib/types';
import { byOrder, CheckOrb, QuickAdd, TaskGroup, TaskRow, useTaskDrop } from '../components/tasks';
import { DateMenu } from '../components/pickers';
import { AutoText, colorOf, Empty, IconBtn, MenuItem, Modal, Pop, PROJECT_COLORS, Ring, Seg, toast, useDraft, useLimit } from '../components/ui';

export default function Projects() {
  const { path } = useRoute();
  return path[1] ? <Detail key={path[1]} id={path[1]} /> : <List />;
}

function Deadline({ p }: { p: Project }) {
  const { day } = useData();
  const { t, tn } = useI18n();
  const label = useDayLabel();
  if (!p.deadline) return null;
  const n = diffDays(p.deadline, day);
  return (
    <span className={`dl${n < 0 && p.status === 'active' ? ' late' : ''}`}>
      <CalendarClock />{p.start && <>{label(p.start)} – </>}{label(p.deadline)}{p.status === 'active' && Math.abs(n) > 1 && ` · ${n < 0 ? tn('late', -n) : tn('left', n)}`}
      <span className="sr">{t('deadline')}</span>
    </span>
  );
}

function List() {
  const { projects, tasks } = useData();
  const { t } = useI18n();
  const [tab, setTab] = useState<Project['status']>('active');
  const [creating, setCreating] = useState(false);
  const list = projects.filter((p) => p.status === tab);
  return (
    <div className="page narrow">
      <header className="page-head">
        <h1>{t('projects')}</h1>
        <button type="button" className="btn primary" onClick={() => setCreating(true)}><Plus />{t('newProject')}</button>
      </header>
      <div className="toolbar">
        <Seg label={t('projects')} value={tab} onChange={setTab} options={[['active', t('active')], ['done', t('finished')], ['archived', t('archived')]]} />
      </div>
      {list.length ? (
        <ul className="plist">
          {list.map((p) => {
            const g = progress(tasks.filter((x) => x.projectId === p.id));
            return (
              <li key={p.id}>
                <button type="button" onClick={() => go(`projects/${p.id}`)}>
                  <Ring pct={g.pct} size={46} width={3.6} color={colorOf(p.color)}><bdi>{g.pct}</bdi></Ring>
                  <span className="two"><b dir="auto">{p.name}</b>{p.description && <small dir="auto">{p.description}</small>}</span>
                  <span className="plist-end"><Deadline p={p} /><small>{t('progressOf', { d: g.done, t: g.total })}</small></span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : <Empty title={t('emptyProjects')} hint={tab === 'active' ? t('emptyProjectsHint') : undefined} />}
      {creating && <ProjectForm onClose={() => setCreating(false)} />}
    </div>
  );
}

export function ProjectForm({ project, onClose }: { project?: Project; onClose: () => void }) {
  const { t } = useI18n();
  const { projects } = useData();
  const label = useDayLabel();
  const [name, setName] = useState(project?.name ?? '');
  const [description, setDescription] = useState(project?.description ?? '');
  const [color, setColor] = useState(project?.color ?? projects.length % PROJECT_COLORS.length);
  const [start, setStart] = useState<string | null>(project?.start ?? null);
  const [deadline, setDeadline] = useState<string | null>(project?.deadline ?? null);
  const submit = async () => {
    const v = { name: name.trim(), description: description.trim(), color, ...(start && deadline && start > deadline ? { start: deadline, deadline: start } : { start, deadline }) };
    if (!v.name) return;
    if (project) await A.updateProject(project.id, v);
    else go(`projects/${(await A.createProject(v)).id}`);
    onClose();
  };
  return (
    <Modal title={t(project ? 'editProject' : 'newProject')} onClose={onClose}>
      <form className="form" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <label>{t('projectName')}<input data-autofocus required dir="auto" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>{t('description')}<AutoText value={description} onChange={(e) => setDescription(e.target.value)} /></label>
        <fieldset>
          <legend>{t('color')}</legend>
          <div className="swatches">
            {PROJECT_COLORS.map((c, i) => <button type="button" key={c} style={{ '--c': c } as React.CSSProperties} aria-pressed={i === color} aria-label={`${t('color')} ${i + 1}`} onClick={() => setColor(i)} />)}
          </div>
        </fieldset>
        {([['startDate', start, setStart], ['endDate', deadline, setDeadline]] as const).map(([k, v, set]) => (
          <div className="form-row" key={k}>
            <span>{t(k)}</span>
            <Pop label={t(k)} trigger={(b) => <button type="button" className="prop" {...b}>{v ? label(v, true) : <em>{t('noDate')}</em>}</button>}>
              {(close) => <DateMenu clear value={v} onPick={(d) => { set(d); close(); }} />}
            </Pop>
          </div>
        ))}
        <footer className="form-foot">
          <button type="button" className="btn ghost" onClick={onClose}>{t('cancel')}</button>
          <button type="submit" className="btn primary" disabled={!name.trim()}>{t('save')}</button>
        </footer>
      </form>
    </Modal>
  );
}

type View = 'list' | 'board';
const savedView = (): View => { try { return localStorage.getItem('madar-pview') === 'board' ? 'board' : 'list'; } catch { return 'list'; } };

function Detail({ id }: { id: string }) {
  const { projectById, tasks, notes } = useData();
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const [view, setV] = useState(savedView);
  const setView = (v: View) => { setV(v); try { localStorage.setItem('madar-pview', v); } catch { /* storage blocked */ } };
  const p = projectById.get(id);
  if (!p) return <div className="page narrow"><Empty title={t('projectMissing')}><a className="btn" href="#/projects">{t('projects')}</a></Empty></div>;

  const mine = tasks.filter((x) => x.projectId === id);
  const g = progress(mine);
  const sectionIds = new Set(p.sections.map((s) => s.id));
  const open = mine.filter((x) => !x.completedAt).sort(byOrder);
  const done = mine.filter((x) => x.completedAt).sort((a, b) => b.completedAt! - a.completedAt!);
  const linked = notes.filter((n) => n.projectId === id).sort((a, b) => b.updatedAt - a.updatedAt);
  const status = (s: Project['status']) => A.updateProject(id, { status: s });
  const remove = async () => {
    const undo = await A.removeProject(id);
    go('projects', { replace: true });
    toast(t('projectDeleted'), { label: t('undo'), run: undo });
  };

  return (
    <div className={`page ${view === 'board' ? 'wide' : 'narrow'}`}>
      <header className="proj-head">
        <IconBtn label={t('back')} className="back" onClick={() => go('projects')}><ArrowRight className="flip" /></IconBtn>
        <Ring pct={g.pct} size={64} width={4.6} color={colorOf(p.color)}><bdi>{g.pct}%</bdi></Ring>
        <div className="proj-t">
          <h1 dir="auto">{p.name}</h1>
          {p.description && <p dir="auto">{p.description}</p>}
          <div className="proj-m"><span>{t('progressOf', { d: g.done, t: g.total })}</span><Deadline p={p} />{p.status !== 'active' && <span className="chip set">{t(p.status === 'done' ? 'finished' : 'archived')}</span>}</div>
        </div>
        <Pop label={t('menu')} trigger={(b) => <IconBtn label={t('menu')} {...b}><MoreHorizontal /></IconBtn>}>
          {(close) => (
            <>
              <MenuItem icon={<Pencil />} onClick={() => { close(); setEditing(true); }}>{t('editProject')}</MenuItem>
              {p.status === 'active' ? (
                <>
                  <MenuItem icon={<CheckCheck />} onClick={() => { close(); void status('done'); }}>{t('markFinished')}</MenuItem>
                  <MenuItem icon={<Archive />} onClick={() => { close(); void status('archived'); }}>{t('archive')}</MenuItem>
                </>
              ) : <MenuItem icon={<RotateCcw />} onClick={() => { close(); void status('active'); }}>{t('reactivate')}</MenuItem>}
              <MenuItem icon={<Trash2 />} danger onClick={() => { close(); void remove(); }}>{t('del')}</MenuItem>
            </>
          )}
        </Pop>
      </header>

      <ProjectGoals p={p} />
      <div className="toolbar"><Seg label={t('view')} value={view} onChange={setView} options={[['list', t('viewList')], ['board', t('viewBoard')]]} /></div>

      {view === 'board' ? <Board p={p} tasks={mine} /> : <>
      <SectionBlock p={p} tasks={open.filter((x) => !x.sectionId || !sectionIds.has(x.sectionId))} />
      {p.sections.map((s) => <SectionBlock key={s.id} p={p} section={s} tasks={open.filter((x) => x.sectionId === s.id)} />)}
      <AddSection p={p} />

      {done.length > 0 && (
        <>
          <button type="button" className="link pad" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}>{t(showDone ? 'hideDone' : 'showDone')} ({done.length})</button>
          {showDone && <TaskGroup tasks={done} hideProject />}
        </>
      )}
      </>}

      <section className="group">
        <header className="group-head">
          <h2 className="plain">{t('projectNotes')}</h2>
          <button type="button" className="link" onClick={async () => go(`notes/${(await A.createNote({ projectId: id })).id}`)}><Plus />{t('newNote')}</button>
        </header>
        {linked.length > 0 && (
          <ul className="side-list">
            {linked.map((n) => (
              <li key={n.id}><button type="button" onClick={() => go(`notes/${n.id}`)}><FileText className="side-ic" /><span className="two"><b dir="auto">{n.title || t('untitled')}</b>{n.text && <small dir="auto">{n.text.slice(0, 120)}</small>}</span></button></li>
            ))}
          </ul>
        )}
      </section>
      {editing && <ProjectForm project={p} onClose={() => setEditing(false)} />}
    </div>
  );
}

function SectionBlock({ p, section, tasks }: { p: Project; section?: Project['sections'][number]; tasks: Task[] }) {
  const { t } = useI18n();
  const { shown, more } = useLimit(tasks);
  const zone = useTaskDrop<HTMLElement>({ patch: { projectId: p.id, sectionId: section?.id ?? null }, sort: true });
  const [name, setName, flush] = useDraft(section?.name ?? '', (v) =>
    v.trim() && A.updateProject(p.id, { sections: p.sections.map((s) => (s.id === section!.id ? { ...s, name: v.trim() } : s)) }));
  return (
    <section className="sect" ref={zone}>
      {section && (
        <header className="sect-head">
          <input aria-label={t('sectionName')} dir="auto" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => { flush(); if (!name.trim()) setName(section.name); }}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
          <span className="n">{tasks.length}</span>
          <IconBtn label={`${t('del')}: ${section.name}`} onClick={async () => { const undo = await A.removeSection(p.id, section.id); toast(t('sectionDeleted'), { label: t('undo'), run: undo }); }}><Trash2 /></IconBtn>
        </header>
      )}
      <ul className="rows">{shown.map((x) => <TaskRow key={x.id} task={x} hideProject drag />)}</ul>
      {more}
      <QuickAdd compact defaults={{ projectId: p.id, sectionId: section?.id ?? null }} />
    </section>
  );
}

/** The outcomes the project is for, apart from its tasks. */
function ProjectGoals({ p }: { p: Project }) {
  const { t } = useI18n();
  const [v, setV] = useState<string | null>(null);
  const save = (goals: Project['goals']) => A.updateProject(p.id, { goals });
  const add = (again: boolean) => {
    if (v?.trim()) void save([...p.goals, { id: uid(), title: v.trim(), done: false }]);
    setV(again && v?.trim() ? '' : null);
  };
  return (
    <section className="pgoals" aria-label={t('goals')}>
      {p.goals.length > 0 && <h2 className="lbl">{t('goals')}<bdi className="n">{p.goals.filter((g) => g.done).length}/{p.goals.length}</bdi></h2>}
      <ul>
        {p.goals.map((g) => (
          <li key={g.id} className={`sub${g.done ? ' done' : ''}`}>
            <CheckOrb small task={{ title: g.title, priority: 0, done: g.done }} onToggle={() => save(p.goals.map((x) => (x.id === g.id ? { ...x, done: !x.done } : x)))} />
            <span className="grow" dir="auto">{g.title}</span>
            <IconBtn label={`${t('del')}: ${g.title}`} onClick={() => save(p.goals.filter((x) => x.id !== g.id))}><X /></IconBtn>
          </li>
        ))}
      </ul>
      {v === null ? <button type="button" className="link pad" onClick={() => setV('')}><Target />{t('addGoalStep')}</button> : (
        <form className="inline-form" onSubmit={(e) => { e.preventDefault(); add(true); }}>
          <input autoFocus dir="auto" aria-label={t('addGoalStep')} placeholder={t('addGoalStep')} value={v} onChange={(e) => setV(e.target.value)} onBlur={() => add(false)} />
        </form>
      )}
    </section>
  );
}

const COLUMNS = [['todo', 'sTodo'], ['doing', 'sDoing'], ['done', 'sDone']] as const;
function Board({ p, tasks }: { p: Project; tasks: Task[] }) {
  return (
    <div className="board">
      {COLUMNS.map(([k]) => (
        <Column key={k} p={p} k={k} tasks={k === 'done' ? tasks.filter((x) => x.completedAt).sort((a, b) => b.completedAt! - a.completedAt!) : tasks.filter((x) => !x.completedAt && x.status === k).sort(byOrder)} />
      ))}
    </div>
  );
}
function Column({ p, k, tasks }: { p: Project; k: 'todo' | 'doing' | 'done'; tasks: Task[] }) {
  const { t } = useI18n();
  const [all, setAll] = useState(false);
  const zone = useTaskDrop<HTMLElement>(k === 'done' ? { patch: { completedAt: 1 }, sort: true } : { patch: { status: k, completedAt: null }, sort: true });
  const shown = all ? tasks : tasks.slice(0, k === 'done' ? 8 : 40);
  return (
    <section className={`col ${k}`} ref={zone}>
      <h2>{t(COLUMNS.find((c) => c[0] === k)![1])}<span className="n">{tasks.length}</span></h2>
      <ul className="rows">{shown.map((x) => <TaskRow key={x.id} task={x} hideProject drag />)}</ul>
      {!tasks.length && <p className="muted col-e">{t('dropHere')}</p>}
      {shown.length < tasks.length && <button type="button" className="link pad" onClick={() => setAll(true)}>{t('showMore')}</button>}
      {k !== 'done' && <QuickAdd compact defaults={{ projectId: p.id, status: k }} />}
    </section>
  );
}

function AddSection({ p }: { p: Project }) {
  const { t } = useI18n();
  const [v, setV] = useState<string | null>(null);
  const add = () => {
    if (v?.trim()) void A.updateProject(p.id, { sections: [...p.sections, { id: uid(), name: v.trim() }] });
    setV(null);
  };
  if (v === null) return <button type="button" className="link pad" onClick={() => setV('')}><Plus />{t('addSection')}</button>;
  return (
    <form className="inline-form" onSubmit={(e) => { e.preventDefault(); e.currentTarget.querySelector('input')!.blur(); }}>
      <input autoFocus dir="auto" aria-label={t('sectionName')} placeholder={t('sectionName')} value={v} onChange={(e) => setV(e.target.value)} onBlur={add} />
    </form>
  );
}
