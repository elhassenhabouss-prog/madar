import { useState, type ReactNode } from 'react';
import { FileText, FolderKanban, ListTodo, RotateCcw, Trash2 } from 'lucide-react';
import * as A from '../lib/actions';
import { db } from '../lib/db';
import { toDay } from '../lib/dates';
import { useData, useDayLabel, useI18n } from '../lib/store';
import { Confirm, Empty, IconBtn, toast } from '../components/ui';

interface Item { id: string; title: string; sub: string; at: number; icon: ReactNode; restore: () => Promise<unknown>; del: () => Promise<unknown> }

export default function Trash() {
  const { trash } = useData();
  const { t, tn } = useI18n();
  const label = useDayLabel();
  const [ask, setAsk] = useState<Item | 'all' | null>(null);
  const gone = new Set(trash.projects.map((p) => p.id));
  const items: Item[] = [
    ...trash.projects.map((p) => ({
      id: p.id, title: p.name, at: p.deletedAt!, icon: <FolderKanban />,
      sub: tn('task', trash.tasks.filter((x) => x.projectId === p.id && x.deletedAt === p.deletedAt).length),
      restore: () => A.restoreProject(p.id), del: () => A.purgeProject(p.id),
    })),
    ...trash.notes.map((n) => ({
      id: n.id, title: n.title || n.text.split('\n')[0] || t('untitled'), sub: n.text.slice(0, 120), at: n.deletedAt!, icon: <FileText />,
      restore: () => A.restoreNote(n.id), del: () => A.purgeNote(n.id),
    })),
    // Tasks deleted together with their project come back with it.
    ...trash.tasks.filter((x) => !(x.projectId && gone.has(x.projectId))).map((x) => ({
      id: x.id, title: x.title, sub: x.notes.slice(0, 120), at: x.deletedAt!, icon: <ListTodo />, restore: () => A.restoreTask(x.id), del: () => db.tasks.delete(x.id),
    })),
  ].sort((a, b) => b.at - a.at);

  return (
    <div className="page narrow">
      <header className="page-head"><h1>{t('trash')}</h1>{items.length > 0 && <button type="button" className="btn danger" onClick={() => setAsk('all')}>{t('emptyTrash')}</button>}</header>
      <p className="muted">{t('trashHint')}</p>
      {items.length ? (
        <ul className="trash">
          {items.map((i) => (
            <li key={i.id}>
              <span className="side-ic">{i.icon}</span>
              <span className="two"><b dir="auto">{i.title}</b><small dir="auto">{label(toDay(new Date(i.at)))}{i.sub && ` · ${i.sub}`}</small></span>
              <button type="button" className="btn sm" onClick={async () => { await i.restore(); toast(t('restored')); }}><RotateCcw />{t('restore')}</button>
              <IconBtn label={`${t('deleteForever')}: ${i.title}`} onClick={() => setAsk(i)}><Trash2 /></IconBtn>
            </li>
          ))}
        </ul>
      ) : <Empty title={t('trashEmpty')} />}
      {ask && (
        <Confirm title={t(ask === 'all' ? 'emptyTrash' : 'deleteForever')} text={ask === 'all' ? t('emptyTrashConfirm') : t('deleteOneConfirm', { t: ask.title })} action={t('deleteForever')}
          onClose={() => setAsk(null)} onYes={() => (ask === 'all' ? A.purge(Date.now()) : ask.del())} />
      )}
    </div>
  );
}
