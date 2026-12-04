import { useRef, useState } from 'react';
import { FileText, ImageIcon, ListTodo, Mic, Pencil } from 'lucide-react';
import * as A from '../lib/actions';
import { mediaNode, saveFile } from '../lib/files';
import { go } from '../lib/router';
import { useI18n } from '../lib/store';
import { Recorder } from './media';
import { QuickAdd } from './tasks';
import { Modal, toast } from './ui';

export type AddKind = 'task' | 'note' | 'voice';

/** One place to capture anything: a task, a thought, a recording or a photo. */
export default function AddSheet({ kind: first = 'task', due, folderId = null, onClose }: { kind?: AddKind; due: string | null; folderId?: string | null; onClose: () => void }) {
  const { t } = useI18n();
  const [kind, setKind] = useState<AddKind>(first);
  const [text, setText] = useState('');
  const photo = useRef<HTMLInputElement>(null);
  const saved = useRef(false);

  const saveNote = async (open?: boolean) => {
    if (saved.current || (!text.trim() && !open)) return;
    saved.current = true;
    try {
      const n = await A.createNoteFromText(text, { folderId });
      onClose();
      if (open) go(`notes/${n.id}`);
      else toast(t('noteAdded'), { label: t('open'), run: () => go(`notes/${n.id}`) });
    } catch {
      saved.current = false;
      toast(t('errSave'));
    }
  };
  const withMedia = async (files: { b: Blob; name: string; dur?: number }[], title: string) => {
    if (!files.length) return;
    try {
      const m = [];
      for (const f of files) m.push(await saveFile(f.b, f.name, f.dur));
      const n = await A.createNote({ title, folderId, doc: { type: 'doc', content: [...m.map(mediaNode), { type: 'paragraph' }] } });
      onClose();
      go(`notes/${n.id}`);
    } catch (e) {
      toast(t((e as Error).message === 'big' ? 'bigFile' : 'errSave'));
    }
  };
  // Closing with text in the note keeps it.
  const close = () => { if (kind === 'note' && text.trim()) void saveNote(); else onClose(); };

  return (
    <Modal title={t('addNew')} onClose={close} className="add-sheet">
      <div className="add-kinds" role="group" aria-label={t('fType')}>
        <button type="button" aria-pressed={kind === 'task'} onClick={() => setKind('task')}><ListTodo />{t('kTask')}</button>
        <button type="button" aria-pressed={kind === 'note'} onClick={() => setKind('note')}><FileText />{t('kNote')}</button>
        <button type="button" aria-pressed={kind === 'voice'} onClick={() => setKind('voice')}><Mic />{t('addVoice')}</button>
        <button type="button" onClick={() => photo.current!.click()}><ImageIcon />{t('addImage')}</button>
        <input ref={photo} type="file" accept="image/*" multiple hidden onChange={(e) => void withMedia([...(e.target.files ?? [])].map((f) => ({ b: f, name: f.name })), '')} />
      </div>
      {kind === 'task' && <QuickAdd autoFocus defaults={{ due }} onAdded={() => { onClose(); toast(t('taskAdded')); }} />}
      {kind === 'note' && (
        <form className="quick-note" onSubmit={(e) => { e.preventDefault(); void saveNote(); }}>
          <textarea autoFocus data-autofocus dir="auto" rows={5} value={text} placeholder={t('quickNotePh')} aria-label={t('newNote')} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void saveNote(); } }} />
          <footer className="form-foot">
            <button type="button" className="btn ghost" onClick={() => void saveNote(true)}><Pencil />{t('open')}</button>
            <button type="submit" className="btn primary" disabled={!text.trim()}>{t('save')}</button>
          </footer>
        </form>
      )}
      {kind === 'voice' && <Recorder onClose={() => setKind('note')} onDone={(b, name, dur) => withMedia([{ b, name, dur }], name)} />}
    </Modal>
  );
}
