import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { BarChart3, CalendarCheck2, CalendarDays, CheckCircle2, Circle, FileText, FolderKanban, Hash, ListTodo, Mic, Plus, Search, Settings, Sun, Target, Timer, Trash2 } from 'lucide-react';
import * as A from '../lib/actions';
import { parseQuick } from '../lib/parse';
import { go, openTask } from '../lib/router';
import { addDays, fromDay } from '../lib/dates';
import { search, terms, type Hit } from '../lib/search';
import { highlight } from '../lib/text';
import { useData, useDayLabel, useI18n } from '../lib/store';
import { colorOf, Ring, toast, useLayer } from './ui';

interface Item { key: string; icon: ReactNode; title: ReactNode; sub?: ReactNode; end?: string; run: () => unknown; stay?: boolean }
const KINDS = [[null, 'fAll'], ['task', 'tasks'], ['note', 'notes'], ['project', 'projects'], ['tag', 'tags']] as const;
const WHEN = [[0, 'fAnyDate'], [1, 'fToday'], [7, 'f7'], [30, 'f30']] as const;

export default function SearchPalette({ onClose, onAdd }: { onClose: () => void; onAdd: (k: 'task' | 'voice') => void }) {
  const data = useData();
  const { t, tn } = useI18n();
  const [kind, setKind] = useState<Hit['kind'] | null>(null);
  const [when, setWhen] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const label = useDayLabel();
  useLayer(onClose);
  const [q, setQ] = useState('');
  const dq = useDeferredValue(q);
  const [sel, setSel] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const before = useRef(document.activeElement as HTMLElement | null);
  useEffect(() => () => { if (before.current?.isConnected) before.current.focus({ preventScroll: true }); }, []);

  const items = useMemo<Item[]>(() => {
    const ts = terms(dq);
    const hl = (s: string) => highlight(s, ts).map((p, i) => (p.hit ? <mark key={i}>{p.t}</mark> : p.t));
    if (!ts.length && !kind && !when) {
      return [
        { key: 'nt', icon: <Plus />, title: t('newTask'), end: 'N', run: () => onAdd('task') },
        { key: 'nn', icon: <FileText />, title: t('newNote'), run: async () => go(`notes/${(await A.createNote()).id}`) },
        { key: 'nv', icon: <Mic />, title: t('addVoice'), run: () => onAdd('voice') },
        ...([['today', <Sun />], ['tasks', <ListTodo />], ['calendar', <CalendarDays />], ['notes', <FileText />], ['projects', <FolderKanban />], ['focus', <Timer />], ['habits', <Target />], ['stats', <BarChart3 />], ['review', <CalendarCheck2 />], ['trash', <Trash2 />], ['settings', <Settings />]] as const)
          .map(([k, icon]) => ({ key: k, icon, title: t(k), run: () => go(k) })),
      ];
    }
    const hits: Item[] = search(dq, data, 60, { kind, since: when ? fromDay(addDays(data.day, 1 - when)).getTime() : 0 }).map((h) => {
      if (h.kind === 'tag') return { key: h.item.id, icon: <Hash />, title: hl(h.item.name), sub: [h.item.tasks && tn('task', h.item.tasks), h.item.notes && tn('note', h.item.notes)].filter(Boolean).join(' · '), end: t('kTag'), stay: true, run: () => { setQ('#' + h.item.name); setKind(null); setSel(0); input.current?.focus(); } };
      if (h.kind === 'task') return { key: h.item.id, icon: h.item.completedAt ? <CheckCircle2 /> : <Circle />, title: hl(h.item.title), sub: h.snippet && hl(h.snippet), end: h.item.due ? label(h.item.due) : t('kTask'), run: () => openTask(h.item.id) };
      if (h.kind === 'note') return { key: h.item.id, icon: <FileText />, title: h.item.title ? hl(h.item.title) : t('untitled'), sub: h.snippet && hl(h.snippet), end: t(h.item.archived ? 'noteArchive' : 'kNote'), run: () => go(`notes/${h.item.id}`) };
      return { key: h.item.id, icon: <Ring pct={0} size={18} width={2.4} color={colorOf(h.item.color)} />, title: hl(h.item.name), sub: h.snippet && hl(h.snippet), end: t('kProject'), run: () => go(`projects/${h.item.id}`) };
    });
    const p = parseQuick(dq, data.day);
    if (p.title) hits.push({ key: 'create', icon: <Plus />, title: t('createTask', { q: p.title }), run: async () => { await A.createTask(p); toast(t('taskAdded')); } });
    return hits;
  }, [dq, data, t, tn, label, onAdd, kind, when]);

  const none = !!(terms(dq).length || kind || when) && items.every((i) => i.key === 'create');
  const cur = Math.min(sel, items.length - 1);
  useEffect(() => { listRef.current?.children[cur]?.scrollIntoView({ block: 'nearest' }); }, [cur]);
  const run = (i: Item) => {
    if (i.stay) return void i.run();
    before.current = null;
    onClose();
    void i.run();
  };
  return createPortal(
    <div className="modal-wrap search-wrap" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="search" role="dialog" aria-modal="true" aria-label={t('search')}>
        <div className="search-in">
          <Search aria-hidden="true" />
          <input ref={input} autoFocus value={q} dir="auto" placeholder={t('searchPh')} aria-label={t('searchPh')} role="combobox" aria-expanded="true" aria-controls="s-list" aria-activedescendant={items[cur] && `s-${cur}`}
            onChange={(e) => { setQ(e.target.value); setSel(0); }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === 'ArrowDown') { e.preventDefault(); setSel(items.length ? (cur + 1) % items.length : 0); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setSel(items.length ? (cur - 1 + items.length) % items.length : 0); }
              if (e.key === 'Enter' && items[cur]) { e.preventDefault(); run(items[cur]); }
            }} />
          <button type="button" className="btn ghost sm" onClick={onClose}>{t('close')}</button>
        </div>
        <div className="search-f">
          <div className="chips" role="group" aria-label={t('fType')}>
            {KINDS.map(([k, l]) => <button type="button" key={l} className="chip" aria-pressed={k === kind} onClick={() => { setKind(k); setSel(0); input.current?.focus(); }}>{t(l)}</button>)}
          </div>
          <select aria-label={t('fDate')} value={when} onChange={(e) => { setWhen(Number(e.target.value)); setSel(0); }}>{WHEN.map(([n, l]) => <option key={n} value={n}>{t(l)}</option>)}</select>
        </div>
        {none && <p className="search-none">{dq.trim() ? t('noResults', { q: dq }) : t('noMatch')}</p>}
        <ul id="s-list" role="listbox" aria-label={t(terms(dq).length ? 'results' : 'goTo')} ref={listRef}>
          {items.map((i, n) => (
            <li key={i.key} id={`s-${n}`} role="option" aria-selected={n === cur} onPointerMove={() => n !== cur && setSel(n)} onClick={() => run(i)}>
              {i.icon}
              <span className="two"><b dir="auto">{i.title}</b>{i.sub && <small dir="auto">{i.sub}</small>}</span>
              {i.end && <em>{i.end}</em>}
            </li>
          ))}
        </ul>
      </div>
    </div>,
    document.body,
  );
}
