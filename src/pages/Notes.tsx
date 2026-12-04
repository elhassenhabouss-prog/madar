import { useEffect, useRef, useState, type ReactNode } from 'react';
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import Highlight from '@tiptap/extension-highlight';
import { Placeholder } from '@tiptap/extensions';
import {
  Archive, ArchiveRestore, ArrowRight, Bold, Check, ChevronDown, Code, FileDown, FileText, Folder as FolderIcon, FolderInput, FolderPlus, ImageIcon, LayoutGrid, Mic, Paperclip, Printer, Rows3, Share2, SquareCheckBig, Star, Heading1, Heading2, Heading3, Highlighter, Italic, Link2, List, ListChecks,
  ListOrdered, Minus, MoreHorizontal, Pencil, Pin, PinOff, Plus, Quote, Redo2, Search, Strikethrough, Trash2, Underline, Undo2,
} from 'lucide-react';
import * as A from '../lib/actions';
import { folderScope, folderTree } from '../lib/actions';
import { appendMedia, glance, mediaNode, saveFile, type Media } from '../lib/files';
import { checklist, exportNote, shareNote } from '../lib/exportNote';
import { MediaNode } from '../lib/mediaNode';
import { parseQuick } from '../lib/parse';
import { Recorder, Thumb } from '../components/media';
import { byDue, TagEditor, TaskGroup } from '../components/tasks';
import { BlockDirection } from '../lib/direction';
import { db, uid } from '../lib/db';
import { toDay } from '../lib/dates';
import { go, openTask, setParam, useRoute } from '../lib/router';
import { terms } from '../lib/search';
import { fold } from '../lib/text';
import { saveSettings, useData, useDayLabel, useI18n } from '../lib/store';
import type { Folder, Note } from '../lib/types';
import { ProjectMenu } from '../components/pickers';
import { AutoText, colorOf, Empty, IconBtn, MenuItem, Pop, toast, useDraft, useLimit } from '../components/ui';

type Place = 'all' | 'fav' | 'archive';

export default function Notes() {
  const { notes, folders, settings } = useData();
  const { t } = useI18n();
  const label = useDayLabel();
  const { path, q } = useRoute();
  const id = path[1];
  const place = (['fav', 'archive'].includes(q.get('in') ?? '') ? q.get('in') : 'all') as Place;
  const folder = folders.find((f) => f.id === q.get('folder'));
  const tag = q.get('tag');
  const [filter, setFilter] = useState('');
  const ts = terms(filter);
  const grid = settings.notesView === 'grid';
  const scope = folder && folderScope(folders, folder.id);
  const here = notes.filter((n) => (place === 'archive' ? n.archived : !n.archived) && (place !== 'fav' || n.favorite) && (!scope || (n.folderId && scope.has(n.folderId))));
  const list = here
    .filter((n) => (!tag || n.tags.includes(tag)) && ts.every((x) => fold(`${n.title} ${n.text} ${n.tags.map((g) => '#' + g).join(' ')}`).includes(x)))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
  const { shown, more } = useLimit(list);
  const note = notes.find((n) => n.id === id);
  const qs = q.toString() ? `?${new URLSearchParams([...q].filter(([k]) => k !== 'task'))}` : '';
  const create = async () => go(`notes/${(await A.createNote({ folderId: folder?.id ?? null, tags: tag ? [tag] : [], favorite: place === 'fav' })).id}${qs}`);
  const visit = (p: Record<string, string> = {}) => go(`notes${id && !grid ? `/${id}` : ''}${Object.keys(p).length ? `?${new URLSearchParams(p)}` : ''}`, { replace: true });
  const name = folder?.name ?? (place === 'fav' ? t('favorites') : place === 'archive' ? t('noteArchive') : t('notes'));
  const subs = folders.filter((f) => (folder ? f.parentId === folder.id : !f.parentId || !folders.some((x) => x.id === f.parentId)));
  const count = (f: Folder) => { const s = folderScope(folders, f.id); return notes.filter((n) => !n.archived && n.folderId && s.has(n.folderId)).length; };
  const tagList = [...new Set(here.flatMap((n) => n.tags))].sort();

  return (
    <div className={`notes${id ? ' reading' : ''}${grid ? ' grid' : ''}`}>
      <section className="nlist" aria-label={t('notes')}>
        <header className="page-head">
          <h1>
            <Pop label={t('browse')} trigger={(b) => <button type="button" className="place" {...b}><span className="el" dir="auto">{name}</span><ChevronDown /></button>}>
              {(close) => {
                const to = (p?: Record<string, string>) => () => { close(); visit(p); };
                return (
                  <div className="places">
                    <MenuItem icon={<FileText />} active={place === 'all' && !folder} onClick={to()}>{t('allNotes')}</MenuItem>
                    <MenuItem icon={<Star />} active={place === 'fav'} onClick={to({ in: 'fav' })}>{t('favorites')}</MenuItem>
                    {folderTree(folders).map(({ folder: f, depth }) => (
                      <div key={f.id} style={{ paddingInlineStart: depth * 18 }}><MenuItem icon={<FolderIcon />} active={f.id === folder?.id} onClick={to({ folder: f.id })}>{f.name}<bdi className="n"> {count(f)}</bdi></MenuItem></div>
                    ))}
                    <hr />
                    <MenuItem icon={<Archive />} active={place === 'archive'} onClick={to({ in: 'archive' })}>{t('noteArchive')}</MenuItem>
                    <MenuItem icon={<Trash2 />} onClick={() => { close(); go('trash'); }}>{t('trash')}</MenuItem>
                  </div>
                );
              }}
            </Pop>
          </h1>
          <IconBtn label={t(grid ? 'listView' : 'gridView')} onClick={() => saveSettings({ notesView: grid ? 'list' : 'grid' })}>{grid ? <Rows3 /> : <LayoutGrid />}</IconBtn>
          <button type="button" className="btn primary new" aria-label={t('newNote')} onClick={create}><Plus />{t(grid ? 'newNote' : 'newShort')}</button>
        </header>
        <label className="filter"><Search aria-hidden="true" /><input type="search" dir="auto" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={t('filterNotes')} aria-label={t('filterNotes')} /></label>
        {place === 'all' && (
          <div className="chips" role="group" aria-label={t('folder')}>
            {folder && <button type="button" className="chip" onClick={() => visit(folder.parentId ? { folder: folder.parentId } : {})}><ArrowRight className="flip" />{folders.find((f) => f.id === folder.parentId)?.name ?? t('allNotes')}</button>}
            {subs.map((f) => (
              <button type="button" key={f.id} className="chip" onClick={() => visit({ folder: f.id })}><FolderIcon /><span className="el">{f.name}</span><bdi className="n">{count(f)}</bdi></button>
            ))}
            <FolderForm trigger={(b) => <button type="button" className="chip dashed" {...b}><FolderPlus />{t(folder ? 'newSub' : 'newFolder')}</button>}
              onSave={async (v) => visit({ folder: (await A.createFolder(v, folder?.id ?? null)).id })} />
            {folder && <FolderMenu key={folder.id} folder={folder} />}
          </div>
        )}
        {tagList.length > 0 && (
          <div className="chips tagrow" role="group" aria-label={t('tags')}>
            {tagList.map((g) => <button type="button" key={g} className="chip" aria-pressed={g === tag} onClick={() => setParam('tag', g === tag ? null : g)}>#{g}</button>)}
          </div>
        )}
        {list.length ? (
          <ul className="nitems">
            {shown.map((n) => {
              const g = glance(n);
              return (
                <li key={n.id}>
                  <button type="button" aria-current={n.id === id} onClick={() => go(`notes/${n.id}${qs}`, { replace: !!id && !grid })}>
                    {g.image && <Thumb id={g.image} />}
                    <span className="nbody">
                      <b dir="auto">{n.pinned && <Pin />}{n.favorite && <Star className="full" />}{n.title || n.text.split('\n')[0].slice(0, 80) || t('untitled')}</b>
                      {n.text && <span className="ntext" dir="auto">{n.text.slice(0, 260)}</span>}
                      <small>
                        {label(toDay(new Date(n.updatedAt)))}
                        {g.checks > 0 && <i><ListChecks /><bdi>{g.checked}/{g.checks}</bdi></i>}
                        {g.audio > 0 && <i><Mic /></i>}{g.files > 0 && <i><Paperclip /></i>}
                        {n.folderId && n.folderId !== folder?.id && <i className="el">{folders.find((f) => f.id === n.folderId)?.name}</i>}
                        {n.tags.slice(0, 2).map((x) => <i key={x} className="tag">#{x}</i>)}
                      </small>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : <Empty title={filter ? t('noResults', { q: filter }) : t('emptyNotes')} hint={filter || place !== 'all' ? undefined : t('emptyNotesHint')} />}
        {more}
      </section>
      <section className="neditor">
        {note ? <NoteEditor key={note.id} note={note} backTo={`notes${qs}`} /> : <Empty title={t('pickNote')} />}
      </section>
    </div>
  );
}

function FolderForm({ trigger, onSave, initial = '' }: { trigger: Parameters<typeof Pop>[0]['trigger']; onSave: (name: string) => unknown; initial?: string }) {
  const { t } = useI18n();
  const [v, setV] = useState(initial);
  return (
    <Pop label={t('folderName')} trigger={trigger}>
      {(close) => (
        <form className="pop-form" onSubmit={(e) => { e.preventDefault(); if (!v.trim()) return; void onSave(v.trim()); setV(initial && v); close(); }}>
          <input data-autofocus dir="auto" value={v} onChange={(e) => setV(e.target.value)} placeholder={t('folderName')} aria-label={t('folderName')} />
          <button type="submit" className="btn primary" disabled={!v.trim()}>{t('save')}</button>
        </form>
      )}
    </Pop>
  );
}
function FolderMenu({ folder }: { folder: Folder }) {
  const { folders } = useData();
  const { t } = useI18n();
  const inside = folderScope(folders, folder.id);
  return (
    <>
      <FolderForm initial={folder.name} onSave={(name) => db.folders.update(folder.id, { name })} trigger={(b) => <IconBtn label={t('renameFolder')} {...b}><Pencil /></IconBtn>} />
      {folders.length > 1 && (
        <Pop label={t('moveFolder')} trigger={(b) => <IconBtn label={t('moveFolder')} {...b}><FolderInput /></IconBtn>}>
          {(close) => (
            <>
              <p className="pop-t">{t('moveFolder')}</p>
              <MenuItem active={!folder.parentId} onClick={() => { close(); void db.folders.update(folder.id, { parentId: null }); }}>{t('topLevel')}</MenuItem>
              {folderTree(folders).filter((x) => !inside.has(x.folder.id)).map(({ folder: f, depth }) => (
                <div key={f.id} style={{ paddingInlineStart: depth * 18 }}><MenuItem icon={<FolderIcon />} active={f.id === folder.parentId} onClick={() => { close(); void db.folders.update(folder.id, { parentId: f.id }); }}>{f.name}</MenuItem></div>
              ))}
            </>
          )}
        </Pop>
      )}
      <IconBtn label={t('deleteFolder')} onClick={async () => {
        const undo = await A.removeFolder(folder.id);
        go(folder.parentId ? `notes?folder=${folder.parentId}` : 'notes', { replace: true });
        toast(t('folderDeleted'), { label: t('undo'), run: undo });
      }}><Trash2 /></IconBtn>
    </>
  );
}

const normalizeUrl = (s: string) => {
  const v = s.trim();
  if (/^mailto:[^\s@]+@[^\s@]+$/i.test(v)) return v;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(v) && !/^[^/:]+:\d+/.test(v) ? v : `https://${v}`);
    return /^https?:$/.test(u.protocol) && (u.hostname.includes('.') || u.hostname === 'localhost') ? u.href : null;
  } catch {
    return null;
  }
};

function NoteEditor({ note, backTo }: { note: Note; backTo: string }) {
  const { folders, projectById, notes, tasks, day } = useData();
  const { t, lang } = useI18n();
  const [recording, setRecording] = useState(false);
  const [title, setTitle, flushTitle] = useDraft(note.title, (v) => A.updateNote(note.id, { title: v }));
  const [saving, setSaving] = useState(false);
  const pending = useRef(0);
  const dirty = useRef(false);
  const ed = useRef<Editor | null>(null);

  const save = useRef(() => {});
  save.current = () => {
    clearTimeout(pending.current);
    if (!dirty.current || !ed.current) return;
    dirty.current = false;
    A.updateNote(note.id, { doc: ed.current.getJSON(), text: ed.current.getText({ blockSeparator: '\n' }) })
      .then(() => setSaving(false), () => toast(t('errSave')));
  };

  const insert = async (m: Media[], at?: number) => {
    const e = ed.current;
    if (!m.length) return;
    // The editor may be gone by the time a recording is stored: then it goes straight into the saved note.
    if (!e || e.isDestroyed) return void (await appendMedia(note.id, m));
    const end = at ?? e.state.selection.to;
    e.chain().insertContentAt(Math.min(end, e.state.doc.content.size), m.map(mediaNode)).run();
    if (e.state.doc.lastChild?.type.name === 'media') e.commands.insertContentAt(e.state.doc.content.size, { type: 'paragraph' });
    save.current();
  };
  const add = useRef(async (_f: File[], _at?: number) => {});
  add.current = async (files, at) => {
    const m: Media[] = [];
    for (const f of files) {
      try {
        m.push(await saveFile(f, f.name));
      } catch (e) {
        toast(t((e as Error).message === 'big' ? 'bigFile' : 'errSave'));
      }
    }
    await insert(m, at);
  };

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: { openOnClick: false, defaultProtocol: 'https', protocols: ['mailto'] } }),
      BlockDirection, MediaNode, TaskList, TaskItem.configure({ nested: true }), Highlight, Placeholder.configure({ placeholder: t('notePh') }),
    ],
    content: (note.doc as object | null) ?? '',
    editorProps: {
      attributes: { class: 'prose', 'aria-label': t('notes'), role: 'textbox', 'aria-multiline': 'true' },
      handleClick: (_v, _p, e) => {
        const a = (e.target as HTMLElement).closest('a');
        if (a && (e.ctrlKey || e.metaKey)) window.open(a.href, '_blank', 'noopener');
        return false;
      },
      handlePaste: (_v, e) => {
        const files = [...(e.clipboardData?.files ?? [])];
        // Copied rich text also carries a picture of itself; the text is what was meant.
        if (!files.length || e.clipboardData!.types.includes('text/html') && e.clipboardData!.getData('text/plain')) return false;
        void add.current(files);
        return true;
      },
      handleDrop: (v, e, _s, moved) => {
        const files = [...(e.dataTransfer?.files ?? [])];
        if (moved || !files.length) return false;
        e.preventDefault();
        void add.current(files, v.posAtCoords({ left: e.clientX, top: e.clientY })?.pos);
        return true;
      },
    },
    onUpdate: () => {
      dirty.current = true;
      setSaving(true);
      clearTimeout(pending.current);
      pending.current = window.setTimeout(() => save.current(), 450);
    },
  });
  ed.current = editor;

  useEffect(() => {
    const h = () => document.visibilityState === 'hidden' && save.current();
    document.addEventListener('visibilitychange', h);
    return () => {
      document.removeEventListener('visibilitychange', h);
      save.current();
    };
  }, []);
  // A brand-new note starts in its title; leaving it completely empty discards it.
  useEffect(() => {
    const { id } = note;
    return () => {
      setTimeout(async () => {
        const n = await db.notes.get(id);
        if (n && !n.title && !n.text.trim() && !n.pinned && !n.deletedAt && !location.hash.includes(id) && !/"(horizontalRule|media)"/.test(JSON.stringify(n.doc ?? ''))) {
          if (!(await db.tasks.filter((x) => x.noteId === id).count())) await db.notes.delete(id);
        }
      }, 600);
    };
  }, []); // eslint-disable-line

  const folder = folders.find((f) => f.id === note.folderId);
  const project = note.projectId ? projectById.get(note.projectId) : undefined;
  const remove = async () => {
    save.current();
    flushTitle();
    const undo = await A.removeNote(note.id);
    go(backTo, { replace: true });
    toast(t('noteDeleted'), { label: t('undo'), run: undo });
  };
  const flag = (p: Partial<Note>) => A.updateNote(note.id, p, false);
  const archive = async () => {
    const archived = !note.archived;
    await flag({ archived });
    if (archived) toast(t('noteArchived'), { label: t('undo'), run: () => A.updateNote(note.id, { archived: false }, false) });
  };
  /** The note as it is on screen, even if the last words are not saved yet. */
  const current = (): Note => ({ ...note, title, doc: ed.current?.getJSON() ?? note.doc, text: ed.current?.getText({ blockSeparator: '\n' }) ?? note.text });
  const made = (id: string) => toast(t('taskAdded'), { label: t('open'), run: () => openTask(id) });
  const toTask = async () => {
    const n = current();
    const x = await A.createTask({
      title: (n.title || n.text.trim().split('\n')[0] || t('untitled')).slice(0, 300), noteId: note.id, projectId: note.projectId, tags: note.tags,
      subtasks: checklist(n.doc).map((s) => ({ ...s, id: uid() })),
    });
    made(x.id);
  };
  const lineToTask = async () => {
    const { state } = ed.current!, { from, to, empty, $from } = state.selection;
    const p = parseQuick((empty ? $from.parent.textContent : state.doc.textBetween(from, to, ' ')).trim().slice(0, 300), day);
    if (!p.title) return toast(t('emptyLine'));
    made((await A.createTask({ ...p, noteId: note.id, projectId: note.projectId })).id);
  };
  const share = async () => {
    try {
      if ((await shareNote(current(), t('untitled'))) === 'copied') toast(t('copied'));
    } catch {
      toast(t('errSave'));
    }
  };
  const linked = tasks.filter((x) => x.noteId === note.id).sort((a, b) => Number(!!a.completedAt) - Number(!!b.completedAt) || byDue(a, b));
  return (
    <>
      <header className="ned-head">
        <IconBtn label={t('back')} className="back" onClick={() => go(backTo)}><ArrowRight className="flip" /></IconBtn>
        <Pop label={t('folder')} trigger={(b) => <button type="button" className="chip" {...b}><FolderIcon /><span className="el">{folder?.name ?? t('noFolder')}</span></button>}>
          {(close) => [{ folder: null, depth: 0 }, ...folderTree(folders)].map(({ folder: f, depth }) => (
            <div key={f?.id ?? '-'} style={{ paddingInlineStart: depth * 18 }}><MenuItem icon={<FolderIcon />} active={(f?.id ?? null) === note.folderId} onClick={() => { void flag({ folderId: f?.id ?? null }); close(); }}>{f?.name ?? t('noFolder')}</MenuItem></div>
          ))}
        </Pop>
        <Pop label={t('project')} trigger={(b) => <button type="button" className="chip" {...b}>{project && <i className="pdot" style={{ background: colorOf(project.color) }} />}<span className="el">{project?.name ?? t('noProject')}</span></button>}>
          {(close) => <ProjectMenu value={note.projectId} onChange={(projectId) => A.updateNote(note.id, { projectId }, false)} close={close} />}
        </Pop>
        <span className="grow" />
        <span className="save-state" aria-live="polite">{saving ? t('saving') : <><Check />{t('saved')}</>}</span>
        <IconBtn label={t(note.favorite ? 'unfavorite' : 'favorite')} aria-pressed={note.favorite} className="fav" onClick={() => flag({ favorite: !note.favorite })}><Star /></IconBtn>
        <Pop label={t('menu')} trigger={(b) => <IconBtn label={t('menu')} {...b}><MoreHorizontal /></IconBtn>}>
          {(close) => (
            <>
              <MenuItem icon={note.pinned ? <PinOff /> : <Pin />} onClick={() => { void A.updateNote(note.id, { pinned: !note.pinned }, false); close(); }}>{t(note.pinned ? 'unpin' : 'pin')}</MenuItem>
              <MenuItem icon={<SquareCheckBig />} onClick={() => { close(); void toTask(); }}>{t('toTask')}</MenuItem>
              <MenuItem icon={<Share2 />} onClick={() => { close(); void share(); }}>{t('share')}</MenuItem>
              <hr />
              {([['md', 'exportMd', <FileDown />], ['html', 'exportHtml', <FileText />], ['print', 'exportPdf', <Printer />]] as const).map(([k, l, icon]) => (
                <MenuItem key={k} icon={icon} onClick={() => { close(); void exportNote(current(), k, t('untitled'), lang); }}>{t(l)}</MenuItem>
              ))}
              <hr />
              <MenuItem icon={note.archived ? <ArchiveRestore /> : <Archive />} onClick={() => { close(); void archive(); }}>{t(note.archived ? 'unarchive' : 'archiveNote')}</MenuItem>
              <MenuItem icon={<Trash2 />} danger onClick={() => { close(); void remove(); }}>{t('del')}</MenuItem>
            </>
          )}
        </Pop>
      </header>
      {recording
        ? <div className="tb"><Recorder onClose={() => setRecording(false)} onDone={async (b, name, s) => { try { await insert([await saveFile(b, name, s)]); } catch { toast(t('errSave')); } }} /></div>
        : editor && <Toolbar editor={editor} onFiles={(f) => void add.current(f)} onRecord={() => setRecording(true)} onTask={lineToTask} />}
      <div className="ned-body" onClick={(e) => e.target === e.currentTarget && editor?.commands.focus('end')}>
        <AutoText className="ned-title" autoFocus={!note.title && !note.text} value={title} placeholder={t('noteTitlePh')} aria-label={t('noteTitlePh')}
          onChange={(e) => setTitle(e.target.value.replace(/\n/g, ' '))} onBlur={flushTitle}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); editor?.commands.setTextSelection(0); editor?.view.focus(); } }} />
        <TagEditor tags={note.tags} all={[...notes, ...tasks].flatMap((x) => x.tags)} onChange={(tags) => A.updateNote(note.id, { tags })} />
        <EditorContent editor={editor} />
        {linked.length > 0 && <div className="ned-tasks"><TaskGroup title={t('linkedTasks')} tasks={linked} /></div>}
      </div>
    </>
  );
}

function Toolbar({ editor, onFiles, onRecord, onTask }: { editor: Editor; onFiles: (f: File[]) => void; onRecord: () => void; onTask: () => void }) {
  const { t } = useI18n();
  const image = useRef<HTMLInputElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const take = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = [...(e.target.files ?? [])];
    e.target.value = '';
    if (f.length) onFiles(f);
  };
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h1: e.isActive('heading', { level: 1 }), h2: e.isActive('heading', { level: 2 }), h3: e.isActive('heading', { level: 3 }),
      bold: e.isActive('bold'), italic: e.isActive('italic'), underline: e.isActive('underline'), strike: e.isActive('strike'), mark: e.isActive('highlight'),
      ul: e.isActive('bulletList'), ol: e.isActive('orderedList'), check: e.isActive('taskList'), quote: e.isActive('blockquote'), code: e.isActive('codeBlock'),
      link: e.isActive('link'), href: (e.getAttributes('link').href as string | undefined) ?? '', undo: e.can().undo(), redo: e.can().redo(),
    }),
  });
  const c = () => editor.chain().focus();
  // Keep the selection in the editor when a button is pressed.
  const B = ({ k, on, run, children, off }: { k: Parameters<typeof t>[0]; on?: boolean; run: () => void; children: ReactNode; off?: boolean }) => (
    <IconBtn label={t(k)} aria-pressed={on} disabled={off} onMouseDown={(e) => e.preventDefault()} onClick={run}>{children}</IconBtn>
  );
  return (
    <div className="tb" role="toolbar" aria-label={t('formatting')}>
      {B({ k: 'fCheck', on: s.check, run: () => c().toggleTaskList().run(), children: <ListChecks /> })}
      {B({ k: 'addImage', run: () => image.current!.click(), children: <ImageIcon /> })}
      {B({ k: 'addVoice', run: onRecord, children: <Mic /> })}
      {B({ k: 'addFile', run: () => file.current!.click(), children: <Paperclip /> })}
      {B({ k: 'lineToTask', run: onTask, children: <SquareCheckBig /> })}
      <input ref={image} type="file" accept="image/*" multiple hidden onChange={take} />
      <input ref={file} type="file" multiple hidden onChange={take} />
      <i />
      {B({ k: 'fH1', on: s.h1, run: () => c().toggleHeading({ level: 1 }).run(), children: <Heading1 /> })}
      {B({ k: 'fH2', on: s.h2, run: () => c().toggleHeading({ level: 2 }).run(), children: <Heading2 /> })}
      {B({ k: 'fH3', on: s.h3, run: () => c().toggleHeading({ level: 3 }).run(), children: <Heading3 /> })}
      <i />
      {B({ k: 'fBold', on: s.bold, run: () => c().toggleBold().run(), children: <Bold /> })}
      {B({ k: 'fItalic', on: s.italic, run: () => c().toggleItalic().run(), children: <Italic /> })}
      {B({ k: 'fUnder', on: s.underline, run: () => c().toggleUnderline().run(), children: <Underline /> })}
      {B({ k: 'fStrike', on: s.strike, run: () => c().toggleStrike().run(), children: <Strikethrough /> })}
      {B({ k: 'fMark', on: s.mark, run: () => c().toggleHighlight().run(), children: <Highlighter /> })}
      <i />
      {B({ k: 'fUl', on: s.ul, run: () => c().toggleBulletList().run(), children: <List className="flip" /> })}
      {B({ k: 'fOl', on: s.ol, run: () => c().toggleOrderedList().run(), children: <ListOrdered /> })}
      {B({ k: 'fQuote', on: s.quote, run: () => c().toggleBlockquote().run(), children: <Quote /> })}
      {B({ k: 'fCode', on: s.code, run: () => c().toggleCodeBlock().run(), children: <Code /> })}
      <Pop label={t('fLink')} trigger={(b) => <IconBtn label={t('fLink')} aria-pressed={s.link} onMouseDown={(e) => e.preventDefault()} {...b}><Link2 /></IconBtn>}>
        {(close) => <LinkForm href={s.href} close={close} editor={editor} />}
      </Pop>
      {B({ k: 'fHr', run: () => c().setHorizontalRule().run(), children: <Minus /> })}
      <i />
      {B({ k: 'fUndo', off: !s.undo, run: () => c().undo().run(), children: <Undo2 className="flip" /> })}
      {B({ k: 'fRedo', off: !s.redo, run: () => c().redo().run(), children: <Redo2 className="flip" /> })}
    </div>
  );
}

function LinkForm({ href, editor, close }: { href: string; editor: Editor; close: () => void }) {
  const { t } = useI18n();
  const [v, setV] = useState(href);
  const [bad, setBad] = useState(false);
  const submit = () => {
    const url = normalizeUrl(v);
    if (!url) return setBad(true);
    const chain = editor.chain().extendMarkRange('link');
    if (editor.state.selection.empty && !href) chain.insertContent({ type: 'text', text: v.trim(), marks: [{ type: 'link', attrs: { href: url } }] }).run();
    else chain.setLink({ href: url }).run();
    close();
    setTimeout(() => editor.commands.focus());
  };
  return (
    <form className="pop-form" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <input data-autofocus dir="ltr" inputMode="url" value={v} onChange={(e) => { setV(e.target.value); setBad(false); }} placeholder="example.com" aria-label={t('linkUrl')} aria-invalid={bad} />
      <button type="submit" className="btn primary">{t('save')}</button>
      {bad && <p className="err">{t('badLink')}</p>}
      {href && <button type="button" className="btn ghost" onClick={() => { editor.chain().extendMarkRange('link').unsetLink().run(); close(); }}>{t('removeLink')}</button>}
    </form>
  );
}
