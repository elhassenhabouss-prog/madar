import { useState } from 'react';
import { Archive, ArrowRight, CalendarClock, CheckCheck, FileText, MoreHorizontal, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import * as A from '../lib/actions';
import { uid } from '../lib/db';
import { diffDays } from '../lib/dates';
import { go, useRoute } from '../lib/router';
import { progress } from '../lib/stats';
import { useData, useDayLabel, useI18n } from '../lib/store';
import type { Project, Task } from '../lib/types';
import { byDue, QuickAdd, TaskGroup, TaskRow } from '../components/tasks';
import { MiniMonth } from '../components/pickers';
import { AutoText, colorOf, Empty, IconBtn, MenuItem, Modal, Pop, PROJECT_COLORS, Ring, Seg, toast, useDraft } from '../components/ui';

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
      <CalendarClock />{label(p.deadline)}{p.status === 'active' && Math.abs(n) > 1 && ` · ${n < 0 ? tn('late', -n) : tn('left', n)}`}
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
  const [deadline, setDeadline] = useState<string | null>(project?.deadline ?? null);
  const submit = async () => {
    const v = { name: name.trim(), description: description.trim(), color, deadline };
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
        <div className="form-row">
          <span>{t('deadline')}</span>
          <Pop label={t('deadline')} trigger={(b) => <button type="button" className="prop" {...b}>{deadline ? label(deadline, true) : <em>{t('noDate')}</em>}</button>}>
            {(close) => (
              <div className="sched">
                <MiniMonth value={deadline} onPick={(d) => { setDeadline(d); close(); }} />
                {deadline && <button type="button" className="btn ghost" onClick={() => { setDeadline(null); close(); }}>{t('noDate')}</button>}
              </div>
            )}
          </Pop>
        </div>
        <footer className="form-foot">
          <button type="button" className="btn ghost" onClick={onClose}>{t('cancel')}</button>
          <button type="submit" className="btn primary" disabled={!name.trim()}>{t('save')}</button>
        </footer>
      </form>
    </Modal>
  );
}

function Detail({ id }: { id: string }) {
  const { projectById, tasks, notes } = useData();
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const p = projectById.get(id);
  if (!p) return <div className="page narrow"><Empty title={t('projectMissing')}><a className="btn" href="#/projects">{t('projects')}</a></Empty></div>;

  const mine = tasks.filter((x) => x.projectId === id);
  const g = progress(mine);
  const sectionIds = new Set(p.sections.map((s) => s.id));
  const open = mine.filter((x) => !x.completedAt).sort(byDue);
  const done = mine.filter((x) => x.completedAt).sort((a, b) => b.completedAt! - a.completedAt!);
  const linked = notes.filter((n) => n.projectId === id).sort((a, b) => b.updatedAt - a.updatedAt);
  const status = (s: Project['status']) => A.updateProject(id, { status: s });
  const remove = async () => {
    const undo = await A.removeProject(id);
    go('projects', { replace: true });
    toast(t('projectDeleted'), { label: t('undo'), run: undo });
  };

  return (
    <div className="page narrow">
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

      <SectionBlock p={p} tasks={open.filter((x) => !x.sectionId || !sectionIds.has(x.sectionId))} />
      {p.sections.map((s) => <SectionBlock key={s.id} p={p} section={s} tasks={open.filter((x) => x.sectionId === s.id)} />)}
      <AddSection p={p} />

      {done.length > 0 && (
        <>
          <button type="button" className="link pad" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}>{t(showDone ? 'hideDone' : 'showDone')} ({done.length})</button>
          {showDone && <TaskGroup tasks={done} hideProject />}
        </>
      )}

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
  const [over, setOver] = useState(false);
  const [name, setName, flush] = useDraft(section?.name ?? '', (v) =>
    v.trim() && A.updateProject(p.id, { sections: p.sections.map((s) => (s.id === section!.id ? { ...s, name: v.trim() } : s)) }));
  return (
    <section className={`sect${over ? ' over' : ''}`}
      onDragOver={(e) => { if (e.dataTransfer.types.includes('text/madar-task')) { e.preventDefault(); setOver(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }}
      onDrop={(e) => {
        setOver(false);
        const id = e.dataTransfer.getData('text/madar-task');
        if (id) void A.updateTask(id, { projectId: p.id, sectionId: section?.id ?? null });
      }}>
      {section && (
        <header className="sect-head">
          <input aria-label={t('sectionName')} dir="auto" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => { flush(); if (!name.trim()) setName(section.name); }}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
          <span className="n">{tasks.length}</span>
          <IconBtn label={`${t('del')}: ${section.name}`} onClick={() => A.removeSection(p.id, section.id)}><Trash2 /></IconBtn>
        </header>
      )}
      <ul className="rows">{tasks.map((x) => <TaskRow key={x.id} task={x} hideProject draggable />)}</ul>
      <QuickAdd compact defaults={{ projectId: p.id, sectionId: section?.id ?? null }} />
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
