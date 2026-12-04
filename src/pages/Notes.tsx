import { useEffect, useRef, useState, type ReactNode } from 'react';
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import Highlight from '@tiptap/extension-highlight';
import { Placeholder } from '@tiptap/extensions';
import {
  ArrowRight, Bold, Check, Code, Folder as FolderIcon, FolderPlus, Heading1, Heading2, Heading3, Highlighter, Italic, Link2, List, ListChecks,
  ListOrdered, Minus, MoreHorizontal, Pencil, Pin, PinOff, Plus, Quote, Redo2, Search, Strikethrough, Trash2, Underline, Undo2,
} from 'lucide-react';
import * as A from '../lib/actions';
import { BlockDirection } from '../lib/direction';
import { db } from '../lib/db';
import { toDay } from '../lib/dates';
import { go, setParam, useRoute } from '../lib/router';
import { terms } from '../lib/search';
import { fold } from '../lib/text';
import { useData, useDayLabel, useI18n } from '../lib/store';
import type { Folder, Note } from '../lib/types';
import { ProjectMenu } from '../components/pickers';
import { AutoText, colorOf, Empty, IconBtn, MenuItem, Pop, toast, useDraft } from '../components/ui';

export default function Notes() {
  const { notes, folders } = useData();
  const { t } = useI18n();
  const label = useDayLabel();
  const { path, q } = useRoute();
  const id = path[1];
  const folderId = folders.some((f) => f.id === q.get('folder')) ? q.get('folder') : null;
  const folder = folders.find((f) => f.id === folderId);
  const [filter, setFilter] = useState('');
  const ts = terms(filter);
  const list = notes
    .filter((n) => (!folderId || n.folderId === folderId) && ts.every((x) => fold(`${n.title} ${n.text}`).includes(x)))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
  const note = notes.find((n) => n.id === id);
  const qs = folderId ? `?folder=${folderId}` : '';
  const create = async () => go(`notes/${(await A.createNote({ folderId })).id}${qs}`);

  return (
    <div className={`notes${id ? ' reading' : ''}`}>
      <section className="nlist" aria-label={t('notes')}>
        <header className="page-head">
          <h1>{t('notes')}</h1>
          <button type="button" className="btn primary" onClick={create}><Plus />{t('newNote')}</button>
        </header>
        <label className="filter"><Search aria-hidden="true" /><input type="search" dir="auto" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={t('filterNotes')} aria-label={t('filterNotes')} /></label>
        <div className="chips" role="group" aria-label={t('folder')}>
          <button type="button" className="chip" aria-pressed={!folderId} onClick={() => setParam('folder', null)}>{t('allNotes')}</button>
          {folders.map((f) => (
            <button type="button" key={f.id} className="chip" aria-pressed={f.id === folderId} onClick={() => setParam('folder', f.id)}>
              <FolderIcon />{f.name}<bdi className="n">{notes.filter((n) => n.folderId === f.id).length}</bdi>
            </button>
          ))}
          <FolderForm trigger={(b) => <button type="button" className="chip dashed" {...b}><FolderPlus />{t('newFolder')}</button>}
            onSave={async (name) => setParam('folder', (await A.createFolder(name)).id)} />
          {folder && <FolderMenu key={folder.id} folder={folder} />}
        </div>
        {list.length ? (
          <ul className="nitems">
            {list.map((n) => (
              <li key={n.id}>
                <button type="button" aria-current={n.id === id} onClick={() => go(`notes/${n.id}${qs}`, { replace: !!id })}>
                  <b dir="auto">{n.pinned && <Pin />}{n.title || t('untitled')}</b>
                  {n.text && <span dir="auto">{n.text.slice(0, 160)}</span>}
                  <small>{label(toDay(new Date(n.updatedAt)))}{n.folderId && !folderId && ` · ${folders.find((f) => f.id === n.folderId)?.name ?? ''}`}</small>
                </button>
              </li>
            ))}
          </ul>
        ) : <Empty title={filter ? t('noResults', { q: filter }) : t('emptyNotes')} hint={filter ? undefined : t('emptyNotesHint')} />}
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
  const { t } = useI18n();
  return (
    <>
      <FolderForm initial={folder.name} onSave={(name) => db.folders.update(folder.id, { name })} trigger={(b) => <IconBtn label={t('renameFolder')} {...b}><Pencil /></IconBtn>} />
      <IconBtn label={t('deleteFolder')} onClick={async () => {
        const undo = await A.removeFolder(folder.id);
        setParam('folder', null);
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
  const { folders, projectById } = useData();
  const { t } = useI18n();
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

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: { openOnClick: false, defaultProtocol: 'https', protocols: ['mailto'] } }),
      BlockDirection, TaskList, TaskItem.configure({ nested: true }), Highlight, Placeholder.configure({ placeholder: t('notePh') }),
    ],
    content: (note.doc as object | null) ?? '',
    editorProps: {
      attributes: { class: 'prose', 'aria-label': t('notes'), role: 'textbox', 'aria-multiline': 'true' },
      handleClick: (_v, _p, e) => {
        const a = (e.target as HTMLElement).closest('a');
        if (a && (e.ctrlKey || e.metaKey)) window.open(a.href, '_blank', 'noopener');
        return false;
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
        if (n && !n.title && !n.text.trim() && !n.pinned && !location.hash.includes(id) && !JSON.stringify(n.doc ?? '').includes('"horizontalRule"')) await db.notes.delete(id);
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
  return (
    <>
      <header className="ned-head">
        <IconBtn label={t('back')} className="back" onClick={() => go(backTo)}><ArrowRight className="flip" /></IconBtn>
        <Pop label={t('folder')} trigger={(b) => <button type="button" className="chip" {...b}><FolderIcon /><span className="el">{folder?.name ?? t('noFolder')}</span></button>}>
          {(close) => [null, ...folders].map((f) => (
            <MenuItem key={f?.id ?? '-'} icon={<FolderIcon />} active={(f?.id ?? null) === note.folderId} onClick={() => { void A.updateNote(note.id, { folderId: f?.id ?? null }, false); close(); }}>{f?.name ?? t('noFolder')}</MenuItem>
          ))}
        </Pop>
        <Pop label={t('project')} trigger={(b) => <button type="button" className="chip" {...b}>{project && <i className="pdot" style={{ background: colorOf(project.color) }} />}<span className="el">{project?.name ?? t('noProject')}</span></button>}>
          {(close) => <ProjectMenu value={note.projectId} onChange={(projectId) => A.updateNote(note.id, { projectId }, false)} close={close} />}
        </Pop>
        <span className="grow" />
        <span className="save-state" aria-live="polite">{saving ? t('saving') : <><Check />{t('saved')}</>}</span>
        <Pop label={t('menu')} trigger={(b) => <IconBtn label={t('menu')} {...b}><MoreHorizontal /></IconBtn>}>
          {(close) => (
            <>
              <MenuItem icon={note.pinned ? <PinOff /> : <Pin />} onClick={() => { void A.updateNote(note.id, { pinned: !note.pinned }, false); close(); }}>{t(note.pinned ? 'unpin' : 'pin')}</MenuItem>
              <MenuItem icon={<Trash2 />} danger onClick={() => { close(); void remove(); }}>{t('del')}</MenuItem>
            </>
          )}
        </Pop>
      </header>
      {editor && <Toolbar editor={editor} />}
      <div className="ned-body" onClick={(e) => e.target === e.currentTarget && editor?.commands.focus('end')}>
        <AutoText className="ned-title" autoFocus={!note.title && !note.text} value={title} placeholder={t('noteTitlePh')} aria-label={t('noteTitlePh')}
          onChange={(e) => setTitle(e.target.value.replace(/\n/g, ' '))} onBlur={flushTitle}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); editor?.commands.setTextSelection(0); editor?.view.focus(); } }} />
        <EditorContent editor={editor} />
      </div>
    </>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const { t } = useI18n();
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
      {B({ k: 'fCheck', on: s.check, run: () => c().toggleTaskList().run(), children: <ListChecks /> })}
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
